import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Tasting, Wine } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { TYPE_COLOR, TYPE_LABEL, YEAR, ils } from '../lib/logic'
import { daysLeft, drinkYears, forYear, leftText, monthsText, pace, yearNotes } from '../lib/later'
import { drawHouse, normHouse } from '../lib/house'
import { tasteFit } from '../lib/sommelier/engine'
import { MARKET } from '../data/winesData'
import { BottleImage } from './BottleImage'

const card = 'rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6'
const SEAL_TEXT = { cork: 'בפקק', vacuum: 'בוואקום', coravin: 'בקורווין' } as const

/* ───────────── 1 · bottles opened and not finished ───────────── */

export function OpenBottles() {
  const { s, wine, dispatch } = useCellar()
  const { say } = useUi()
  const list = [...(s.opened ?? [])].sort((a, b) => a.until - b.until)
  if (!list.length) return null
  return (
    <section className={card} aria-labelledby="open-h" data-open-bottles>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="open-h" className="font-display text-2xl">בקבוקים פתוחים</h2>
        <span className="text-sm text-mist">במקרר של המטבח</span>
      </div>
      <ul className="grid gap-1">
        {list.map(o => {
          const w = wine(o.wineId)
          const d = daysLeft(o)
          return (
            <li key={o.id} className={`flex items-center gap-3 rounded-xl p-2 ${d <= 0 ? 'bg-gold/[0.07] ring-1 ring-gold/40' : ''}`}>
              {w ? <BottleImage wine={w} className="h-14 w-auto shrink-0" /> : <span className="h-14 w-6 shrink-0" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate">{o.wine}</span>
                <span className={`block text-xs ${d <= 1 ? 'text-gold-2' : 'text-mist'}`}>{leftText(o)} · נסגר {SEAL_TEXT[o.seal]}</span>
              </span>
              <button type="button" onClick={() => { dispatch({ t: 'open-done', id: o.id }); say(`${o.wine}: לחיים`) }} className="min-h-11 shrink-0 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">נגמר</button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ───────────── 6 + 7 · the years ahead, at your pace ───────────── */

export function YearsPanel() {
  const { s, wine } = useCellar()
  const { setPeek, select } = useUi()
  const stock = useMemo(() => s.fridges.flatMap(f => f.bottles.map(b => ({ b, w: wine(b.wineId) }))).filter((x): x is { b: typeof x.b; w: Wine } => !!x.w), [s.fridges, wine])
  const ys = useMemo(() => drinkYears(stock.map(x => x.w)), [stock])
  const p = useMemo(() => pace(s, stock.map(x => x.w), wine), [s, stock, wine])
  const perYear = p ? p.reduce((a, x) => a + x.perMonth, 0) * 12 : null
  const notes = yearNotes(ys, perYear)
  const [open, setOpen] = useState<number | null>(null)
  const max = Math.max(1, ...ys.map(y => y.peak.length))
  const like = (w: Wine) => tasteFit(w, s.prefs ?? {}) - (s.prefs?.budget && w.price > s.prefs.budget ? 20 : 0)
  if (!stock.length) return null
  const sel = ys.find(y => y.y === open)
  const gap = notes.empty[0]
  const buy = gap ? forYear(MARKET, gap, like) : []
  return (
    <section className={card} aria-labelledby="years-h" data-years>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 id="years-h" className="font-display text-2xl">השנים הקרובות</h2>
        <span className="text-sm text-mist">בקבוקים בשיא</span>
      </div>
      <p className="mb-4 text-sm text-mist">כמה בקבוקים מגיעים לשיא בכל שנה. נגיעה בשנה מראה אילו.</p>
      <div className="flex h-36 items-end gap-1.5" role="group" aria-label="בקבוקים בשיא לפי שנה">
        {ys.map(y => {
          const busy = notes.busy.includes(y.y), empty = notes.empty.includes(y.y)
          return (
            <button key={y.y} type="button" onClick={() => setOpen(open === y.y ? null : y.y)} aria-pressed={open === y.y}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="sr-only">{`${y.y}: ${y.peak.length} בקבוקים בשיא${busy ? ', שנה עמוסה' : empty ? ', שנה ריקה' : ''}`}</span>
              <span aria-hidden className="num text-xs text-alabaster/80">{y.peak.length || ''}</span>
              <motion.span className={`w-full rounded-t-md ${open === y.y ? 'bg-gold' : busy ? 'bg-[#c2435f]' : 'bg-white/25 group-hover:bg-white/40'}`}
                initial={{ height: 0 }} whileInView={{ height: `${Math.max(empty ? 2 : 4, (y.peak.length / max) * 100)}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 70, damping: 16 }} />
              <span aria-hidden className={`num text-[11px] ${y.y === YEAR ? 'text-gold-2' : 'text-mist'}`}>{String(y.y).slice(2)}׳</span>
            </button>
          )
        })}
      </div>
      {notes.busy.length > 0 && <p className="mt-2 flex items-center gap-2 text-xs text-mist"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#c2435f]" aria-hidden />שנה עמוסה: יותר בקבוקים בשיא ממה שבדרך כלל נפתח</p>}
      {sel && (
        <div className="mt-4 border-t border-white/[0.07] pt-3">
          <h3 className="mb-2 text-sm text-gold-2">{sel.y}: {sel.peak.length ? `${sel.peak.length} בקבוקים בשיא` : 'אין בקבוקים בשיא'}{sel.last.length ? `, ${sel.last.length} אחרונים לשתייה` : ''}</h3>
          <ul className="grid gap-1">
            {[...new Map(sel.peak.map(w => [w.id, w])).values()].slice(0, 8).map(w => {
              const b = stock.find(x => x.w.id === w.id)?.b
              const n = stock.filter(x => x.w.id === w.id).length
              return (
                <li key={w.id}><button type="button" onClick={() => b && select(b.uid)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2 text-start text-sm hover:bg-white/[0.04]">
                  <span className="truncate">{w.name} <span className="num text-mist">{w.vintage}</span>{n > 1 ? <span className="num text-mist"> ×{n}</span> : null}</span>
                  <span className="num shrink-0 text-xs text-mist">{w.peakFrom}–{w.peakTo}</span>
                </button></li>
              )
            })}
          </ul>
        </div>
      )}
      {(notes.busy.length > 0 || gap) && (
        <div className="mt-4 rounded-2xl bg-black/20 p-4 text-sm leading-relaxed">
          {notes.busy.length > 0 && <p>{notes.busy.length === 1 ? `ב־${notes.busy[0]} הרבה בקבוקים מגיעים לשיא ביחד` : `ב־${notes.busy.join(', ')} הרבה בקבוקים מגיעים לשיא ביחד`}{perYear ? `, יותר ממה שבדרך כלל נפתח בשנה (כ־${Math.round(perYear)})` : ''}. כדאי להתחיל לפתוח חלק מהם מוקדם יותר.</p>}
          {gap && <p className={notes.busy.length ? 'mt-2' : ''}>ב־{gap} אין אף בקבוק בשיא. {buy.length ? 'אלכס מציע לקנות עכשיו יין שיגיע לשיא בדיוק אז:' : ''}</p>}
          {buy.length > 0 && (
            <ul className="mt-2 grid gap-1">
              {buy.map(w => (
                <li key={w.id}><button type="button" onClick={() => setPeek(w)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2 text-start hover:bg-white/[0.04]">
                  <span className="truncate">{w.name} <span className="num text-mist">{w.vintage}</span></span>
                  <span className="num shrink-0 text-xs text-mist">{ils(w.market?.price ?? w.price)} · שיא {w.peakFrom}–{w.peakTo}</span>
                </button></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <h3 className="mt-6 font-display text-xl" id="pace-h">בקצב שלך</h3>
      {p ? (
        <ul className="mt-2 grid gap-2" aria-labelledby="pace-h" data-pace>
          {p.map(x => (
            <li key={x.type} className="flex items-center gap-3 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TYPE_COLOR[x.type] }} aria-hidden />
              <span className="w-16 shrink-0">{TYPE_LABEL[x.type]}</span>
              <span className="min-w-0 flex-1 text-alabaster/85">
                {!x.have ? 'נגמרו. כדאי לקנות' : x.months === null ? `${x.have} במקרר, ועוד לא נפתח אף אחד השנה` : <>יספיקו ל<span>{monthsText(x.months)}</span></>}
              </span>
              {x.have > 0 && x.months !== null && x.months < 1.5 && <span className="shrink-0 text-xs text-gold-2">לקנות בקרוב</span>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-sm text-mist">אחרי כמה בקבוקים שיוצאים מהמקרר, אלכס יגיד לכמה זמן מספיק כל סוג.</p>}
    </section>
  )
}

/* ───────────── 4 · the label wall ───────────── */

function LabelTile({ w, t, onOpen }: { w: Wine; t: Tasting; onOpen: () => void }) {
  const { s } = useCellar()
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (w.photo || !ref.current) return
    const c = ref.current, ctx = c.getContext('2d')
    if (!ctx) return
    const draw = () => { try { drawHouse(ctx, w, normHouse(s.house), c.width, c.height) } catch { /* a label it can't draw stays plain */ } }
    draw()
    // the label's fonts may arrive a moment later
    document.fonts?.ready.then(draw).catch(() => {})
  }, [w, s.house])
  const d = new Date(t.date + 'T12:00')
  return (
    <button type="button" onClick={onOpen} className="group relative block w-full overflow-hidden rounded-lg text-start shadow-[0_12px_30px_-14px_rgb(0_0_0/.9)] ring-1 ring-white/10 transition-transform hover:-translate-y-1 focus-visible:-translate-y-1"
>
      <span className="sr-only">{`${w.name} ${w.vintage}, ${t.score} נקודות, ${d.toLocaleDateString('he-IL')}${t.place ? `, ${t.place}` : ''}${t.with ? `, בחברת ${t.with}` : ''}`}</span>
      {w.photo ? <img src={w.photo} alt="" className="aspect-[4/5] w-full object-cover" /> : <canvas ref={ref} width={320} height={400} className="aspect-[4/5] w-full bg-[#efe6d6]" aria-hidden />}
      <span aria-hidden className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-2 pb-1.5 pt-6 text-[11px] leading-tight text-white">
        <span className="num block font-semibold">{t.score} · {d.toLocaleDateString('he-IL', { month: 'short', year: 'numeric' })}</span>
        {(t.place || t.with) && <span className="block truncate opacity-85">{[t.place, t.with && `עם ${t.with}`].filter(Boolean).join(' · ')}</span>}
      </span>
    </button>
  )
}

export function LabelWall({ list, onOpen }: { list: Tasting[]; onOpen: (t: Tasting) => void }) {
  const { wine } = useCellar()
  // one label for each wine, its best evening
  const best = useMemo(() => {
    const m = new Map<string, Tasting>()
    for (const t of list) { const x = m.get(t.wineId); if (!x || t.score > x.score) m.set(t.wineId, t) }
    return [...m.values()].sort((a, b) => b.date.localeCompare(a.date))
  }, [list])
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6" data-label-wall aria-label="קיר התוויות">
      {best.map((t, i) => {
        const w = wine(t.wineId)
        if (!w) return null
        return (
          <motion.li key={t.id} initial={{ opacity: 0, y: 14, rotate: i % 2 ? 1.2 : -1.2 }} whileInView={{ opacity: 1, y: 0, rotate: i % 3 === 0 ? -0.8 : i % 3 === 1 ? 0.6 : 0 }} viewport={{ once: true }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
            <LabelTile w={w} t={t} onOpen={() => onOpen(t)} />
          </motion.li>
        )
      })}
    </ul>
  )
}
