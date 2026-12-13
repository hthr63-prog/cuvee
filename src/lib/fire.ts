/**
 * The public site (GitHub Pages): accounts and the cellar live in Firebase,
 * so anyone with the link can use the app, with or without Claude.
 *
 * - Sign-in is Firebase Auth's e-mail/password, through its REST API. The
 *   "e-mail" is made up from the username (a hash of it), so nobody is ever
 *   asked for a real address: `u<hash>.<v>@cuvee.app`.
 * - cuvee_names/<key> maps a username to the account that owns it now (uid)
 *   and its generation v. The admin resets a password by creating a fresh
 *   sign-in for generation v+1 with a temporary password and pointing the
 *   name at it; the person must then choose their own password.
 * - cuvee_cellars/<key> holds the cellar (as JSON text), photos one per
 *   document below it. Firestore rules let only the uid that the name points
 *   at read or write it (firestore-cuvee.rules).
 * - cuvee_admins/<uid> marks the admin. It is created by hand in the
 *   Firebase console, once.
 *
 * Nothing secret is in here: the API key is a public identifier, limited
 * in Google Cloud to this site's domain; the rules do the protecting.
 */

declare global { interface Window { CUVEE_CONFIG?: { firebase?: { key?: string; project?: string } } } }

const CFG = (typeof window !== 'undefined' && window.CUVEE_CONFIG?.firebase) || {}
export const FIRE = !!(CFG.key && CFG.project)

export interface FireSession { key: string; name: string; uid: string; idToken: string; refresh: string; exp: number }
export interface NameDoc { uid: string; v: number; name: string; createdAt: number; lastSeen?: number; mustChange?: boolean }

const LS = 'cuvee-fire'
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
const read = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null') as FireSession | null } catch { return null } }
const save = (s: FireSession | null) => { try { if (s) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS) } catch { /* private mode */ } }

let S: FireSession | null = FIRE ? read() : null
export const session = () => S
export const signOut = () => { S = null; save(null) }

export async function fireKey(name: string) {
  const n = name.normalize('NFC').trim().toLowerCase()
  return 'u' + hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cuvee:' + n))).slice(0, 40)
}
const email = (key: string, v: number) => `${key}.${v}@cuvee.app`

export class FireError extends Error { code: string; constructor(code: string) { super(code); this.code = code } }
const MSG: Record<string, string> = {
  EMAIL_EXISTS: 'השם הזה כבר תפוס. נסו שם אחר',
  INVALID_LOGIN_CREDENTIALS: 'שם המשתמש או הסיסמה שגויים', INVALID_PASSWORD: 'שם המשתמש או הסיסמה שגויים', EMAIL_NOT_FOUND: 'שם המשתמש או הסיסמה שגויים',
  NO_USER: 'שם המשתמש או הסיסמה שגויים',
  WEAK_PASSWORD: 'הסיסמה קצרה מדי (לפחות 8 תווים)',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'יותר מדי ניסיונות. חכו כמה דקות ונסו שוב',
  OPERATION_NOT_ALLOWED: 'ההתחברות עוד לא הופעלה באתר', CONFIGURATION_NOT_FOUND: 'ההתחברות עוד לא הופעלה באתר',
  PERMISSION_DENIED: 'השמירה בענן עוד לא הופעלה באתר (כללי Firestore)',
  NAME_TAKEN: 'השם הזה כבר תפוס. נסו שם אחר',
  EXPIRED: 'צריך להתחבר מחדש',
  BAD_CODE: 'הקוד לא תקין או שכבר הוחלף. בקשו קוד חדש',
  FAILED_PRECONDITION: 'המקרר השתנה בינתיים. נסו שוב',
}
export const fireMessage = (e: unknown) => MSG[String((e as FireError)?.code || '').split(' ')[0].split(':')[0]] || 'משהו השתבש. בדקו את החיבור ונסו שוב'

async function auth(path: string, body: unknown) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${CFG.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new FireError(j?.error?.message || 'ERR')
  return j as { localId: string; idToken: string; refreshToken: string; expiresIn: string }
}

async function token() {
  if (!S) throw new FireError('EXPIRED')
  if (Date.now() < S.exp) return S.idToken
  const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${CFG.key}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.refresh) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) { signOut(); throw new FireError('EXPIRED') }
  S = { ...S, idToken: j.id_token, refresh: j.refresh_token, exp: Date.now() + ((+j.expires_in || 3600) - 60) * 1000 }
  save(S)
  return S.idToken
}

