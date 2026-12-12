import type { Wine, WineType } from './types'
import { WINERIES, windowFor, shopUrl, listedPrice, SHOP_NAMES, SHOPS_AT, SHOP_KEYS, type CatalogWine, type Winery } from '../data/catalog'
import type { Recognized } from './ai'
import { profileFor, windowFrom } from './sommelier/profile'
import { resize } from './bottle'

export const TYPE_DEFAULTS: Record<WineType, Partial<Wine>> = {
  red: { serveTemp: 16, decant: 30, body: 4, tannin: 4, acidity: 3, sweetness: 1, oak: 3, capsule: '#6b1426', glass: '#1d2a1e', shape: 'bordeaux', pairings: ['beef', 'lamb', 'cheese'], label: '#f1ebdf' },
  white: { serveTemp: 10, decant: 0, body: 3, tannin: 1, acidity: 4, sweetness: 1, oak: 2, capsule: '#d8c79a', glass: '#d9d2c0', shape: 'burgundy', pairings: ['fish', 'poultry'], label: '#fbf8f1' },
  rose: { serveTemp: 9, decant: 0, body: 2, tannin: 1, acidity: 4, sweetness: 1, oak: 1, capsule: '#f0d7d0', glass: '#e9b3a6', shape: 'flute', pairings: ['aperitif', 'fish', 'veg'], label: '#fbf8f4' },
  sparkling: { serveTemp: 7, decant: 0, body: 3, tannin: 1, acidity: 5, sweetness: 1, oak: 1, capsule: '#c9a24a', glass: '#1d2a1e', shape: 'champagne', pairings: ['aperitif', 'seafood'], label: '#f4efe3' },
  dessert: { serveTemp: 10, decant: 0, body: 5, tannin: 1, acidity: 4, sweetness: 5, oak: 2, capsule: '#b8862b', glass: '#4a2a12', shape: 'flute', pairings: ['dessert', 'cheese'], label: '#f6efda' },
}
export const NOTES: Record<WineType, string> = {
  red: 'פירות יער כהים, תבלינים ונגיעת עץ. טאנינים מעוגלים וסיומת בינונית-ארוכה.',
  white: 'הדרים, אגס ופרחים לבנים. רענן, עם חמיצות נקייה.',
  rose: 'תות, אפרסק ושמץ מלח. יבש וקליל.',
  sparkling: 'בריוש, תפוח ירוק ולימון. בועה עדינה וסיומת מלוחה.',
  dessert: 'משמש, דבש ותפוז מסוכר. מתיקות עמוקה עם חמיצות מאזנת.',
}
const CAPSULES = ['#6b1426', '#1a1a1a', '#3a0e12', '#8c1b1b', '#1c1c2c', '#5b0f19']

export interface Base { name: string; nameEn: string; wineryEn: string; winery: string; region: string; country: string; varietal: string; type: WineType; price: number }

/** A full wine card from the few facts we know; `extra` (e.g. from recognition) wins where it has a value. */
export function composeWine(base: Base, vintage: number, extra: Partial<Wine> = {}, notes = ''): Wine {
  const d = TYPE_DEFAULTS[base.type]
  const seed = [...base.name].reduce((a, c) => a + c.charCodeAt(0), 0)
  const clean = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined && v !== '' && v !== null && !(Array.isArray(v) && !v.length)))
  // Alex knows the grapes: structure, serving, food and ageing come from them when he recognises one
  const p = profileFor(`${base.varietal} ${base.varietal ? '' : base.name + ' ' + base.nameEn}`, base.type)
  const known = p ? { body: p.body, tannin: p.tannin, acidity: p.acidity, oak: p.oak, sweetness: p.sweetness, serveTemp: p.serveTemp, decant: p.decant, pairings: p.pairings, ...(p.notes ? { notes: p.notes } : {}), ...windowFrom(p, vintage, base.price) } : null
  const w = {
    ...d, ...base, ...windowFor(base.type, vintage, base.price),
    abv: base.type === 'dessert' ? 13 : base.type === 'sparkling' ? 12.5 : base.type === 'red' ? 14 : 13,
    notes: NOTES[base.type],
    ...known,
    capsule: base.type === 'red' ? CAPSULES[seed % CAPSULES.length] : d.capsule!,
    ...clean,
    ...(notes ? { notes } : {}),
    id: 'c-' + base.name + '-' + vintage + (clean.size && clean.size !== 750 ? '-' + clean.size : ''), vintage, custom: true,
  } as Wine
  // the window above is for a 750; the bottle's size moves it
  return w.size && w.size !== 750 ? resize({ ...w, size: 750 }, w.size) : w
}

