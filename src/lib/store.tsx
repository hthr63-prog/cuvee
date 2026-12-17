import { sane } from './sane'
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { houseSpec, normHouse, type House } from './house'
import type { Activity, Bottle, CellarState, CoolerModel, Fridge, FridgeShare, Lang, Prefs, Saved, Slot, Tasting, Wine, Wish, You, OpenBottle } from './types'
import { COOLERS, coolerById, fridgeModel, registerModels } from '../data/modelsData'
import { MARKET, WINES } from '../data/winesData'
import { followShelf } from './compose'
import { editShelves, fitToModel, key, uid, type ShelfOp } from './logic'
import { resize } from './bottle'
import { startFireSync, startSync, type Account } from './sync'
import { apply, startShareSync, type Payload } from './share'
import type { Me } from './auth'


type Action =
  | { t: 'model'; id: string }
  | { t: 'shelf'; op: ShelfOp | { k: 'reset' } }
  | { t: 'temp'; zone: number; value: number }
  | { t: 'move'; uid: string; to: Slot }
  | { t: 'add'; wine: Wine; slot: Slot | null; count?: number; uid?: string; by?: string }
  | { t: 'add-many'; items: { wine: Wine; count: number }[]; by?: string }
  | { t: 'remove'; uid: string; by?: string }
  | { t: 'taste'; tasting: Tasting; openUid?: string; wine?: Wine; by?: string }
  | { t: 'wish-add'; wish: Wish }
  | { t: 'wish-remove'; id: string }
  | { t: 'seen'; keys: string[] }
  | { t: 'bottle-note'; uid: string; note: string; on: string }
  | { t: 'bottle-hold'; uid: string; hold: { why: string; by?: string } | null }
  | { t: 'arrange'; slots: Record<string, Slot | null> }
  | { t: 'restore'; fridgeId: string; bottles: Bottle[]; since: number }
  | { t: 'prefs'; prefs: Prefs }
  | { t: 'you'; you: Omit<You, 'at'> }
  | { t: 'open-add'; o: OpenBottle }
  | { t: 'open-done'; id: string }
  | { t: 'school'; id: string; right: boolean }
  | { t: 'fridge-add'; modelId: string; name: string }
  | { t: 'fridge-switch'; id: string }
  | { t: 'fridge-rename'; id: string; name: string }
  | { t: 'fridge-remove'; id: string; force?: boolean }
  | { t: 'share-load'; id: string; p: Payload; share: FridgeShare }
  | { t: 'share-set'; id: string; share: FridgeShare | null }
  | { t: 'share-join'; p: Payload; share: FridgeShare }
  | { t: 'to-fridge'; uid: string; fridgeId: string; by?: string }
  | { t: 'model-add'; model: CoolerModel; use?: boolean }
  | { t: 'lang'; lang: Lang }
  | { t: 'load'; saved: Saved }
  | { t: 'images'; images: Record<string, Pick<Wine, 'photo' | 'cutout'>> }
  | { t: 'prices'; prices: NonNullable<Saved['prices']> }
  | { t: 'house'; house: House }
  | { t: 'meta'; id: string; meta: Pick<Wine, 'kashrut' | 'size'> }
  | { t: 'reset' }

/** A bottle left the fridge: remembered (the last 400) for the owner's pace. */
function drank<T extends Saved>(s: T, w: Wine | undefined): T {
  return w ? { ...s, drunk: [...(s.drunk ?? []), { at: Date.now(), type: w.type }].slice(-400) } : s
}

