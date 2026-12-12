import { locale } from '../lib/i18n'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useMemo, useState } from 'react'
import type { Wine } from '../lib/types'
import { ManualEntry } from './ManualEntry'
import { MARKET } from '../data/winesData'
import { fmt } from '../lib/logic'
import { allWines, useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { BottleImage } from './BottleImage'
import { Radar } from './Bits'
import { MagneticButton } from './MagneticButton'
import { Sheet } from './Sheet'
import { AXES, TastingForm } from './TastingForm'

const parse = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day) }

function ScoreRing({ score }: { score: number }) {
  const f = (score - 50) / 50, r = 26, c = 2 * Math.PI * r
  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={r} stroke="rgb(255 255 255 / .08)" strokeWidth="4" fill="none" />
        <motion.circle cx="32" cy="32" r={r} stroke={score >= 90 ? '#d4af37' : score >= 85 ? '#c2435f' : '#8a7f8c'} strokeWidth="4" fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} whileInView={{ strokeDashoffset: c * (1 - f) }} viewport={{ once: true }}
          transition={{ type: 'spring', stiffness: 50, damping: 15 }} />
      </svg>
      <span className="num absolute inset-0 flex items-center justify-center font-display text-xl">{score}</span>
    </div>
  )
}

export function TastingJournal() {
  const { s, wine, dispatch } = useCellar()
  const { say } = useUi()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'cellar' | 'any'>('cellar')
  const [other, setOther] = useState<Wine | null>(null)
  const pickOther = useCallback((w: Wine | null) => setOther(w), [])
  const [filter, setFilter] = useState<'all' | 'top'>('all')
  const list = useMemo(() => s.journal.filter(t => filter === 'all' || t.score >= 90), [s.journal, filter])
  const avg = s.journal.length ? s.journal.reduce((a, t) => a + t.score, 0) / s.journal.length : 0
  const best = [...s.journal].sort((a, b) => b.score - a.score)[0]
  // the wines in the fridges first, then everything tasted or kept before
  const pickable = useMemo(() => {
    const seen = new Set<string>()
    const inFridge = s.fridges.flatMap(f => f.bottles.map(b => wine(b.wineId))).filter((w): w is Wine => !!w)
    return [...inFridge, ...allWines(s), ...MARKET].filter(w => !seen.has(w.id) && seen.add(w.id))
  }, [s, wine])
  const begin = () => { setMode(s.fridges.some(f => f.bottles.length) ? 'cellar' : 'any'); setOther(null); setOpen(true) }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          <div><dt className="text-sm text-mist">טעימות</dt><dd className="num font-display text-4xl">{fmt.format(s.journal.length)}</dd></div>
          <div><dt className="text-sm text-mist">ציון ממוצע</dt><dd className="num font-display text-4xl">{avg ? avg.toFixed(1) : '—'}</dd></div>
          {best && <div className="min-w-0"><dt className="text-sm text-mist">הבקבוק הטוב ביותר</dt><dd className="flex min-w-0 gap-2 font-display text-2xl leading-[1.6]"><span className="truncate">{wine(best.wineId)?.name}</span><span className="num shrink-0 text-gold-2">{best.score}</span></dd></div>}
        </dl>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-full border border-white/10 p-1">
            {(['all', 'top'] as const).map(f => (
              <button key={f} type="button" onClick={() => setFilter(f)} className="relative min-h-11 rounded-full px-4 text-sm sm:min-h-9">
                {filter === f && <motion.span layoutId="j-filter" className="absolute inset-0 rounded-full bg-white/10" />}
                <span className="relative">{f === 'all' ? 'הכול' : '90 ומעלה'}</span>
              </button>
            ))}
          </div>
          <MagneticButton variant="gold" onClick={begin}>טעימה חדשה</MagneticButton>
        </div>
      </div>

      <motion.ul layout className="grid gap-3 md:grid-cols-2" initial="h" whileInView="v" viewport={{ once: true, margin: '-80px' }} variants={{ v: { transition: { staggerChildren: 0.07 } } }}>
        <AnimatePresence mode="popLayout">
          {list.map(t => {
            const w = wine(t.wineId)
            if (!w) return null
            return (
              <motion.li
                key={t.id} layout
                variants={{ h: { opacity: 0, y: 30 }, v: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 20 } } }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex gap-4 rounded-[24px] border border-white/[0.08] bg-white/[0.025] p-4 backdrop-blur-xl"
              >
                <BottleImage wine={w} className="h-28 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex min-w-0 gap-1.5 font-display text-xl leading-tight"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></div>
                      <div className="text-xs text-mist">{new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(parse(t.date))}{t.pairing && <> · עם {t.pairing}</>}</div>
                    </div>
                    <ScoreRing score={t.score} />
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-[74px] w-[74px] shrink-0"><Radar values={AXES.map(a => t[a.k])} size={74} compact /></div>
                    <dl className="grid flex-1 grid-cols-1 gap-x-6 gap-y-1 text-xs sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                      {AXES.map(a => <div key={a.k} className="flex max-w-[10.5rem] items-baseline justify-between gap-3"><dt className="text-mist">{a.label}</dt><dd className="num w-4 text-center font-medium text-alabaster">{t[a.k]}</dd></div>)}
                    </dl>
                  </div>
                  {t.notes && <p className="mt-2 text-sm leading-relaxed text-alabaster/80">{t.notes}</p>}
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </motion.ul>
      {!list.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-mist">אין עדיין טעימות כאן.</p>}

      <Sheet open={open} onClose={() => setOpen(false)} label="טעימה חדשה" wide>
        <div className="p-5 sm:p-7">
          <h2 className="mb-4 font-display text-3xl">כרטיס טעימה חדש</h2>
          <div className="mb-5 inline-flex rounded-full border border-white/10 p-1" role="tablist" aria-label="איזה יין">
            {([['cellar', 'מהמרתף שלי'], ['any', 'יין אחר / ששתיתי בעבר']] as const).map(([m, l]) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className="relative min-h-11 rounded-full px-4 text-sm">
                {mode === m && <motion.span layoutId="t-mode" className="absolute inset-0 rounded-full bg-white/10" />}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
          {mode === 'cellar'
            ? <TastingForm key="cellar" wines={pickable} onSave={t => { dispatch({ t: 'taste', tasting: t }); setOpen(false); say(`נשמר ביומן · ${t.score} נק׳`) }} />
            : <>
              <p className="mb-3 text-sm text-mist">כל יין מהמאגר (מעל 2,300), או יין שלא מופיע בו: מקלידים את השם, בוחרים בציר, ומדרגים.</p>
              <ManualEntry onChange={pickOther} />
              <div className="mt-5 border-t border-white/10 pt-5">
                {other
                  ? <TastingForm key="other" wine={other} onSave={t => { dispatch({ t: 'taste', tasting: t, wine: other }); setOpen(false); say(`נשמר ביומן · ${other.name} · ${t.score} נק׳`) }} />
                  : <p className="text-sm text-mist">בוחרים יין למעלה, ואז מדרגים כאן.</p>}
              </div>
            </>}
        </div>
      </Sheet>
    </div>
  )
}
