/**
 * Languages. The interface is written in Hebrew; for any other language the
 * text on screen is swapped as it appears, from a dictionary:
 *  - English ships with the app (EN below, plus every wine and winery name
 *    from the catalogue, which already carry their original names);
 *  - other languages, and any text the dictionary doesn't know yet (your own
 *    notes, a wine Claude found), are translated by Claude in small batches
 *    when this page may ask it, and kept in this browser.
 * Without Claude, a language that isn't built in falls back to English.
 */
import type { Lang } from './types'
import { WINES, MARKET } from '../data/winesData'
import { WINERIES } from '../data/catalog'
import { canAsk, translate } from './ai'

export const LANGS: { id: Lang; label: string; en: string; rtl?: boolean }[] = [
  { id: 'he', label: 'עברית', en: 'Hebrew', rtl: true },
  { id: 'en', label: 'English', en: 'English' },
  { id: 'fr', label: 'Français', en: 'French' },
  { id: 'es', label: 'Español', en: 'Spanish' },
  { id: 'it', label: 'Italiano', en: 'Italian' },
  { id: 'de', label: 'Deutsch', en: 'German' },
  { id: 'ru', label: 'Русский', en: 'Russian' },
  { id: 'ar', label: 'العربية', en: 'Arabic', rtl: true },
]

const HEB = /[א-ת]/
const RUN = /[א-ת][֐-׿a-zA-Z_\s'"׳״־\-,.!?:;()/%+–—…]*[א-ת׳״!?.…)]|[א-ת]/g
const ATTRS = ['aria-label', 'placeholder', 'title', 'alt']

/** English for the catalogue's own names (wines, wineries), from the data itself. */
function names(): Record<string, string> {
  const d: Record<string, string> = {}
  for (const w of [...WINES, ...MARKET]) { if (w.nameEn) d[w.name] = w.nameEn; if (w.wineryEn) d[w.winery] = w.wineryEn }
  for (const y of WINERIES) { if (y.en) d[y.name] = y.en; for (const w of y.wines) if (w.en) d[w.name] = w.en }
  return d
}

let lang: Lang = 'he'
let dict: Record<string, string> = {}
let base: Record<string, string> | null = null
let ai = false
let observer: MutationObserver | null = null
const shown = new WeakMap<Node, { src: string; out: string }>()
const pending = new Set<string>()
let timer = 0
let listeners: (() => void)[] = []

const cacheKey = (l: Lang) => `cuvee-i18n-${l}`
const load = (l: Lang): Record<string, string> => { try { return JSON.parse(localStorage.getItem(cacheKey(l)) ?? '{}') } catch { return {} } }
const save = (l: Lang, d: Record<string, string>) => { try { localStorage.setItem(cacheKey(l), JSON.stringify(d)) } catch { /* full */ } }

export const currentLang = () => lang
const LOCALE: Record<Lang, string> = { he: 'he-IL', en: 'en-GB', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', de: 'de-DE', ru: 'ru-RU', ar: 'ar' }
/** Locale for dates and numbers in the chosen language. */
export const locale = () => LOCALE[lang]
export const isRtl = (l: Lang = lang) => !!LANGS.find(x => x.id === l)?.rtl
/** Whether the current language is being filled in by Claude (false: built-in or English fallback). */
export const machineTranslated = () => lang !== 'he' && lang !== 'en' && ai
export const onI18n = (f: () => void) => { listeners.push(f); return () => { listeners = listeners.filter(x => x !== f) } }

function lookup(s: string): string | undefined {
  const v = dict[s]
  if (v !== undefined) return v
  // trailing punctuation the dictionary doesn't carry
  const m = /^(.*?)([.:!?…)]+)$/.exec(s)
  if (m && dict[m[1]] !== undefined) return dict[m[1]] + m[2]
  return undefined
}

/** Translate one piece of text: whole, else each Hebrew run inside it. */
export function tr(text: string): string {
  if (lang === 'he' || !HEB.test(text)) return text
  const t = text.trim()
  const whole = lookup(t)
  if (whole !== undefined) return text.replace(t, whole)
  return text.replace(RUN, run => {
    const r = run.trim()
    const v = lookup(r)
    if (v !== undefined) return run.replace(r, v)
    // a list ("קברנה, מרלו") or a phrase joined with a middle dot
    const parts = r.split(/(\s*[,·/:]\s*)/)
    if (parts.length > 1 && parts.every((p, i) => i % 2 === 1 || lookup(p) !== undefined || !HEB.test(p))) {
      return run.replace(r, parts.map((p, i) => (i % 2 ? p : lookup(p) ?? p)).join(''))
    }
    want(r)
    return run
  })
}

function want(s: string) {
  if (!ai || s.length > 600) return
  pending.add(s)
  clearTimeout(timer)
  timer = window.setTimeout(flush, 350)
}

async function flush() {
  const l = lang
  const batch = [...pending].slice(0, 50)
  batch.forEach(s => pending.delete(s))
  if (!batch.length || l === 'he') return
  const name = LANGS.find(x => x.id === l)!.en
  try {
    const got = await translate(name, batch)
    if (lang !== l) return
    Object.assign(dict, got)
    const keep = load(l); Object.assign(keep, got); save(l, keep)
    sweep(document.body)
    listeners.forEach(f => f())
  } catch { /* stays in Hebrew/English for now */ }
  if (pending.size) timer = window.setTimeout(flush, 600)
}

function textNode(n: Text) {
  const v = n.nodeValue ?? ''
  const seen = shown.get(n)
  if (seen && v === seen.out) {
    // already ours; retranslate if the dictionary has learned it since
    if (!HEB.test(seen.out)) return
  }
  const src = seen && v === seen.out ? seen.src : v
  if (!HEB.test(src)) return
  const out = tr(src)
  shown.set(n, { src, out })
  if (out !== v) n.nodeValue = out
}

const attrSrc = new WeakMap<Element, Record<string, { src: string; out: string }>>()
function attrs(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (!v) continue
    const rec = attrSrc.get(el) ?? {}
    const seen = rec[a]
    const src = seen && v === seen.out ? seen.src : v
    if (!HEB.test(src)) continue
    const out = tr(src)
    rec[a] = { src, out }
    attrSrc.set(el, rec)
    if (out !== v) el.setAttribute(a, out)
  }
}