export const allWines = (s: Pick<Saved, 'customWines'>) => [...WINES, ...s.customWines]
// the same wine object back for the same inputs, so bottles don't redraw on every render
const dressed = new WeakMap<Wine, { key: string; w: Wine }>()
const findWine = (s: Pick<Saved, 'customWines' | 'prices' | 'house' | 'meta'>) => (id: string) => {
  const w = s.customWines.find(w => w.id === id) ?? WINES.find(w => w.id === id) ?? MARKET.find(w => w.id === id)
  if (!w) return w
  const m = s.prices?.[id]
  const h: House = normHouse(s.house)
  const meta = s.meta?.[id]
  const key = `${h.style}|${h.lang}|${m ? JSON.stringify(m) : ''}|${meta ? JSON.stringify(meta) : ''}`
  const hit = dressed.get(w)
  if (hit?.key === key) return hit.w
  // scanned bottles keep the photographed label; everything else wears the house label
  let out: Wine = { ...w, labelSpec: w.photo ? undefined : houseSpec(w, h) }
  // a bottle from a store's shelf follows that store's price as the catalogue is refreshed
  out = followShelf(out)
  // a price Alex checked counts unless the catalogue is newer
  if (m && !(out.market && out.market.at > m.at)) out = { ...out, price: m.price, market: m }
  // what the owner set on this wine
  if (meta?.kashrut) out = { ...out, kashrut: meta.kashrut, kosher: meta.kashrut !== 'no' }
  if (meta?.size && meta.size !== (w.size ?? 750)) out = resize(out, meta.size)
  dressed.set(w, { key, w: out })
  return out
}
const defaultTemps = (modelId: string) => coolerById(modelId).zones.map(z => z.temp)

function fit(f: Fridge, s: Pick<Saved, 'customWines'>): Fridge {
  return { ...f, bottles: fitToModel(f.bottles, fridgeModel(f), f.temps, findWine(s)) }
}

/** A new account starts with nothing: no fridge, no bottles, no journal. */
export function empty(): Saved {
  return { v: 2, fridges: [], active: '', customWines: [], customModels: [], journal: [], updatedAt: 0 }
}

/** Older saves had one fridge. */
function migrate(raw: unknown): Saved | null {
  const o = raw as Record<string, unknown> | null
  if (!o || typeof o !== 'object') return null
  if (o.v === 2 && Array.isArray(o.fridges)) {
    const x = o as unknown as Saved
    return { ...x, customModels: x.customModels ?? [], customWines: (x.customWines ?? []).map(sane), journal: x.journal ?? [] }
  }
  if (Array.isArray(o.bottles) && typeof o.modelId === 'string') {
    const zt = (o.zoneTemps ?? {}) as Record<string, number[]>
    return {
      v: 2, active: 'f1', customModels: [], updatedAt: 0,
      customWines: ((o.customWines as Wine[]) ?? []).map(sane), journal: (o.journal as Tasting[]) ?? [],
      fridges: [{ id: 'f1', name: 'המקרר שלי', modelId: o.modelId, temps: zt[o.modelId] ?? defaultTemps(o.modelId), bottles: o.bottles as Bottle[] }],
    }
  }
  return null
}

function initial(ls: string, adopt?: unknown): Saved {
  try {
    const raw = localStorage.getItem(ls)
    const s = migrate(raw ? JSON.parse(raw) : adopt)
    if (s) { registerModels(s.customModels); return s }
  } catch { /* storage unavailable: start empty */ }
  return empty()
}

/** Wines and models a shared fridge brings with it become known here (photos I already have stay). */
function withShared(s: Saved, p: Payload): Saved {
  const mine = new Map(s.customWines.map(w => [w.id, w]))
  const add = (p.wines ?? []).map(sane).filter(w => w.id && !mine.has(w.id))
  const models = p.models.filter(m => !s.customModels.some(x => x.id === m.id))
  if (models.length) registerModels([...s.customModels, ...models])
  return add.length || models.length ? { ...s, customWines: [...s.customWines, ...add], customModels: [...s.customModels, ...models] } : s
}

/** A shared fridge remembers who did what (the last 60 things). */
function logged(f: Fridge, by: string | undefined, what: Activity['what'], w: Wine | undefined, n = 1): Fridge {
  if (!f.share || !w) return f
  const e: Activity = { id: uid(), at: Date.now(), by: by || 'מישהו', what, wineId: w.id, wine: `${w.name}${w.vintage ? ' ' + w.vintage : ''}`, ...(n > 1 ? { n } : {}) }
  return { ...f, log: [...(f.log ?? []), e].slice(-60) }
}

