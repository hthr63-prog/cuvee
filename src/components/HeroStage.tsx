import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { ils, status } from '../lib/logic'
import vineyard from '../assets/vineyard.webp'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { coolerById } from '../data/modelsData'
import { Rolling } from './Bits'
import { MagneticButton } from './MagneticButton'

/**
 * The vineyard itself: a real photograph of ripe wine grapes on the vine
 * (Jon Rawlinson, Sonoma, CC BY 2.0), drifting closer as you scroll.
 */
function Vineyard({ p }: { p: MotionValue<number> }) {
  const scale = useTransform(p, [0, 1], [1.04, 1.42])
  const y = useTransform(p, [0, 1], ['0%', '-6%'])
  const dim = useTransform(p, [0, 0.25, 0.55, 0.85, 1], [0.18, 0.5, 0.62, 0.7, 1])
  const blur = useTransform(p, [0.2, 0.6], ['blur(0px)', 'blur(3px)'])
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <motion.div className="absolute inset-0" style={{ scale, y, filter: blur }}>
        <motion.img
          src={vineyard} alt="" draggable={false}
          initial={{ scale: 1.14, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 2.4, ease: [0.2, 0.6, 0.2, 1] }}
          className="h-full w-full select-none object-cover" style={{ objectPosition: '58% 38%' }}
        />
      </motion.div>
      {/* grade: night falls over the vines so the type stays legible */}
      <motion.div className="absolute inset-0 bg-obsidian" style={{ opacity: dim }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(13 11 14 / .75) 0%, rgb(13 11 14 / .05) 28%, rgb(13 11 14 / .1) 60%, rgb(13 11 14 / .92) 92%, #0d0b0e 100%), radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(13 11 14 / .7) 100%)' }} />
    </div>
  )
}

function Stat({ p, at, label, value, side }: { p: MotionValue<number>; at: number; label: string; value: React.ReactNode; side: 'r' | 'l' }) {
  const o = useTransform(p, [at, at + 0.08, 0.84, 0.92], [0, 1, 1, 0])
  const x = useTransform(p, [at, at + 0.1], [side === 'r' ? 60 : -60, 0])
  return (
    <motion.div style={{ opacity: o, x }} className={`border-white/15 py-1 ${side === 'r' ? 'border-r pr-4 text-right' : 'border-l pl-4 text-left'}`}>
      <div className="text-sm text-mist">{label}</div>
      <div className="font-display text-[clamp(30px,4vw,52px)] leading-tight">{value}</div>
    </motion.div>
  )
}

/**
 * Opening scene, pinned while you scroll: a real vineyard at harvest, the title parts around it, the cellar's numbers arrive one by one,
 * and the vines fade into the night to make way for the fridge.
 */
export function HeroStage() {
  const { s, wine } = useCellar()
  const { openScanner, setSettings } = useUi()
  const model = coolerById(s.modelId)
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.0005 })

  const all = s.bottles.map(b => ({ b, w: wine(b.wineId)! })).filter(x => x.w)
  const value = all.reduce((a, x) => a + x.w.price, 0)
  const peak = all.filter(x => status(x.w) === 'peak').length
  const soon = all.filter(x => ['soon', 'past'].includes(status(x.w))).length

  const titleL = useTransform(p, [0, 0.35], ['0vw', '-38vw'])
  const titleR = useTransform(p, [0, 0.35], ['0vw', '38vw'])
  const titleO = useTransform(p, [0.05, 0.32], [1, 0])
  const back = useTransform(p, [0, 0.5], [1, 1.35])
  const capO = useTransform(p, [0.5, 0.6, 0.8, 0.86], [0, 1, 1, 0])
  const hintO = useTransform(p, [0, 0.06], [1, 0])
  const ctaO = useTransform(p, [0, 0.12, 0.87, 0.96], [1, 0, 0, 1])
  const ctaPE = useTransform(ctaO, v => (v > 0.3 ? 'auto' : 'none'))

  return (
    <section ref={ref} id="top" className="relative h-[330svh]">
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
        <Vineyard p={p} />

        {/* the title, parting around the bottle */}
        <motion.div aria-hidden style={{ scale: back, opacity: titleO }} className="pointer-events-none absolute inset-x-0 top-[30%] flex select-none drop-shadow-[0_6px_40px_rgb(0_0_0/.55)] justify-center gap-[3vw] font-display font-black leading-none tracking-tight text-alabaster">
          <motion.span style={{ x: titleR }} className="text-[clamp(64px,15vw,240px)]">המרתף</motion.span>
          <motion.span style={{ x: titleL }} className="text-[clamp(64px,15vw,240px)] text-gold-2">שלך</motion.span>
        </motion.div>

        {/* the cellar in numbers */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 hidden -translate-y-1/2 justify-between px-[6vw] md:flex">
          <div className="grid gap-10">
            <Stat p={p} at={0.3} side="r" label="בקבוקים במרתף" value={<Rolling value={all.length} />} />
            <Stat p={p} at={0.42} side="r" label="בשיאם עכשיו" value={<Rolling value={peak} />} />
          </div>
          <div className="grid gap-10">
            <Stat p={p} at={0.36} side="l" label="שווי משוער" value={ils(value)} />
            <Stat p={p} at={0.48} side="l" label="לפתוח בקרוב" value={<Rolling value={soon} />} />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-4 top-20 z-20 grid grid-cols-2 gap-x-6 gap-y-3 md:hidden">
          <Stat p={p} at={0.3} side="r" label="בקבוקים" value={<Rolling value={all.length} />} />
          <Stat p={p} at={0.36} side="l" label="שווי" value={ils(value)} />
          <Stat p={p} at={0.42} side="r" label="בשיאם" value={<Rolling value={peak} />} />
          <Stat p={p} at={0.48} side="l" label="לפתוח בקרוב" value={<Rolling value={soon} />} />
        </div>

        {/* a line for the moment between the numbers and the cellar */}
        <motion.div style={{ opacity: capO }} className="pointer-events-none absolute inset-x-0 bottom-[8svh] z-20 px-6 text-center">
          <div className="font-display text-[clamp(26px,3.6vw,46px)] leading-tight">מהכרם, אל המדף הנכון.</div>
          <div className="mt-2 text-mist">כל בקבוק בטמפרטורה שלו, בחלון השתייה שלו.</div>
        </motion.div>

        {/* actions: at the start and again at the end of the scene */}
        <motion.div style={{ opacity: ctaO, pointerEvents: ctaPE }} className="absolute inset-x-0 bottom-[6svh] z-30 flex flex-col items-center gap-4 px-4">
          <p className="max-w-md text-center text-mist">{model.brand} {model.model} · {model.zones.map(z => z.name).join(' · ')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => openScanner(null, 'manual')}>הוספה ידנית</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => setSettings(true)}>דגם וטמפרטורה</MagneticButton>
          </div>
          <motion.span style={{ opacity: hintO }} className="flex items-center gap-2 text-sm text-mist">גללו <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↓</motion.span></motion.span>
        </motion.div>
      </div>
    </section>
  )
}
