/**
 * The shopping list: wines put on by hand, Alex's "buy again" for a loved wine that ran out,
 * the cheapest store for each, and the price drops since a wine went on the list.
 */
import type { Saved, Tasting, Wine, Wish, OpenBottle } from './types'
import { daysLeft } from './later'
import { ALL_WINES, SHOP_KEYS, SHOP_NAMES, SHOPS_AT, shopUrl, type CatalogWine, type Winery } from '../data/catalog'
import { findInCatalog } from './catalogSearch'
import { followShelf } from './compose'
import { YEAR, status } from './logic'

/** A link that came with data (a shared fridge, a backup file) opens only if it is a plain web
 *  address: a "javascript:" or "data:" link planted by someone else never runs. */
export const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined)

export interface Offer { store: string; price: number; url: string }

let BY_URL: Map<string, { w: Winery; x: CatalogWine }> | null = null
/** The catalogue wine a card stands for: by its store link, or by its name and winery. */
export function catalogOf(w: Pick<Wine, 'name' | 'nameEn' | 'winery' | 'wineryEn' | 'type' | 'size' | 'market'>): { w: Winery; x: CatalogWine } | null {
  if (!BY_URL) {
    BY_URL = new Map()
    for (const e of ALL_WINES) for (const s of SHOP_KEYS) { const l = e.x.shops?.[s]; if (l) BY_URL.set(shopUrl(s, l[0]), e) }
  }
  const hit = w.market?.url ? BY_URL.get(w.market.url) : undefined
  if (hit) return hit
  const m = findInCatalog({ name: w.name, nameEn: w.nameEn, winery: w.winery, wineryEn: w.wineryEn, type: w.type, size: w.size })
  return m ? { w: m.winery, x: m.wine } : null
}

/** Today's shelves for a wine, cheapest first. */
export function offers(w: Wine): Offer[] {
  const c = catalogOf(w)
  const out: Offer[] = c ? SHOP_KEYS.filter(s => c.x.shops?.[s]).map(s => ({ store: SHOP_NAMES[s], price: c.x.shops![s]![1], url: shopUrl(s, c.x.shops![s]![0]) })) : []
  if (!out.length) {
    const m = followShelf(w).market
    if (m?.url && !m.estimate) out.push({ store: m.store, price: m.price, url: m.url })
  }
  return out.sort((a, b) => a.price - b.price)
}

/** What a wine costs today: the cheapest store, or its own price. */
export const priceNow = (w: Wine) => offers(w)[0]?.price ?? w.price

/** A wine card fit to keep on the list (no photos: the list travels with the account). */
export const listCard = (w: Wine): Wine => ({ ...w, photo: undefined, cutout: undefined, labelSpec: undefined })

export function wish(w: Wine, from: Wish['from'] = 'me'): Wish {
  return { id: w.id, wine: listCard(w), at: Date.now(), price: priceNow(w), from }
}

/** Same wine, whatever card it came in on (another vintage counts as the same). */
export const sameWine = (a: Pick<Wine, 'name' | 'winery'>, b: Pick<Wine, 'name' | 'winery'>) =>
  a.name.trim() === b.name.trim() && a.winery.trim() === b.winery.trim()

export interface Drop { item: Wish; now: number; was: number; offer?: Offer }
/** Wines on the list that cost less now than when they went on it. */
export function drops(list: Wish[]): Drop[] {
  return list.map(item => {
    const o = offers(item.wine)[0]
    const now = o?.price ?? item.wine.price
    return { item, now, was: item.price, offer: o }
  }).filter(d => d.was > 0 && d.now > 0 && d.was - d.now >= Math.max(3, d.was * 0.03))
}

export interface Again { wine: Wine; score: number; offer?: Offer }
/**
 * Loved wines that ran out: rated 88 or more, no bottle of them left in any fridge,
 * not on the list and not turned down.
 */
