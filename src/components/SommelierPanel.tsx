import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import type { Pairing } from '../lib/types'
import { MEALS, MOODS, PALATE_AXES, STATUS, TYPE_LABEL, ils, palate, suggestBuys, type Mood } from '../lib/logic'
import { shelf, tonight } from '../lib/sommelier/engine'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { WishMini } from './Shopping'
import { sameWine } from '../lib/shop'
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
  const { select, flash, say } = useUi()
  const [meal, setMeal] = useState<Pairing | null>('beef')
  const [mood, setMood] = useState<Mood | null>('quiet')

  const cellar = useMemo(() => s.bottles.map(b => wine(b.wineId)!).filter(Boolean), [s.bottles, wine])
  const picks = useMemo(() => tonight(cellar, meal, mood), [cellar, meal, mood])
  const prof = useMemo(() => palate(s.journal, wine), [s.journal, wine])
  // the best matches, in turns of four: what went on the list stays, the rest make room for others
  // from the stores' shelves (750 ml, a price), one per winery, so a refresh brings other houses too
  const ranked = useMemo(() => {
    const owned = new Set(cellar.map(w => `${w.winery}|${w.name}`))
    const pool = shelf().filter(w => w.price > 0 && (w.size ?? 750) === 750 && !owned.has(`${w.winery}|${w.name}`))
    const xs = suggestBuys(pool, prof.ideal, new Set(cellar.map(w => w.id)), new Set(prof.avoid.map(a => a.wine.id)), 400)
    const houses = new Map<string, number>()
    const one = xs.filter(x => { const n = houses.get(x.wine.winery) ?? 0; houses.set(x.wine.winery, n + 1); return n < 1 }).slice(0, 80)
    // each four of different grapes where it can: the best of each, not four sangioveses
    const out: typeof one = [], left = [...one]
    while (left.length) {
      const group = out.slice(out.length - (out.length % 4)).map(x => x.wine.varietal.split(',')[0].trim())
      const i = left.findIndex(x => !group.includes(x.wine.varietal.split(',')[0].trim()))
      out.push(...left.splice(i < 0 ? 0 : i, 1))
    }
    return out
  }, [prof, cellar])
  const listed = (w: { id: string; name: string; winery: string }) => (s.wish ?? []).some(x => x.id === w.id || sameWine(x.wine, w))
  const [shownIds, setShownIds] = useState<string[] | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const buys = (shownIds ?? ranked.slice(0, 4).map(x => x.wine.id)).map(id => ranked.find(x => x.wine.id === id)).filter((x): x is (typeof ranked)[number] => !!x)
  const others = () => {
    const now = buys.map(x => x.wine.id)
    const keep = buys.filter(x => listed(x.wine)).map(x => x.wine.id)
    let past = [...seen, ...now]
    let next = ranked.filter(x => !past.includes(x.wine.id) && !listed(x.wine)).slice(0, 4 - keep.length)
    // all seen: round again from the top
    if (next.length < 4 - keep.length) { past = [...now]; next = ranked.filter(x => !past.includes(x.wine.id) && !listed(x.wine)).slice(0, 4 - keep.length) }
    setSeen(past); setShownIds([...keep, ...next.map(x => x.wine.id)])
    say('ארבע אפשרויות אחרות')
  }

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
      <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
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
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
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

        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-[28px] leading-tight">לקנות בפעם הבאה</h3>
            {ranked.length > 4 && (
              <button type="button" onClick={others} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 px-4 text-sm text-alabaster/90 hover:border-gold/50" data-buy-more>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11a8 8 0 0 0-14.9-4M4 4v4h4M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4" /></svg>
                אפשרויות אחרות
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-mist">מה שהוספת לרשימה נשאר, והשאר מתחלף.</p>
          <motion.ul key={buys.map(x => x.wine.id).join()} className="mt-4 grid gap-2" initial="h" animate="v" variants={{ v: { transition: { staggerChildren: 0.07 } } }}>
            {buys.map(({ wine: w, match }) => (
              <motion.li key={w.id} variants={item} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white/[0.04]">
                <BottleImage wine={w} className="h-14 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{w.name}</div>
                  <div className="truncate text-xs text-mist">{w.varietal} · <span className="num">{ils(w.price)}</span></div>
                  {match >= 55 && <div className="text-xs text-gold-2">{match >= 70 ? 'בדיוק הסגנון שלך' : 'קרוב לסגנון שלך'}</div>}
                </div>
                <WishMini wine={w} />

              </motion.li>
            ))}
          </motion.ul>
          <div className="mt-3"><MagneticButton variant="ghost" onClick={() => document.getElementById('journal')?.scrollIntoView({ behavior: 'smooth' })}>לדרג עוד יינות</MagneticButton></div>
        </div>
      </div>
    </div>
    </div>
  )
}
