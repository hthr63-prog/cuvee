/**
 * Accounts: a username and a password chosen in the app, no Google, no
 * e-mail.
 *
 * Where an account lives depends on what this visitor's view may do:
 *
 * - cloud: the visitor is signed in to Claude and may save to the app's
 *   database (the owner, or a friend the owner invited to the app as an
 *   editor). The account record sits at accounts/<claude id>, which only
 *   that person and the owner can read; the cellar itself stays at
 *   data/users/<claude id>/, which nobody else can read, the owner
 *   included. One account per Claude account. It follows the person to any
 *   device where they open the link.
 * - device: anyone else who has the link (that is how outside visitors of a
 *   shared page are treated: they may read, never save). The account and
 *   its cellar are kept in this browser only, like a local app.
 *
 * Passwords are never stored: only a salted PBKDF2-SHA-256 hash. The owner
 * (the admin) can reset a password. For a cloud account the owner writes
 * a new hash into the record. For a device account the owner publishes a
 * reset under resets/<name key>, which the friend's browser picks up the
 * next time they log in with the temporary password.
 */
import { use } from './sync'

export type Mode = 'cloud' | 'device' | 'fire'

export interface Cred { salt: string; hash: string; iter: number; pwAt: number; mustChange?: boolean }
export interface CloudRecord extends Cred { name: string; key: string; createdAt: number; lastSeen?: number }
export interface DeviceRecord extends Cred { name: string; key: string; createdAt: number }
export interface Session { mode: Mode; key: string; id?: string; pwAt: number }

/** What the gate hands the app once someone is in. */
export interface Me { mode: Mode; key: string; name: string; id?: string; owner: boolean; mustChange?: boolean }

type Snap = { exists: boolean; data: () => unknown }
type DocRef = { get: () => Promise<Snap>; set: (v: unknown) => Promise<void>; update: (v: unknown) => Promise<void> }
type QSnap = { docs: (Snap & { id: string })[] }
type ColRef = { get: () => Promise<QSnap> }
export type Db = { doc: (p: string) => DocRef; collection: (p: string) => ColRef }
type User = { id: () => Promise<string | null>; isOwner: () => Promise<boolean>; can?: (n: string) => Promise<boolean | null> }

export const ITER = 150_000
const SESSION = 'cuvee-session'
const DEVICE = 'cuvee-accounts'

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map(h => parseInt(h, 16)))

export const cryptoOk = () => typeof crypto !== 'undefined' && !!crypto.subtle

/** One spelling per name: case and Unicode form don't make a new user. */
export const normName = (s: string) => s.normalize('NFC').trim()
export const nameKey = (s: string) => 'u' + hex(new TextEncoder().encode(normName(s).toLowerCase())).slice(0, 120)
export const nameProblem = (s: string) => {
  const n = normName(s)
  if (n.length < 2) return 'שם המשתמש קצר מדי (לפחות 2 תווים)'
  if (n.length > 24) return 'שם המשתמש ארוך מדי (עד 24 תווים)'
  if (!/^[\p{L}\p{N}._-]+$/u.test(n)) return 'אפשר להשתמש באותיות, ספרות, נקודה, מקף וקו תחתון, בלי רווחים'
  return ''
}
export const passwordProblem = (p: string, name = '') => {
  if (p.length < 8) return 'הסיסמה צריכה להיות לפחות 8 תווים'
  if (name && p.toLowerCase() === normName(name).toLowerCase()) return 'הסיסמה לא יכולה להיות שם המשתמש'
  if (/^(.)\1+$/.test(p) || /^(12345678|password|qwerty)/i.test(p)) return 'הסיסמה קלה מדי לניחוש'
  return ''
}

async function derive(password: string, salt: Uint8Array, iter: number) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, k, 256))
}

export async function makeCred(password: string, mustChange = false): Promise<Cred> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { salt: hex(salt), hash: await derive(password, salt, ITER), iter: ITER, pwAt: Date.now(), ...(mustChange ? { mustChange: true } : {}) }
}

