import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import mark from '../assets/brand/logo-mark.svg'
import {
  ITER, check, cellarKey, cloud, cryptoOk, deviceAccounts, detect, getSession, legacyCellar, makeCred, nameKey, nameProblem,
  normName, passwordProblem, resets, saveDeviceAccount, setSession, storageOk, type CloudRecord, type DeviceRecord, type Env, type Me,
} from '../lib/auth'
import { CellarProvider } from '../lib/store'
import { LegalLinks } from './Legal'
import { currentLang } from '../lib/i18n'
import { FIRE, fireChangePassword, fireIsAdmin, fireMessage, fireResume, fireSignIn, fireSignUp, signOut as fireSignOut, type FireSession, type NameDoc } from '../lib/fire'

const fireMe = async (s: FireSession, doc: NameDoc | null): Promise<Me> =>
  ({ mode: 'fire', key: s.key, name: doc?.name ?? s.name, id: s.uid, owner: await fireIsAdmin(), mustChange: doc?.mustChange })

export function Mark({ className = '' }: { className?: string }) {
  return <img src={mark} alt="" className={className} draggable={false} />
}

interface Auth { me: Me; env: Env | null; logout: () => void; changed: (me: Me) => void }
const A = createContext<Auth | null>(null)
export const useAuth = () => { const a = useContext(A); if (!a) throw new Error('useAuth outside gate'); return a }

type Phase =
  | { t: 'detecting' }
  | { t: 'form' }
  | { t: 'change'; me: Me }
  | { t: 'in'; me: Me }

/**
 * Nobody reaches a cellar without an account. Works out where accounts can
 * live for this visitor (see lib/auth), restores a session, or shows the
 * log-in and sign-up screens.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [env, setEnv] = useState<Env | null>(null)
  const [phase, setPhase] = useState<Phase>({ t: 'detecting' })
  const [rec, setRec] = useState<CloudRecord | null>(null)
  const [slow, setSlow] = useState(false)
  const [forceDevice, setForceDevice] = useState(false)
  const [adopt, setAdopt] = useState<unknown>(undefined)

  useEffect(() => {
    let live = true
    const t = setTimeout(() => setSlow(true), 8000)
    ;(async () => {
      if (FIRE) {
        // the public site: Firebase accounts, nothing from Claude
        setEnv({ db: null, id: null, owner: false, canWrite: false })
        const r = await fireResume()
        if (!live) return
        if (r) enter(await fireMe(r.s, r.doc))
        else setPhase({ t: 'form' })
        return
      }
      const e = await detect()
      if (!live) return
      setEnv(e)
      let r: CloudRecord | null = null
      if (e.db && e.id) r = await cloud.get(e.db, e.id).catch(() => null)
      if (!live) return
      setRec(r)
      // a remembered session lets the person straight in, until the password changes
      const s = getSession()
      if (s?.mode === 'cloud' && r && s.id === e.id && s.pwAt === r.pwAt) {
        enter({ mode: 'cloud', key: r.key, name: r.name, id: e.id!, owner: e.owner, mustChange: r.mustChange }, e, r)
      } else if (s?.mode === 'device') {
        const d = deviceAccounts()[s.key]
        if (d && d.pwAt === s.pwAt) enter({ mode: 'device', key: d.key, name: d.name, owner: false, mustChange: d.mustChange }, e)
        else setPhase({ t: 'form' })
      } else setPhase({ t: 'form' })
    })()
    return () => { live = false; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function enter(me: Me, e: Env | null = env, r: CloudRecord | null = rec) {
    if (me.mode === 'cloud' && e?.db && e.id) cloud.update(e.db, e.id, { lastSeen: Date.now() }).catch(() => { /* not important */ })
    setPhase(me.mustChange ? { t: 'change', me } : { t: 'in', me })
    if (me.mode === 'cloud' && r) setSession({ mode: 'cloud', key: r.key, id: me.id, pwAt: r.pwAt })
  }

  const logout = () => { setSession(null); fireSignOut(); setAdopt(undefined); setPhase({ t: 'form' }) }

  const mode: 'cloud' | 'device' | 'fire' = FIRE ? 'fire' : !forceDevice && env?.db && env.id && env.canWrite !== false ? 'cloud' : 'device'

  if (phase.t === 'in') {
    const me = phase.me
    return (
      <A.Provider value={{ me, env, logout, changed: m => setPhase({ t: 'in', me: m }) }}>
        <CellarProvider key={cellarKey(me)} me={me} ls={cellarKey(me)} adopt={adopt}>
          {children}
        </CellarProvider>
      </A.Provider>
    )
  }

  return (
    <Shell>
      <AnimatePresence mode="wait">
        {phase.t === 'detecting' ? (
          <motion.div key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid justify-items-center gap-4 text-center">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-gold border-t-transparent" />
            <p className="text-mist">פותחים את המרתף…</p>
            {slow && (
              <button type="button" className="text-sm text-gold-2 underline underline-offset-4" onClick={() => { setForceDevice(true); setEnv(e => e ?? { db: null, id: null, owner: false, canWrite: false }); setPhase({ t: 'form' }) }}>
                ממשיכים במכשיר הזה
              </button>
            )}
          </motion.div>
        ) : phase.t === 'change' ? (
          <motion.div key="c" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <ChangePassword me={phase.me} env={env} forced onDone={me => setPhase({ t: 'in', me })} />
          </motion.div>
        ) : (
          <motion.div key="f" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Forms env={env} mode={mode} rec={rec} onCloudFail={() => setForceDevice(true)}
              onIn={(me, r, adoptData) => { if (r) setRec(r); setAdopt(adoptData); enter(me, env, r ?? rec) }} />
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-svh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_0%,rgb(125_26_49/.35),transparent_70%),radial-gradient(60%_40%_at_50%_100%,rgb(212_175_55/.08),transparent_70%)]" />
      <div className="relative w-full max-w-[420px]">
        <div className="mb-8 grid justify-items-center gap-3 text-center">
          <Mark className="h-20 w-20 drop-shadow-[0_8px_24px_rgb(212_175_55/.25)]" />
          <Brand size="lg" />
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="grid gap-1 text-sm text-mist">{label}
      <input className="field text-base" {...p} />
    </label>
  )
}

