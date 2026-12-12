/** Looking wines up in the catalogue: the add list's search, and finding a scanned label. */
import type { BottleSize } from './types'
import { SIZE_SHORT } from './bottle'
import { ALL_WINES, WINERIES, type CatalogWine, type Winery } from '../data/catalog'
import { norm } from './sommelier/text'
import type { Recognized } from './ai'

// search text for every catalogue wine, built once
let INDEX: { w: Winery; x: CatalogWine; text: string; name: string }[] | null = null
const index = () => INDEX ??= ALL_WINES.map(({ w, x }) => ({ w, x, name: norm(x.name), text: norm([x.name, x.en, w.name, w.en, x.varietal, x.region ?? w.region, x.country ?? w.country, x.kosher ? 'כשר' : '', x.mevushal ? 'מבושל' : '', x.size ? SIZE_SHORT[x.size as BottleSize] + ' ' + x.size : ''].join(' ')) }))
// a Hebrew prefix letter (ו ה ב ל מ ש כ) may stick to a word
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// and the query may carry one too: "מרקנאטי" is "from Recanati"
export const tokenRe = (t: string) => new RegExp(`(^|\\s)[והבלמשכ]?(?:${esc(t)}${/^[והבלמשכ]/.test(t) && t.length > 3 ? '|' + esc(t.slice(1)) : ''})`)
export function searchCatalog(q: string) {
  const toks = norm(q).split(/\s+/).filter(Boolean)
  if (!toks.length) return []
  const res = toks.map(tokenRe)
  return index().filter(e => res.every(r => r.test(e.text))).map(e => {
    let s = 0
    if (e.name.startsWith(toks[0])) s += 4
    if (res.every(r => r.test(e.name))) s += 3
    if (e.x.shops) s += 1
    return { ...e, s }
  }).sort((a, b) => b.s - a.s || a.x.name.length - b.x.name.length)
}
/**
 * The wine on a scanned label, in the catalogue: the same winery, then the closest name
 * (exact, then the English name, then one inside the other), the same kind of wine first.
 * Nothing close enough: null, and the scan keeps its own label.
 */
export function findInCatalog(r: Recognized['wine']): { winery: Winery; wine: CatalogWine } | null {
  const n = (v?: string) => norm(v ?? '')
  const close = (a: string, b: string) => !!a && !!b && (a === b || a.includes(b) || b.includes(a))
  const wh = n(r.winery), we = n(r.wineryEn), nh = n(r.name), ne = n(r.nameEn)
  const wineries = WINERIES.filter(w => close(n(w.name), wh) || close(n(w.en), we))
  const score = (x: CatalogWine) => {
    const xh = n(x.name), xe = n(x.en)
    let v = xh === nh || (ne && xe === ne) ? 10 : close(xh, nh) || (ne && close(xe, ne)) ? 5 : 0
    if (!v) {
      // most words of the label's name are in the wine's name
      const words = nh.split(' ').filter(t => t.length > 1)
      const hit = words.filter(t => tokenRe(t).test(xh)).length
      v = words.length && hit / words.length >= 0.75 ? 3 : 0
    }
    if (!v) return 0
    if (x.type === r.type) v += 2
    if (r.size && x.size === r.size) v += 1
    if (x.shops) v += 0.5
    return v
  }
  let best: { winery: Winery; wine: CatalogWine; v: number } | null = null
  for (const w of wineries) for (const x of w.wines) { const v = score(x); if (v && (!best || v > best.v)) best = { winery: w, wine: x, v } }
  if (best) return best
  // the winery has another name in the catalogue: look the name up as if typed in the list
  for (const q of [[r.winery, r.name], [r.wineryEn, r.nameEn]].map(a => a.filter(Boolean).join(' ')).filter(q => q.trim().length > 3)) {
    const hit = searchCatalog(q).find(h => h.x.type === r.type) ?? null
    if (hit && (wh || we)) return { winery: hit.w, wine: hit.x }
  }
  return null
}
