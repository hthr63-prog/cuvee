/**
 * A bottle to give: by who it is for, the budget and the kind of wine, from what the three
 * stores have on their shelves today. A few choices from different wineries, each with a line
 * on why it suits, and the cheapest store.
 */
import type { Wine, WineType } from './types'
import { ALL_WINES, SHOP_KEYS, SHOP_NAMES, shopUrl, type CatalogWine, type Winery } from '../data/catalog'
import { listWine } from './compose'
import { YEAR } from './logic'
import type { Offer } from './shop'

export type GiftWho = 'expert' | 'lover' | 'hosts'
export type GiftKind = WineType | 'any'
export interface GiftAsk { lo: number; hi: number; who: GiftWho; kind: GiftKind; kosher: boolean }
export interface GiftPick { wine: Wine; offer: Offer; offers: number; why: string }

export const BUDGETS: { label: string; lo: number; hi: number }[] = [
  { label: 'עד ₪100', lo: 0, hi: 100 },
  { label: '₪100–200', lo: 100, hi: 200 },
  { label: '₪200–350', lo: 200, hi: 350 },
  { label: '₪350 ומעלה', lo: 350, hi: 1500 },
]

export const cheapest = (x: CatalogWine): { o: Offer; n: number } | null => {
  const all = SHOP_KEYS.filter(s => x.shops?.[s]).map(s => ({ store: SHOP_NAMES[s], price: x.shops![s]![1], url: shopUrl(s, x.shops![s]![0]) })).sort((a, b) => a.price - b.price)
  return all.length ? { o: all[0], n: all.length } : null
}

// the top of a winery's range, per kind of wine
let TOP: Map<string, number> | null = null
const COUNT = new Map<string, number>()
// fortified and spirits are not what someone means by a bottle of wine as a present
const NOT = /אמונטיאדו|אולורוסו|פינו פרדו|שרי|sherry|amontillado|oloroso|פורט|\bport\b|porto|מדיירה|madeira/i
const topOf = (w: Winery, t: WineType) => {
  if (!TOP) {
    TOP = new Map()
    for (const e of ALL_WINES) {
      const p = cheapest(e.x)?.o.price ?? 0
      const k = e.w.name + '|' + e.x.type
      if (p > (TOP.get(k) ?? 0)) TOP.set(k, p)
      COUNT.set(k, (COUNT.get(k) ?? 0) + 1)
    }
  }
  // a winery with one or two wines of a kind has no range to be the top of
  return (COUNT.get(w.name + '|' + t) ?? 0) >= 3 ? TOP.get(w.name + '|' + t) ?? 0 : Infinity
}

const OLD_WORLD = /צרפת|איטליה|ספרד|פורטוגל|גרמניה/
// "MAISON TARDIEU LAURENT" reads better as "Maison Tardieu Laurent"
const nice = (n: string) => (/[a-z]/.test(n) || !/[A-Z]{3}/.test(n) ? n : n.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))
function why(w0: Winery, x: CatalogWine, price: number, a: GiftAsk): string {
  // a winery known by a Latin name would break the Hebrew line in two: "the winery" reads cleaner
  const w = { ...w0, name: /[A-Za-z]/.test(w0.name) ? 'היקב' : nice(w0.name) }
  const country = x.country ?? w.country
  const top = price >= topOf(w0, x.type) * 0.8
  const where = country === 'ישראל' ? (x.region ?? w.region) : country
  const v = /[,/]/.test(x.varietal) ? 'בלנד' : x.varietal
  const parts: string[] = []
  if (x.type === 'sparkling') parts.push(a.who === 'expert' && /שמפני|שמפיין|champagne/i.test(x.name + x.en + x.varietal) ? 'שמפניה אמיתית, תמיד מרשים' : 'בועות: חגיגי בלי להתאמץ')
  else if (a.who === 'expert') parts.push(top ? `מהסדרה העליונה של ${w.name}` : OLD_WORLD.test(country) ? `קלאסיקה מ${country}` : `${v} של יקב רציני`)
  else if (a.who === 'hosts') parts.push(x.type === 'white' || x.type === 'rose' ? 'קליל, נפתח כבר הערב עם האוכל' : 'מתאים לרוב המנות, ונעים לכולם')
  else parts.push(top ? `הבקבוק הטוב של ${w.name}` : `${v}, טעים ובטוח`)
  if (where && !parts[0].includes(where)) parts.push(where)
  if (x.kosher || x.mevushal) parts.push('כשר')
  return parts.join(' · ')
}

/** All that fit, best first. */
export function giftPicks(a: GiftAsk): GiftPick[] {
  const span = Math.max(1, a.hi - a.lo)
  // the upper part of the budget looks like a present, without going over it
  const target = a.hi >= 1000 ? a.lo + 170 : a.lo + span * 0.72
  const kinds: WineType[] = a.kind === 'any' ? ['red', 'white', 'sparkling', 'rose'] : [a.kind]
  const scored: { w: Winery; x: CatalogWine; o: Offer; n: number; s: number }[] = []
  for (const { w, x } of ALL_WINES) {
    if (!kinds.includes(x.type)) continue
    if (x.size && x.size !== 750) continue
    if (NOT.test(x.name + ' ' + x.en + ' ' + x.varietal)) continue
    if (a.kosher && !x.kosher && !x.mevushal) continue
    const c = cheapest(x)
    if (!c || c.o.price < a.lo || c.o.price > a.hi) continue
    let s = 1 - Math.abs(c.o.price - target) / span
    s += Math.min(c.n - 1, 2) * 0.12 // easy to find in more than one store
    const top = c.o.price >= topOf(w, x.type) * 0.8
    if (a.who === 'expert') { s += top ? 0.35 : 0; s += OLD_WORLD.test(x.country ?? w.country) ? 0.15 : 0; s += x.type === 'red' ? 0.1 : 0 }
    if (a.who === 'lover') { s += top ? 0.15 : 0; s += x.type === 'red' ? 0.1 : 0 }
    if (a.who === 'hosts') { s += x.type === 'sparkling' ? 0.3 : x.type === 'red' ? 0.1 : 0.05; s -= c.o.price > 300 ? 0.2 : 0 }
    scored.push({ w, x, o: c.o, n: c.n, s })
  }
  scored.sort((p, q) => q.s - p.s || p.o.price - q.o.price)
  // one bottle per winery
  const seen = new Set<string>()
  let one = scored.filter(e => !seen.has(e.w.name) && !!seen.add(e.w.name))
  // any kind: not four of the same, so the first few show a real choice
  if (a.kind === 'any') {
    const head: typeof one = [], rest: typeof one = [], n = new Map<WineType, number>()
    for (const e of one) { const k = n.get(e.x.type) ?? 0; if (head.length < 6 && k < 2) { head.push(e); n.set(e.x.type, k + 1) } else rest.push(e) }
    one = [...head, ...rest]
  }
  return one
    .map(e => ({ wine: listWine(e.w, e.x, e.x.vintage ?? (e.x.type === 'red' ? YEAR - 3 : YEAR - 1)), offer: e.o, offers: e.n, why: why(e.w, e.x, e.o.price, a) }))
}
