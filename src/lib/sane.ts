import type { Wine } from './types'

/** A wine that came from outside (a shared fridge, a backup file, an old save) is made whole, so a
 *  broken or hostile one can't crash the app for everyone who opens the fridge. */
const STR = ['id', 'name', 'nameEn', 'winery', 'country', 'region', 'varietal', 'notes', 'capsule', 'label', 'glass', 'shape'] as const
const NUM: Record<string, number> = { vintage: 0, abv: 13, price: 0, drinkFrom: 0, peakFrom: 0, peakTo: 0, drinkTo: 0, serveTemp: 16, decant: 0, body: 3, tannin: 3, acidity: 3, sweetness: 1, oak: 2 }
const TYPES = ['red', 'white', 'rose', 'sparkling', 'dessert']
export function sane(w: Wine): Wine {
  const o = { ...(w && typeof w === 'object' ? w : {}) } as Record<string, unknown>
  for (const k of STR) if (typeof o[k] !== 'string') o[k] = ''
  for (const [k, d] of Object.entries(NUM)) if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) o[k] = d
  if (!TYPES.includes(o.type as string)) o.type = 'red'
  if (!Array.isArray(o.pairings)) o.pairings = []
  if (!o.shape) o.shape = 'bordeaux'
  for (const k of ['photo', 'cutout']) if (o[k] != null && !(typeof o[k] === 'string' && /^(data:image\/|https:)/.test(o[k] as string))) delete o[k]
  if (o.market && (typeof o.market !== 'object' || typeof (o.market as { price?: unknown }).price !== 'number')) delete o.market
  return o as unknown as Wine
}
