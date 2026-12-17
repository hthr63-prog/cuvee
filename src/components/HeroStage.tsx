import { motion, useMotionTemplate, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ils, status } from '../lib/logic'
import cellarImg from '../assets/cellar.webp'
import glassImg from '../assets/glass.webp'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { sizeOf } from '../lib/bottle'
import { Rolling } from './Bits'
import { MagneticButton } from './MagneticButton'

function useMedia(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [q])
  return m
}

/** Dust in the cellar light: a few motes drifting slowly. */
function Motes({ p }: { p: MotionValue<number> }) {
  const still = useReducedMotion()
  const motes = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 100, r: 1 + ((i * 7) % 3), d: 9 + (i % 7) * 2.3, o: 0.25 + ((i * 13) % 5) / 10,
  })), [])
  const y = useTransform(p, [0, 0.6], ['0%', '-18%'])
  if (still) return null
  return (
    <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ y }}>
      {motes.map((m, i) => (
        <motion.span key={i} className="absolute rounded-full bg-[#ffd9a0]"
          style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.r * 2, height: m.r * 2, filter: 'blur(0.6px)', boxShadow: '0 0 8px #ffcf8a' }}
          animate={{ y: [0, -40, 0], x: [0, 14, 0], opacity: [0, m.o, 0] }} transition={{ duration: m.d, repeat: Infinity, ease: 'easeInOut', delay: i * 0.4 }} />
      ))}
    </motion.div>
  )
}

/**
 * The barrel room (Richard Alvin, CC BY 2.0). The lights come up when you arrive,
 * and scrolling walks you down the aisle toward the far end.
 */
function Cellar({ p }: { p: MotionValue<number> }) {
  const still = useReducedMotion()
  const scale = useTransform(p, [0, 0.55], [1.06, still ? 1.06 : 1.7])
  const dim = useTransform(p, [0, 0.15, 0.42, 0.56, 0.86, 0.98], [0.3, 0.4, 0.5, 1, 1, 0.6])
  const blur = useTransform(p, [0.3, 0.56], [0, 4])
  const filter = useMotionTemplate`blur(${blur}px)`
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-obsidian">
      <motion.div className="absolute inset-0" style={{ scale, filter, transformOrigin: '57% 33%' }}>
        <motion.img src={cellarImg} alt="" draggable={false}
          initial={still ? false : { opacity: 0, filter: 'brightness(0.15)' }} animate={{ opacity: 1, filter: 'brightness(1)' }} transition={{ duration: 2.2, ease: [0.25, 0.6, 0.2, 1] }}
          className="h-full w-full select-none object-cover" style={{ objectPosition: '57% 40%' }} />
      </motion.div>
      {/* warm light at the far end, breathing like a candle */}
      {!still && <motion.div className="absolute inset-0 mix-blend-soft-light" style={{ background: 'radial-gradient(40% 32% at 57% 30%, rgb(255 190 110 / .55), transparent 70%)' }}
        animate={{ opacity: [0.75, 1, 0.82, 0.96, 0.78] }} transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }} />}
      <Motes p={p} />
      <motion.div className="absolute inset-0 bg-obsidian" style={{ opacity: dim }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(13 11 14 / .8) 0%, rgb(13 11 14 / .1) 26%, rgb(13 11 14 / .1) 50%, rgb(13 11 14 / .92) 90%, #0d0b0e 100%), radial-gradient(120% 90% at 57% 40%, transparent 50%, rgb(13 11 14 / .75) 100%)' }} />
    </div>
  )
}

