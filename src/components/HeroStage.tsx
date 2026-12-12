import { motion, useMotionTemplate, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ils, status } from '../lib/logic'
import cellarImg from '../assets/cellar.webp'
import glassImg from '../assets/glass.webp'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { sizeOf } from '../lib/bottle'
import { coolerById } from '../data/modelsData'
import { Rolling } from './Bits'
import { MagneticButton } from './MagneticButton'

function useMedia(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [q])
  return m
}

/** Dust in the cellar light: a few motes drifting slowly, a little faster as you walk in. */
function Motes({ p }: { p: MotionValue<number> }) {
  const still = useReducedMotion()
  const motes = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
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
 * The barrel room: a real cellar (Richard Alvin, CC BY 2.0). The lights come
 * up when you arrive, and scrolling walks you down the aisle between the
 * barrels, toward the far end.
 */
function Cellar({ p }: { p: MotionValue<number> }) {
  const still = useReducedMotion()
  const scale = useTransform(p, [0, 0.55], [1.06, still ? 1.06 : 1.75])
  const dim = useTransform(p, [0, 0.12, 0.42, 0.56], [0.22, 0.34, 0.46, 1])
  const blur = useTransform(p, [0.3, 0.56], [0, 4])
  const filter = useMotionTemplate`blur(${blur}px) saturate(1.05)`
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-obsidian">
      <motion.div className="absolute inset-0" style={{ scale, filter, transformOrigin: '57% 33%' }}>
        <motion.img src={cellarImg} alt="" draggable={false}
          initial={{ opacity: 0, filter: 'brightness(0.15)' }} animate={{ opacity: 1, filter: 'brightness(1)' }} transition={{ duration: 2.6, ease: [0.25, 0.6, 0.2, 1] }}
          className="h-full w-full select-none object-cover" style={{ objectPosition: '57% 40%' }} />
      </motion.div>
      {/* candle-warm light at the far end, breathing */}
      {!still && <motion.div className="absolute inset-0 mix-blend-soft-light" style={{ background: 'radial-gradient(40% 32% at 57% 30%, rgb(255 190 110 / .55), transparent 70%)' }}
        animate={{ opacity: [0.75, 1, 0.82, 0.96, 0.78] }} transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }} />}
      <Motes p={p} />
      <motion.div className="absolute inset-0 bg-obsidian" style={{ opacity: dim }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(13 11 14 / .82) 0%, rgb(13 11 14 / .1) 26%, rgb(13 11 14 / .05) 58%, rgb(13 11 14 / .9) 92%, #0d0b0e 100%), radial-gradient(120% 90% at 57% 40%, transparent 50%, rgb(13 11 14 / .75) 100%)' }} />
    </div>
  )
}

/**
 * At the end of the aisle: a glass poured by the barrels (Stephanie Chapman,
 * CC BY 2.0). Full screen on a phone held upright; a tall picture beside the
 * words on a wide screen, where the photo would otherwise be stretched.
 */
function Glass({ p, wide }: { p: MotionValue<number>; wide: boolean }) {
  const o = useTransform(p, [0.5, 0.6, 0.84, 0.93], [0, 1, 1, 0])
  const scale = useTransform(p, [0.5, 0.93], [1.16, 1])
  const y = useTransform(p, [0.5, 0.93], ['6%', '-3%'])
  const rot = useTransform(p, [0.5, 0.93], [wide ? -4 : 0, 0])
  if (wide) return (
    <motion.div aria-hidden style={{ opacity: o }} className="pointer-events-none absolute inset-0 flex items-center justify-start ps-[8vw]">
      <motion.div style={{ scale, y, rotateY: rot }} className="relative h-[74svh] overflow-hidden rounded-[32px] border border-gold/25 shadow-[0_40px_120px_-30px_rgb(0_0_0/.9),0_0_80px_-20px_rgb(212_175_55/.25)]">
        <img src={glassImg} alt="" draggable={false} className="h-full w-auto select-none" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(13_11_14/.55))]" />
      </motion.div>
    </motion.div>
  )
  return (
    <motion.div aria-hidden style={{ opacity: o }} className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.img src={glassImg} alt="" draggable={false} style={{ scale, y, objectPosition: '62% 55%' }} className="h-full w-full select-none object-cover" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(13 11 14 / .7) 0%, transparent 30%, transparent 55%, rgb(13 11 14 / .92) 88%, #0d0b0e 100%)' }} />
    </motion.div>
  )
}

