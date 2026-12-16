/**
 * A restaurant's wine list: what is on it (typed, pasted, or read from a photo by Claude),
 * which wines Alex knows, how much each costs here against the store's shelf, and which
 * suit the owner's taste.
 */
import type { Prefs, Wine, WineType } from './types'
import { plan } from './importer'
import { ALL_WINES, type CatalogWine, type Winery } from '../data/catalog'
import { listWine } from './compose'
import { norm } from './sommelier/text'
import { tasteFit } from './sommelier/engine'
import { YEAR } from './logic'
import type { ListedWine } from './ai'

export interface MenuItem { name: string; winery: string; vintage: number | null; type?: WineType; bottle: number | null; glass: number | null }
export interface Judged { item: MenuItem; wine: Wine; known: boolean; store: number | null; shelf: boolean; times: number | null; fit: number }

const SECTION: [RegExp, WineType][] = [[/אדומ|red|rouge|rosso|tinto/i, 'red'], [/רוזה|rosé|rose\b|rosado/i, 'rose'], [/מבעבע|בועות|שמפני|sparkling|bubbles|champagne/i, 'sparkling'], [/קינוח|מתוק|dessert|sweet/i, 'dessert'], [/לבנ|white|blanc|bianco/i, 'white']]

/**
 * One wine per line, as a list is usually written: "ירדן קברנה סוביניון 2019 ... 290",
 * "Chablis, Domaine X 2021  65 / 320". Two prices: the small one is a glass. A line with no
 * price that names a colour ("יינות אדומים") is a section title, and the wines under it take it.
 */
