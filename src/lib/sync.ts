/**
 * The cellar follows the person between devices. Inside Claude the page
 * knows who is viewing (the `user` capability), and keeps one private copy
 * per person in the artifact's database (`db`, under data/users/<id>/,
 * which only that person can read). Outside Claude it stays in this browser.
 *
 * Photos are kept apart from the cellar itself (one document per wine), so
 * the cellar document stays small and quick to sync.
 */
import type { Saved, Wine } from './types'

export interface Account {
  status: 'connecting' | 'local' | 'synced' | 'saving' | 'offline'
  name?: string
  avatar?: string
}

type Snap = { exists: boolean; data: () => unknown; metadata?: { fromCache?: boolean } }
type QSnap = { docs: (Snap & { id: string })[]; metadata?: { fromCache?: boolean } }
type DocRef = { set: (v: unknown) => Promise<void>; onSnapshot: (ok: (s: Snap) => void, err?: (e: unknown) => void) => () => void }
type ColRef = { doc: (id: string) => DocRef; onSnapshot: (ok: (s: QSnap) => void, err?: (e: unknown) => void) => () => void }
type Db = { doc: (p: string) => DocRef; collection: (p: string) => ColRef }
type User = { id: () => Promise<string>; me: () => Promise<{ name?: string; avatar?: string; image?: string } | null> }

export const use = async <T,>(name: string): Promise<T | null> => {
  const c = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude
  if (!c?.use) return null
  try { return (await c.use(name)) as T | null } catch { return null }
}

const strip = (s: Saved): Saved => ({ ...s, customWines: s.customWines.map(w => ({ ...w, photo: undefined, cutout: undefined })) })
const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export function startSync(h: {
  get: () => Saved
  load: (s: Saved) => void
  images: (m: Record<string, Pick<Wine, 'photo' | 'cutout'>>) => void
  status: (a: Account) => void
}) {
  let stopped = false
  let doc: DocRef | null = null
  let pics: ColRef | null = null
  let ready = false          // the account copy has been read once
  let pushed = 0             // updatedAt of the last copy written or read
  let timer = 0
  let who: Pick<Account, 'name' | 'avatar'> = {}
  const sent = new Set<string>()
  const unsubs: (() => void)[] = []
  const say = (status: Account['status']) => !stopped && h.status({ status, ...who })

  const push = async () => {
    if (!doc || !ready) return
    const s = h.get()
    if (s.updatedAt <= pushed) return
    say('saving')
    try {
      await doc.set(clean(strip(s)))
      pushed = s.updatedAt
      say('synced')
    } catch { say('offline') }
    for (const w of s.customWines) {
      if (!pics || sent.has(w.id) || (!w.photo && !w.cutout)) continue
      sent.add(w.id)
      pics.doc(w.id).set(clean({ photo: w.photo ?? null, cutout: w.cutout ?? null })).catch(() => { /* too large for the account copy: stays on this device */ })
    }
  }

  ;(async () => {
    const timeout = new Promise<null>(r => setTimeout(() => r(null), 20000))
    const [user, db] = await Promise.race([Promise.all([use<User>('user'), use<Db>('db')]), timeout.then(() => [null, null] as const)])
    if (stopped) return
    if (!user || !db) { say('local'); return }
    let id = ''
    try { id = await user.id() } catch { /* not signed in */ }
    if (!id) { say('local'); return }
    try {
      const me = await user.me()
      who = { name: me?.name || undefined, avatar: me?.avatar || me?.image || undefined }
    } catch { /* name is optional */ }
    doc = db.doc(`data/users/${id}/cellar`)
    pics = db.collection(`data/users/${id}/lists/photos`)
    say('connecting')
    const guard = setTimeout(() => { if (!ready) say('offline') }, 10000)
    unsubs.push(doc.onSnapshot(snap => {
      if (snap.metadata?.fromCache && !snap.exists) return
      clearTimeout(guard)
      if (snap.exists) {
        const remote = snap.data() as Saved
        const first = !ready
        ready = true
        // first read: the account copy wins over this device's sample data
        if (first || remote.updatedAt > h.get().updatedAt) { pushed = remote.updatedAt; h.load(remote) }
        else if (remote.updatedAt < h.get().updatedAt) void push()
        say('synced')
      } else {
        ready = true
        pushed = 0
        void push()
      }
    }, () => say('offline')))
    unsubs.push(pics.onSnapshot(q => {
      const m: Record<string, Pick<Wine, 'photo' | 'cutout'>> = {}
      for (const d of q.docs) {
        const v = d.data() as { photo?: string | null; cutout?: string | null }
        sent.add(d.id)
        m[d.id] = { photo: v.photo ?? undefined, cutout: v.cutout ?? undefined }
      }
      h.images(m)
    }, () => { /* photos are optional */ }))
  })()

  return {
    changed(s: Saved) {
      if (!doc || !ready || s.updatedAt <= pushed) return
      clearTimeout(timer)
      timer = window.setTimeout(() => void push(), 900)
    },
    stop() { stopped = true; clearTimeout(timer); unsubs.forEach(u => u()) },
  }
}

