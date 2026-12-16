import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import type { Activity, Wine } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { ils } from '../lib/logic'
import { backupAgo, backupDue, lastBackup, markBackup, snoozeBackup } from '../lib/nag'
import { alertLine, alerts, drops, offers, safeUrl, sameWine, wish } from '../lib/shop'
import { BottleImage } from './BottleImage'

/** Put a wine on the shopping list, or take it off. */
export function WishButton({ wine, className = '', light = false }: { wine: Wine; className?: string; light?: boolean }) {
  const { s, dispatch } = useCellar()
  const { say } = useUi()
  const on = (s.wish ?? []).find(x => x.id === wine.id || sameWine(x.wine, wine))
  const style = light ? { borderColor: 'rgb(36 23 19 / .3)' } : undefined
  return (
    <button type="button" aria-pressed={!!on} style={style}
      onClick={() => {
        if (on) { dispatch({ t: 'wish-remove', id: on.id }); say(`${wine.name} ירד מרשימת הקניות`) }
        else { dispatch({ t: 'wish-add', wish: wish(wine) }); say(`${wine.name} ברשימת הקניות`) }
      }}
      className={`min-h-11 rounded-full border px-4 text-sm transition ${light ? '' : on ? 'border-gold/60 bg-gold/10 text-gold-2' : 'border-white/15 hover:border-gold/50'} ${className}`}>
      {on ? '✓ ברשימת הקניות' : '+ לרשימת הקניות'}
    </button>
  )
}