function Stat({ p, at, label, value, side, small }: { p: MotionValue<number>; at: number; label: string; value: React.ReactNode; side: 'r' | 'l'; small?: boolean }) {
  const o = useTransform(p, [at, at + 0.06, 0.5, 0.56], [0, 1, 1, 0])
  const x = useTransform(p, [at, at + 0.08], [side === 'r' ? 60 : -60, 0])
  const blur = useTransform(p, [at, at + 0.06], [8, 0])
  const filter = useMotionTemplate`blur(${blur}px)`
  return (
    <motion.div style={{ opacity: o, x, filter }} className={`border-white/15 py-1 ${side === 'r' ? 'border-r pr-4 text-right' : 'border-l pl-4 text-left'}`}>
      <div className={`${small ? 'text-xs' : 'text-sm'} text-mist`}>{label}</div>
      <div className={`font-display leading-tight ${small ? 'whitespace-nowrap text-[clamp(22px,6.6vw,30px)]' : 'text-[clamp(30px,4vw,52px)]'}`}>{value}</div>
    </motion.div>
  )
}

/**
 * Opening scene, pinned while you scroll: the lights come up in a barrel
 * cellar, the title parts, you walk down the aisle while the cellar's numbers
 * arrive, and at the end a glass is waiting. Then the night falls back to make
 * way for the fridge.
 */
