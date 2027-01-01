import { locale } from '../lib/i18n'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useMemo, useState } from 'react'
import type { Wine, WineType } from '../lib/types'
import { norm } from '../lib/sommelier/text'
import { tokenRe } from '../lib/catalogSearch'
import { ManualEntry } from './ManualEntry'
import { MARKET } from '../data/winesData'
import { TYPE_LABEL, fmt } from '../lib/logic'
import { hueScale, swatch } from '../lib/wineColor'
import { allWines, useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { BottleImage } from './BottleImage'
import { MagneticButton } from './MagneticButton'
import { Sheet } from './Sheet'
import { AXES, TastingForm } from './TastingForm'
import { LabelWall } from './Later'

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
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'date' | 'score'>('date')
  const [kind, setKind] = useState<WineType | 'all'>('all')
  const [view, setView] = useState<'list' | 'wall'>('list')
  const [hi, setHi] = useState('')
  const show = (t: { id: string }) => {
    setView('list'); setHi(t.id)
    setTimeout(() => { const e = document.getElementById('t-' + t.id); e?.scrollIntoView({ behavior: 'smooth', block: 'center' }); e?.focus({ preventScroll: true }) }, 80)
    setTimeout(() => setHi(''), 2600)
  }
  const list = useMemo(() => {
    const res = norm(q).split(/\s+/).filter(Boolean).map(tokenRe)
    const out = s.journal.filter(t => {
      if (filter === 'top' && t.score < 90) return false
      const w = wine(t.wineId)
      if (kind !== 'all' && w?.type !== kind) return false
      if (!res.length) return true
      const text = norm([w?.name, w?.nameEn, w?.winery, w?.varietal, w?.country, w?.region, w?.vintage, t.date.slice(0, 4), t.pairing, t.notes, t.place, t.with].filter(Boolean).join(' '))
      return res.every(r => r.test(text))
    })
    return sort === 'score' ? [...out].sort((a, b) => b.score - a.score) : out
  }, [s.journal, filter, q, kind, sort, wine])
  const kinds = useMemo(() => [...new Set(s.journal.map(t => wine(t.wineId)?.type).filter((x): x is WineType => !!x))], [s.journal, wine])
  const narrowed = !!q.trim() || kind !== 'all' || filter === 'top'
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
          {s.journal.length > 0 && <div className="inline-flex rounded-full border border-white/10 p-1" role="group" aria-label="תצוגה">
            {(['list', 'wall'] as const).map(v => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="relative min-h-11 rounded-full px-4 text-sm sm:min-h-9">
                {view === v && <motion.span layoutId="j-view" className="absolute inset-0 rounded-full bg-white/10" />}
                <span className="relative">{v === 'list' ? 'רשימה' : 'קיר התוויות'}</span>
              </button>
            ))}
          </div>}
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

      {s.journal.length > 2 && (
        <div className="mb-5 grid gap-3">
          <label className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/20 px-4 focus-within:border-gold/60">
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-mist" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={q} onChange={e => setQ(e.target.value)} type="search" enterKeyHint="search" placeholder="יין, זן, ארץ, מנה או שנה" aria-label="חיפוש ביומן"
              className="min-h-12 w-full bg-transparent text-base outline-none placeholder:text-mist/70" />
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {kinds.length > 1 && (['all', ...kinds] as const).map(k => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
                className={`min-h-10 rounded-full border px-3.5 text-sm transition ${kind === k ? 'border-gold/70 bg-gold/10' : 'border-white/10 text-alabaster/75 hover:border-white/25'}`}>{k === 'all' ? 'כל הסוגים' : TYPE_LABEL[k]}</button>
            ))}
            <button type="button" onClick={() => setSort(x => (x === 'date' ? 'score' : 'date'))} className="ms-auto min-h-10 rounded-full px-3 text-sm text-gold-2" aria-label={sort === 'date' ? 'מיון לפי תאריך. לחיצה למיון לפי ציון' : 'מיון לפי ציון. לחיצה למיון לפי תאריך'}>
              {sort === 'date' ? 'לפי תאריך ↓' : 'לפי ציון ↓'}
            </button>
          </div>
          {narrowed && <div className="text-xs text-mist" aria-live="polite">{list.length === 1 ? 'טעימה אחת מתאימה' : `${list.length} טעימות מתאימות`} · <button type="button" onClick={() => { setQ(''); setKind('all'); setFilter('all') }} className="text-gold-2 underline-offset-2 hover:underline">ניקוי</button></div>}
        </div>
      )}

      {view === 'wall' && list.length > 0 && <LabelWall list={list} onOpen={show} />}
      {view === 'list' && <motion.ul layout className="grid gap-3 md:grid-cols-2" initial="h" whileInView="v" viewport={{ once: true, margin: '-80px' }} variants={{ v: { transition: { staggerChildren: 0.07 } } }}>
        <AnimatePresence mode="popLayout">
          {list.map(t => {
            const w = wine(t.wineId)
            if (!w) return null
            return (
              <motion.li
                key={t.id} layout id={'t-' + t.id} tabIndex={-1} data-hl={hi === t.id || undefined}
                variants={{ h: { opacity: 0, y: 30 }, v: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 20 } } }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`flex gap-4 rounded-[24px] border bg-white/[0.025] p-4 backdrop-blur-xl transition-colors duration-700 ${hi === t.id ? 'border-gold/70 bg-gold/[0.06]' : 'border-white/[0.08]'}`}
              >
                <BottleImage wine={w} className="h-28 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5 font-display text-xl leading-tight">{t.hue !== undefined && <span role="img" aria-label={`צבע: ${hueScale(w.type).words[t.hue < 0.3 ? 0 : t.hue > 0.7 ? 2 : 1]}`} className="inline-block size-3.5 shrink-0 rounded-full border border-white/25" style={{ background: swatch(w.type, t.hue) }} />}<span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></div>
                      <div className="text-xs text-mist">{new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(parse(t.date))}{t.pairing && <> · עם {t.pairing}</>}{t.place && <> · {t.place}</>}{t.with && <> · בחברת {t.with}</>}</div>
                    </div>
                    <ScoreRing score={t.score} />
                  </div>
                  <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {AXES.map(a => <div key={a.k} className="flex items-baseline gap-1"><dt className="text-mist">{a.label}</dt><dd className="num font-medium text-alabaster">{t[a.k]}</dd></div>)}
                  </dl>
                  {t.notes && <p className="mt-2 text-sm leading-relaxed text-alabaster/80">{t.notes}</p>}
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </motion.ul>}
      {!list.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-mist">{narrowed ? 'אין טעימות שמתאימות לחיפוש.' : 'אין עדיין טעימות כאן.'}</p>}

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
