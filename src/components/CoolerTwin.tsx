import { motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion'
import { useMemo, useState } from 'react'
import type { CoolerModel } from '../lib/types'
import { occupancy } from '../lib/logic'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { textures } from '../lib/textures'
import { ShelfRow } from './ShelfRow'
import { Rolling } from './Bits'

/** Colour temperature of the LED light: icy at 5°C, neutral white at 12°C, warm at 20°C. */
export function tempColor(t: number) {
  const stops: [number, [number, number, number]][] = [[5, [168, 206, 240]], [12, [246, 238, 222]], [20, [255, 196, 128]]]
  const i = t <= 12 ? 0 : 1
  const [a, ca] = stops[i], [b, cb] = stops[i + 1]
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  const c = ca.map((v, j) => Math.round(v + (cb[j] - v) * k))
  return `rgb(${c.join(' ')})`
}
const alpha = (rgb: string, a: number) => rgb.replace(')', ` / ${a})`)

/**
 * The cooler, drawn as the real appliance: cabinet, steel or black door frame,
 * smoked glass with reflections, LED-lit zones, wood/steel shelves and the
 * actual bottles with their labels.
 */
export function CoolerTwin({ model, progress, compact, door, maxH: maxHIn, footer = true, doorOpen = true, onDoor, onDoorClose, onShelf, flat = false }: {
  model: CoolerModel; progress: MotionValue<number>; compact: boolean
  /** 0 = door shut, 1 = wide open */ door?: MotionValue<number>
  maxH?: string; footer?: boolean
  /** while shut, the door itself is the button that opens it; open, a tap on it shuts it */ doorOpen?: boolean; onDoor?: () => void; onDoorClose?: () => void
  /** pull a shelf out of the cabinet */ onShelf?: (i: number | null) => void
  /** face the fridge straight on (when zoomed into a shelf) */ flat?: boolean
}) {
  const { s, temps } = useCellar()
  const { setSettings } = useUi()
  const occ = useMemo(() => occupancy(s.bottles), [s.bottles])
  const [active, setActive] = useState(0)
  useMotionValueEvent(progress, 'change', p => {
    setActive(Math.min(model.zones.length - 1, Math.max(0, Math.floor(p * 1.25 * model.zones.length - 0.1))))
  })
  const tx = textures()

  const k = compact ? 0.3 : 1
  const rotateY = useTransform(progress, [0, 0.5, 1], [-12 * k, -2 * k, 8 * k])
  const rotateX = useTransform(progress, [0, 0.5, 1], [5 * k, 0, -3 * k])
  const scale = useTransform(progress, [0, 0.4, 1], [0.95, 1, 0.97])
  const sheen = useTransform(progress, [0, 1], ['-50%', '150%'])

  const f = 0.55 + 0.45 * (model.heightCm / 182)
  const maxH = maxHIn ?? (compact ? 'min(calc(100svh - 110px), 760px)' : 'min(calc(100svh - 130px), 860px)')
  const shut = useMotionValue(door ? 0 : 1)
  const d = door ?? shut
  const doorAngle = useTransform(d, [0, 1], [0, 104])
  const dark = useTransform(d, [0, 0.6], [0.5, 0])
  const glassShade = useTransform(d, [0, 0.5, 1], [0, 0.25, 0.6])
  const used = s.bottles.filter(b => b.slot).length
  const cap = model.shelves.reduce((a, x) => a + x.slots, 0)
  const steel = model.door === 'steel-glass'
  const groups = model.zones.map((z, zi) => ({ z, zi, rows: model.shelves.map((sh, i) => ({ sh, i })).filter(x => x.sh.zone === zi) }))

  return (
    <div className="flex flex-col items-center [perspective:1800px]">
      <motion.div
        key={model.id}
        initial={{ opacity: 0, y: 40, rotateY: -25 }}
        animate={{ opacity: 1, y: 0, rotateY: 0 }}
        transition={{ type: 'spring', stiffness: 70, damping: 16 }}
        className="w-full"
      >
        <motion.div
          style={{ rotateY: flat ? 0 : rotateY, rotateX: flat ? 0 : rotateX, scale: flat ? 1 : scale, width: `min(100%, calc(${maxH} * ${f} * ${model.aspect}))`, aspectRatio: model.aspect }}
          className="relative mx-auto flex max-w-full flex-col rounded-[14px] p-[2.2%] shadow-[0_70px_120px_-30px_rgb(0_0_0/.95),0_0_0_1px_rgb(255_255_255/.07)]"
        >
          {/* cabinet body: black, with a sheen on the sides */}
          <div aria-hidden className="absolute inset-0 rounded-[14px] bg-[linear-gradient(90deg,#050505,#1b1a1c_8%,#0e0e10_50%,#1c1b1d_92%,#060606)]" />
          {/* door frame */}
          <div
            aria-hidden
            className="absolute inset-[1.2%] rounded-[11px] shadow-[inset_0_1px_0_rgb(255_255_255/.18),inset_0_-1px_0_rgb(0_0_0/.6)]"
            style={steel ? { backgroundImage: `linear-gradient(135deg, rgb(255 255 255 / .25), transparent 40%, rgb(0 0 0 / .25)), url(${tx.steel})`, backgroundSize: 'cover' } : { background: 'linear-gradient(160deg,#2a292c,#0b0b0c 60%,#1e1d20)' }}
          />

          {/* control panel on the glass */}
          <div className="relative z-10 mx-[5%] mt-[2%] mb-[2%] flex shrink-0 items-center justify-between gap-2 rounded-[4px] bg-[#050506] px-3 py-1.5 shadow-[inset_0_1px_3px_rgb(0_0_0/.9),0_1px_0_rgb(255_255_255/.08)]" dir="ltr">
            <span className="truncate text-[10px] font-semibold tracking-[0.12em] text-[#cfcac2]/80">{model.brand.toUpperCase()}</span>
            <button type="button" onClick={() => setSettings(true)} className="flex shrink-0 items-center gap-2.5 rounded px-1 hover:bg-white/5" aria-label={`${model.zones.map((z, i) => `${temps[i] ?? z.temp}°`).join(' ')} · הגדרות מקרר וטמפרטורה`}>
              {model.zones.map((z, i) => {
                const c = tempColor(temps[i] ?? z.temp)
                return (
                  <span key={i} className="flex items-baseline font-mono text-[13px] font-semibold" style={{ color: c, textShadow: `0 0 6px ${c}, 0 0 14px ${alpha(c, 0.6)}` }}>
                    <Rolling value={temps[i] ?? z.temp} />°
                  </span>
                )
              })}
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#cfcac2]/70" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></svg>
            </button>
          </div>

          {/* interior seen through the glass */}
          <div
            className="relative z-0 mx-[3.5%] mb-[3%] flex min-h-0 flex-1 flex-col overflow-visible rounded-[6px]"
            style={{ backgroundImage: `url(${tx.back})`, backgroundSize: 'cover', boxShadow: 'inset 22px 0 30px -12px #000, inset -22px 0 30px -12px #000, inset 0 16px 24px -10px #000, inset 0 -10px 20px -8px #000' }}
          >
            {groups.map(({ z, zi, rows }, gi) => {
              const c = tempColor(temps[zi] ?? z.temp)
              const on = active === zi
              return (
                <div key={zi} className="relative flex min-h-0 flex-col" style={{ flex: rows.length }}>
                  {/* LED strip and the light it throws down the back wall */}
                  <motion.div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    animate={{ opacity: on ? 1 : 0.55 }}
                    transition={{ duration: 0.8 }}
                    style={{ background: `radial-gradient(90% 40% at 50% 0%, ${alpha(c, 0.34)}, transparent 75%), linear-gradient(${alpha(c, 0.1)}, transparent 55%)` }}
                  />
                  <span aria-hidden className="pointer-events-none absolute inset-x-[6%] top-[3px] h-[3px] rounded-full" style={{ background: '#fff', boxShadow: `0 0 4px 1px ${c}, 0 0 16px 4px ${alpha(c, 0.7)}, 0 6px 30px 8px ${alpha(c, 0.25)}` }} />
                  <div className="relative flex min-h-0 flex-1 flex-col gap-[3px] px-[1.5%] pt-[7%] pb-[2%]">
                    {rows.map(({ sh, i }, ri) => (
                      <ShelfRow key={`${model.id}-${i}`} shelf={sh} index={i} zone={z} occ={occ} progress={progress} depth={ri - rows.length / 2} first={gi === 0 && ri === 0} onPull={onShelf} />
                    ))}
                  </div>
                  {gi < groups.length - 1 && (
                    <div className="relative z-10 h-[2.4%] min-h-3 shrink-0 bg-[linear-gradient(#2a292b,#0c0c0d_60%,#1a191b)] shadow-[0_3px_6px_rgb(0_0_0/.9)]" />
                  )}
                </div>
              )
            })}

            {/* the room light hasn't reached the back yet while the door is shut */}
            <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[6px] bg-black" style={{ opacity: dark }} />

            {/* the glass door: hinged on the right, swings open toward you as you scroll */}
            <div aria-hidden={doorOpen && !onDoorClose} className={`absolute z-30 [perspective:1600px] ${doorOpen ? 'pointer-events-none' : 'cursor-pointer'}`} style={{ top: '-1.4%', bottom: '-1.6%', left: '-3.2%', right: '-3.2%' }}
              onClick={doorOpen ? undefined : onDoor} role={doorOpen ? undefined : 'button'} tabIndex={doorOpen ? -1 : 0} aria-label={doorOpen ? undefined : 'פתיחת דלת המקרר'}
              onKeyDown={e => { if (!doorOpen && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onDoor?.() } }}>
              <motion.div className={`absolute inset-0 rounded-[8px] ${doorOpen && onDoorClose ? 'pointer-events-auto cursor-pointer' : ''}`} style={{ rotateY: doorAngle, transformOrigin: '100% 50%' }}
                onClick={doorOpen && onDoorClose ? e => { e.stopPropagation(); onDoorClose() } : undefined}
                role={doorOpen && onDoorClose ? 'button' : undefined} aria-label={doorOpen && onDoorClose ? 'סגירת דלת המקרר' : undefined}>
                {/* frame */}
                <div className="absolute inset-0 rounded-[8px] border-[5px] border-[#0c0c0d] shadow-[inset_0_0_0_1px_rgb(255_255_255/.12),0_0_0_1px_rgb(255_255_255/.06),12px_0_30px_rgb(0_0_0/.6)]" style={steel ? { borderColor: '#8f8c88' } : undefined} />
                {/* smoked glass with reflections */}
                <div className="absolute inset-[5px] overflow-hidden rounded-[4px] bg-[rgb(20_18_22/.22)]">
                  <motion.div className="absolute inset-0 bg-black" style={{ opacity: glassShade }} />
                  <div className="absolute inset-0 bg-[linear-gradient(112deg,rgb(255_255_255/.13),transparent_26%,transparent_68%,rgb(255_255_255/.06))]" />
                  <motion.div className="absolute -inset-y-10 w-[40%] -skew-x-[16deg] bg-[linear-gradient(90deg,transparent,rgb(255_255_255/.06)_40%,rgb(255_255_255/.14)_50%,rgb(255_255_255/.05)_60%,transparent)]" style={{ left: sheen }} />
                  <div className="absolute inset-y-0 right-[9%] w-px bg-white/10" />
                </div>
                {/* handle on the free edge */}
                <div
                  className="absolute top-[12%] left-[-1.2%] h-[40%] w-[3.4%] min-w-[6px] rounded-full shadow-[3px_0_8px_rgb(0_0_0/.8),inset_0_1px_0_rgb(255_255_255/.5)]"
                  style={{ backgroundImage: `linear-gradient(90deg, rgb(255 255 255 / .55), transparent 40%, rgb(0 0 0 / .45)), url(${tx.steel})`, backgroundSize: 'cover' }}
                />
              </motion.div>
            </div>
          </div>
          {/* vent grille */}
          <div className="relative z-10 mx-[3.5%] mb-[1%] h-[2%] min-h-2.5 shrink-0 rounded-[2px] bg-[repeating-linear-gradient(90deg,#1d1c1e_0_2px,#050505_2px_5px)] shadow-[inset_0_1px_2px_#000]" />
        </motion.div>
        {/* floor shadow */}
        <div aria-hidden className="mx-auto -mt-2 h-6 rounded-[50%] bg-black/70 blur-xl" style={{ width: `min(90%, calc(${maxH} * ${f} * ${model.aspect}))` }} />

        {footer && <div className="num mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-sm text-mist">
          <span><span className="text-alabaster">{used}</span> מתוך {cap} מקומות תפוסים</span>
          <button type="button" onClick={() => setSettings(true)} className="min-h-9 rounded-full border border-white/10 px-3 text-alabaster/90 hover:border-gold/50">הגדרות מקרר</button>
        </div>}
      </motion.div>
    </div>
  )
}