// ---- Firestore, through REST, with flat documents ---------------------------

type Val = string | number | boolean | null | string[]
const one = (v: Exclude<Val, string[]>) => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: v }
const enc = (o: Record<string, Val | undefined>) => ({
  fields: Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) =>
    [k, Array.isArray(v) ? { arrayValue: { values: v.map(x => one(x)) } } : one(v as Exclude<Val, string[]>)])),
})
type FsVal = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; nullValue?: null; arrayValue?: { values?: FsVal[] } }
const val = (v: FsVal): unknown => v.arrayValue ? (v.arrayValue.values ?? []).map(val) : v.stringValue ?? (v.integerValue !== undefined ? +v.integerValue : v.doubleValue ?? v.booleanValue ?? null)
const dec = (d: { fields?: Record<string, FsVal> }) => Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, val(v)]))

const base = () => `https://firestore.googleapis.com/v1/projects/${CFG.project}/databases/(default)/documents`
async function fs(path: string, opt: RequestInit = {}, anon = false) {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (!anon || S) h.Authorization = 'Bearer ' + await token()
  const r = await fetch(`${base()}/${path}`, { ...opt, headers: h })
  if (r.status === 404) return null
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new FireError(j?.error?.status || 'ERR')
  return j
}
const mask = (o: Record<string, unknown>) => Object.keys(o).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&')

export async function getName(key: string) {
  const d = await fs(`cuvee_names/${key}`, {}, true)
  return d ? dec(d) as unknown as NameDoc : null
}
const patchName = (key: string, patch: Partial<NameDoc>) => fs(`cuvee_names/${key}?${mask(patch)}`, { method: 'PATCH', body: JSON.stringify(enc(patch as Record<string, Val>)) })

function begin(key: string, name: string, j: { localId: string; idToken: string; refreshToken: string; expiresIn: string }) {
  S = { key, name, uid: j.localId, idToken: j.idToken, refresh: j.refreshToken, exp: Date.now() + ((+j.expiresIn || 3600) - 60) * 1000 }
  save(S)
  return S
}

export async function fireSignUp(name: string, password: string) {
  const key = await fireKey(name)
  if (await getName(key)) throw new FireError('NAME_TAKEN')
  // a sign-up that broke half-way left the sign-in without its name: finish it
  const j = await auth('signUp', { email: email(key, 1), password, returnSecureToken: true }).catch(async e => {
    if ((e as FireError).code !== 'EMAIL_EXISTS') throw e
    return auth('signInWithPassword', { email: email(key, 1), password, returnSecureToken: true }).catch(() => { throw new FireError('NAME_TAKEN') })
  })
  begin(key, name.normalize('NFC').trim(), j)
  const doc: NameDoc = { uid: j.localId, v: 1, name: name.normalize('NFC').trim(), createdAt: Date.now(), lastSeen: Date.now() }
  // create only: fails if someone claimed the name a moment earlier
  await fs(`cuvee_names?documentId=${key}`, { method: 'POST', body: JSON.stringify(enc(doc as unknown as Record<string, Val>)) })
    .catch(e => { signOut(); throw (e as FireError).code === 'ALREADY_EXISTS' ? new FireError('NAME_TAKEN') : e })
  return { s: S!, doc }
}

export async function fireSignIn(name: string, password: string) {
  const key = await fireKey(name)
  const doc = await getName(key)
  if (!doc) throw new FireError('NO_USER')
  const j = await auth('signInWithPassword', { email: email(key, doc.v), password, returnSecureToken: true })
  if (j.localId !== doc.uid) throw new FireError('NO_USER')
  begin(key, doc.name, j)
  patchName(key, { lastSeen: Date.now() }).catch(() => { /* not important */ })
  return { s: S!, doc }
}

/** The signed-in person's name record, fresh: a reset by the admin ends old sessions. */
export async function fireResume() {
  const me = S
  if (!me) return null
  // no answer within a few seconds (no signal, or a weak one) counts as offline: the cellar opens from this device
  const late = new Promise<undefined>(r => setTimeout(() => r(undefined), navigator.onLine === false ? 0 : 6000))
  const doc = await Promise.race([getName(me.key).catch(() => undefined), late])
  if (doc === undefined) return { s: me, doc: null }   // offline: keep going on this device
  if (!doc || doc.uid !== me.uid) { if (S === me) signOut(); return null }
  return { s: me, doc }
}