function onActive(s: Saved, fn: (f: Fridge) => Fridge): Saved {
  return { ...s, fridges: s.fridges.map(f => (f.id === s.active ? fn(f) : f)) }
}

function reduce(s: Saved, a: Action): Saved {
  switch (a.t) {
    case 'model':
      return onActive(s, f => fit({ ...f, modelId: a.id, temps: defaultTemps(a.id), shelves: undefined }, s))
    case 'shelf':
      return onActive(s, f => {
        if (a.op.k === 'reset') return fit({ ...f, shelves: undefined }, s)
        const r = editShelves(fridgeModel(f).shelves, a.op)
        if (!r) return f
        return fit({ ...f, shelves: r.shelves, bottles: f.bottles.map(b => (b.slot ? { ...b, slot: r.remap(b.slot) } : b)) }, s)
      })
    case 'temp':
      return onActive(s, f => { const t = [...f.temps]; t[a.zone] = a.value; return { ...f, temps: t } })
    case 'move':
      return onActive(s, f => {
        const from = f.bottles.find(b => b.uid === a.uid)
        if (!from) return f
        const other = f.bottles.find(b => b.slot && key(b.slot) === key(a.to))
        return { ...f, bottles: f.bottles.map(b => (b.uid === a.uid ? { ...b, slot: a.to } : other && b.uid === other.uid ? { ...b, slot: from.slot } : b)) }
      })
    case 'add': {
      const customWines = a.wine.custom && !s.customWines.some(w => w.id === a.wine.id) ? [...s.customWines, sane(a.wine)] : s.customWines
      const add: Bottle[] = Array.from({ length: a.count ?? 1 }, (_, i) => ({ uid: i === 0 && a.uid ? a.uid : uid(), wineId: a.wine.id, slot: i === 0 ? a.slot : null, addedAt: Date.now() + i }))
      const n = { ...s, customWines }
      return onActive(n, f => logged(fit({ ...f, bottles: [...f.bottles, ...add] }, n), a.by, 'add', a.wine, add.length))
    }
    case 'add-many': {
      const mine = new Set(s.customWines.map(w => w.id))
      const customWines = [...s.customWines, ...a.items.map(i => i.wine).filter(w => w.custom && !mine.has(w.id) && mine.add(w.id))]
      const n = { ...s, customWines }
      let t = Date.now()
      const add: Bottle[] = a.items.flatMap(i => Array.from({ length: i.count }, () => ({ uid: uid(), wineId: i.wine.id, slot: null, addedAt: t++ })))
      return onActive(n, f => a.items.reduce((g, i) => logged(g, a.by, 'add', i.wine, i.count), fit({ ...f, bottles: [...f.bottles, ...add] }, n)))
    }
    case 'remove': {
      const gone = s.fridges.find(f => f.id === s.active)?.bottles.find(x => x.uid === a.uid)
      const n = onActive(s, f => {
        const b = f.bottles.find(x => x.uid === a.uid)
        return logged({ ...f, bottles: f.bottles.filter(x => x.uid !== a.uid) }, a.by, 'out', b && findWine(s)(b.wineId))
      })
      return gone ? drank(n, findWine(s)(gone.wineId)) : n
    }
    case 'bottle-note':
      return { ...s, fridges: s.fridges.map(f => (f.bottles.some(b => b.uid === a.uid)
        ? { ...f, bottles: f.bottles.map(b => {
          if (b.uid !== a.uid) return b
          const { note: _n, on: _o, ...rest } = b
          return { ...rest, ...(a.note.trim() ? { note: a.note.trim() } : {}), ...(a.on ? { on: a.on } : {}) }
        }) } : f)) }
    case 'bottle-hold':
      return { ...s, fridges: s.fridges.map(f => (f.bottles.some(b => b.uid === a.uid)
        ? { ...f, bottles: f.bottles.map(b => {
          if (b.uid !== a.uid) return b
          const { hold: _h, ...rest } = b
          return a.hold ? { ...rest, hold: { why: a.hold.why.trim().slice(0, 80), ...(a.hold.by ? { by: a.hold.by } : {}) } } : rest
        }) } : f)) }
    case 'arrange':
      // "sort my fridge": every bottle to its new place at once (and back, to undo)
      return onActive(s, f => fit({ ...f, bottles: f.bottles.map(b => (b.uid in a.slots ? { ...b, slot: a.slots[b.uid] } : b)) }, s))
    case 'restore': {
      // undo taking bottles out: back to their places if still free, and out of the activity
      const ids = new Set(a.bottles.map(b => b.wineId))
      return { ...s, fridges: s.fridges.map(f => {
        if (f.id !== a.fridgeId) return f
        const taken = new Set(f.bottles.filter(b => b.slot).map(b => key(b.slot!)))
        const back = a.bottles.filter(b => !f.bottles.some(x => x.uid === b.uid)).map(b => (b.slot && taken.has(key(b.slot)) ? { ...b, slot: null } : b))
        return fit({ ...f, bottles: [...f.bottles, ...back], ...(f.log ? { log: f.log.filter(e => !(e.at >= a.since && e.what === 'out' && ids.has(e.wineId))) } : {}) }, s)
      }) }
    }
    case 'wish-add':
      return { ...s, wish: [...(s.wish ?? []).filter(x => x.id !== a.wish.id), a.wish] }
    case 'wish-remove':
      return { ...s, wish: (s.wish ?? []).filter(x => x.id !== a.id) }
    case 'seen': {
      const now = Date.now(), seen = { ...s.seen }
      for (const k of a.keys) seen[k] = now
      // forget what was seen over a year ago
      for (const k of Object.keys(seen)) if (now - seen[k] > 365 * 864e5) delete seen[k]
      return { ...s, seen }
    }
    case 'open-add':
      return { ...s, opened: [...(s.opened ?? []).filter(o => o.id !== a.o.id), a.o].slice(-20) }
    case 'open-done':
      return { ...s, opened: (s.opened ?? []).filter(o => o.id !== a.id) }
    case 'school':
      return { ...s, school: { ...s.school, [a.id]: a.right || !!s.school?.[a.id] } }
    case 'you':
      return { ...s, you: { ...(a.you.name?.trim() ? { name: a.you.name.trim().slice(0, 24) } : {}), ...(a.you.g ? { g: a.you.g } : {}), at: Date.now() } }
    case 'prefs':
      return { ...s, prefs: { ...a.prefs, at: Date.now() } }
    case 'taste': {
      // a wine tasted elsewhere (not in the cellar) is kept, so the journal knows it
      const customWines = a.wine?.custom && !s.customWines.some(w => w.id === a.wine!.id) ? [...s.customWines, a.wine] : s.customWines
      const n = { ...s, customWines, journal: [a.tasting, ...s.journal] }
      const opening = !!a.openUid && !!s.fridges.find(f => f.id === s.active)?.bottles.some(b => b.uid === a.openUid)
      const m = onActive(n, f => {
        if (!a.openUid || !f.bottles.some(b => b.uid === a.openUid)) return f
        return logged({ ...f, bottles: f.bottles.filter(b => b.uid !== a.openUid) }, a.by, 'drink', findWine(n)(a.tasting.wineId))
      })
      return opening ? drank(m, findWine(n)(a.tasting.wineId)) : m
    }
    case 'fridge-add': {
      const f: Fridge = { id: uid(), name: a.name, modelId: a.modelId, temps: defaultTemps(a.modelId), bottles: [] }
      return { ...s, fridges: [...s.fridges, f], active: f.id }
    }
    case 'fridge-switch':
      return s.fridges.some(f => f.id === a.id) ? { ...s, active: a.id } : s
    case 'fridge-rename':
      return { ...s, fridges: s.fridges.map(f => (f.id === a.id ? { ...f, name: a.name } : f)) }
    case 'share-load': {
      const n = withShared(s, a.p)
      return { ...n, fridges: n.fridges.map(f => (f.id === a.id ? fit(apply(f, a.p, a.share), n) : f)) }
    }
    case 'share-set':
      return { ...s, fridges: s.fridges.map(f => (f.id === a.id ? { ...f, share: a.share ?? undefined } : f)) }
    case 'share-join': {
      const there = s.fridges.find(f => f.share?.id === a.share.id)
      if (there) return { ...s, active: there.id }
      const n = withShared(s, a.p)
      const f = fit(apply({ id: uid(), name: a.p.name, modelId: a.p.modelId, temps: a.p.temps, bottles: [] }, a.p, a.share), n)
      return { ...n, fridges: [...n.fridges, f], active: f.id }
    }
    case 'fridge-remove': {
      if (s.fridges.length < 2 && !a.force) return s
      if (!s.fridges.some(f => f.id === a.id)) return s
      if (s.fridges.length < 2) return { ...s, fridges: [], active: '' }
      const fridges = s.fridges.filter(f => f.id !== a.id)
      return { ...s, fridges, active: s.active === a.id ? fridges[0].id : s.active }
    }
    case 'to-fridge': {
      const src = s.fridges.find(f => f.bottles.some(b => b.uid === a.uid))
      const b = src?.bottles.find(x => x.uid === a.uid)
      if (!src || !b || src.id === a.fridgeId) return s
      const w = findWine(s)(b.wineId)
      return {
        ...s, fridges: s.fridges.map(f =>
          f.id === src.id ? logged({ ...f, bottles: f.bottles.filter(x => x.uid !== a.uid) }, a.by, 'moved', w)
            : f.id === a.fridgeId ? logged(fit({ ...f, bottles: [...f.bottles, { ...b, slot: null }] }, s), a.by, 'add', w) : f),
      }
    }
    case 'model-add': {
      const customModels = [...s.customModels.filter(m => m.id !== a.model.id), a.model]
      registerModels(customModels)
      const n = { ...s, customModels }
      return a.use ? reduce(n, { t: 'model', id: a.model.id }) : n
    }
    case 'lang':
      return { ...s, lang: a.lang }
    case 'load': {
      // keep photos we already have for wines the account copy holds without them
      const mine = new Map(s.customWines.map(w => [w.id, w]))
      const customWines = a.saved.customWines.map(w => (w.photo || w.cutout ? w : { ...w, photo: mine.get(w.id)?.photo, cutout: mine.get(w.id)?.cutout }))
      registerModels(a.saved.customModels ?? [])
      return { ...migrate(a.saved)!, customWines }
    }
    case 'images':
      return { ...s, customWines: s.customWines.map(w => (a.images[w.id] && !w.cutout && !w.photo ? { ...w, ...a.images[w.id] } : w)) }
    case 'house':
      return { ...s, house: a.house }
    case 'meta': {
      const cur = { ...s.meta?.[a.id], ...a.meta }
      const clean = Object.fromEntries(Object.entries(cur).filter(([, v]) => v !== undefined))
      return { ...s, meta: { ...s.meta, [a.id]: clean } }
    }
    case 'prices':
      return { ...s, prices: { ...s.prices, ...a.prices } }
    case 'reset':
      return { ...empty(), lang: s.lang, house: s.house }
  }
}

