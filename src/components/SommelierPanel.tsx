import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import type { Pairing } from '../lib/types'
import { MARKET } from '../data/winesData'
import { MEALS, MOODS, PALATE_AXES, STATUS, TYPE_LABEL, ils, palate, suggestBuys, type Mood } from '../lib/logic'
import { tonight } from '../lib/sommelier/engine'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { WishMini } from './Shopping'
import { BottleImage } from './BottleImage'
import { Radar } from './Bits'
import { MagneticButton } from './MagneticButton'
import { AlexCard } from './AlexCard'

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <motion.button
      type="button" onClick={onClick} aria-pressed={on} whileTap={{ scale: 0.94 }}
      className={`relative min-h-11 rounded-full border px-4 text-sm transition-colors sm:min-h-10 ${on ? 'border-gold/70 text-obsidian' : 'border-white/10 text-alabaster/85 hover:border-white/25'}`}
    >
      {on && <motion.span layoutId={undefined} className="absolute inset-0 -z-0 rounded-full bg-gold-2" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }} />}
      <span className="relative">{children}</span>
    </motion.button>
  )
}

const item = { h: { opacity: 0, y: 24, scale: 0.97 }, v: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring' as const, stiffness: 170, damping: 22 } } }

export function SommelierPanel() {
  const { s, wine } = useCellar()
  const { select, flash } = useUi()
  const [meal, setMeal] = useState<Pairing | null>('beef')
  const [mood, setMood] = useState<Mood | null>('quiet')

  const cellar = useMemo(() => s.bottles.map(b => wine(b.wineId)!).filter(Boolean), [s.bottles, wine])
  const picks = useMemo(() => tonight(cellar, meal, mood), [cellar, meal, mood])
  const prof = useMemo(() => palate(s.journal, wine), [s.journal, wine])
  const buys = useMemo(() => suggestBuys(MARKET, prof.ideal, new Set(cellar.map(w => w.id)), new Set(prof.avoid.map(a => a.wine.id))), [prof, cellar])

  const show = (wineId: string) => {
    const b = s.bottles.find(x => x.wineId === wineId && x.slot) ?? s.bottles.find(x => x.wineId === wineId)
    if (!b) return
    document.getElementById('cellar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setTimeout(() => flash(b.uid), 500)
  }
  const open = (wineId: string) => {
    const b = s.bottles.find(x => x.wineId === wineId && x.slot) ?? s.bottles.find(x => x.wineId === wineId)
    if (b) select(b.uid)
  }

  return (
    <div className="grid gap-6">
    <AlexCard />
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      {/* tonight */}
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl sm:p-7">
        <h3 className="font-display text-[28px] leading-tight">מה לפתוח הערב?</h3>
        <p className="mt-1 text-sm text-mist">הבחירות של אלכס מתוך המקרר</p>
        <div className="mt-4 text-sm text-mist">אווירה</div>
        <div className="mt-2 flex flex-wrap gap-2">{MOODS.map(m => <Chip key={m.id} on={mood === m.id} onClick={() => setMood(mood === m.id ? null : m.id)}>{m.label}</Chip>)}</div>
        <div className="mt-4 text-sm text-mist">על השולחן</div>
        <div className="mt-2 flex flex-wrap gap-2">{MEALS.map(m => <Chip key={m.id} on={meal === m.id} onClick={() => setMeal(meal === m.id ? null : m.id)}>{m.label}</Chip>)}</div>

        <motion.ol className="mt-6 grid gap-3" initial="h" whileInView="v" viewport={{ once: true, margin: '-60px' }} variants={{ v: { transition: { staggerChildren: 0.09 } } }}>
          <AnimatePresence mode="popLayout">
            {picks.map(({ wine: w, why, st }, i) => (
              <motion.li
                key={w.id} layout variants={item} exit={{ opacity: 0, scale: 0.96 }}
                className={`relative flex gap-4 overflow-hidden rounded-2xl border p-4 ${i === 0 ? 'border-gold/40 bg-gradient-to-l from-cabernet/50 to-transparent' : 'border-white/[0.08] bg-black/20'}`}
              >
                <BottleImage wine={w} className="h-24 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex min-w-0 gap-1.5 font-display text-xl"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                    {i === 0 && <span className="shrink-0 text-xs text-gold-2">הבחירה שלי</span>}
                  </div>
                  <div className="num text-sm text-mist">{w.winery} · הגשה ב־{w.serveTemp}°C{w.decant ? ` · דקנטר ${w.decant} דק׳` : ''}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full px-2 py-0.5 text-xs" style={{ color: STATUS[st].color, background: STATUS[st].color + '1c' }}>{STATUS[st].label}</span>
                    {why.map(x => <span key={x} className="rounded-full bg-white/[0.06] px-2 py-0.5 text-xs">{x}</span>)}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => open(w.id)} className="min-h-11 rounded-full border border-white/15 px-4 text-sm transition-colors hover:border-gold/60 sm:min-h-9">פרטים</button>
                    <button type="button" onClick={() => show(w.id)} className="min-h-11 rounded-full px-3 text-sm text-gold-2 hover:underline sm:min-h-9">איפה במקרר?</button>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
          {!picks.length && <li className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-mist">המקרר ריק. הוסיפו בקבוקים כדי לקבל המלצה.</li>}
        </motion.ol>
      </div>

      {/* palate */}
      <div className="flex flex-col gap-6">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl sm:p-7">
          <h3 className="font-display text-[28px] leading-tight">פרופיל החך שלך</h3>
          <p className="num mt-1 text-sm text-mist">מבוסס על {prof.count} טעימות · ממוצע {Math.round(prof.avg)}</p>
          <div className="mx-auto mt-2 h-[220px] w-[220px]"><Radar values={prof.ideal} labels={PALATE_AXES} max={5} size={220} color="#c2435f" /></div>
          {prof.avoid.length > 0 && (
            <div className="mt-2 rounded-2xl border border-[#e07a5f]/30 bg-[#e07a5f]/[0.07] p-4">
              <div className="text-sm font-medium text-[#f0a08a]">סגנונות שפחות אהבת</div>
              <ul className="mt-2 space-y-1.5 text-sm">
                {prof.avoid.map(a => (
                  <li key={a.wine.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{a.wine.name} <span className="text-mist">· {a.traits.join(', ') || TYPE_LABEL[a.wine.type]}</span></span>
                    <span className="num shrink-0 text-mist">{a.score}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl sm:p-7">
          <h3 className="font-display text-[28px] leading-tight">לקנות בפעם הבאה</h3>
          <motion.ul className="mt-4 grid gap-2" initial="h" whileInView="v" viewport={{ once: true }} variants={{ v: { transition: { staggerChildren: 0.07 } } }}>
            {buys.map(({ wine: w, match }) => (
              <motion.li key={w.id} variants={item} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white/[0.04]">
                <BottleImage wine={w} className="h-14 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{w.name}</div>
                  <div className="truncate text-xs text-mist">{w.region} · {w.varietal} · <span className="num">{ils(w.price)}</span></div>
                </div>
                <WishMini wine={w} />
                <div className="w-16 shrink-0 text-end">
                  <div className="num text-sm text-gold-2">{match}%</div>
                  <div className="mt-1 h-1 rounded-full bg-white/10" dir="ltr"><motion.div className="h-full rounded-full bg-gold" initial={{ width: 0 }} whileInView={{ width: `${match}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 60, damping: 16 }} /></div>
                </div>
              </motion.li>
            ))}
          </motion.ul>
          <p className="mt-3 text-xs text-mist/80">ההתאמה מחושבת לפי גוף, טאנינים, חמיצות, מתיקות ועץ ביינות שדירגת גבוה.</p>
          <div className="mt-3"><MagneticButton variant="ghost" onClick={() => document.getElementById('journal')?.scrollIntoView({ behavior: 'smooth' })}>לדרג עוד יינות</MagneticButton></div>
        </div>
      </div>
    </div>
    </div>
  )
}