export function parseMenu(text: string): MenuItem[] {
  const out: MenuItem[] = []
  let section: WineType | undefined
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[•·|]+|\.{2,}|_{2,}|…+/g, ' ').replace(/\s+/g, ' ').trim()
    if (!line || !/[A-Za-zא-ת]{2}/.test(line)) continue
    const years = [...line.matchAll(/\b(19[5-9]\d|20[0-4]\d)\b/g)].map(m => +m[1]).filter(y => y <= YEAR + 1)
    // "019" is a year the camera half read, never a price
    let rest = line.replace(/\b0\d{2}\b/g, ' ')
    for (const y of years) rest = rest.replace(String(y), ' ')
    const prices = [...rest.matchAll(/(?:₪\s*)?(\d{2,5}(?:\.\d{1,2})?)\s*(?:₪|ש"ח|ש״ח|nis)?/gi)].map(m => +m[1]).filter(p => p >= 15 && p <= 20000)
    const name = rest.replace(/(?:₪\s*)?\d{2,5}(?:\.\d{1,2})?\s*(?:₪|ש"ח|ש״ח|nis)?/gi, ' ').replace(/[/\\\-–—.:,]+\s*$/, '').replace(/^\s*[/\\\-–—.:,]+/, '').replace(/\s+/g, ' ').trim()
    if (!prices.length) {
      const sec = SECTION.find(([re]) => re.test(line))
      if (sec && line.length < 40) { section = sec[1]; continue }
      if (!years.length) continue
    }
    if (!/[A-Za-zא-ת]{2}/.test(name)) continue
    const sorted = [...prices].sort((a, b) => a - b)
    const bottle = sorted.length ? sorted[sorted.length - 1] : null
    const glass = sorted.length > 1 && sorted[0] < bottle! * 0.5 ? sorted[0] : null
    out.push({ name: name.slice(0, 100), winery: '', vintage: years[0] ?? null, type: SECTION.find(([re]) => re.test(name))?.[1] ?? section, bottle, glass })
  }
  return out.slice(0, 80)
}

export const fromPhoto = (xs: ListedWine[]): MenuItem[] => xs.map(x => ({ ...x }))

/* ── a name the camera half read ─────────────────────────────────── */

function edits(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let low = i
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]) }
    if (low > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}
let WORDS: { w: Winery; x: CatalogWine; he: string[]; en: string[]; all: string[] }[] | null = null
let COMMON: Set<string> | null = null
const split = (t: string) => norm(t).split(' ').filter(x => x.length > 1)
const words = () => {
  if (WORDS) return WORDS
  WORDS = ALL_WINES.map(({ w, x }) => { const he = split(x.name), en = split(x.en ?? ''); return { w, x, he, en, all: [...he, ...en, ...split(w.name + ' ' + (w.en ?? ''))] } })
  // words that many wineries use (grapes, colours, "reserve") say little about which wine it is
  const by = new Map<string, Set<string>>()
  for (const e of WORDS) for (const t of e.all) (by.get(t) ?? by.set(t, new Set()).get(t)!).add(e.w.name)
  COMMON = new Set([...by].filter(([, n]) => n.size > 5).map(([t]) => t))
  return WORDS
}
const near = (q: string, t: string) => q === t || (q.length >= 4 && edits(q, t, q.length >= 7 ? 2 : 1) <= (q.length >= 7 ? 2 : 1))

/**
 * "ירדן קבדנה סוביניון", "רקנאטי Tom קריניאן": nearly all the words, each at most a letter or
 * two off, are a catalogue wine's name and winery; at least two are in its name, and one of
 * them is not a word every other wine has (a grape alone is not a wine).
 */
export function guessWine(name: string, type?: WineType): { w: Winery; x: CatalogWine } | null {
  const he = /[א-ת]/.test(name)
  const q = split(name).filter(t => !/\d/.test(t) && !(he && /^[a-z]{1,3}$/.test(t)))
  if (q.length < 2) return null
  const ws = words()
  // query words that are, give or take a letter, words many wineries share
  const usual = new Set(q.filter(t => [...COMMON!].some(c => near(t, c))))
  let best: { w: Winery; x: CatalogWine; v: number } | null = null
  for (const e of ws) {
    if (type && e.x.type !== type) continue
    const hits = q.filter(t => e.all.some(a => near(t, a)))
    if (hits.length / q.length < 0.75) continue
    // something that names this wine, not only its grape or colour
    if (!hits.some(t => !usual.has(t))) continue
    const cover = (ns: string[]) => ns.length ? ns.filter(a => q.some(t => near(t, a))).length : 0
    const inName = Math.max(cover(e.he), cover(e.en))
    if (inName < Math.min(2, Math.max(e.he.length, e.en.length))) continue
    const v = hits.length / q.length + Math.max(e.he.length ? cover(e.he) / e.he.length : 0, e.en.length ? cover(e.en) / e.en.length : 0) + (e.x.shops ? 0.05 : 0)
    if (!best || v > best.v) best = { w: e.w, x: e.x, v }
  }
  return best
}

/** Each wine on the list: known or not, the store's price, how many times that the restaurant asks, and the fit. */
export function judge(items: MenuItem[], prefs: Prefs = {}): Judged[] {
  return items.map(item => {
    const p = plan([{ name: item.name, winery: item.winery, vintage: item.vintage, qty: 1, price: 0, type: item.type, varietal: '' }])[0]
    if (!p.found) {
      const g = guessWine(item.name, item.type)
      if (g) { p.wine = listWine(g.w, g.x, item.vintage ?? g.x.vintage ?? (g.x.type === 'red' ? YEAR - 3 : YEAR - 1)); p.found = true }
    }
    // the store's shelf when a store has it, else the catalogue's usual price
    const shelf = p.found && p.wine.market && !p.wine.market.estimate ? p.wine.market.price : null
    const store = shelf ?? (p.found && p.wine.price ? p.wine.price : null)
    const times = store && item.bottle ? Math.round((item.bottle / store) * 10) / 10 : null
    return { item, wine: p.wine, known: p.found, store, shelf: !!shelf, times, fit: p.found || item.type ? tasteFit(p.wine, prefs) : 0 }
  })
}

/** The best fits first (and, among them, the fairer price); the fairest prices, for "worth it". */
export function picks(js: Judged[]) {
  const fits = [...js].filter(j => j.item.bottle).sort((a, b) => b.fit - a.fit || (a.times ?? 9) - (b.times ?? 9)).slice(0, 3)
  // "worth it" adds what "for you" didn't already say; on a short list it may say nothing new
  const fair = [...js].filter(j => j.times && !fits.includes(j)).sort((a, b) => a.times! - b.times!).slice(0, 3)
  return { fits, fair }
}