/**
 * The same, for the public site: the cellar in Firebase (see fire.ts). There
 * are no live updates over REST, so it checks again every 30 seconds and
 * whenever the app comes back to the screen; the newest copy wins.
 */
export function startFireSync(h: Parameters<typeof startSync>[0]) {
  let stopped = false, ready = false, pushed = 0, timer = 0, busy = false
  const sent = new Set<string>()
  const say = (status: Account['status']) => !stopped && h.status({ status })

  const pull = async () => {
    if (busy) return
    busy = true
    try {
      const f = await import('./fire')
      const r = await f.getCellar()
      if (stopped) return
      const first = !ready
      ready = true
      if (r && r.t > h.get().updatedAt) { pushed = r.t; h.load(r.saved as Saved) }
      else if (r && r.t === h.get().updatedAt) pushed = r.t
      const ahead = !r || r.t < h.get().updatedAt
      if (first) {
        const ps = await f.getPhotos().catch(() => [])
        const m: Record<string, Pick<Wine, 'photo' | 'cutout'>> = {}
        for (const p of ps) { sent.add(decodeURIComponent(p.id)); m[decodeURIComponent(p.id)] = { photo: p.photo || undefined, cutout: p.cutout || undefined } }
        if (ps.length) h.images(m)
      }
      say('synced')
      if (ahead) { busy = false; await push() }
    } catch { say('offline') } finally { busy = false }
  }

  const push = async () => {
    if (!ready || busy) return
    const s = h.get()
    if (s.updatedAt <= pushed) return
    busy = true
    say('saving')
    try {
      const f = await import('./fire')
      await f.putCellar(clean(strip(s)), s.updatedAt)
      pushed = s.updatedAt
      say('synced')
      for (const w of s.customWines) {
        if (sent.has(w.id) || (!w.photo && !w.cutout)) continue
        sent.add(w.id)
        f.putPhoto(w.id, { photo: w.photo, cutout: w.cutout }).catch(() => { /* too large: stays on this device */ })
      }
    } catch { say('offline') } finally { busy = false }
  }

  say('connecting')
  void pull()
  const iv = window.setInterval(() => void pull(), 30000)
  const vis = () => { if (document.visibilityState === 'visible') void pull() }
  document.addEventListener('visibilitychange', vis)
  // the signal is back: catch up at once
  const back = () => void pull()
  addEventListener('online', back)

  return {
    changed(s: Saved) {
      if (!ready || s.updatedAt <= pushed) return
      clearTimeout(timer)
      timer = window.setTimeout(() => void push(), 1200)
    },
    stop() { stopped = true; clearTimeout(timer); clearInterval(iv); document.removeEventListener('visibilitychange', vis); removeEventListener('online', back) },
  }
}