/** Every change the person makes is stamped, so the newest copy wins between devices. */
function reducer(s: Saved, a: Action): Saved {
  const n = reduce(s, a)
  if (n === s || a.t === 'load' || a.t === 'images') return n
  return { ...n, updatedAt: Date.now() }
}

function view(s: Saved): CellarState {
  const f = s.fridges.find(x => x.id === s.active) ?? s.fridges[0]
  // no fridge yet: the app shows the first-fridge setup, nothing reads these
  if (!f) return { ...s, active: '', modelId: COOLERS[0].id, model: COOLERS[0], bottles: [], zoneTemps: { [COOLERS[0].id]: defaultTemps(COOLERS[0].id) } }
  return { ...s, active: f.id, modelId: f.modelId, model: fridgeModel(f), bottles: f.bottles, zoneTemps: { [f.modelId]: f.temps } }
}

interface Ctx {
  s: CellarState
  dispatch: (a: Action) => void
  wine: (id: string) => Wine | undefined
  temps: number[]
  account: Account
  me: Me
  /** read and write the shared fridges now */
  shareNow: () => Promise<void> | undefined
  /** a shared fridge somebody stopped sharing with me (its name), kept here as my own */
  lostNote: string | null
  clearLost: () => void
}
const C = createContext<Ctx | null>(null)

