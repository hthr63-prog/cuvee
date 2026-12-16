import { motion, useMotionTemplate, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { ils, status } from '../lib/logic'
import cellarImg from '../assets/cellar.webp'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { MagneticButton } from './MagneticButton'

/**
 * The top of the app: whose cellar this is and what is in it, over the barrel room
 * (Richard Alvin, CC BY 2.0). One screen, no more: as you scroll the photo settles back and
 * darkens, and the fridge comes up over it.
 */
export function HeroStage() {
  const { s, wine, me } = useCellar()
  const { openScanner, setSettings } = useUi()
  const still = useReducedMotion()
  const model = s.model
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(p, [0, 1], [1.04, still ? 1.04 : 1.16])
  const y = useTransform(p, [0, 1], ['0%', still ? '0%' : '14%'])
  const dim = useTransform(p, [0, 1], [0.5, 0.9])
  const lift = useTransform(p, [0, 0.8], [0, still ? 0 : -40])
  const fade = useTransform(p, [0.15, 0.75], [1, 0])
  const shade = useMotionTemplate`rgb(13 11 14 / ${dim})`

  const all = s.bottles.map(b => wine(b.wineId)).filter((w): w is NonNullable<typeof w> => !!w)
  const value = all.reduce((a, w) => a + w.price, 0)
  const peak = all.filter(w => status(w) === 'peak').length
  const soon = all.filter(w => status(w) === 'soon' || status(w) === 'past').length
  const name = me?.name?.trim()
  const facts: [string, string][] = [
    [String(all.length), all.length === 1 ? 'בקבוק' : 'בקבוקים'],
    [String(peak), 'בשיא'],
    ...(soon ? [[String(soon), 'לפתוח בקרוב'] as [string, string]] : []),
    [ils(value), 'שווי משוער'],
  ]

  return (
    <section ref={ref} id="top" className="relative flex min-h-[520px] items-end overflow-hidden" style={{ height: 'min(78svh, 760px)' }}>
      <motion.img src={cellarImg} alt="" aria-hidden draggable={false} style={{ scale, y, objectPosition: '57% 40%' }}
        className="absolute inset-0 h-full w-full select-none object-cover" />
      <motion.div aria-hidden className="absolute inset-0" style={{ backgroundColor: shade }} />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(13_11_14/.7)_0%,transparent_30%,transparent_45%,#0d0b0e_100%)]" />

      <motion.div style={{ y: lift, opacity: fade }} className="relative mx-auto w-full max-w-[1320px] px-5 pb-10 sm:px-8 sm:pb-14">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
          <p className="text-sm text-alabaster/70">
            {s.fridges.find(f => f.id === s.active)?.name ?? 'המקרר שלי'} · {model.brand} {model.model}
            <button type="button" onClick={() => setSettings(true)} aria-label="הגדרות המקרר" className="ms-2 inline-flex min-h-10 items-center underline decoration-white/30 underline-offset-4 hover:decoration-white">הגדרות</button>
          </p>
          <h1 className="mt-1 font-display text-[clamp(40px,9vw,76px)] leading-[1.02]">
            {name ? <><span>המרתף של</span> <span data-no-tr>{name}</span></> : 'המרתף שלך'}
          </h1>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
            {facts.map(([n, l]) => (
              <div key={l} className="flex items-baseline gap-1.5">
                <dt className="order-2 text-sm text-alabaster/65">{l}</dt>
                <dd className="num order-1 text-2xl">{n}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => openScanner(null, 'manual')}>הוספה ידנית</MagneticButton>
          </div>
        </motion.div>
      </motion.div>
    </section>
  )
}
