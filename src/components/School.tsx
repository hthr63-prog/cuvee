import { useMemo, useState } from 'react'
import type { Wine } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { syllabus, type Lesson } from '../lib/school'
import { Sheet } from './Sheet'
import { BottleImage } from './BottleImage'

/** Temperatures read left to right inside a Hebrew line (else "17°" shows as "°17"). */
const ltr = (s: string) => s.replace(/(\d+(?:–\d+)?°)/g, '\u2066$1\u2069')

/** A minute of wine school: one lesson, one question; your own bottles first. */
export function School() {
  const { s, wine, dispatch } = useCellar()
  const { select } = useUi()
  const stock = useMemo(() => s.fridges.flatMap(f => f.bottles.map(b => wine(b.wineId))).filter((w): w is Wine => !!w), [s.fridges, wine])
  // the order is fixed when the page opens, so a lesson just done doesn't jump away
  const [plan] = useState(() => syllabus(stock, s.school))
  const [open, setOpen] = useState<number | null>(null)
  const [more, setMore] = useState(false)
  const done = s.school ?? {}
  const did = (id: string) => id in done
  const count = plan.filter(p => did(p.lesson.id)).length
  const next = plan.findIndex(p => !did(p.lesson.id))
  const shown = more ? plan : plan.slice(0, 6)
  const cur = open === null ? null : plan[open]
  const bottle = (w: Wine) => s.fridges.flatMap(f => f.bottles).find(b => b.wineId === w.id)

  return (
    <div data-school>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mist"><span className="num">{count}</span> מתוך <span className="num">{plan.length}</span> שיעורים{count ? '' : '. כל שיעור דקה, עם שאלה אחת בסוף'}</p>
        {next >= 0 && <button type="button" onClick={() => setOpen(next)} className="min-h-11 rounded-full bg-gold px-5 text-sm font-medium text-obsidian">{count ? 'לשיעור הבא' : 'לשיעור הראשון'}</button>}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(({ lesson, mine }, i) => (
          <li key={lesson.id}>
            <button type="button" onClick={() => setOpen(i)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3 text-start hover:border-gold/40">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm ${done[lesson.id] ? 'border-gold bg-gold/15 text-gold-2' : did(lesson.id) ? 'border-white/30 text-alabaster' : 'border-white/15 text-mist'}`} aria-hidden>{done[lesson.id] ? '✓' : did(lesson.id) ? '↺' : lesson.kind === 'grape' ? 'ז' : 'מ'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{lesson.title}</span>
                <span className="block truncate text-xs text-mist">{mine.length ? `יש לך ${mine.length === 1 ? 'יין אחד' : `${mine.length} יינות`} מהזן הזה` : lesson.kind === 'grape' ? 'זן' : 'מושג'}{done[lesson.id] ? ' · נלמד' : did(lesson.id) ? ' · כדאי לחזור' : ''}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!more && plan.length > 6 && <button type="button" onClick={() => setMore(true)} className="mt-3 min-h-11 text-sm text-gold-2 underline-offset-4 hover:underline">כל השיעורים ({plan.length})</button>}

      <Sheet open={!!cur} onClose={() => setOpen(null)} label="שיעור">
        {cur && <LessonView key={cur.lesson.id} l={cur.lesson} mine={cur.mine} done={did(cur.lesson.id)}
          onAnswer={right => dispatch({ t: 'school', id: cur.lesson.id, right })}
          onBottle={w => { const b = bottle(w); if (b) { setOpen(null); select(b.uid) } }}
          onNext={() => { const n = plan.findIndex((p, i) => i !== open && !did(p.lesson.id) && p.lesson.id !== cur.lesson.id); setOpen(n >= 0 ? n : null) }} />}
      </Sheet>
    </div>
  )
}

function LessonView({ l, mine, done, onAnswer, onBottle, onNext }: { l: Lesson; mine: Wine[]; done: boolean; onAnswer: (right: boolean) => void; onBottle: (w: Wine) => void; onNext: () => void }) {
  const [pick, setPick] = useState<number | null>(null)
  const answered = pick !== null
  const right = pick === l.q.right
  return (
    <div className="p-6 pt-8 sm:p-8">
      <div className="text-sm text-gold-2">{l.kind === 'grape' ? 'זן' : 'מושג'}{done ? ' · כבר למדת' : ''}</div>
      <h2 className="mt-1 font-display text-3xl">{l.title}</h2>
      <div className="mt-4 grid gap-3 text-[15px] leading-relaxed text-alabaster/90">{l.paras.map((p, i) => <p key={i}>{ltr(p)}</p>)}</div>
      {mine.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm text-mist">במקרר שלך</h3>
          <ul className="flex flex-wrap gap-2">
            {mine.slice(0, 4).map(w => (
              <li key={w.id}><button type="button" onClick={() => onBottle(w)} className="flex min-h-11 items-center gap-2 rounded-full border border-white/15 py-1 pe-4 ps-2 text-sm hover:border-gold/60">
                <BottleImage wine={w} className="h-9 w-auto" /><span className="max-w-[12rem] truncate">{w.name}</span><span className="num text-mist">{w.vintage}</span>
              </button></li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className="mt-6 rounded-2xl border border-white/10 p-4">
        <legend className="px-1 text-sm text-gold-2">שאלה</legend>
        <p className="mb-3">{ltr(l.q.ask)}</p>
        <div className="grid gap-2">
          {l.q.options.map((o, i) => {
            const state = !answered ? '' : i === l.q.right ? 'border-[#7fc99a] bg-[#7fc99a]/10' : i === pick ? 'border-[#e07a5f] bg-[#e07a5f]/10' : 'opacity-60'
            return (
              <button key={o} type="button" disabled={answered} onClick={() => { setPick(i); onAnswer(i === l.q.right) }}
                className={`min-h-12 rounded-xl border border-white/15 px-4 text-start text-[15px] ${state}`}>{ltr(o)}{answered && i === l.q.right ? ' ✓' : ''}</button>
            )
          })}
        </div>
        {answered && <p role="status" className={`mt-3 text-sm ${right ? 'text-[#9fdcb3]' : 'text-[#f0a48c]'}`}>{right ? 'נכון!' : 'לא בדיוק. התשובה הנכונה מסומנת.'}</p>}
      </fieldset>
      {answered && <button type="button" onClick={onNext} className="mt-5 min-h-12 w-full rounded-full bg-gold font-medium text-obsidian">לשיעור הבא</button>}
    </div>
  )
}