/** The same, as a small round button for lists. */
export function WishMini({ wine }: { wine: Wine }) {
  const { s, dispatch } = useCellar()
  const { say } = useUi()
  const on = (s.wish ?? []).find(x => x.id === wine.id || sameWine(x.wine, wine))
  return (
    <button type="button" aria-pressed={!!on} aria-label={on ? `${wine.name}: ברשימת הקניות` : `${wine.name}: לרשימת הקניות`}
      onClick={() => {
        if (on) { dispatch({ t: 'wish-remove', id: on.id }); say(`${wine.name} ירד מרשימת הקניות`) }
        else { dispatch({ t: 'wish-add', wish: wish(wine) }); say(`${wine.name} ברשימת הקניות`) }
      }}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-base transition ${on ? 'border-gold/60 bg-gold/15 text-gold-2' : 'border-white/15 text-mist hover:border-gold/50 hover:text-gold-2'}`}>
      {on ? '✓' : '+'}
    </button>
  )
}

function Price({ w }: { w: Wine }) {
  const o = offers(w)
  if (!o.length) return w.price ? <span className="num shrink-0 px-2 text-sm text-mist">בערך {ils(w.price)}</span> : null
  return (
    <a href={safeUrl(o[0].url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl px-2 py-1 text-end hover:bg-white/5">
      <span className="num block text-sm text-gold-2">{ils(o[0].price)}</span>
      <span className="block text-[11px] text-mist">{o[0].store} ↗</span>
    </a>
  )
}

/** The shopping list: what I put on it, and what Alex suggests buying again. */
export function ShoppingPanel() {
  const { s, dispatch, wine } = useCellar()
  const { say, setPeek, select } = useUi()
  const list = useMemo(() => [...(s.wish ?? [])].sort((a, b) => b.at - a.at), [s.wish])
  const down = useMemo(() => new Map(drops(list).map(d => [d.item.id, d])), [list])
  const a = useMemo(() => alerts(s, wine), [s, wine])
  const [cmp, setCmp] = useState<string | null>(null)

  const bought = (w: Wine, id: string) => {
    const uid = Math.random().toString(36).slice(2, 10)
    dispatch({ t: 'add', wine: w, slot: null, uid })
    dispatch({ t: 'wish-remove', id })
    say(`${w.name} נכנס למקרר ${s.fridges.find(f => f.id === s.active)?.name ?? ''}`.trim())
    setTimeout(() => select(uid), 500)
  }

  return (
    <div id="shopping" className="scroll-mt-24 rounded-[28px] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgb(255_255_255/.06)] backdrop-blur-xl sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">רשימת קניות</h2>
        <span className="num text-sm text-mist">{list.length ? `${list.length} יינות` : ''}</span>
      </div>

      {a.again.length > 0 && (
        <div className="mb-4 rounded-2xl border border-gold/25 bg-gold/[0.05] p-3">
          <div className="mb-2 text-sm text-gold-2">אלכס: אהבת, והבקבוקים נגמרו. לקנות שוב?</div>
          <ul className="grid gap-1.5">
            {a.again.map(({ wine: w, score }) => (
              <li key={w.id}>
                <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPeek(w)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-white/[0.04]">
                  <BottleImage wine={w} className="h-12 w-auto shrink-0" />
                  <span className="min-w-0 flex-1"><span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                    <span className="num block text-xs text-mist">דירגת {score}</span></span>
                </button>
                <Price w={w} />
                </div>
                <div className="flex gap-1.5 ps-1 pt-1">
                  <button type="button" onClick={() => { dispatch({ t: 'wish-add', wish: wish(w, 'again') }); say(`${w.name} ברשימת הקניות`) }} className="min-h-9 rounded-full bg-gold px-3 text-xs font-medium text-obsidian">לרשימה</button>
                  <button type="button" onClick={() => { setPeek(w); setTimeout(() => document.getElementById('similar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 1300) }} className="min-h-9 rounded-full border border-gold/40 px-3 text-xs text-gold-2">משהו דומה</button>
                  <button type="button" onClick={() => dispatch({ t: 'seen', keys: ['again:' + w.id] })} className="min-h-9 rounded-full border border-white/15 px-3 text-xs text-mist" aria-label={`לא עכשיו: ${w.name}`}>לא עכשיו</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {list.length ? (
        <ul className="grid gap-1.5">
          {list.map(item => {
            const w = wine(item.id) ?? item.wine
            const d = down.get(item.id)
            const o = offers(w)
            return (
              <li key={item.id} className="rounded-2xl border border-white/[0.07] p-1.5">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPeek(w)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-white/[0.04]">
                    <BottleImage wine={w} className="h-12 w-auto shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                      {d ? <span className="num block truncate text-xs text-[#7fc48f]">ירד ב־{ils(d.was - d.now)} · היה {ils(d.was)}</span>
                        : <span className="block truncate text-xs text-mist">{item.from === 'again' ? 'לקנות שוב' : w.winery}</span>}
                    </span>
                  </button>
                  <Price w={w} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 ps-1 pt-1">
                  <button type="button" onClick={() => bought(w, item.id)} className="min-h-9 rounded-full border border-gold/40 px-3 text-xs text-gold-2 hover:bg-gold/10">קניתי · להכניס למקרר</button>
                  {o.length > 1 && <button type="button" aria-expanded={cmp === item.id} onClick={() => setCmp(c => (c === item.id ? null : item.id))} className="min-h-9 rounded-full border border-white/15 px-3 text-xs text-mist">{o.length} חנויות</button>}
                  <button type="button" onClick={() => dispatch({ t: 'wish-remove', id: item.id })} className="min-h-9 rounded-full px-3 text-xs text-mist hover:text-alabaster">הסרה</button>
                </div>
                {cmp === item.id && (
                  <ul className="grid gap-0.5 px-2 pb-1 pt-1 text-sm">
                    {o.map(x => <li key={x.url}><a href={safeUrl(x.url)} target="_blank" rel="noreferrer" className="flex min-h-9 items-center justify-between rounded-lg px-2 hover:bg-white/5"><span>{x.store} ↗</span><span className="num">{ils(x.price)}</span></a></li>)}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-mist">הרשימה ריקה. מוסיפים יין בלחיצה על "לרשימת הקניות" בכרטיס של יין, בהמלצות של אלכס או בחיפוש. כשהמחיר של יין מהרשימה יורד, תופיע כאן התראה.</p>
      )}
      <p className="mt-3 text-[11px] text-mist/80">המחירים מאתרי החנויות ומתעדכנים כל לילה · המחיר הזול מבין בנא משקאות, יין בעיר ומנדלסון</p>
    </div>
  )
}

/** About once a month: a reminder to save a backup, with the button right there. */
export function BackupPill() {
  const { s, wine } = useCellar()
  const ui = useUi()
  const busy = !!(ui.selected || ui.peek || ui.scanner.open || ui.settings || ui.rating || ui.quiz || ui.tool)
  const n = s.fridges.reduce((a, f) => a + f.bottles.length, 0)
  const [show, setShow] = useState(false)
  useEffect(() => {
    // the day's other news goes first; this waits for the next opening
    let seen = ''
    try { seen = localStorage.getItem('cuvee-alert-day') ?? '' } catch { /* private mode */ }
    const blocked = !!alertLine(alerts(s, wine)) && seen !== new Date().toISOString().slice(0, 10)
    if (blocked || !backupDue(n)) return
    const t = setTimeout(() => setShow(true), 2600)
    return () => clearTimeout(t)
    // only on opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const last = lastBackup()
  const save = async () => {
    const { backupText, saveFile, stamp } = await import('../lib/backup')
    const { modelId: _m, bottles: _b, zoneTemps: _z, model: _x, ...rest } = s; void [_m, _b, _z, _x]
    const r = await saveFile(new Blob([backupText(rest)], { type: 'application/json' }), `cellar-backup-${stamp()}.json`)
    if (r !== 'cancel') { markBackup(); setShow(false); ui.say('הגיבוי נשמר. כדאי לשמור אותו ב־iCloud Drive או במייל.') }
  }
  return (
    <AnimatePresence>
      {show && !busy && (
        <motion.div role="status" aria-label="תזכורת גיבוי" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="fixed inset-x-3 top-[4.5rem] z-[45] mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-gold/30 bg-obsidian/90 p-3 shadow-[0_20px_60px_-20px_rgb(0_0_0/.9)] backdrop-blur-xl">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold-2">⤓</span>
          <p className="min-w-0 flex-1 text-sm leading-snug">{last ? `הגיבוי האחרון של המרתף ${backupAgo(last)}.` : `${n} בקבוקים במרתף, ועוד אין גיבוי.`} כדאי לשמור קובץ גיבוי.</p>
          <button type="button" onClick={save} className="min-h-10 shrink-0 rounded-full bg-gold px-3 text-sm font-medium text-obsidian">לגבות</button>
          <button type="button" onClick={() => { snoozeBackup(); setShow(false) }} aria-label="לא עכשיו" className="flex h-10 w-8 shrink-0 items-center justify-center text-lg text-mist">×</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Once a day, on opening the app: what to open soon, what got cheaper, what ran out. */
export function AlertPill() {
  const { s, dispatch, wine } = useCellar()
  const ui = useUi()
  // it waits while a wine's card or a sheet is open
  const busy = !!(ui.selected || ui.peek || ui.scanner.open || ui.settings || ui.rating || ui.quiz)
  const a = useMemo(() => alerts(s, wine), [s, wine])
  const line = alertLine(a)
  const [show, setShow] = useState(false)
  const day = new Date().toISOString().slice(0, 10)
  useEffect(() => {
    if (!line) return
    let last = ''
    try { last = localStorage.getItem('cuvee-alert-day') ?? '' } catch { /* private mode */ }
    if (last === day) return
    const t = setTimeout(() => setShow(true), 2200)
    return () => clearTimeout(t)
    // only on opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const close = () => {
    setShow(false)
    try { localStorage.setItem('cuvee-alert-day', day) } catch { /* private mode */ }
    dispatch({ t: 'seen', keys: a.drops.map(d => `drop:${d.item.id}:${d.now}`) })
  }
  const go = () => {
    const to = a.drops.length || a.again.length ? 'shopping' : 'notes'
    close()
    document.getElementById(to)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <AnimatePresence>
      {show && line && !busy && (
        <motion.div role="status" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="fixed inset-x-3 top-[4.5rem] z-[45] mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-gold/30 bg-obsidian/90 p-3 shadow-[0_20px_60px_-20px_rgb(0_0_0/.9)] backdrop-blur-xl">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 font-display text-gold-2">A</span>
          <p className="min-w-0 flex-1 text-sm leading-snug">{line}</p>
          <button type="button" onClick={go} className="min-h-10 shrink-0 rounded-full bg-gold px-3 text-sm font-medium text-obsidian">להציג</button>
          <button type="button" onClick={close} aria-label="סגירה" className="flex h-10 w-8 shrink-0 items-center justify-center text-lg text-mist">×</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const WHAT: Record<Activity['what'], string> = { add: 'נכנס למקרר', out: 'יצא מהמקרר', drink: 'נפתח ודורג', moved: 'עבר למקרר אחר' }
export function ago(at: number, now = Date.now()) {
  const m = Math.round((now - at) / 60000)
  if (m < 1) return 'עכשיו'
  if (m < 60) return m === 1 ? 'לפני דקה' : `לפני ${m} דקות`
  const h = Math.round(m / 60)
  if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`
  const d = Math.round(h / 24)
  if (d < 7) return d === 1 ? 'אתמול' : d === 2 ? 'לפני יומיים' : `לפני ${d} ימים`
  return new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })
}

