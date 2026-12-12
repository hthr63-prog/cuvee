import type { Pairing, Wine, WineType } from '../types'
import { BLENDS, BODY, GRAPES, TANNIN, type Grape } from './kb'
import { has, norm } from './text'

/** The grapes a varietal line names ("קברנה סוביניון, מרלו", "Bordeaux blend"), most specific first. */
export function grapesIn(text: string): Grape[] {
  const t = norm(text)
  if (!t) return []
  const found: { g: Grape; at: number }[] = []
  const add = (g: Grape | undefined, at: number) => { if (g && !found.some(x => x.g === g)) found.push({ g, at }) }
  for (const b of BLENDS) { const n = b.names.find(x => has(t, x)); if (n) b.grapes.forEach((id, i) => add(GRAPES.find(g => g.id === id), t.indexOf(norm(n)) + i / 10)) }
  // longer names first, so "קברנה פרנק" is not read as "קברנה"; then in the order they are written
  const named = GRAPES.flatMap(g => g.names.map(n => ({ g, n: norm(n) }))).sort((a, b) => b.n.length - a.n.length)
  let rest = t
  for (const { g, n } of named) {
    if (n.length < 3 || !has(rest, n)) continue
    const at = rest.indexOf(n)
    add(g, at)
    rest = rest.slice(0, at) + '#'.repeat(n.length) + rest.slice(at + n.length)
  }
  return found.sort((a, b) => a.at - b.at).map(x => x.g)
}

export interface Profile {
  body: number; tannin: number; acidity: number; oak: number; sweetness: number
  serveTemp: number; decant: number; pairings: Pairing[]; notes: string
  age: [number, number, number]
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const r = (x: number, lo = 1, hi = 5) => Math.max(lo, Math.min(hi, Math.round(x)))

/**
 * What a wine is probably like, from its grapes and style: structure,
 * serving, food and how long it keeps. Null when no grape is recognised.
 */
export function profileFor(varietal: string, type: WineType): Profile | null {
  const all = grapesIn(varietal)
  if (!all.length) return null
  const want = type === 'red' ? 'red' : type === 'white' ? 'white' : null
  const gs = want ? (all.filter(g => g.color === want).length ? all.filter(g => g.color === want) : all) : all
  const lead = gs[0]
  // the first grape leads a blend
  const wavg = (k: 'body' | 'tannin' | 'acidity' | 'oak') => gs.length === 1 ? lead[k] : (lead[k] * 2 + gs.slice(1).reduce((a, g) => a + g[k], 0)) / (gs.length + 1)
  const pairs = [...new Set(gs.flatMap(g => g.pairs))].slice(0, 4)
  const aromas = lead.aromas.split(', ').slice(0, 4)
  let p: Profile = {
    body: r(wavg('body')), tannin: r(wavg('tannin')), acidity: r(wavg('acidity')), oak: r(wavg('oak')), sweetness: lead.sweetness ?? 1,
    serveTemp: Math.round(avg(gs.map(g => g.serve))), decant: Math.round(avg(gs.map(g => g.decant)) / 5) * 5,
    pairings: pairs, notes: '', age: [0, 1, 2].map(i => Math.round(avg(gs.map(g => g.age[i])))) as [number, number, number],
  }
  if (type === 'rose') p = { ...p, body: Math.min(p.body, 2), tannin: 1, acidity: Math.max(p.acidity, 4), oak: 1, sweetness: 1, serveTemp: 9, decant: 0, age: [0, 1, 3], pairings: ['aperitif', 'fish', 'veg', 'spicy'] }
  if (type === 'sparkling') p = { ...p, body: 3, tannin: 1, acidity: 5, oak: 1, sweetness: 1, serveTemp: 7, decant: 0, age: [2, 8, 12], pairings: ['aperitif', 'seafood', 'fish', 'cheese'] }
  if (type === 'dessert') p = { ...p, body: 5, tannin: 1, acidity: Math.max(p.acidity, 4), sweetness: 5, serveTemp: 10, decant: 0, age: [3, 20, 35], pairings: ['dessert', 'cheese'] }
  const look = type === 'red' || type === 'white'
    ? `גוף ${BODY[p.body]}, ${type === 'red' ? TANNIN[p.tannin] : p.acidity >= 4 ? 'חמיצות רעננה' : 'מרקם עגול'}.`
    : type === 'rose' ? 'יבש ורענן.' : type === 'sparkling' ? 'בועה עדינה וחמיצות חיה.' : 'מתיקות עמוקה עם חמיצות מאזנת.'
  // rosé, bubbles and sweet wines keep their own words: the grapes' red-wine aromas would mislead
  p.notes = type === 'red' || type === 'white' ? `${aromas.join(', ')}. ${look}` : ''
  return p
}

/** A drinking window from the grapes' ageing curve, the vintage and the price. */
export function windowFrom(p: Profile, vintage: number, price: number) {
  const k = price >= 400 ? 1.45 : price >= 220 ? 1.25 : price >= 110 ? 1 : price > 0 ? 0.7 : 0.9
  const [a, b, c] = p.age
  const peakFrom = vintage + Math.round(a * k)
  const peakTo = Math.max(peakFrom + 1, vintage + Math.round(b * k))
  const drinkTo = Math.max(peakTo + 1, vintage + Math.round(c * k))
  return { drinkFrom: Math.min(peakFrom, vintage + Math.max(1, Math.round(a * k * 0.5))), peakFrom, peakTo, drinkTo }
}

/** Which grapes of the KB a wine card is made of. */
export const grapesOf = (w: Pick<Wine, 'varietal' | 'name' | 'nameEn'>) => {
  const g = grapesIn(w.varietal)
  return g.length ? g : grapesIn(`${w.name} ${w.nameEn}`)
}
