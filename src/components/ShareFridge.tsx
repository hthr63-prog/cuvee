import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Fridge } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { payload, text, type Payload } from '../lib/share'
import { MagneticButton } from './MagneticButton'

const site = () => location.origin + location.pathname
const link = (code: string) => `${site()}#join=${code}`
const F = () => import('../lib/fire')
// shared fridges need their own Firestore rules: when those are missing, say so plainly
const msg = async (e: unknown) => (e as { code?: string })?.code === 'PERMISSION_DENIED'
  ? 'המקרר המשותף עוד לא הופעל באתר: צריך לפרסם את כללי האבטחה החדשים ב־Firebase (firestore-cuvee.rules). עד אז המקרר נשמר רק אצלך.'
  : (await F()).fireMessage(e)

/** Sharing one fridge with a partner: an invite link, who is in, and the way out. */
export function ShareFridge({ fridge }: { fridge: Fridge }) {
  const { s, dispatch, me, shareNow } = useCellar()
  const { say } = useUi()
  const [code, setCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sure, setSure] = useState<string | null>(null)
  const sh = fridge.share
  useEffect(() => { setCode(null); setErr(''); setSure(null) }, [fridge.id])
  // the owner sees the current code (it lives in the shared copy)
  useEffect(() => {
    if (!sh?.owner) return
    let on = true
    F().then(f => f.fridgeGet(sh.id)).then(d => { if (on && d?.join) setCode(`${sh.id}.${d.join}`) }).catch(() => {})
    return () => { on = false }
  }, [sh?.id, sh?.owner])
  if (me.mode !== 'fire') return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('')
    try { await fn() } catch (e) { setErr(await msg(e)) } finally { setBusy(false) }
  }
  const start = () => run(async () => {
    const f = await F()
    const p = payload(fridge, s), t = Date.now()
    const r = await f.fridgeCreate(text(p), t)
    dispatch({ t: 'share-set', id: fridge.id, share: { id: r.id, owner: true, people: [me.name], t, base: text(p) } })
    setCode(r.code)
    say(`${fridge.name} מוכן לשיתוף`)
  })
  const share = async () => {
    if (!code) return
    const body = `בוא/י נחלוק את המקרר "${fridge.name}" במרתף. לחצו על הקישור והתחברו (או פתחו משתמש):`
    if (navigator.share) { try { await navigator.share({ title: 'המרתף', text: body, url: link(code) }); return } catch { /* cancelled: fall through */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(body + '\n' + link(code))}`, '_blank', 'noopener')
  }
  const copy = async () => { if (!code) return; try { await navigator.clipboard.writeText(link(code)); say('הקישור הועתק') } catch { say('לא הצלחנו להעתיק. אפשר לסמן ולהעתיק ידנית') } }

  const kick = (name: string) => run(async () => {
    if (sure !== name) { setSure(name); return }
    const f = await F()
    const d = await f.fridgeGet(sh!.id)
    const i = d?.people.indexOf(name) ?? -1
    if (!d || i < 0) return
    await f.fridgeDrop(sh!.id, d.members[i], name)
    setSure(null); await shareNow(); say(`${name} כבר לא במקרר`)
  })
  const newCode = () => run(async () => { setCode(await (await F()).fridgeNewCode(sh!.id)); say('נוצר קוד חדש. הקישור הקודם כבר לא עובד') })
  const stop = () => run(async () => {
    if (sure !== 'stop') { setSure('stop'); return }
    await (await F()).fridgeDelete(sh!.id)
    dispatch({ t: 'share-set', id: fridge.id, share: null })
    setSure(null); setCode(null); say(`השיתוף של ${fridge.name} הופסק. המקרר נשאר אצלך`)
  })
  const leave = () => run(async () => {
    if (sure !== 'leave') { setSure('leave'); return }
    const f = await F()
    await f.fridgeDrop(sh!.id, f.me()!.uid, me.name)
    dispatch({ t: 'fridge-remove', id: fridge.id, force: true })
    setSure(null); say(`יצאת מ${fridge.name}`)
  })

  const others = sh?.people.filter(p => p !== me.name) ?? []
  return (
    <section className="mt-8" aria-label="שיתוף המקרר">
      <h3 className="mb-1 text-lg font-medium">שיתוף המקרר</h3>
      {!sh ? (
        <>
          <p className="mb-3 text-sm text-mist">גרים ביחד? שתפו את {fridge.name} עם בן או בת הזוג. המקרר, המדפים והבקבוקים משותפים, ולכל אחד נשארים הטעם, היומן והשאלות לאלכס שלו. שאר המקררים שלכם נשארים פרטיים.</p>
          <MagneticButton variant="gold" disabled={busy} onClick={start}>{busy ? 'רגע…' : `שיתוף ${fridge.name}`}</MagneticButton>
        </>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-mist">{others.length ? <>משותף עם <span className="text-alabaster">{others.join(', ')}</span>. כל שינוי מופיע אצל כולם תוך כמה שניות.</> : 'עוד אף אחד לא הצטרף. שלחו את הקישור למי שגר איתכם.'}</p>
          {sh.owner && others.length > 0 && (
            <ul className="grid gap-2">
              {others.map(p => (
                <li key={p} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-2">
                  <bdi>{p}</bdi>
                  <button type="button" disabled={busy} onClick={() => kick(p)} className={`min-h-10 rounded-full border px-3 text-xs ${sure === p ? 'border-red-400/70 text-red-300' : 'border-white/10 text-mist hover:text-alabaster'}`}>{sure === p ? 'בטוח? הוצאה' : 'הוצאה מהמקרר'}</button>
                </li>
              ))}
            </ul>
          )}
          {sh.owner && code && (
            <div className="rounded-2xl border border-gold/30 bg-gold/[0.05] p-4">
              <div className="text-sm text-gold-2">קישור הזמנה</div>
              <div className="num mt-1 select-all break-all text-xs text-mist" dir="ltr">{link(code)}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <MagneticButton variant="gold" onClick={share}>שליחה</MagneticButton>
                <MagneticButton variant="ghost" onClick={copy}>העתקה</MagneticButton>
                <MagneticButton variant="ghost" disabled={busy} onClick={newCode}>קוד חדש</MagneticButton>
              </div>
              <p className="mt-2 text-xs text-mist/80">מי שיש לו את הקישור יכול להצטרף למקרר הזה. "קוד חדש" מבטל את הקישור הקודם.</p>
            </div>
          )}
          <div>
            {sh.owner
              ? <button type="button" disabled={busy} onClick={stop} className={`min-h-10 rounded-full border px-4 text-sm ${sure === 'stop' ? 'border-red-400/70 text-red-300' : 'border-white/10 text-mist hover:text-alabaster'}`}>{sure === 'stop' ? 'בטוח? המקרר יוסר מכל השותפים ויישאר רק אצלך' : 'הפסקת השיתוף'}</button>
              : <button type="button" disabled={busy} onClick={leave} className={`min-h-10 rounded-full border px-4 text-sm ${sure === 'leave' ? 'border-red-400/70 text-red-300' : 'border-white/10 text-mist hover:text-alabaster'}`}>{sure === 'leave' ? 'בטוח? המקרר יוסר מהרשימה שלך' : 'יציאה מהמקרר המשותף'}</button>}
          </div>
        </div>
      )}
      {err && <p role="alert" className="mt-2 text-sm text-[#e07a5f]">{err}</p>}
      <JoinByCode />
    </section>
  )
}

/** "Got a link?": paste the invite link (or the code) and join. */
export function JoinByCode({ open = false }: { open?: boolean }) {
  const { dispatch, me } = useCellar()
  const { say } = useUi()
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (me.mode !== 'fire') return null
  const join = async () => {
    setBusy(true); setErr('')
    try { await joinWith(joinCode, dispatch); setJoinCode(''); say('הצטרפת למקרר המשותף') } catch (e) { setErr(await msg(e)) } finally { setBusy(false) }
  }
  return (
    <details open={open} className="mt-4 rounded-2xl border border-white/10 p-3 text-sm">
      <summary className="cursor-pointer text-mist">קיבלתם קישור למקרר משותף?</summary>
      <div className="mt-3 flex gap-2">
        <input className="field min-w-0 flex-1" dir="ltr" value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="הדביקו כאן את הקישור" aria-label="קישור הזמנה" />
        <MagneticButton variant="gold" disabled={busy || !joinCode.trim()} onClick={join}>הצטרפות</MagneticButton>
      </div>
      {err && <p role="alert" className="mt-2 text-sm text-[#e07a5f]">{err}</p>}
    </details>
  )
}

type Dispatch = ReturnType<typeof useCellar>['dispatch']
/** Join with a code (or a whole invite link): I add myself, then read the fridge. */
async function joinWith(code: string, dispatch: Dispatch) {
  const f = await F()
  const id = await f.fridgeJoin(code)
  const d = await f.fridgeGet(id)
  if (!d) throw new f.FireError('BAD_CODE')
  const p = JSON.parse(d.data) as Payload
  dispatch({ t: 'share-join', p, share: { id, owner: d.owner === f.me()?.uid, people: d.people, t: d.t, base: d.data } })
}

/** Opening an invite link (…#join=code): asks, then joins. Also tells when a fridge stopped being shared. */
export function JoinInvite() {
  const { dispatch, me, lostNote, clearLost } = useCellar()
  const { say } = useUi()
  const [code, setCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    const m = location.hash.match(/join=([a-z2-9.]+)/)
    if (m && me.mode === 'fire') setCode(m[1])
  }, [me.mode])
  const close = () => { setCode(null); history.replaceState(null, '', location.pathname + location.search) }
  const go = async () => {
    if (!code) return
    setBusy(true); setErr('')
    try { await joinWith(code, dispatch); close(); say('הצטרפת למקרר המשותף'); setTimeout(() => document.getElementById('cellar')?.scrollIntoView({ behavior: 'smooth' }), 300) }
    catch (e) { setErr(await msg(e)) } finally { setBusy(false) }
  }
  return (
    <AnimatePresence>
      {(code || lostNote) && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <motion.div role="dialog" aria-modal="true" aria-label={code ? 'הצטרפות למקרר משותף' : 'מקרר שהפסיק להיות משותף'} initial={{ y: 30 }} animate={{ y: 0 }}
            className="w-full max-w-md rounded-[28px] border border-gold/30 bg-obsidian p-6 shadow-2xl">
            {code ? (
              <>
                <h2 className="font-display text-2xl">הצטרפות למקרר משותף</h2>
                <p className="mt-2 text-mist">הוזמנת לחלוק מקרר. אחרי ההצטרפות הוא יופיע לצד המקררים שלך, וכל בקבוק שמוסיפים או מוציאים יופיע אצל שניכם. הטעם, היומן ואלכס נשארים שלך.</p>
                {err && <p role="alert" className="mt-3 text-sm text-[#e07a5f]">{err}</p>}
                <div className="mt-5 flex justify-between gap-2">
                  <MagneticButton variant="ghost" onClick={close}>לא עכשיו</MagneticButton>
                  <MagneticButton variant="gold" disabled={busy} onClick={go}>{busy ? 'מצטרפים…' : 'הצטרפות'}</MagneticButton>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl">המקרר כבר לא משותף</h2>
                <p className="mt-2 text-mist">השיתוף של "{lostNote}" הופסק. המקרר נשאר אצלך כמו שהיה, כמקרר פרטי.</p>
                <div className="mt-5 flex justify-end"><MagneticButton variant="gold" onClick={clearLost}>הבנתי</MagneticButton></div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