export async function check(password: string, c: Pick<Cred, 'salt' | 'hash' | 'iter'>) {
  const h = await derive(password, unhex(c.salt), c.iter || ITER)
  // compare every character so the time taken says nothing about the hash
  let d = h.length ^ c.hash.length
  for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ (c.hash.charCodeAt(i) || 0)
  return d === 0
}

/** A temporary password the admin reads out to a friend: no look-alike letters. */
export function tempPassword() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789'
  const r = crypto.getRandomValues(new Uint8Array(10))
  const s = [...r].map(x => a[x % a.length]).join('')
  return `${s.slice(0, 5)}-${s.slice(5)}`
}

// ---- this browser ----------------------------------------------------------

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : d } catch { return d } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }

export const deviceAccounts = () => read<Record<string, DeviceRecord>>(DEVICE, {})
export const saveDeviceAccount = (r: DeviceRecord) => write(DEVICE, { ...deviceAccounts(), [r.key]: r })
export const forgetDeviceAccount = (key: string) => { const all = deviceAccounts(); delete all[key]; write(DEVICE, all) }
export const storageOk = () => write('cuvee-probe', 1)

export const getSession = () => read<Session | null>(SESSION, null)
export const setSession = (s: Session | null) => { try { if (s) localStorage.setItem(SESSION, JSON.stringify(s)); else localStorage.removeItem(SESSION) } catch { /* private mode */ } }

/** Where each account keeps its cellar in this browser. */
export const cellarKey = (me: Pick<Me, 'mode' | 'key' | 'id'>) => `cuvee-cellar-v3:${me.mode}:${me.mode === 'cloud' ? me.id : me.key}`
/** The cellar this browser kept before accounts existed. */
export const LEGACY = 'cuvee-cellar-v2'
export const legacyCellar = () => {
  const s = read<{ updatedAt?: number; fridges?: unknown[] } | null>(LEGACY, null)
  return s && (s.updatedAt ?? 0) > 0 && Array.isArray(s.fridges) ? s : null
}

// ---- the platform ----------------------------------------------------------

export interface Env { db: Db | null; id: string | null; owner: boolean; canWrite: boolean | null }

/** Who is looking, and what their view may do. Never rejects. */
export async function detect(ms = 20000): Promise<Env> {
  const none: Env = { db: null, id: null, owner: false, canWrite: false }
  const timeout = new Promise<null>(r => setTimeout(() => r(null), ms))
  const got = await Promise.race([Promise.all([use<User>('user'), use<Db>('db')]), timeout])
  if (!got) return none
  const [user, db] = got
  if (!user || !db) return { ...none, db }
  const [id, owner, can] = await Promise.all([
    user.id().catch(() => null),
    user.isOwner().catch(() => false),
    user.can ? user.can('data.write').catch(() => null) : Promise.resolve(null),
  ])
  return { db, id: id || null, owner: !!owner, canWrite: can }
}

const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export const cloud = {
  async get(db: Db, id: string) {
    const s = await db.doc(`accounts/${id}`).get()
    return s.exists ? s.data() as CloudRecord : null
  },
  /** Throws if this view may not save (the caller then falls back to the device). */
  async create(db: Db, id: string, rec: CloudRecord) {
    await db.doc(`accounts/${id}`).set(clean(rec))
    db.doc(`names/${rec.key}`).set({ at: rec.createdAt }).catch(() => { /* the name list is a convenience */ })
  },
  async nameTaken(db: Db, key: string) {
    try { return (await db.doc(`names/${key}`).get()).exists } catch { return false }
  },
  update: (db: Db, id: string, patch: Partial<CloudRecord>) => db.doc(`accounts/${id}`).update(clean(patch)),
  /** Owner only: every cloud account. */
  async list(db: Db) {
    const q = await db.collection('accounts').get()
    return q.docs.map(d => ({ id: d.id, ...(d.data() as CloudRecord) }))
  },
}

export interface Reset extends Cred { at: number }
export const resets = {
  async get(db: Db, key: string) {
    try { const s = await db.doc(`resets/${key}`).get(); return s.exists ? s.data() as Reset : null } catch { return null }
  },
  put: (db: Db, key: string, c: Cred) => db.doc(`resets/${key}`).set(clean({ ...c, at: Date.now() })),
}
