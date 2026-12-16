/**
 * A fridge several people share (public site only). Each person has their own account,
 * taste, journal and Alex; the fridge itself (model, shelves, temperatures, bottles) lives in
 * one shared document (fire.ts, cuvee_fridges). Every copy remembers the shared content it
 * last matched (`share.base`), so when two people change the fridge at the same time their
 * changes are merged bottle by bottle instead of one overwriting the other.
 */
import type { Activity, Bottle, CoolerModel, Fridge, FridgeShare, Saved, Shelf, Wine } from './types'
import { coolerById } from '../data/modelsData'
import { key } from './logic'

export interface Payload {
  name: string
  modelId: string
  temps: number[]
  shelves: Shelf[] | null
  bottles: Bottle[]
  /** wines of my own (scanned or typed) that bottles in this fridge are, without photos */
  wines: Wine[]
  /** the model, when it is one somebody added by hand */
  models: CoolerModel[]
  /** who did what (older shared copies have none) */
  log?: Activity[]
}

/** The shared part of a fridge, always written the same way, so two equal fridges give the same text. */
export function payload(f: Fridge, s: Pick<Saved, 'customWines' | 'customModels'>): Payload {
  const ids = new Set(f.bottles.map(b => b.wineId))
  const wines = s.customWines.filter(w => ids.has(w.id)).map(w => ({ ...w, photo: undefined, cutout: undefined }))
    .map(w => JSON.parse(JSON.stringify(w)) as Wine).sort((a, b) => (a.id < b.id ? -1 : 1))
  return {
    name: f.name, modelId: f.modelId, temps: f.temps, shelves: f.shelves ?? null,
    bottles: f.bottles.map(b => ({ uid: b.uid, wineId: b.wineId, slot: b.slot ? { shelf: b.slot.shelf, idx: b.slot.idx } : null, addedAt: b.addedAt, ...(b.note ? { note: b.note } : {}), ...(b.on ? { on: b.on } : {}), ...(b.hold ? { hold: { why: String(b.hold.why ?? '').slice(0, 80), ...(b.hold.by ? { by: String(b.hold.by).slice(0, 40) } : {}) } } : {}) })),
    wines, models: s.customModels.filter(m => m.id === f.modelId),
    log: f.log ?? [],
  }
}
export const text = (p: Payload) => JSON.stringify(p)

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Three-way merge: what I changed since we last matched (base → local) goes on top of what
 * is there now (remote). A bottle I took out stays out, one I put in is added, one I moved
 * moves; everything I didn't touch follows the others. Two bottles landing on one place:
 * mine keeps it, the other waits in the tray.
 */
export function merge(base: Payload, local: Payload, remote: Payload): Payload {
  const B = new Map(base.bottles.map(b => [b.uid, b])), L = new Map(local.bottles.map(b => [b.uid, b]))
  const out = new Map(remote.bottles.map(b => [b.uid, b]))
  const mine = new Set<string>()
  for (const u of B.keys()) if (!L.has(u)) out.delete(u)
  for (const [u, b] of L) {
    const was = B.get(u)
    if (!was) { if (!out.has(u)) { out.set(u, b); mine.add(u) } continue }
    if (!same(was.slot, b.slot) && out.has(u)) { out.set(u, { ...out.get(u)!, slot: b.slot }); mine.add(u) }
    // a note or a day I wrote on a bottle
    if ((was.note !== b.note || was.on !== b.on) && out.has(u)) {
      const { note: _n, on: _o, ...rest } = out.get(u)!
      out.set(u, { ...rest, ...(b.note ? { note: b.note } : {}), ...(b.on ? { on: b.on } : {}) })
    }
    // saved for an occasion, or no longer
    if (JSON.stringify(was.hold ?? null) !== JSON.stringify(b.hold ?? null) && out.has(u)) {
      const { hold: _h, ...rest } = out.get(u)!
      out.set(u, { ...rest, ...(b.hold ? { hold: b.hold } : {}) })
    }
  }
  const order = [...[...out.values()].filter(b => mine.has(b.uid)), ...[...out.values()].filter(b => !mine.has(b.uid))]
  const taken = new Set<string>()
  const placed = order.map(b => {
    if (!b.slot) return b
    if (taken.has(key(b.slot))) return { ...b, slot: null }
    taken.add(key(b.slot)); return b
  })
  const keep = new Set(remote.bottles.map(b => b.uid))
  const bottles = [...remote.bottles.map(b => placed.find(x => x.uid === b.uid)).filter((b): b is Bottle => !!b), ...placed.filter(b => !keep.has(b.uid))]
  // the cabinet: the model and its shelves go together, and the temperatures with the model
  const cab = (p: Payload) => ({ modelId: p.modelId, shelves: p.shelves })
  const cabinet = same(cab(local), cab(base)) ? remote : local
  const temps = cabinet === local ? local.temps : same(local.temps, base.temps) || local.modelId !== remote.modelId ? remote.temps : local.temps
  const byId = <T extends { id: string }>(a: T[], b: T[]) => [...new Map([...a, ...b].map(x => [x.id, x])).values()].sort((x, y) => (x.id < y.id ? -1 : 1))
  return {
    name: local.name !== base.name ? local.name : remote.name,
    modelId: cabinet.modelId, shelves: cabinet.shelves, temps,
    bottles, wines: byId(remote.wines, local.wines), models: byId(remote.models, local.models),
    log: mergeLog(remote.log, local.log),
  }
}