const previews = new Map<string, Wine>()
/** A stable preview card for a catalogue wine (so its rendered bottle is cached). */
export function catalogWine(winery: Winery, x: CatalogWine, vintage: number): Wine {
  const k = winery.name + '|' + x.name + '|' + vintage + '|' + (x.size ?? '')
  let w = previews.get(k)
  if (!w) {
    w = composeWine({ name: x.name, nameEn: x.en, wineryEn: winery.en, winery: winery.name, region: x.region ?? winery.region, country: x.country ?? winery.country, varietal: x.varietal, type: x.type, price: x.price ?? 0 },
      vintage, { ...(x.kosher ? { kosher: true } : {}), ...(x.mevushal ? { kashrut: 'mevushal' as const } : {}), ...(x.size ? { size: x.size as Wine['size'] } : {}), ...(x.sweetness ? { sweetness: Math.max(x.sweetness, x.type === 'dessert' ? 5 : 1) } : {}), ...(shelf(x) ? { market: shelf(x)! } : {}) })
    previews.set(k, w)
  }
  return w
}

/**
 * A catalogue wine as the add list makes it when you tap it: the store's shelf (price and link),
 * kashrut and bottle size as the store lists them, and the vintage you have.
 */
export function listWine(winery: Winery, x: CatalogWine, vintage: number): Wine {
  const shop = shelf(x)
  return composeWine({ name: x.name, nameEn: x.en, wineryEn: winery.en, winery: winery.name, region: x.region ?? winery.region, country: x.country ?? winery.country, varietal: x.varietal, type: x.type, price: x.price || 0 },
    vintage, {
      ...(shop ? { market: shop } : {}),
      ...(x.mevushal ? { kashrut: 'mevushal' as const, kosher: true } : x.kosher ? { kashrut: 'kosher' as const, kosher: true } : {}),
      ...(x.size && x.size !== 750 ? { size: x.size as Wine['size'] } : {}),
      ...(x.sweetness ? { sweetness: x.sweetness } : {}),
    })
}

/** The cheapest store shelf a catalogue wine is on. */
/**
 * A wine taken from a store's shelf keeps that store's link. When the catalogue's prices are
 * refreshed, the wine follows: today's price, and the date it was checked. A price the owner
 * typed (different from the store's) stays.
 */
export function followShelf<W extends Pick<Wine, 'price' | 'market'>>(w: W): W {
  const m = w.market
  const now = m && !m.estimate ? listedPrice(m.url) : undefined
  if (!m || !now || SHOPS_AT < m.at || (now === m.price && m.at === SHOPS_AT)) return w
  return { ...w, market: { ...m, price: now, at: SHOPS_AT }, ...(w.price === m.price ? { price: now } : {}) }
}

export function shelf(x: CatalogWine): NonNullable<Wine['market']> | null {
  const l = SHOP_KEYS.filter(s => x.shops?.[s]).map(s => ({ s, id: x.shops![s]![0], p: x.shops![s]![1] })).sort((a, b) => a.p - b.p)[0]
  return l ? { price: l.p, store: SHOP_NAMES[l.s], url: shopUrl(l.s, l.id), at: SHOPS_AT, estimate: false } : null
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Find the recognised wine in the catalogue, if it's there. */
export function matchCatalog(r: Recognized['wine']): { winery: Winery; wine: CatalogWine } | null {
  const we = norm(r.wineryEn ?? ''), wh = norm(r.winery ?? '')
  const winery = WINERIES.find(w => (we && w.en && (norm(w.en).includes(we) || we.includes(norm(w.en)))) || (wh && (norm(w.name).includes(wh) || wh.includes(norm(w.name)))))
  if (!winery) return null
  const ne = norm(r.nameEn ?? ''), nh = norm(r.name)
  const wine = winery.wines.find(x => (ne && x.en && (norm(x.en).includes(ne) || ne.includes(norm(x.en)))) || (nh && (norm(x.name).includes(nh) || nh.includes(norm(x.name)))))
  return wine ? { winery, wine } : null
}

/** A wine card straight from a recognition result. */
export function wineFromRecognition(rec: Recognized, photo: string | null, cutout: string | null, label: string | null = null): Wine {
  const r = rec.wine
  const m = matchCatalog(r)
  const base: Base = {
    name: m?.wine.name ?? r.name, nameEn: m?.wine.en ?? r.nameEn ?? '', wineryEn: m?.winery.en ?? r.wineryEn ?? '', winery: m?.winery.name ?? r.winery ?? 'יקב',
    region: r.region || m?.winery.region || '', country: r.country || m?.winery.country || '', varietal: r.varietal || m?.wine.varietal || '', type: r.type, price: r.price || m?.wine.price || 0,
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { name, nameEn, winery, wineryEn, region, country, varietal, price, vintage, type, ...rest } = r
  void [name, nameEn, winery, wineryEn, region, country, varietal, price, type]
  const w = composeWine(base, vintage ?? 2020, rest)
  // the scanned label goes on the bottle; without a label crop, the cut-out photo (or the raw photo) stands in
  return { ...w, id: 'c-' + Math.random().toString(36).slice(2, 9),
    ...(label ? { photo: label } : { photo: cutout ? undefined : photo ?? undefined, cutout: cutout ?? undefined }) }
}