export function HeroStage() {
  const { s, wine } = useCellar()
  const { openScanner, setSettings } = useUi()
  const model = coolerById(s.modelId)
  const wide = useMedia('(min-aspect-ratio: 6/5) and (min-width: 768px)')
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.0005 })

  const all = s.bottles.map(b => ({ b, w: wine(b.wineId)! })).filter(x => x.w)
  const value = all.reduce((a, x) => a + x.w.price, 0)
  const peak = all.filter(x => status(x.w) === 'peak').length
  const soon = all.filter(x => ['soon', 'past'].includes(status(x.w))).length
  const ml = all.reduce((a, x) => a + sizeOf(x.w), 0)
  const litres = ml % 1000 === 0 ? String(ml / 1000) : (ml / 1000).toFixed(ml < 10000 ? 2 : 1).replace(/0$/, '')
  const countries = new Set(all.map(x => x.w.country).filter(Boolean)).size

  const titleL = useTransform(p, [0, 0.3], ['0vw', '-38vw'])
  const titleR = useTransform(p, [0, 0.3], ['0vw', '38vw'])
  const titleO = useTransform(p, [0.04, 0.26], [1, 0])
  const back = useTransform(p, [0, 0.4], [1, 1.35])
  const ls = useTransform(p, [0, 0.3], ['-0.01em', '0.06em'])
  const capO = useTransform(p, [0.58, 0.66, 0.84, 0.9], [0, 1, 1, 0])
  const capY = useTransform(p, [0.58, 0.68], [30, 0])
  const hintO = useTransform(p, [0, 0.05], [1, 0])
  const ctaO = useTransform(p, [0, 0.1, 0.9, 0.97], [1, 0, 0, 1])
  const ctaPE = useTransform(ctaO, v => (v > 0.3 ? 'auto' : 'none'))
  const eyebrowO = useTransform(p, [0, 0.08], [1, 0])

  return (
    <section ref={ref} id="top" className="relative h-[360svh]">
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden" style={{ perspective: 1200 }}>
        <Cellar p={p} />
        <Glass p={p} wide={wide} />

        {/* the title, parting as you walk in */}
        <motion.div aria-hidden style={{ opacity: eyebrowO }} className="pointer-events-none absolute inset-x-0 top-[22%] z-10 text-center font-display text-sm tracking-[0.5em] text-gold-2/90 sm:text-base" dir="ltr">
          <motion.span initial={{ opacity: 0, letterSpacing: '1em' }} animate={{ opacity: 1, letterSpacing: '0.5em' }} transition={{ duration: 2, delay: 0.6 }}>THE CELLAR · WINE CELLAR</motion.span>
        </motion.div>
        <motion.div aria-hidden style={{ scale: back, opacity: titleO, letterSpacing: ls }} className="pointer-events-none absolute inset-x-0 top-[30%] z-10 flex select-none justify-center gap-[3vw] font-display font-black leading-none text-alabaster drop-shadow-[0_6px_40px_rgb(0_0_0/.65)]">
          <motion.span initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.4, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] }}>
            <motion.span style={{ x: titleR }} className="inline-block text-[clamp(64px,15vw,240px)]">המרתף</motion.span>
          </motion.span>
          <motion.span initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.4, delay: 0.55, ease: [0.2, 0.7, 0.2, 1] }}>
            <motion.span style={{ x: titleL }} className="inline-block text-[clamp(64px,15vw,240px)] text-gold-2">שלך</motion.span>
          </motion.span>
        </motion.div>

        {/* the cellar in numbers, along the aisle */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 hidden -translate-y-1/2 justify-between px-[6vw] md:flex">
          <div className="grid gap-10">
            <Stat p={p} at={0.14} side="r" label="בקבוקים במרתף" value={<Rolling value={all.length} />} />
            <Stat p={p} at={0.22} side="r" label="בשיאם עכשיו" value={<Rolling value={peak} />} />
            <Stat p={p} at={0.30} side="r" label="ליטרים במרתף" value={litres} />
          </div>
          <div className="grid gap-10">
            <Stat p={p} at={0.18} side="l" label="שווי משוער" value={ils(value)} />
            <Stat p={p} at={0.26} side="l" label="לפתוח בקרוב" value={<Rolling value={soon} />} />
            <Stat p={p} at={0.34} side="l" label="מדינות" value={<Rolling value={countries} />} />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-4 top-20 z-20 grid grid-cols-3 gap-x-3 gap-y-3 md:hidden">
          <Stat small p={p} at={0.16} side="r" label="בקבוקים" value={<Rolling value={all.length} />} />
          <Stat small p={p} at={0.19} side="r" label="שווי" value={ils(value)} />
          <Stat small p={p} at={0.22} side="r" label="ליטרים" value={litres} />
          <Stat small p={p} at={0.26} side="r" label="בשיאם" value={<Rolling value={peak} />} />
          <Stat small p={p} at={0.29} side="r" label="לפתוח בקרוב" value={<Rolling value={soon} />} />
          <Stat small p={p} at={0.32} side="r" label="מדינות" value={<Rolling value={countries} />} />
        </div>

        {/* a line for the glass at the end of the aisle */}
        <motion.div style={{ opacity: capO, y: capY }} className={`pointer-events-none absolute z-20 px-6 ${wide ? 'inset-y-0 end-[8vw] flex w-[min(46vw,560px)] flex-col justify-center text-start' : 'inset-x-0 bottom-[9svh] text-center'}`}>
          <div className={`mb-4 h-px w-24 bg-gradient-to-l from-gold-2 to-transparent ${wide ? '' : 'mx-auto'}`} />
          <div className="font-display text-[clamp(30px,4.2vw,58px)] leading-[1.08]">מהחבית, אל המדף הנכון.</div>
          <div className="mt-3 text-lg text-mist">כל בקבוק בטמפרטורה שלו, בחלון השתייה שלו. ואלכס, הסומלייה, יודע מתי לפתוח אותו.</div>
        </motion.div>

        {/* actions: at the start and again at the end of the scene */}
        <motion.div style={{ opacity: ctaO, pointerEvents: ctaPE }} className="absolute inset-x-0 bottom-[6svh] z-30 flex flex-col items-center gap-4 px-4">
          <p className="max-w-md text-center text-mist">{model.brand} {model.model} · {model.zones.map(z => z.name).join(' · ')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => openScanner(null, 'manual')}>הוספה ידנית</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => setSettings(true)}>דגם וטמפרטורה</MagneticButton>
          </div>
          <motion.span style={{ opacity: hintO }} className="flex items-center gap-2 text-sm text-mist">גללו פנימה <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↓</motion.span></motion.span>
        </motion.div>
      </div>
    </section>
  )
}