/** At the end of the aisle, a glass poured by the barrels (Stephanie Chapman, CC BY 2.0). */
function Glass({ p, wide }: { p: MotionValue<number>; wide: boolean }) {
  const o = useTransform(p, [0.5, 0.62, 0.9, 1], [0, 1, 1, 0.35])
  const scale = useTransform(p, [0.5, 0.95], [1.16, 1])
  const y = useTransform(p, [0.5, 0.95], ['6%', '-3%'])
  if (wide) return (
    <motion.div aria-hidden style={{ opacity: o }} className="pointer-events-none absolute inset-0 flex items-center justify-start ps-[8vw]">
      <motion.div style={{ scale, y }} className="relative h-[70svh] overflow-hidden rounded-[28px] border border-white/10 shadow-[0_40px_120px_-30px_rgb(0_0_0/.9)]">
        <img src={glassImg} alt="" draggable={false} className="h-full w-auto select-none" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(13_11_14/.55))]" />
      </motion.div>
    </motion.div>
  )
  return (
    <motion.div aria-hidden style={{ opacity: o }} className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.img src={glassImg} alt="" draggable={false} style={{ scale, y, objectPosition: '62% 55%' }} className="h-full w-full select-none object-cover" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(13 11 14 / .7) 0%, transparent 30%, transparent 50%, rgb(13 11 14 / .92) 85%, #0d0b0e 100%)' }} />
    </motion.div>
  )
}

/** One of the cellar's numbers, arriving along the aisle and counting up. */
function Fact({ p, at, label, value }: { p: MotionValue<number>; at: number; label: string; value: React.ReactNode }) {
  const o = useTransform(p, [at, at + 0.06, 0.48, 0.55], [0, 1, 1, 0])
  const y = useTransform(p, [at, at + 0.08], [24, 0])
  return (
    <motion.div style={{ opacity: o, y }} className="flex flex-col border-s border-white/20 ps-3">
      <dt className="order-2 text-sm text-alabaster/70">{label}</dt>
      <dd className="num order-1 font-display text-[clamp(26px,4vw,48px)] leading-tight">{value}</dd>
    </motion.div>
  )
}

/**
 * The opening: the lights come up in a barrel cellar with your name over it. Scroll
 * and you walk down the aisle while your cellar's numbers arrive; at the end a glass
 * is waiting, and the fridge comes up after it.
 */