function PasswordField({ label, value, onChange, autoComplete, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label className="grid gap-1 text-sm text-mist">{label}
      <span className="relative">
        <input aria-label={label} className="field w-full pe-14 text-base" type={show ? 'text' : 'password'} dir="ltr" value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} required />
        <button type="button" onClick={() => setShow(s => !s)} className="absolute inset-y-0 end-1 my-auto h-9 rounded-lg px-2 text-xs text-gold-2" aria-label={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}>{show ? 'הסתרה' : 'הצגה'}</button>
      </span>
    </label>
  )
}

const card = 'rounded-[28px] border border-white/10 bg-white/[0.04] p-6 shadow-[inset_0_1px_0_rgb(255_255_255/.06),0_30px_80px_-30px_rgb(0_0_0/.9)] backdrop-blur-xl sm:p-7'
const primary = 'min-h-12 w-full rounded-full bg-gradient-to-b from-gold-2 to-gold font-medium text-obsidian transition hover:brightness-105 disabled:opacity-60'

function Forms({ env, mode, rec, onIn, onCloudFail }: {
  env: Env | null; mode: 'cloud' | 'device' | 'fire'; rec: CloudRecord | null
  onIn: (me: Me, rec: CloudRecord | null, adopt?: unknown) => void
  onCloudFail: () => void
}) {
  const local = useMemo(() => Object.values(deviceAccounts()).sort((a, b) => b.createdAt - a.createdAt), [])
  const hasCloud = mode === 'cloud' && !!rec
  const knownFire = useMemo(() => { try { return Object.keys(localStorage).some(k => k.startsWith('cuvee-cellar-v3:fire:')) } catch { return false } }, [])
  const [tab, setTab] = useState<'in' | 'up'>(hasCloud || (mode === 'device' && local.length) || (mode === 'fire' && knownFire) ? 'in' : 'up')
  const [name, setName] = useState(hasCloud ? rec!.name : local[0]?.name ?? '')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const legacy = useMemo(() => (mode === 'device' && !local.length ? legacyCellar() : null), [mode, local.length])
  const [keepLegacy, setKeepLegacy] = useState(true)
  const fails = useRef(0)
  const ok = cryptoOk()
  const store = useMemo(storageOk, [])

  useEffect(() => { setErr(''); setPw(''); setPw2('') }, [tab])

  async function login() {
    if (fails.current >= 5) await new Promise(r => setTimeout(r, 1500 * (fails.current - 4)))
    if (mode === 'fire') {
      try { const r = await fireSignIn(name, pw); return onIn(await fireMe(r.s, r.doc), null) }
      catch (e) { fails.current++; return setErr(fireMessage(e)) }
    }
    if (mode === 'cloud' && rec && env?.id) {
      if (nameKey(name) !== rec.key) { fails.current++; return setErr('שם המשתמש או הסיסמה שגויים') }
      if (!(await check(pw, rec))) { fails.current++; return setErr('שם המשתמש או הסיסמה שגויים') }
      return onIn({ mode: 'cloud', key: rec.key, name: rec.name, id: env.id, owner: env.owner, mustChange: rec.mustChange }, rec)
    }
    const key = nameKey(name)
    let d: DeviceRecord | undefined = deviceAccounts()[key]
    // the admin may have reset this password from afar
    const r = env?.db ? await resets.get(env.db, key) : null
    if (r && d && r.at > d.pwAt && await check(pw, r)) {
      d = { ...d, salt: r.salt, hash: r.hash, iter: r.iter, pwAt: r.at, mustChange: true }
      saveDeviceAccount(d)
    } else if (!d || !(await check(pw, d))) {
      fails.current++
      return setErr(d ? 'שם המשתמש או הסיסמה שגויים' : 'אין משתמש בשם הזה בדפדפן הזה')
    }
    setSession({ mode: 'device', key: d.key, pwAt: d.pwAt })
    onIn({ mode: 'device', key: d.key, name: d.name, owner: false, mustChange: d.mustChange }, null)
  }

  async function signup() {
    const n = normName(name)
    const p = nameProblem(n) || passwordProblem(pw, n) || (pw !== pw2 ? 'הסיסמאות לא זהות' : '')
    if (p) return setErr(p)
    if (mode === 'fire') {
      try { const r = await fireSignUp(n, pw); return onIn(await fireMe(r.s, r.doc), null) }
      catch (e) { return setErr(fireMessage(e)) }
    }
    const key = nameKey(n)
    const cred = await makeCred(pw)
    const base = { name: n, key, createdAt: Date.now(), ...cred }
    if (mode === 'cloud' && env?.db && env.id) {
      if (await cloud.nameTaken(env.db, key)) return setErr('השם הזה כבר תפוס. נסו שם אחר')
      try {
        await cloud.create(env.db, env.id, base)
      } catch {
        // this view may read but not save: keep the account on this device instead
        onCloudFail()
        return setErr('אין לחשבון הזה הרשאה לשמור בענן. אפשר לפתוח משתמש במכשיר הזה (לחצו שוב), או לבקש מהמנהל להזמין אתכם.')
      }
      return onIn({ mode: 'cloud', key, name: n, id: env.id, owner: env.owner }, base)
    }
    if (deviceAccounts()[key]) return setErr('כבר יש משתמש בשם הזה בדפדפן הזה')
    if (!saveDeviceAccount(base)) return setErr('הדפדפן לא מאפשר לשמור כאן נתונים (אולי גלישה בסתר?)')
    setSession({ mode: 'device', key, pwAt: base.pwAt })
    onIn({ mode: 'device', key, name: n, owner: false }, null, legacy && keepLegacy ? legacy : undefined)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setErr(''); setBusy(true)
    try { await (tab === 'in' ? login() : signup()) } catch { setErr('משהו השתבש. נסו שוב') } finally { setBusy(false) }
  }

  if (!ok) return <div className={card}><p>הדפדפן הזה לא תומך בהצפנת הסיסמה. פתחו את הקישור בדפדפן עדכני (Safari, Chrome, Edge).</p></div>

  const cloudHasOne = mode === 'cloud' && !!rec
  return (
    <div className={card}>
      {!cloudHasOne && (
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-white/10 p-1" role="tablist">
          {(['in', 'up'] as const).map(t => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`min-h-10 rounded-full text-sm transition ${tab === t ? 'bg-gold/15 text-gold-2' : 'text-mist hover:text-alabaster'}`}>
              {t === 'in' ? 'כניסה' : 'משתמש חדש'}
            </button>
          ))}
        </div>
      )}
      <h1 className="font-display text-3xl">{tab === 'in' ? (cloudHasOne ? `שלום, ${rec!.name}` : 'ברוכים השבים') : 'פותחים מרתף'}</h1>
      <p className="mt-1 text-sm text-mist">
        {tab === 'in'
          ? cloudHasOne ? 'הקלידו את הסיסמה כדי להיכנס למרתף שלך.' : 'הקלידו שם משתמש וסיסמה.'
          : 'בוחרים שם משתמש וסיסמה. המרתף מתחיל ריק: אתם בוחרים את המקרר ומוסיפים את הבקבוקים.'}
      </p>

      <form onSubmit={submit} className="mt-6 grid gap-4">
        {tab === 'in' && mode === 'device' && local.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {local.map(a => <button key={a.key} type="button" onClick={() => setName(a.name)} className={`min-h-9 rounded-full border px-3 text-sm ${nameKey(name) === a.key ? 'border-gold/60 bg-gold/10' : 'border-white/10 text-mist'}`}>{a.name}</button>)}
          </div>
        )}
        <Field label="שם משתמש" value={name} onChange={e => setName(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required readOnly={cloudHasOne} />
        <PasswordField label="סיסמה" value={pw} onChange={setPw} autoComplete={tab === 'in' ? 'current-password' : 'new-password'} autoFocus={cloudHasOne} />
        {tab === 'up' && <PasswordField label="אימות סיסמה" value={pw2} onChange={setPw2} autoComplete="new-password" />}
        {tab === 'up' && legacy && (
          <label className="flex items-start gap-2 text-sm text-alabaster/85">
            <input type="checkbox" className="mt-1 accent-[#d4af37]" checked={keepLegacy} onChange={e => setKeepLegacy(e.target.checked)} />
            <span>להעביר למשתמש הזה את המרתף שכבר שמור בדפדפן הזה</span>
          </label>
        )}
        {err && <p role="alert" className="text-sm text-[#f0a08a]">{err}</p>}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-obsidian border-t-transparent align-middle" /> : tab === 'in' ? 'כניסה' : 'יצירת משתמש'}
        </button>
      </form>

      <div className="mt-6 grid gap-2 border-t border-white/10 pt-4 text-xs leading-relaxed text-mist">
        {tab === 'in' && <p>שכחתם סיסמה? בקשו מהמנהל של המרתף לאפס אותה. תקבלו סיסמה זמנית, ותתבקשו לבחור חדשה בכניסה.</p>}
        {mode === 'fire'
          ? <p>בלי אימייל ובלי טלפון. המרתף נשמר בענן ועובר איתכם לכל מכשיר: נכנסים עם אותו שם משתמש וסיסמה.</p>
          : mode === 'cloud'
          ? <p>המרתף נשמר בענן ועובר איתכם לכל מכשיר שבו תפתחו את הקישור כשאתם מחוברים ל־Claude. רק אתם רואים אותו.</p>
          : <p>המרתף נשמר בדפדפן הזה בלבד{store ? '' : ' (כרגע הדפדפן חוסם שמירה)'}. כדי שיעבור בין מכשירים, בקשו מהמנהל להזמין אתכם לאפליקציה.</p>}
        <p>{mode === 'fire' ? 'הסיסמה נשמרת מוצפנת אצל Firebase (של Google) ואף אחד לא יכול לקרוא אותה' : `הסיסמה נשמרת מוצפנת (hash עם PBKDF2, ${ITER.toLocaleString('he-IL')} סבבים) ואף אחד לא יכול לקרוא אותה`}. בכל זאת, בחרו סיסמה שאינכם משתמשים בה במקומות אחרים.</p>
      </div>
      <LegalLinks className="mt-6" />
    </div>
  )
}