export async function fireChangePassword(current: string, next: string) {
  if (!S) throw new FireError('EXPIRED')
  const doc = await getName(S.key)
  if (!doc) throw new FireError('NO_USER')
  await auth('signInWithPassword', { email: email(S.key, doc.v), password: current, returnSecureToken: true })
  const j = await auth('update', { idToken: await token(), password: next, returnSecureToken: true })
  S = { ...S, idToken: j.idToken, refresh: j.refreshToken, exp: Date.now() + ((+j.expiresIn || 3600) - 60) * 1000 }
  save(S)
  if (doc.mustChange) await patchName(S.key, { mustChange: false })
}

export async function fireIsAdmin() {
  if (!S) return false
  if (navigator.onLine === false) return false
  try { return !!(await Promise.race([fs(`cuvee_admins/${S.uid}`), new Promise(r => setTimeout(() => r(null), 5000))])) } catch { return false }
}

/** Admin: everyone who signed up. */
export async function fireList() {
  const j = await fs('cuvee_names?pageSize=300')
  return ((j?.documents ?? []) as { name: string; fields: Record<string, FsVal> }[])
    .map(d => ({ key: d.name.split('/').pop()!, ...(dec(d) as unknown as NameDoc) }))
}

/** Admin: a fresh sign-in with a temporary password, and the name moved onto it. */
export async function fireReset(key: string, temp: string) {
  const doc = await getName(key)
  if (!doc) throw new FireError('NO_USER')
  for (let v = doc.v + 1; v < doc.v + 6; v++) {
    try {
      const j = await auth('signUp', { email: email(key, v), password: temp, returnSecureToken: true })
      await patchName(key, { uid: j.localId, v, mustChange: true })
      return
    } catch (e) { if ((e as FireError).code !== 'EMAIL_EXISTS') throw e }
  }
  throw new FireError('ERR')
}

// ---- the cellar --------------------------------------------------------------

export async function getCellar() {
  if (!S) return null
  const d = await fs(`cuvee_cellars/${S.key}`)
  if (!d) return null
  const o = dec(d) as { data?: string; t?: number }
  try { return o.data ? { saved: JSON.parse(o.data) as unknown, t: o.t ?? 0 } : null } catch { return null }
}
export async function putCellar(saved: unknown, t: number) {
  if (!S) throw new FireError('EXPIRED')
  await fs(`cuvee_cellars/${S.key}`, { method: 'PATCH', body: JSON.stringify(enc({ data: JSON.stringify(saved), t })) })
}
export async function getPhotos() {
  if (!S) return []
  const j = await fs(`cuvee_cellars/${S.key}/photos?pageSize=300`)
  return ((j?.documents ?? []) as { name: string; fields: Record<string, FsVal> }[]).map(d => ({ id: d.name.split('/').pop()!, ...(dec(d) as { photo?: string; cutout?: string }) }))
}
/**
 * The person's right to be forgotten: the cellar and its photos are emptied and
 * the sign-in is deleted. The username stays reserved, pointing at nobody.
 */