export function HeroStage() {
  const { s, wine } = useCellar()
  const { openScanner, setSettings } = useUi()
  const still = useReducedMotion()
  const wide = useMedia('(min-aspect-ratio: 6/5) and (min-width: 768px)')
  const model = s.model
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.0005 })
  // the numbers are on the page only while you walk the aisle: Safari let them show through,
  // faded, over the title at the top even at opacity 0
  const [aisle, setAisle] = useState(false)
  useMotionValueEvent(p, 'change', v => { const on = v > 0.1 && v < 0.6; setAisle(x => (x === on ? x : on)) })

  const all = s.bottles.map(b => wine(b.wineId)).filter((w): w is NonNullable<typeof w> => !!w)
  const value = all.reduce((a, w) => a + w.price, 0)
  const peak = all.filter(w => status(w) === 'peak').length
  const soon = all.filter(w => status(w) === 'soon' || status(w) === 'past').length
  const ml = all.reduce((a, w) => a + sizeOf(w), 0)
  const litres = ml % 1000 === 0 ? String(ml / 1000) : (ml / 1000).toFixed(ml < 10000 ? 2 : 1).replace(/0$/, '')
  const name = s.you?.name?.trim()

  // the title parts to both sides as you walk in
  const partR = useTransform(p, [0, 0.3], ['0vw', still ? '0vw' : '30vw'])
  const partL = useTransform(p, [0, 0.3], ['0vw', still ? '0vw' : '-30vw'])
  const titleO = useTransform(p, [0.04, 0.24], [1, 0])
  const titlePE = useTransform(titleO, v => (v > 0.4 ? 'auto' : 'none'))
  const capO = useTransform(p, [0.6, 0.7, 1], [0, 1, 1])
  const capY = useTransform(p, [0.6, 0.72], [24, 0])
  const capPE = useTransform(capO, v => (v > 0.4 ? 'auto' : 'none'))
  const hintO = useTransform(p, [0, 0.05], [1, 0])

  const facts: [string, React.ReactNode, number][] = [
    [all.length === 1 ? 'בקבוק' : 'בקבוקים', <Rolling value={all.length} />, 0.12],
    ['בשיא', <Rolling value={peak} />, 0.16],
    ['לפתוח בקרוב', <Rolling value={soon} />, 0.2],
    ['שווי משוער', ils(value), 0.24],
    ['ליטרים', litres, 0.28],
  ]
  const waiting = !all.length ? 'המקרר מחכה לבקבוק הראשון.' : all.length === 1 ? 'בקבוק אחד מחכה במקרר.' : `${all.length} בקבוקים מחכים במקרר.`

  const buttons = (
    <div className="flex flex-wrap gap-2">
      <MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton>
      <MagneticButton variant="ghost" onClick={() => openScanner(null, 'manual')}>הוספה ידנית</MagneticButton>
    </div>
  )

  return (
    <section ref={ref} id="top" className="relative h-[250svh]">
      <div className="sticky top-[65px] h-[calc(100svh-65px)] overflow-hidden">
        <Cellar p={p} />
        <Glass p={p} wide={wide} />

        {/* your name over the cellar, parting as you walk in */}
        <motion.div style={{ opacity: titleO, pointerEvents: titlePE }} className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-20 md:bottom-[12svh] mx-auto w-full max-w-[1320px] px-5 sm:px-8">
          <motion.p initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1 }} className="text-sm text-alabaster/75">
            {s.fridges.find(f => f.id === s.active)?.name ?? 'המקרר שלי'} · {model.brand} {model.model}
            <button type="button" onClick={() => setSettings(true)} aria-label="הגדרות המקרר" className="ms-2 inline-flex min-h-10 items-center underline decoration-white/30 underline-offset-4 hover:decoration-white">הגדרות</button>
          </motion.p>
          <h1 className="mt-1 font-display text-[clamp(44px,11vw,120px)] leading-[1] drop-shadow-[0_6px_40px_rgb(0_0_0/.6)]">
            <motion.span initial={still ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] }} className="inline-block">
              <motion.span style={{ x: partR }} className="inline-block">{name ? 'המרתף של' : 'המרתף'}</motion.span>
            </motion.span>{' '}
            <motion.span initial={still ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, delay: 0.55, ease: [0.2, 0.7, 0.2, 1] }} className="inline-block">
              {name
                ? <motion.span style={{ x: partL }} className="inline-block text-gold-2" data-no-tr>{name}</motion.span>
                : <motion.span style={{ x: partL }} className="inline-block text-gold-2">שלך</motion.span>}
            </motion.span>
          </h1>
          <motion.div initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 1.1 }} className="mt-6">{buttons}</motion.div>
          <motion.span aria-hidden style={{ opacity: hintO }} className="mt-5 flex items-center gap-2 text-sm text-alabaster/60">
            גוללים פנימה <motion.span animate={still ? undefined : { y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↓</motion.span>
          </motion.span>
        </motion.div>

        {/* the cellar in numbers, along the aisle */}
        {aisle && <dl className="pointer-events-none absolute inset-x-0 top-1/2 z-20 mx-auto grid max-w-[1320px] -translate-y-1/2 grid-cols-2 gap-x-6 gap-y-6 px-5 sm:grid-cols-3 sm:px-8 lg:grid-cols-5">
          {facts.map(([l, v, at]) => <Fact key={l} p={p} at={at} label={l} value={v} />)}
        </dl>}

        {/* at the glass: a toast, and the way in */}
        <motion.div style={{ opacity: capO, y: capY, pointerEvents: capPE }} className={`absolute z-20 px-5 sm:px-8 ${wide ? 'inset-y-0 end-[8vw] flex w-[min(42vw,520px)] flex-col justify-center' : 'inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)]'}`}>
          <p className="font-display text-[clamp(34px,5vw,64px)] leading-[1.05]">{name ? <>לחיים, <span data-no-tr>{name}</span>.</> : 'לחיים.'}</p>
          <p className="mt-2 text-alabaster/70">{waiting}</p>
          <div className="mt-5">{buttons}</div>
        </motion.div>
      </div>
    </section>
  )
}
