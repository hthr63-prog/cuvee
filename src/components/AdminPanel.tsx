import { useEffect, useState } from 'react'
import { fireList, fireMessage, fireReset, type NameDoc } from '../lib/fire'
import { cloud, makeCred, nameKey, nameProblem, resets, tempPassword, type CloudRecord, type Db } from '../lib/auth'

type Row = CloudRecord & { id: string }

const when = (t?: number) => (t ? new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

/** The temporary password, shown once, with a copy button. */
function Temp({ who, pw }: { who: string; pw: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="mt-2 rounded-2xl border border-gold/40 bg-gold/[0.07] p-3 text-sm">
      <p>הסיסמה הזמנית של <b data-no-tr>{who}</b>:</p>
      <div className="mt-2 flex items-center gap-2">
        <code dir="ltr" className="flex-1 rounded-lg bg-black/40 px-3 py-2 text-lg tracking-wider text-gold-2" data-no-tr>{pw}</code>
        <button type="button" className="min-h-10 rounded-full border border-white/15 px-3 text-xs"
          onClick={() => navigator.clipboard?.writeText(pw).then(() => setCopied(true)).catch(() => { /* copy by hand */ })}>{copied ? 'הועתק' : 'העתקה'}</button>
      </div>
      <p className="mt-2 text-xs text-mist">מסרו אותה לחבר. בכניסה הבאה הוא יתבקש לבחור סיסמה חדשה משלו. הסיסמה לא נשמרת בשום מקום ולא תוצג שוב.</p>
    </div>
  )
}

/**
 * The owner's corner: everyone who opened a cloud account, and a password
 * reset for any of them, or for a friend whose account lives on their own
 * device.
 */
export function AdminPanel({ db, self }: { db: Db; self?: string }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState('')
  const [shown, setShown] = useState<{ who: string; pw: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [dev, setDev] = useState('')

  const load = () => cloud.list(db).then(r => setRows(r.sort((a, b) => (b.lastSeen ?? b.createdAt) - (a.lastSeen ?? a.createdAt)))).catch(() => setErr('לא הצלחנו לטעון את רשימת המשתמשים'))
  useEffect(() => { void load() }, [db]) // eslint-disable-line react-hooks/exhaustive-deps

  async function resetCloud(r: Row) {
    setBusy(r.id); setShown(null)
    try {
      const pw = tempPassword()
      await cloud.update(db, r.id, await makeCred(pw, true))
      setShown({ who: r.name, pw })
      void load()
    } catch { setErr('האיפוס לא נשמר. נסו שוב') } finally { setBusy('') }
  }

  async function resetDevice(e: React.FormEvent) {
    e.preventDefault()
    const p = nameProblem(dev)
    if (p) return setErr(p)
    setBusy('dev'); setShown(null); setErr('')
    try {
      const pw = tempPassword()
      await resets.put(db, nameKey(dev), await makeCred(pw, true))
      setShown({ who: dev.trim(), pw })
      setDev('')
    } catch { setErr('האיפוס לא נשמר. נסו שוב') } finally { setBusy('') }
  }

  return (
    <section className="mt-8">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-medium">ניהול משתמשים</h3>
        <span className="text-xs text-mist">רק המנהל רואה את זה</span>
      </div>
      {err && <p role="alert" className="mb-2 text-sm text-[#f0a08a]">{err}</p>}
      {shown && <Temp {...shown} />}
      {!rows ? <p className="text-sm text-mist">טוען…</p> : (
        <ul className="mt-2 grid gap-1.5">
          {rows.map(r => (
            <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-white/10 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/30 font-display text-gold-2" data-no-tr>{r.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate" data-no-tr>{r.name}</span>
                <span className="num block text-xs text-mist">נפתח {when(r.createdAt)} · כניסה אחרונה {when(r.lastSeen)}{r.mustChange ? ' · ממתין לסיסמה חדשה' : ''}</span>
              </span>
              {r.id === self ? <span className="shrink-0 text-xs text-mist">החשבון שלך</span> : <button type="button" disabled={busy === r.id} onClick={() => void resetCloud(r)} className="min-h-9 shrink-0 rounded-full border border-white/15 px-3 text-xs hover:border-gold/60">
                {busy === r.id ? '…' : 'איפוס סיסמה'}
              </button>}
            </li>
          ))}
          {!rows.length && <li className="text-sm text-mist">עדיין אין משתמשים בענן.</li>}
        </ul>
      )}
      <form onSubmit={resetDevice} className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
        <p className="text-sm">איפוס לחבר שהמרתף שלו שמור במכשיר שלו</p>
        <p className="mt-1 text-xs text-mist">כתבו את שם המשתמש שלו. הסיסמה הזמנית תעבוד כשהוא ייכנס מהדפדפן שלו, מחובר ל־Claude.</p>
        <div className="mt-2 flex gap-2">
          <input className="field flex-1 text-base" value={dev} onChange={e => setDev(e.target.value)} placeholder="שם משתמש" aria-label="שם משתמש לאיפוס" autoCapitalize="none" spellCheck={false} />
          <button type="submit" disabled={busy === 'dev' || !dev.trim()} className="min-h-11 shrink-0 rounded-full bg-gold px-4 text-sm font-medium text-obsidian disabled:opacity-50">איפוס</button>
        </div>
      </form>
    </section>
  )
}

/** The admin's corner on the public site: everyone who signed up, and a password reset for each. */
export function FireAdmin({ self }: { self: string }) {
  const [rows, setRows] = useState<(NameDoc & { key: string })[] | null>(null)
  const [err, setErr] = useState('')
  const [shown, setShown] = useState<{ who: string; pw: string } | null>(null)
  const [busy, setBusy] = useState('')
  const load = () => fireList().then(r => setRows(r.sort((a, b) => (b.lastSeen ?? b.createdAt) - (a.lastSeen ?? a.createdAt)))).catch(e => setErr(fireMessage(e)))
  useEffect(() => { void load() }, [])

  async function reset(r: NameDoc & { key: string }) {
    setBusy(r.key); setShown(null); setErr('')
    try {
      const pw = tempPassword()
      await fireReset(r.key, pw)
      setShown({ who: r.name, pw })
      void load()
    } catch (e) { setErr(fireMessage(e)) } finally { setBusy('') }
  }

  return (
    <section className="mt-8">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-medium">ניהול משתמשים</h3>
        <span className="text-xs text-mist">רק המנהל רואה את זה</span>
      </div>
      {err && <p role="alert" className="mb-2 text-sm text-[#f0a08a]">{err}</p>}
      {shown && <Temp {...shown} />}
      {!rows ? <p className="text-sm text-mist">טוען…</p> : (
        <ul className="mt-2 grid gap-1.5">
          {rows.map(r => (
            <li key={r.key} className="flex items-center gap-3 rounded-2xl border border-white/10 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/30 font-display text-gold-2" data-no-tr>{r.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate" data-no-tr>{r.name}</span>
                <span className="num block text-xs text-mist">נפתח {when(r.createdAt)} · כניסה אחרונה {when(r.lastSeen)}{r.mustChange ? ' · ממתין לסיסמה חדשה' : ''}</span>
              </span>
              {r.key === self ? <span className="shrink-0 text-xs text-mist">החשבון שלך</span> : (
                <button type="button" disabled={busy === r.key} onClick={() => void reset(r)} className="min-h-9 shrink-0 rounded-full border border-white/15 px-3 text-xs hover:border-gold/60">
                  {busy === r.key ? '…' : 'איפוס סיסמה'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
