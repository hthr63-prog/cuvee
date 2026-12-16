import { AnimatePresence, motion } from 'framer-motion'
import type { Wine } from '../lib/types'
import { STATUS, YEAR, status } from '../lib/logic'
import { useUi } from '../lib/ui'

/** Number that rolls digit-by-digit when it changes. */
export function Rolling({ value, className = '' }: { value: number | string; className?: string }) {
  const chars = String(value).split('')
  return (
    <span className={`num inline-flex overflow-hidden ${className}`} dir="ltr">
      {chars.map((c, i) => (
        <span key={i} className="relative inline-block">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={c}
              className="inline-block"
              initial={{ y: '-100%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            >{c}</motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

/** Radar for 4–5 axes. Values 0..max. */
export function Radar({ values, labels, max = 10, size = 180, color = '#d4af37', compact }: {
  values: number[]; labels?: string[]; max?: number; size?: number; color?: string; compact?: boolean
}) {
  const n = values.length, c = size / 2, r = size / 2 - (compact ? 6 : 30)
  const pt = (i: number, v: number) => {
    // axis 0 at 12 o'clock, then clockwise
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return [c + Math.cos(a) * r * (v / max), c + Math.sin(a) * r * (v / max)]
  }
  const poly = values.map((v, i) => pt(i, v).join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full overflow-visible" role="img" aria-label={labels?.map((l, i) => `${l} ${values[i]}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map(f => (
        <polygon key={f} points={values.map((_, i) => pt(i, max * f).join(',')).join(' ')} fill="none" stroke="rgb(255 255 255 / .09)" />
      ))}
      {values.map((_, i) => { const [x, y] = pt(i, max); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgb(255 255 255 / .07)" /> })}
      <motion.polygon
        initial={false}
        animate={{ points: poly }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        fill={color} fillOpacity=".22" stroke={color} strokeWidth="1.5" strokeLinejoin="round"
      />
      {!compact && labels?.map((l, i) => {
        const [x, y] = pt(i, max * 1.12)
        // the document is RTL: 'end' grows rightwards, 'start' grows leftwards
        const anchor = x > c + 4 ? 'end' : x < c - 4 ? 'start' : 'middle'
        return <text key={l} x={x} y={y} fill="#a59ea6" fontSize="12" textAnchor={anchor} dominantBaseline="middle" fontFamily="Heebo">{l}</text>
      })}
    </svg>
  )
}

/** Gold particle bursts, fixed to the viewport. */
export function Bursts() {
  const { bursts } = useUi()
  return (
    <div className="pointer-events-none fixed inset-0 z-[80]" aria-hidden>
      {bursts.map(b => (
        <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
          <motion.div
            className="absolute -left-10 -top-10 h-20 w-20 rounded-full"
            style={{ background: 'radial-gradient(circle, rgb(229 193 88 / .55), transparent 65%)' }}
            initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }}
          />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2, d = 46 + (i % 3) * 16
            return (
              <motion.span
                key={i}
                className="absolute block rounded-full"
                style={{ width: i % 2 ? 4 : 6, height: i % 2 ? 4 : 6, background: i % 3 ? '#e5c158' : '#f5f2eb', left: -3, top: -3 }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.3 }}
                transition={{ duration: 0.9 + (i % 4) * 0.12, ease: [0.16, 1, 0.3, 1] }}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function Toast() {
  const { toast, undo, say } = useUi()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-[90] flex justify-center px-4 md:bottom-6" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ y: 30, opacity: 0, scale: 0.95 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className={`flex items-center gap-3 rounded-full border border-white/10 bg-slate/80 py-3 text-sm backdrop-blur-xl shadow-[0_20px_60px_-20px_rgb(0_0_0/.8)] ${undo ? 'pointer-events-auto ps-5 pe-2 py-1.5' : 'px-5'}`}
          ><span>{toast}</span>
            {undo && <button type="button" onClick={() => { undo(); say('בוטל') }} className="min-h-10 rounded-full bg-gold px-4 text-sm font-medium text-obsidian">ביטול</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function StatusPill({ wine, className = '' }: { wine: Wine; className?: string }) {
  const s = STATUS[status(wine)]
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs ${className}`} style={{ borderColor: s.color + '55', color: s.color, background: s.color + '14' }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.label}
    </span>
  )
}

/** Drinking-window timeline: vintage → drink-by, peak band, "now" marker. */
export function DrinkingWindow({ wine }: { wine: Wine }) {
  const start = Math.min(wine.vintage, YEAR - 1), end = Math.max(wine.drinkTo + 1, YEAR + 1)
  const pos = (y: number) => ((y - start) / (end - start)) * 100
  const st = STATUS[status(wine)]
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-sm text-mist">חלון שתייה</span>
        <span className="text-sm font-medium" style={{ color: st.color }}>{st.label} · <span className="text-mist font-normal">{st.hint}</span></span>
      </div>
      <div className="relative h-10" dir="ltr">
        <div className="absolute inset-x-0 top-4 h-1.5 rounded-full bg-white/8" />
        <motion.div
          className="absolute top-4 h-1.5 rounded-full bg-gradient-to-r from-[#8fb3d9]/60 to-[#8fb3d9]/20"
          style={{ left: `${pos(wine.drinkFrom)}%`, width: `${pos(wine.peakFrom) - pos(wine.drinkFrom)}%` }}
        />
        <motion.div
          className="absolute top-3 h-3.5 rounded-full bg-gradient-to-r from-gold-2 to-gold shadow-[0_0_18px_rgb(212_175_55/.45)]"
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 18, delay: 0.15 }}
          style={{ left: `${pos(wine.peakFrom)}%`, width: `${pos(wine.peakTo) - pos(wine.peakFrom)}%`, originX: 0 }}
        />
        <div className="absolute top-4 h-1.5 rounded-full bg-[#e07a5f]/45" style={{ left: `${pos(wine.peakTo)}%`, width: `${pos(wine.drinkTo) - pos(wine.peakTo)}%` }} />
        <motion.div
          className="absolute top-0 flex flex-col items-center"
          initial={{ left: `${pos(start)}%` }} animate={{ left: `${pos(YEAR)}%` }} transition={{ type: 'spring', stiffness: 60, damping: 14, delay: 0.25 }}
          style={{ x: '-50%' }}
        >
          <span className="h-[30px] w-px bg-alabaster" />
          <span className="-mt-[22px] h-2.5 w-2.5 rounded-full border-2 border-alabaster bg-obsidian" />
        </motion.div>
      </div>
      <div className="num flex justify-between text-xs text-mist" dir="ltr">
        <span>{start}</span><span className="text-gold-2">{wine.peakFrom}–{wine.peakTo}</span><span>{end}</span>
      </div>
    </div>
  )
}

/** A small padlock, for a bottle saved for an occasion. */
export function Lock({ className = 'h-4 w-4' }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
}