export function buyAgain(s: Pick<Saved, 'fridges' | 'journal' | 'wish' | 'seen'>, wine: (id: string) => Wine | undefined): Again[] {
  const best = new Map<string, Tasting>()
  for (const t of s.journal) if (t.score >= 88 && (!best.has(t.wineId) || best.get(t.wineId)!.score < t.score)) best.set(t.wineId, t)
  const have = s.fridges.flatMap(f => f.bottles.map(b => wine(b.wineId))).filter((w): w is Wine => !!w)
  const out: Again[] = []
  for (const [id, t] of best) {
    const w = wine(id)
    if (!w || s.seen?.['again:' + id]) continue
    if (have.some(h => h.id === id || sameWine(h, w))) continue
    if (s.wish?.some(x => x.id === id || sameWine(x.wine, w))) continue
    // a wine never bottled here (tasted at a friend's) counts too: it was loved
    out.push({ wine: w, score: t.score, offer: offers(w)[0] })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 6)
}

/** The cellar's alerts: bottles to open, wines that got cheaper, loved wines that ran out. */
export interface Alerts { peak: number; soon: number; past: number; drops: Drop[]; again: Again[]; today: Wine[]; open?: OpenBottle[] }
export function alerts(s: Pick<Saved, 'fridges' | 'journal' | 'wish' | 'seen' | 'opened'>, wine: (id: string) => Wine | undefined): Alerts {
  const all = s.fridges.flatMap(f => f.bottles.map(b => wine(b.wineId))).filter((w): w is Wine => !!w)
  return {
    peak: all.filter(w => w.peakFrom === YEAR).length,
    soon: all.filter(w => status(w) === 'soon').length,
    past: all.filter(w => status(w) === 'past').length,
    drops: drops(s.wish ?? []).filter(d => !s.seen?.[`drop:${d.item.id}:${d.now}`]),
    again: buyAgain(s, wine),
    // bottles the owner set a day for, and the day is today
    // opened bottles on their last day, or tomorrow's
    open: (s.opened ?? []).filter(o => { const d = daysLeft(o); return d >= 0 && d <= 1 }),
    today: s.fridges.flatMap(f => f.bottles.filter(b => b.on === localDay()).map(b => wine(b.wineId))).filter((w): w is Wine => !!w),
  }
}

/** Today, as the owner's calendar has it (YYYY-MM-DD, local time). */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** One line for the alert that greets the owner. */
export function alertLine(a: Alerts): string | null {
  const parts: string[] = []
  if (a.open?.length) parts.push(a.open.length === 1 ? `${daysLeft(a.open[0]) === 0 ? 'היום' : 'מחר'} היום האחרון של הבקבוק הפתוח של ${a.open[0].wine}` : `${a.open.length} בקבוקים פתוחים צריך לסיים בקרוב`)
  if (a.today?.length) parts.push(a.today.length === 1 ? `היום סימנת לפתוח את ${a.today[0].name}` : `היום סימנת לפתוח ${a.today.length} בקבוקים`)
  const n = (k: number, one: string, many: string) => (k === 1 ? one : `${k} ${many}`)
  if (a.peak) parts.push(`${n(a.peak, 'בקבוק אחד', 'בקבוקים')} ${a.peak === 1 ? 'מגיע' : 'מגיעים'} לשיא השנה`)
  if (a.soon + a.past) parts.push(`${n(a.soon + a.past, 'בקבוק אחד', 'בקבוקים')} כדאי לפתוח בקרוב`)
  if (a.drops.length) parts.push(a.drops.length === 1 ? `${a.drops[0].item.wine.name} ירד במחיר` : `${a.drops.length} יינות ברשימה ירדו במחיר`)
  if (a.again.length) parts.push(a.again.length === 1 ? `${a.again[0].wine.name} נגמר. לקנות שוב?` : `${a.again.length} יינות שאהבת נגמרו`)
  return parts.length ? parts.join(' · ') : null
}

export { SHOPS_AT }