const skip = (el: Element | null) => !!el?.closest('script,style,textarea,[contenteditable],[data-no-tr]')
/** A text box: what is typed in it stays as typed, but its label and placeholder are the interface's. */
const box = (el: Element) => el.tagName === 'TEXTAREA' && !el.parentElement?.closest('script,style,textarea,[contenteditable],[data-no-tr]')

function sweep(root: Node) {
  if (root.nodeType === 3) { if (!skip(root.parentElement)) textNode(root as Text); return }
  if (root.nodeType === 1 && box(root as Element)) { attrs(root as Element); return }
  if (root.nodeType !== 1 || skip(root as Element)) return
  attrs(root as Element)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let n: Node | null = w.nextNode()
  while (n) {
    if (n.nodeType === 1) { if (skip(n as Element)) { if (box(n as Element)) attrs(n as Element); n = w.nextSibling() ?? nextOut(w); continue } attrs(n as Element) }
    else textNode(n as Text)
    n = w.nextNode()
  }
}
function nextOut(w: TreeWalker): Node | null {
  while (w.parentNode()) { const s = w.nextSibling(); if (s) return s }
  return null
}

/** Put the original Hebrew back before switching to another language. */
function restore(root: Node) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let n: Node | null = w.currentNode
  while (n) {
    if (n.nodeType === 3) { const seen = shown.get(n); if (seen && n.nodeValue === seen.out) n.nodeValue = seen.src; shown.delete(n) }
    else {
      const rec = attrSrc.get(n as Element)
      if (rec) { for (const [a, x] of Object.entries(rec)) if ((n as Element).getAttribute(a) === x.out) (n as Element).setAttribute(a, x.src); attrSrc.delete(n as Element) }
    }
    n = w.nextNode()
  }
}

let title = ''
/** Switch language: direction, document language, and the text on screen. */
export async function setLanguage(l: Lang) {
  if (l === lang && (l === 'he' || observer)) return
  observer?.disconnect(); observer = null
  if (lang !== 'he') restore(document.body)
  title ||= document.title
  document.title = title
  lang = l
  const html = document.documentElement
  html.lang = l
  html.dir = isRtl(l) ? 'rtl' : 'ltr'
  pending.clear()
  if (l === 'he') { dict = {}; listeners.forEach(f => f()); return }
  // the English dictionary comes only for someone who switches language
  const b = (base ??= { ...names(), ...(await import('./en')).EN })
  if (lang !== l) return
  ai = await canAsk().catch(() => false)
  if (lang !== l) return
  // English is built in; other languages start from English and are completed by Claude
  dict = l === 'en' ? { ...b, ...load('en') } : ai ? { ...load(l) } : { ...b }
  if (l !== 'en' && ai) for (const [k, v] of Object.entries(b)) if (dict[k] === undefined && /^[\x20-\x7E·°₪–—’']*$/.test(v) && !/[a-z]{3}/i.test(v)) dict[k] = v
  sweep(document.body)
  document.title = tr(document.title)
  observer = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') { if (!skip(m.target.parentElement)) textNode(m.target as Text) }
      else if (m.type === 'attributes') { if (!skip(m.target as Element) || box(m.target as Element)) attrs(m.target as Element) }
      else m.addedNodes.forEach(sweep)
    }
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  listeners.forEach(f => f())
}
