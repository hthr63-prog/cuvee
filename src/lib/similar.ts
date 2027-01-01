/**
 * "Something like it": wines on the three stores' shelves in the style of a given wine. Same
 * kind of wine, the same grape first, then the same country or region, a body like it and a
 * price near it. One per winery, and never the wine itself.
 */
import type { Wine } from './types'
import { ALL_WINES, type CatalogWine, type Winery } from '../data/catalog'
import { listWine } from './compose'
import { cheapest } from './gift'
import { grapesOf } from './sommelier/profile'
import { norm } from './sommelier/text'
import { YEAR } from './logic'
import { ils } from './logic'
import type { Offer } from './shop'

export interface Similar { wine: Wine; offer: Offer; why: string[] }

const FORTIFIED = /אמונטיאדו|אולורוסו|שרי|sherry|פורט|\bport\b|porto|מדיירה|madeira/i

export function similar(w: Wine, n = 3, price = w.market?.price || w.price): Similar[] {
  const mine = grapesOf(w)
  const first = mine[0]?.id
  const ids = new Set(mine.map(g => g.id))
  // "ויספרינג" and "וויספרינג", "Whispering Angel" and "Whispering Angel Rosé": the same wine
  const he = (t: string) => norm(t).replace(/וו/g, 'ו').replace(/[׳'"״]/g, '')
  const en = (t?: string) => (t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim()
  const self = he(w.name), selfWinery = he(w.winery), selfEn = en(w.nameEn)
  const near = (a: string, b: string) => !!a && !!b && (a === b || a.includes(b) || b.includes(a))
  const kosherOnly = !!(w.kosher || (w.kashrut && w.kashrut !== 'no'))
  const ref = price > 0 ? price : 0
  const scored: { w: Winery; x: CatalogWine; o: Offer; s: number; grape?: string; same: 'grape' | 'blend' | '' }[] = []
  for (const { w: wy, x } of ALL_WINES) {
    if (x.type !== w.type) continue
    if (x.size && x.size !== 750) continue
    if (FORTIFIED.test(x.name + ' ' + x.en + ' ' + x.varietal) && !FORTIFIED.test(w.name + ' ' + w.varietal)) continue
    const nx = he(x.name)
    if (near(nx, self) || near(en(x.en), selfEn) || (he(wy.name) === selfWinery && near(nx.split(' ').slice(-1)[0], self.split(' ').slice(-1)[0]))) continue
    if (kosherOnly && !x.kosher && !x.mevushal) continue
    const c = cheapest(x)
    if (!c) continue
    const gs = grapesOf({ varietal: x.varietal, name: x.name, nameEn: x.en })
    let s = 0, same: 'grape' | 'blend' | '' = '', grape: string | undefined
    if (first && gs[0]?.id === first) { s += 6; same = 'grape'; grape = gs[0].he }
    else if (gs.some(g => ids.has(g.id))) { s += 3; same = 'blend'; grape = gs.find(g => ids.has(g.id))!.he }
    else if (mine.length) s -= 2
    const country = x.country ?? wy.country, region = x.region ?? wy.region
    if (country === w.country) s += 1.5
    if (region && region === w.region) s += 1
    if (ref) {
      const r = c.o.price / ref
      if (r > 1.8 || r < 0.45) continue
      s -= Math.abs(Math.log(r)) * 4
    }
    if (he(wy.name) !== selfWinery) s += 0.4 // another winery: a real new choice
    s += Math.min(c.n - 1, 2) * 0.15
    scored.push({ w: wy, x, o: c.o, s, grape, same })
  }
  scored.sort((a, b) => b.s - a.s || a.o.price - b.o.price)
  const seen = new Set<string>()
  return scored.filter(e => !seen.has(e.w.name) && !!seen.add(e.w.name)).slice(0, n).map(e => {
    const country = e.x.country ?? e.w.country, region = e.x.region ?? e.w.region
    const parts: string[] = []
    const gs = grapesOf({ varietal: e.x.varietal, name: e.x.name, nameEn: e.x.en })
    parts.push(e.same === 'grape' ? `גם ${e.grape}` : e.same === 'blend' ? `יש בו ${e.grape}` : gs.length ? gs.slice(0, 2).map(g => g.he).join(', ') : '')
    parts.push(country === 'ישראל' ? region : country)
    if (ref) {
      const d = e.o.price - ref
      parts.push(Math.abs(d) < ref * 0.08 ? 'באותו מחיר' : d < 0 ? `זול ב־${ils(-d)}` : `יקר ב־${ils(d)}`)
    }
    return { wine: listWine(e.w, e.x, e.x.vintage ?? (e.x.type === 'red' ? YEAR - 3 : YEAR - 1)), offer: e.o, why: parts.filter(Boolean) }
  })
}

/**
 * The winery's other wines on the stores' shelves: what else to try from the same hands.
 * From the everyday bottles to the top of the range, cheapest first; the wine itself left out, 750 ml only.
 */
export function sameWinery(w: Wine, n = 6): Similar[] {
  const he = (t: string) => norm(t).replace(/וו/g, 'ו').replace(/[׳'"״]/g, '')
  const en = (t?: string) => (t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim()
  const wy = he(w.winery), wyEn = en(w.winery)
  if (!wy) return []
  const self = he(w.name), selfEn = en(w.nameEn)
  const out: { w: Winery; x: CatalogWine; o: Offer }[] = []
  for (const { w: y, x } of ALL_WINES) {
    if (he(y.name) !== wy && !(wyEn && en(y.en) === wyEn)) continue
    if (x.size && x.size !== 750) continue
    const nx = he(x.name)
    if (nx === self || (selfEn && en(x.en) === selfEn) || nx.includes(self) || self.includes(nx)) continue
    const c = cheapest(x)
    if (c) out.push({ w: y, x, o: c.o })
  }
  out.sort((a, b) => a.o.price - b.o.price)
  const seen = new Set<string>()
  const all = out.filter(e => !seen.has(he(e.x.name)) && !!seen.add(he(e.x.name)))
  // from the everyday bottles to the top of the range, not six of the cheapest: spread along the prices
  const pick = all.length <= n ? all : Array.from({ length: n }, (_, i) => all[Math.round(i * (all.length - 1) / (n - 1))])
  return pick.map(e => ({
    wine: listWine(e.w, e.x, e.x.vintage ?? (e.x.type === 'red' ? YEAR - 3 : YEAR - 1)),
    offer: e.o,
    why: [grapesOf({ varietal: e.x.varietal, name: e.x.name, nameEn: e.x.en }).slice(0, 2).map(g => g.he).join(', ') || e.x.varietal],
  }))
}