export async function fireDeleteMe(shared: { id: string; owner: boolean }[] = []) {
  if (!S) throw new FireError('EXPIRED')
  // shared fridges: the ones I made go away, from the others I step out
  for (const f of shared) await (f.owner ? fridgeDelete(f.id) : fridgeDrop(f.id, S.uid, S.name)).catch(() => null)
  const photos = await getPhotos().catch(() => [])
  await Promise.all(photos.map(p => putPhoto(p.id, {}).catch(() => null)))
  await fs(`cuvee_cellars/${S.key}`, { method: 'PATCH', body: JSON.stringify(enc({ data: '{}', t: Date.now() })) })
  await auth('delete', { idToken: await token() })
  signOut()
}
export const putPhoto = (id: string, p: { photo?: string; cutout?: string }) =>
  fs(`cuvee_cellars/${S!.key}/photos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(enc({ photo: p.photo ?? null, cutout: p.cutout ?? null })) })

// ---- a fridge shared by a few people ----------------------------------------
/*
 * cuvee_fridges/<id>: one fridge that several accounts open as their own. Each person keeps
 * their own taste, journal and Alex; only the fridge (model, shelves, temperatures, bottles)
 * is shared. `members` are the accounts (uids) that may open it, `people` their names, in the
 * same order. Joining needs the invite code (<id>.<join>): the rules let a person add only
 * themselves, and only by quoting the secret `join`. The owner can take people out or change
 * the code; anyone else can only leave.
 */
export interface FridgeDoc { data: string; t: number; members: string[]; people: string[]; owner: string; join?: string; updateTime: string }

const docName = (p: string) => `projects/${CFG.project}/databases/(default)/documents/${p}`
async function commit(writes: unknown[]) {
  const r = await fetch(`${base()}:commit`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ writes }) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new FireError(r.status === 404 ? 'NOT_FOUND' : j?.error?.status || 'ERR')
}
const strs = (a: string[]) => ({ values: a.map(x => ({ stringValue: x })) })
const rand = (n: number) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('') }
export const me = () => S && { uid: S.uid, name: S.name }

export async function fridgeGet(id: string): Promise<FridgeDoc | null> {
  const d = await fs(`cuvee_fridges/${id}`)
  if (!d) return null
  return { ...(dec(d) as unknown as Omit<FridgeDoc, 'updateTime'>), updateTime: d.updateTime }
}
/** Share one of my fridges: returns its id and the invite code. */
export async function fridgeCreate(data: string, t: number) {
  if (!S) throw new FireError('EXPIRED')
  const id = rand(20), join = rand(16)
  await fs(`cuvee_fridges?documentId=${id}`, { method: 'POST', body: JSON.stringify(enc({ data, t, members: [S.uid], people: [S.name], owner: S.uid, join })) })
  return { id, code: `${id}.${join}` }
}
/** Save the fridge, only over the copy I last read (otherwise: FAILED_PRECONDITION, read and merge first). */
export const fridgePut = (id: string, data: string, t: number, updateTime: string) =>
  fs(`cuvee_fridges/${id}?updateMask.fieldPaths=data&updateMask.fieldPaths=t&currentDocument.updateTime=${encodeURIComponent(updateTime)}`, { method: 'PATCH', body: JSON.stringify(enc({ data, t })) })
export const parseCode = (code: string) => { const m = code.trim().match(/([a-z2-9]{20})\.([a-z2-9]{16})/); return m ? { id: m[1], join: m[2] } : null }
export async function fridgeJoin(code: string) {
  if (!S) throw new FireError('EXPIRED')
  const c = parseCode(code)
  if (!c) throw new FireError('BAD_CODE')
  await commit([{ update: { name: docName(`cuvee_fridges/${c.id}`), fields: { proof: { stringValue: c.join } } }, updateMask: { fieldPaths: ['proof'] },
    updateTransforms: [{ fieldPath: 'members', appendMissingElements: strs([S.uid]) }, { fieldPath: 'people', appendMissingElements: strs([S.name]) }], currentDocument: { exists: true } }])
    .catch(e => { throw new FireError((e as FireError).code === 'PERMISSION_DENIED' || (e as FireError).code === 'NOT_FOUND' ? 'BAD_CODE' : (e as FireError).code) })
  return c.id
}
/** Take someone out (the owner), or myself (anyone but the owner). */
export async function fridgeDrop(id: string, uid: string, name: string) {
  await commit([{ update: { name: docName(`cuvee_fridges/${id}`), fields: {} }, updateMask: { fieldPaths: [] },
    updateTransforms: [{ fieldPath: 'members', removeAllFromArray: strs([uid]) }, { fieldPath: 'people', removeAllFromArray: strs([name]) }], currentDocument: { exists: true } }])
}
/** The owner: a new code, so the old one stops working. */
export async function fridgeNewCode(id: string) {
  const join = rand(16)
  await fs(`cuvee_fridges/${id}?updateMask.fieldPaths=join`, { method: 'PATCH', body: JSON.stringify(enc({ join })) })
  return `${id}.${join}`
}
export const fridgeDelete = (id: string) => fs(`cuvee_fridges/${id}`, { method: 'DELETE' })
export const fridgePhotoPut = (id: string, wid: string, p: { photo?: string; cutout?: string }) =>
  fs(`cuvee_fridges/${id}/photos/${encodeURIComponent(wid)}`, { method: 'PATCH', body: JSON.stringify(enc({ photo: p.photo ?? null, cutout: p.cutout ?? null })) })
export async function fridgePhotos(id: string) {
  const j = await fs(`cuvee_fridges/${id}/photos?pageSize=300`)
  return ((j?.documents ?? []) as { name: string; fields: Record<string, FsVal> }[]).map(d => ({ id: decodeURIComponent(d.name.split('/').pop()!), ...(dec(d) as { photo?: string; cutout?: string }) }))
}