/** Everyone's activity together, in time order, the last 60. */
export function mergeLog(a: Activity[] = [], b: Activity[] = []): Activity[] {
  return [...new Map([...a, ...b].map(e => [e.id, e])).values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1)).slice(-60)
}

/** The fridge as the shared copy says, keeping this copy's id. */
/** A "saved for…" mark from another phone: plain short text, or nothing. */
const cleanHold = (h: unknown): Bottle['hold'] => {
  if (!h || typeof h !== 'object') return undefined
  const x = h as { why?: unknown; by?: unknown }
  return { why: typeof x.why === 'string' ? x.why.slice(0, 80) : '', ...(typeof x.by === 'string' && x.by ? { by: x.by.slice(0, 40) } : {}) }
}

export function apply(f: Fridge, p: Payload, share: FridgeShare): Fridge {
  const known = p.modelId && (p.models.some(m => m.id === p.modelId) || coolerById(p.modelId).id === p.modelId)
  return { ...f, name: p.name, modelId: known ? p.modelId : f.modelId, temps: p.temps, shelves: p.shelves ?? undefined, bottles: p.bottles.map(b => { const { hold, ...rest } = b; const h = cleanHold(hold); return h ? { ...rest, hold: h } : rest }), share, log: p.log ?? [] }
}

type Loaded = { p: Payload; share: FridgeShare }
export interface ShareHooks {
  get: () => Saved
  load: (fridgeId: string, x: Loaded) => void
  lost: (fridgeId: string, name: string) => void
  images: (m: Record<string, Pick<Wine, 'photo' | 'cutout'>>) => void
}

/**
 * Keeps every shared fridge in step: reads each one every 15 seconds and when the app comes
 * back to the screen, and writes soon after a change here. A write only goes over the copy it
 * read; if someone saved in between, it reads, merges and tries again.
 */
export function startShareSync(h: ShareHooks) {
  let stopped = false, timer = 0, busy = false, again = false
  const seen = new Map<string, string>()   // fridge id → updateTime last read
  const sentPics = new Set<string>()
  const gotPics = new Set<string>()

  const one = async (f: Fridge) => {
    const F = await import('./fire')
    const sh = f.share!
    const d = await F.fridgeGet(sh.id).catch(e => { if ((e as { code?: string }).code === 'PERMISSION_DENIED') return null; throw e })
    if (stopped) return
    if (!d) { h.lost(f.id, f.name); return }
    const people = d.people
    let remote: Payload
    try { remote = JSON.parse(d.data) as Payload } catch { return }
    const cur = h.get().fridges.find(x => x.id === f.id)
    if (!cur?.share) return
    const local = payload(cur, h.get())
    const base = JSON.parse(cur.share.base) as Payload
    const dirty = text(local) !== cur.share.base
    const next = d.t !== cur.share.t ? (dirty ? merge(base, local, remote) : remote) : local
    const owner = d.owner === F.me()?.uid
    if (d.t !== cur.share.t || !same(people, cur.share.people) || owner !== cur.share.owner) {
      h.load(f.id, { p: next, share: { ...cur.share, owner, people, t: d.t, base: d.data } })
    }
    seen.set(sh.id, d.updateTime)
    // photos of scanned labels: theirs come down once, mine go up once
    if (!gotPics.has(sh.id)) {
      gotPics.add(sh.id)
      const ps = await F.fridgePhotos(sh.id).catch(() => [])
      const m: Record<string, Pick<Wine, 'photo' | 'cutout'>> = {}
      for (const x of ps) { sentPics.add(sh.id + '/' + x.id); m[x.id] = { photo: x.photo || undefined, cutout: x.cutout || undefined } }
      if (ps.length) h.images(m)
    }
    for (const w of h.get().customWines) {
      if (!next.wines.some(x => x.id === w.id) || (!w.photo && !w.cutout) || sentPics.has(sh.id + '/' + w.id)) continue
      sentPics.add(sh.id + '/' + w.id)
      F.fridgePhotoPut(sh.id, w.id, { photo: w.photo, cutout: w.cutout }).catch(() => { /* too large: stays with me */ })
    }
    if (text(next) === d.data) return
    // mine is newer: write it over the copy just read
    const t = Date.now()
    try {
      const r = await F.fridgePut(sh.id, text(next), t, d.updateTime)
      seen.set(sh.id, (r as { updateTime?: string } | null)?.updateTime ?? '')
      const now = h.get().fridges.find(x => x.id === f.id)
      if (now?.share) h.load(f.id, { p: payload(now, h.get()), share: { ...now.share, owner, people, t, base: text(next) } })
    } catch (e) {
      if ((e as { code?: string }).code === 'FAILED_PRECONDITION') again = true
      else throw e
    }
  }

  const run = async () => {
    if (busy) { again = true; return }
    busy = true
    try {
      for (let round = 0; round < 3; round++) {
        again = false
        for (const f of h.get().fridges.filter(x => x.share)) await one(f).catch(() => { /* offline: next time */ })
        if (!again || stopped) break
      }
    } finally { busy = false }
  }

  void run()
  const iv = window.setInterval(() => void run(), 15000)
  const vis = () => { if (document.visibilityState === 'visible') void run() }
  document.addEventListener('visibilitychange', vis)
  // the signal is back: catch up at once
  const back = () => void run()
  addEventListener('online', back)
  return {
    changed() { clearTimeout(timer); timer = window.setTimeout(() => void run(), 1200) },
    now: () => run(),
    stop() { stopped = true; clearTimeout(timer); clearInterval(iv); document.removeEventListener('visibilitychange', vis); removeEventListener('online', back) },
  }
}