export function CellarProvider({ me, ls, adopt, children }: { me: Me; ls: string; adopt?: unknown; children: ReactNode }) {
  const [saved, dispatch] = useReducer(reducer, undefined, () => initial(ls, adopt))
  const [account, setAccount] = useState<Account>({ status: 'connecting' })
  const latest = useRef(saved)
  latest.current = saved
  const sync = useRef<ReturnType<typeof startSync> | null>(null)
  const shares = useRef<ReturnType<typeof startShareSync> | null>(null)
  const [lostNote, setLost] = useState<string | null>(null)
  // shared-fridge actions also land on the latest copy at once, so the sync reads what it just wrote
  // what someone does to bottles carries their name, for the shared fridges' activity
  const act = useMemo(() => (a: Action) => {
    if (a.t === 'add' || a.t === 'add-many' || a.t === 'remove' || a.t === 'taste' || a.t === 'to-fridge') a = { ...a, by: a.by ?? me.name }
    if (a.t === 'bottle-hold' && a.hold && !a.hold.by) a = { ...a, hold: { ...a.hold, by: me.name } }
    if (a.t.startsWith('share-')) latest.current = reducer(latest.current, a)
    dispatch(a)
  }, [me.name])

  useEffect(() => {
    if (me.mode === 'device') { setAccount({ status: 'local' }); return }
    const h = (me.mode === 'fire' ? startFireSync : startSync)({ get: () => latest.current, load: x => dispatch({ t: 'load', saved: x }), images: m => dispatch({ t: 'images', images: m }), status: setAccount })
    sync.current = h
    let sh: ReturnType<typeof startShareSync> | null = null
    if (me.mode === 'fire') {
      sh = startShareSync({
        get: () => latest.current,
        load: (id, x) => act({ t: 'share-load', id, p: x.p, share: x.share }),
        lost: (id, name) => { act({ t: 'share-set', id, share: null }); setLost(name) },
        images: m => dispatch({ t: 'images', images: m }),
      })
      shares.current = sh
    }
    return () => { h.stop(); sync.current = null; sh?.stop(); shares.current = null }
  }, [me.mode, act])
  useEffect(() => {
    try { localStorage.setItem(ls, JSON.stringify(saved)) } catch { /* full or unavailable */ }
    sync.current?.changed(saved)
    if (saved.fridges.some(f => f.share)) shares.current?.changed()
  }, [saved])

  // tests on the dev server reach the store directly (left out of the real build)
  if (import.meta.env.DEV) (window as unknown as { __cellar?: unknown }).__cellar = { dispatch: act }
  const v = useMemo(() => {
    const s = view(saved)
    return { s, dispatch: act, wine: findWine(s), temps: s.zoneTemps[s.modelId], account, me, shareNow: () => shares.current?.now(), lostNote, clearLost: () => setLost(null) }
  }, [saved, account, me, act, lostNote])
  return <C.Provider value={v}>{children}</C.Provider>
}

export function useCellar() {
  const c = useContext(C)
  if (!c) throw new Error('useCellar outside provider')
  return c
}
