import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useCellar } from '../lib/store'
import { LANGS, machineTranslated, onI18n } from '../lib/i18n'
import { coolerById } from '../data/modelsData'
import { Sheet } from './Sheet'
import { ChangePassword, useAuth } from './AuthGate'
import { AdminPanel, FireAdmin } from './AdminPanel'
import { Backup } from './Backup'
import { Transfer } from './Transfer'
import { InstallHelp } from './InstallHelp'
import { LegalLinks } from './Legal'
import { BUILD, check } from '../lib/update'
import { SHOPS_AT } from '../data/catalog'
import { useUi } from '../lib/ui'
import { prefsLine } from '../lib/sommelier/engine'
import { fireDeleteMe, fireMessage } from '../lib/fire'
import { cellarKey, forgetDeviceAccount, type Me } from '../lib/auth'

const STATUS_TEXT: Record<string, string> = {
  connecting: 'מתחבר לחשבון…',
  synced: 'מסונכרן בין המכשירים שלך',
  saving: 'שומר…',
  offline: 'אין חיבור כרגע. השינויים נשמרים במכשיר ויסונכרנו כשיחזור',
  local: 'נשמר במכשיר הזה בלבד',
}

/** Language picker: the names are written in each language, so anyone can find theirs. */
export function LangMenu() {
  const { s, dispatch } = useCellar()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cur = LANGS.find(l => l.id === (s.lang ?? 'he'))!
  useEffect(() => {
    if (!open) return
    const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('pointerdown', f)
    return () => window.removeEventListener('pointerdown', f)
  }, [open])
  return (
    <div ref={ref} className="relative" data-no-tr>
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={`Language: ${cur.label}`}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 text-sm text-alabaster/85 hover:border-gold/50">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3Z" /></svg>
        <span className="uppercase">{cur.id}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul role="listbox" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }}
            className="absolute end-0 top-12 z-[80] w-48 rounded-2xl border border-white/10 bg-slate/95 p-1.5 shadow-[0_24px_60px_-12px_rgb(0_0_0/.9)] backdrop-blur-xl">
            {LANGS.map(l => (
              <li key={l.id}>
                <button type="button" role="option" aria-selected={l.id === cur.id} dir={l.rtl ? 'rtl' : 'ltr'}
                  onClick={() => { dispatch({ t: 'lang', lang: l.id }); setOpen(false) }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm ${l.id === cur.id ? 'bg-gold/15 text-gold-2' : 'hover:bg-white/[0.06]'}`}>
                  <span>{l.label}</span><span className="text-xs uppercase text-mist">{l.id}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The person's own space: who is signed in, whether the cellar follows them between devices. */
export function AccountButton() {
  const { account, s } = useCellar()
  const { me, env, logout, changed } = useAuth()
  const { setQuiz } = useUi()
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState(false)
  const initial = me.name.trim().charAt(0).toUpperCase()
  const dot = account.status === 'synced' ? '#7fc99a' : account.status === 'saving' || account.status === 'connecting' ? '#e5c158' : account.status === 'offline' ? '#e07a5f' : '#8a8580'
  const bottles = s.fridges.reduce((a, f) => a + f.bottles.length, 0)
  const [, re] = useState(0)
  useEffect(() => onI18n(() => re(x => x + 1)), [])

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="החשבון שלי"
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] transition-colors hover:border-gold/60">
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {initial ? <span className="font-display text-lg text-gold-2" data-no-tr>{initial}</span>
              : <svg viewBox="0 0 24 24" className="h-5 w-5 text-alabaster/80" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>}
        </span>
        {/* sync status: sits on the ring, outside the clipped avatar, so it reads as a whole dot */}
        <span className="absolute -end-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-obsidian" style={{ background: dot }} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="החשבון שלי">
        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/40 bg-gold/10">
              {initial ? <span className="font-display text-3xl text-gold-2" data-no-tr>{initial}</span>
                  : <svg viewBox="0 0 24 24" className="h-7 w-7 text-gold-2" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>}
            </span>
            <div className="min-w-0">
              <div className="text-sm text-mist">המרתף של</div>
              <h2 className="truncate font-display text-3xl" data-no-tr>{me.name}</h2>
              <div className="mt-1 flex items-center gap-2 text-sm"><span className="h-2 w-2 rounded-full" style={{ background: dot }} />{STATUS_TEXT[account.status]}</div>
            </div>
          </div>

          <div className="num mt-6 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-white/10 p-3"><div className="font-display text-3xl">{s.fridges.length}</div><div className="text-xs text-mist">מקררים</div></div>
            <div className="rounded-2xl border border-white/10 p-3"><div className="font-display text-3xl">{bottles}</div><div className="text-xs text-mist">בקבוקים</div></div>
            <div className="rounded-2xl border border-white/10 p-3"><div className="font-display text-3xl">{s.journal.length}</div><div className="text-xs text-mist">טעימות</div></div>
          </div>
          <ul className="mt-3 grid gap-1 text-sm text-mist">
            {s.fridges.map(f => <li key={f.id} className="flex justify-between gap-3"><span className="truncate text-alabaster">{f.name}</span><span dir="ltr" className="truncate">{coolerById(f.modelId).brand} {coolerById(f.modelId).model}</span></li>)}
          </ul>

          <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-relaxed text-alabaster/85">
            {me.mode === 'fire' ? (
              <p>המרתף שמור בענן ועובר איתך לכל מכשיר: פותחים את הקישור ונכנסים עם אותו שם משתמש וסיסמה. הוא פרטי: אף אחד אחר לא רואה אותו.</p>
            ) : me.mode === 'device' ? (
              <p>המשתמש והמרתף שמורים בדפדפן הזה בלבד. כדי שהמרתף יעבור איתך בין מכשירים, בקש/י מהמנהל להזמין אותך לאפליקציה, ופתח/י משתמש כשאת/ה מחובר/ת ל־Claude.</p>
            ) : (
              <p>המרתף שמור בענן ועובר איתך לכל מכשיר שבו תפתח/י את הקישור כשאת/ה מחובר/ת ל־Claude. הוא פרטי: אף אחד אחר לא רואה אותו, גם לא המנהל.</p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setPw(p => !p)} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">{pw ? 'סגירה' : 'שינוי סיסמה'}</button>
            <button type="button" onClick={() => { setOpen(false); logout() }} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">יציאה</button>
          </div>
          {pw && <div className="mt-4"><ChangePassword me={me} env={env} onDone={m => { setPw(false); changed(m) }} /></div>}

          <TasteBox onOpen={() => { setOpen(false); setQuiz(true) }} />

          <InstallHelp />

          {me.owner && me.mode === 'cloud' && env?.db && <AdminPanel db={env.db} self={me.id} />}
          {me.owner && me.mode === 'fire' && <FireAdmin self={me.key} />}
          <Backup />
          <Transfer />
          {me.mode === 'fire' && !me.owner && (
            <p className="mt-6 flex flex-wrap items-center gap-2 text-xs text-mist">המזהה שלך:
              <code dir="ltr" className="rounded bg-black/40 px-2 py-1" data-no-tr>{me.id}</code>
              <button type="button" className="text-gold-2 underline underline-offset-4" onClick={() => navigator.clipboard?.writeText(me.id ?? '').catch(() => { /* select by hand */ })}>העתקה</button>
            </p>
          )}

          <h3 className="mt-6 mb-2 text-lg font-medium">שפה</h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" data-no-tr><LangGrid /></div>
          {machineTranslated() && <p className="mt-2 text-xs text-mist">התרגום לשפה זו נעשה בעזרת Claude ונשמר במכשיר.</p>}
          <DeleteMe me={me} onGone={() => { setOpen(false); logout() }} />
          <LegalLinks className="mt-6 border-t border-white/10 pt-4" />
          <VersionLine />
        </div>
      </Sheet>
    </>
  )
}

function LangGrid() {
  const { s, dispatch } = useCellar()
  return LANGS.map(l => {
    const on = (s.lang ?? 'he') === l.id
    return (
      <button key={l.id} type="button" dir={l.rtl ? 'rtl' : 'ltr'} onClick={() => dispatch({ t: 'lang', lang: l.id })} aria-pressed={on}
        className={`min-h-10 rounded-xl border px-3 text-sm ${on ? 'border-gold/60 bg-gold/10 text-gold-2' : 'border-white/10 hover:border-white/25'}`}>{l.label}</button>
    )
  })
}

/** The right to be forgotten: the cellar, its photos and the sign-in, gone. */
function DeleteMe({ me, onGone }: { me: Me; onGone: () => void }) {
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const { s } = useCellar()
  if (me.mode === 'cloud') return <p className="mt-6 text-xs text-mist">למחיקת החשבון והנתונים בגרסה שבתוך Claude, פנו למנהל האפליקציה.</p>
  const go = async () => {
    setBusy(true); setErr('')
    try {
      if (me.mode === 'fire') await fireDeleteMe(s.fridges.flatMap(f => (f.share ? [{ id: f.share.id, owner: f.share.owner }] : [])))
      else forgetDeviceAccount(me.key)
      try { localStorage.removeItem(cellarKey(me)) } catch { /* private mode */ }
      onGone()
    } catch (e) { setErr(me.mode === 'fire' ? fireMessage(e) : 'המחיקה לא הצליחה. נסו שוב.') } finally { setBusy(false) }
  }
  return (
    <div className="mt-6">
      {step === 0 ? (
        <button type="button" onClick={() => setStep(1)} className="min-h-11 text-sm text-mist underline underline-offset-4 hover:text-[#e07a5f]">מחיקת החשבון והנתונים</button>
      ) : (
        <div role="alert" className="rounded-2xl border border-[#e07a5f]/40 bg-[#e07a5f]/10 p-4 text-sm">
          <p>{me.mode === 'fire' ? 'המרתף, התמונות וההתחברות יימחקו לצמיתות, מכל המכשירים. אי אפשר לבטל.' : 'המשתמש והמרתף יימחקו מהדפדפן הזה. אי אפשר לבטל.'} כדאי לשמור קודם עותק ב״העברת מרתף״.</p>
          {err && <p className="mt-2 text-[#e07a5f]">{err}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={go} className="min-h-11 rounded-full bg-[#e07a5f] px-4 font-medium text-obsidian disabled:opacity-60">{busy ? 'מוחק…' : 'כן, למחוק הכל'}</button>
            <button type="button" onClick={() => setStep(0)} className="min-h-11 rounded-full border border-white/15 px-4">ביטול</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** What Alex knows about your taste, and the questionnaire to change it. */
function TasteBox({ onOpen }: { onOpen: () => void }) {
  const { s } = useCellar()
  const line = s.prefs ? prefsLine(s.prefs, true) : ''
  return (
    <div className="mt-6 rounded-2xl border border-gold/25 bg-gold/[0.06] p-4">
      <h3 className="text-lg font-medium">הטעם שלי</h3>
      <p className="mt-1 text-sm leading-relaxed text-alabaster/85">{line ? `אלכס יודע: ${line}.` : 'עוד לא סיפרת לאלכס מה את/ה אוהב/ת. שאלון של דקה, ואז כל המלצה תהיה בשבילך.'}</p>
      <button type="button" onClick={onOpen} className="mt-3 min-h-11 rounded-full border border-gold/50 px-5 text-sm text-gold-2 hover:bg-gold/10">{line ? 'עדכון שאלון הטעם' : 'לשאלון הטעם'}</button>
    </div>
  )
}

/** Which version this is, and when the store prices were last refreshed. */
function VersionLine() {
  const { say } = useUi()
  const [busy, setBusy] = useState(false)
  const d = (x: string) => x.split('-').reverse().join('/')
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-mist">
      <span className="num" dir="ltr">v{BUILD.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$3.$2.$1')} · <span dir="rtl">מחירים: {d(SHOPS_AT)}</span></span>
      <button type="button" disabled={busy} className="min-h-10 rounded-full border border-white/10 px-3 hover:border-gold/50 hover:text-alabaster disabled:opacity-50"
        onClick={async () => { setBusy(true); const n = await check(false); setBusy(false); if (!n) say('יש לך את הגרסה האחרונה') }}>
        {busy ? 'בודק…' : 'בדיקת עדכונים'}
      </button>
    </div>
  )
}
