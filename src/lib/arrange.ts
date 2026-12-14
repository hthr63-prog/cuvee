/**
 * "Sort my fridge": Alex's suggestion for where every bottle should stand. Whites and bubbles
 * in the cool zone, reds in the warm one; in each zone the bottles to open soon on the shelves
 * that are easiest to reach (the middle ones), and the young ones further away. Bottles that
 * are already fine stay where they are, so the list of moves is as short as it can be.
 */
import type { Bottle, CoolerModel, Slot, Wine } from './types'
import { STATUS, TYPE_LABEL, key, status } from './logic'

export interface Move { uid: string; wine: Wine; from: Slot | null; to: Slot; why: string }

const ready = (w: Wine) => status(w) !== 'young'
// what to open first: past its window, then near the end, then at its peak, by when it ends
const rank = (w: Wine) => ({ past: 0, soon: 1, peak: 2, young: 3 })[status(w)] * 10000 + w.drinkTo

/** The zone that suits a wine, by kind and temperature (as the cooler places new bottles). */
function zoneOrder(model: CoolerModel, w: Wine, temps: number[]) {
  return model.zones.map((z, i) => ({ i, s: (z.types.includes(w.type) ? 0 : 20) + Math.abs((temps[i] ?? z.temp) - w.serveTemp) })).sort((a, b) => a.s - b.s).map(x => x.i)
}

/** A zone's shelves, easiest to reach first: the middle of the zone, then outwards. */
function shelvesOf(model: CoolerModel, zone: number) {
  const sh = model.shelves.map((s, i) => ({ s, i })).filter(x => x.s.zone === zone)
  const mid = (sh.length - 1) / 2
  return sh.map((x, k) => ({ ...x, d: Math.abs(k - mid) })).sort((a, b) => a.d - b.d || a.i - b.i)
}

export function arrange(model: CoolerModel, temps: number[], bottles: Bottle[], wine: (id: string) => Wine | undefined): Move[] {
  const items = bottles.map(b => ({ b, w: wine(b.wineId) })).filter((x): x is { b: Bottle; w: Wine } => !!x.w)
  const cap = model.zones.map((_, z) => model.shelves.filter(s => s.zone === z).reduce((n, s) => n + s.slots, 0))
  const inZone = (s: Slot | null) => (s && s.shelf < model.shelves.length && s.idx < model.shelves[s.shelf].slots ? model.shelves[s.shelf].zone : -1)

  // 1. each bottle to a zone: its best one while there is room, the readiest first
  const members: { b: Bottle; w: Wine }[][] = model.zones.map(() => [])
  const left = [...cap]
  const order = [...items].sort((a, b) => rank(a.w) - rank(b.w))
  const homeless: typeof items = []
  for (const x of order) {
    const zs = zoneOrder(model, x.w, temps)
    // a bottle already in an acceptable zone keeps it when its best one is full
    const z = zs.find(z => left[z] > 0)
    if (z === undefined) { homeless.push(x); continue }
    members[z].push(x); left[z]--
  }

  const target = new Map<string, Slot>()
  const why = new Map<string, string>()
  model.zones.forEach((zone, z) => {
    const shelves = shelvesOf(model, z)
    const all: Slot[] = shelves.flatMap(({ s, i }) => Array.from({ length: s.slots }, (_, j) => ({ shelf: i, idx: j })))
    const m = members[z]
    const nReady = m.filter(x => ready(x.w)).length
    // the front: whole shelves from the middle out, enough for every bottle that is ready
    const front = new Set<string>()
    let room = 0
    for (const { s, i } of shelves) { if (room >= nReady) break; for (let j = 0; j < s.slots; j++) front.add(`${i}:${j}`); room += s.slots }
    const taken = new Map<string, { b: Bottle; w: Wine }>()
    const movers: { b: Bottle; w: Wine }[] = []
    // already fine: in this zone, and (if ready) at the front
    for (const x of m) {
      const k = x.b.slot && inZone(x.b.slot) === z ? key(x.b.slot) : null
      if (k && (!ready(x.w) || front.has(k)) && !taken.has(k)) taken.set(k, x)
      else movers.push(x)
    }
    const free = (pred: (k: string) => boolean, back = false) => { const list = back ? [...all].reverse() : all; return list.find(s => !taken.has(key(s)) && pred(key(s))) }
    // ready bottles to the front, making room by moving young ones back if needed
    for (const x of movers.filter(x => ready(x.w)).sort((a, b) => rank(a.w) - rank(b.w))) {
      let s = free(k => front.has(k))
      if (!s) {
        const young = [...taken.entries()].reverse().find(([k, y]) => front.has(k) && !ready(y.w))
        if (young) { taken.delete(young[0]); movers.push(young[1]); s = free(k => front.has(k)) }
      }
      s ??= free(() => true)
      if (!s) continue
      taken.set(key(s), x); target.set(x.b.uid, s)
      why.set(x.b.uid, inZone(x.b.slot) !== z ? reasonZone(zone.name, temps[z] ?? zone.temp, x.w) : `${STATUS[status(x.w)].label}: למדף נגיש`)
    }
    for (const x of movers.filter(x => !ready(x.w) && !target.has(x.b.uid))) {
      const s = free(k => !front.has(k), true) ?? free(() => true, true)
      if (!s) continue
      taken.set(key(s), x); target.set(x.b.uid, s)
      why.set(x.b.uid, inZone(x.b.slot) !== z ? reasonZone(zone.name, temps[z] ?? zone.temp, x.w) : 'עוד צעיר: למדף רחוק יותר, מפנה מקום')
    }
  })
  void homeless
  return items.filter(x => target.has(x.b.uid) && (!x.b.slot || key(x.b.slot) !== key(target.get(x.b.uid)!)))
    .map(x => ({ uid: x.b.uid, wine: x.w, from: x.b.slot, to: target.get(x.b.uid)!, why: x.b.slot ? why.get(x.b.uid)! : 'מהמגש למקום פנוי' }))
    .sort((a, b) => a.to.shelf - b.to.shelf || a.to.idx - b.to.idx)
}

function reasonZone(name: string, temp: number, w: Wine) {
  return `ל${name} (\u2066${temp}°\u2069), המתאים ל${TYPE_LABEL[w.type]}`
}