/** Choose a new password: after a reset (forced) or from the account sheet. */
export function ChangePassword({ me, env, forced, onDone }: { me: Me; env: Env | null; forced?: boolean; onDone: (me: Me) => void }) {
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setErr('')
    const p = passwordProblem(pw, me.name) || (pw !== pw2 ? 'הסיסמאות לא זהות' : '') || (pw === cur ? 'בחרו סיסמה שונה מהקודמת' : '')
    if (p) return setErr(p)
    setBusy(true)
    try {
      if (me.mode === 'fire') {
        try { await fireChangePassword(cur, pw) } catch (e) { setErr(String((e as { code?: string }).code).startsWith('INVALID') ? (forced ? 'הסיסמה הזמנית שגויה' : 'הסיסמה הנוכחית שגויה') : fireMessage(e)); return }
      } else if (me.mode === 'cloud') {
        const e2 = env ?? await detect()
        if (!e2.db || !e2.id) throw new Error('offline')
        const r = await cloud.get(e2.db, e2.id)
        if (!r || !(await check(cur, r))) { setErr('הסיסמה הנוכחית שגויה'); return }
        const c = await makeCred(pw)
        await e2.db.doc(`accounts/${e2.id}`).set(JSON.parse(JSON.stringify({ ...r, ...c, mustChange: false })))
        setSession({ mode: 'cloud', key: me.key, id: e2.id, pwAt: c.pwAt })
      } else {
        const d = deviceAccounts()[me.key]
        if (!d || !(await check(cur, d))) { setErr('הסיסמה הנוכחית שגויה'); return }
        const c = await makeCred(pw)
        saveDeviceAccount({ ...d, ...c, mustChange: false })
        setSession({ mode: 'device', key: me.key, pwAt: c.pwAt })
      }
      onDone({ ...me, mustChange: false })
    } catch { setErr('לא הצלחנו לשמור. בדקו את החיבור ונסו שוב') } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className={forced ? card : 'grid gap-4'}>
      {forced && <>
        <h1 className="font-display text-3xl">סיסמה חדשה</h1>
        <p className="mt-1 mb-6 text-sm text-mist">הסיסמה שלך אופסה. הקלידו את הסיסמה הזמנית שקיבלתם, ובחרו סיסמה חדשה משלכם.</p>
      </>}
      <div className="grid gap-4">
        <PasswordField label={forced ? 'סיסמה זמנית' : 'סיסמה נוכחית'} value={cur} onChange={setCur} autoComplete="current-password" autoFocus={forced} />
        <PasswordField label="סיסמה חדשה" value={pw} onChange={setPw} autoComplete="new-password" />
        <PasswordField label="אימות סיסמה חדשה" value={pw2} onChange={setPw2} autoComplete="new-password" />
        {err && <p role="alert" className="text-sm text-[#f0a08a]">{err}</p>}
        <button type="submit" disabled={busy} className={primary}>{busy ? '…' : 'שמירת הסיסמה'}</button>
      </div>
    </form>
  )
}

/** The name: המרתף, and The Cellar for everyone reading another language. */
export function Brand({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const he = currentLang() === 'he'
  const big = size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-xl' : 'text-2xl'
  return (
    <span className="inline-flex flex-col items-start leading-none" data-no-tr>
      <span className={`font-display ${big} text-gold-2`} dir={he ? 'rtl' : 'ltr'}>{he ? 'המרתף' : 'The Cellar'}</span>
      {he && size !== 'sm' && <span className="mt-1 font-display text-[10px] tracking-[0.32em] text-mist" dir="ltr">THE CELLAR</span>}
    </span>
  )
}