/** A shared fridge: who put in, took out or opened what. */
export function ActivityPanel() {
  const { s, me } = useCellar()
  const f = s.fridges.find(x => x.id === s.active)
  const [all, setAll] = useState(false)
  if (!f?.share) return null
  const log = [...(f.log ?? [])].reverse()
  const shown = all ? log : log.slice(0, 6)
  return (
    <div id="activity" className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgb(255_255_255/.06)] backdrop-blur-xl sm:p-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">מי עשה מה</h2>
        <span className="truncate text-sm text-mist">{f.share.people.join(' · ')}</span>
      </div>
      {log.length ? (
        <ul className="grid gap-0.5">
          {shown.map(e => (
            <li key={e.id} className="flex items-baseline gap-2 border-b border-white/[0.06] py-2 text-sm last:border-0">
              <span className="min-w-0 flex-1"><span className="font-medium">{e.wine}</span>{e.n ? <span className="num text-mist"> ×{e.n}</span> : null} <span className="text-mist">{WHAT[e.what]}</span></span>
              <span className="shrink-0 text-xs text-mist"><bdi>{e.by === me.name ? 'אני' : e.by}</bdi> · {ago(e.at)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-mist">עוד לא קרה כלום מאז שהמקרר שותף. מעכשיו כל בקבוק שנכנס, יוצא או נפתח יופיע כאן, עם השם של מי שעשה את זה.</p>}
      {log.length > 6 && <button type="button" onClick={() => setAll(v => !v)} className="mt-2 min-h-10 text-sm text-gold-2 hover:underline">{all ? 'פחות' : `כל הפעילות (${log.length})`}</button>}
    </div>
  )
}
