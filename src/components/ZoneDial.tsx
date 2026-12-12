import { motion, useSpring, useTransform } from 'framer-motion'
import { useEffect, useId, useRef } from 'react'
import type { Zone } from '../lib/types'
import { TYPE_LABEL } from '../lib/logic'
import { Rolling } from './Bits'
import { tempColor } from './CoolerTwin'

const SWEEP = 270, START = 135 // degrees, clockwise from 3 o'clock

/** Rotary temperature control: drag around the ring, or use arrow keys. */
export function ZoneDial({ zone, value, onChange }: { zone: Zone; value: number; onChange: (v: number) => void }) {
  const ref = useRef<SVGSVGElement>(null)
  const gid = 'knob' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const frac = (value - zone.min) / (zone.max - zone.min)
  const angle = useSpring(START + frac * SWEEP, { stiffness: 260, damping: 24 })
  useEffect(() => { angle.set(START + frac * SWEEP) }, [frac, angle])

  const c = tempColor(value)
  const R = 46, C = 60
  const kx = useTransform(angle, a => C + 22 * Math.cos((a * Math.PI) / 180))
  const ky = useTransform(angle, a => C + 22 * Math.sin((a * Math.PI) / 180))
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [C + R * Math.cos((a * Math.PI) / 180), C + R * Math.sin((a * Math.PI) / 180)]
    const [x0, y0] = p(a0), [x1, y1] = p(a1)
    return `M${x0} ${y0} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`
  }

  const fromPointer = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    let a = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
    a = (a - START + 360) % 360
    if (a > SWEEP) a = a > SWEEP + (360 - SWEEP) / 2 ? 0 : SWEEP
    const v = Math.round(zone.min + (a / SWEEP) * (zone.max - zone.min))
    if (v !== value) onChange(v)
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[120px] w-[120px] shrink-0">
        <svg
          ref={ref}
          viewBox="0 0 120 120"
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          role="slider"
          tabIndex={0}
          aria-label={`טמפרטורה, ${zone.name}`}
          aria-valuemin={zone.min} aria-valuemax={zone.max} aria-valuenow={value}
          aria-valuetext={`${value} מעלות`}
          onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); fromPointer(e) }}
          onPointerMove={e => { if (e.buttons) fromPointer(e) }}
          onKeyDown={e => {
            if (['ArrowUp', 'ArrowRight'].includes(e.key)) { e.preventDefault(); onChange(Math.min(zone.max, value + 1)) }
            if (['ArrowDown', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); onChange(Math.max(zone.min, value - 1)) }
          }}
        >
          <defs>
            <radialGradient id={gid} cx=".35" cy=".3">
              <stop offset="0" stopColor="#3a353c" /><stop offset="1" stopColor="#121013" />
            </radialGradient>
          </defs>
          <path d={arc(START, START + SWEEP)} stroke="rgb(255 255 255 / .08)" strokeWidth="6" fill="none" strokeLinecap="round" />
          <motion.path
            d={arc(START, START + SWEEP)} stroke={c} strokeWidth="6" fill="none" strokeLinecap="round"
            initial={false} animate={{ pathLength: Math.max(0.001, frac) }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            style={{ filter: `drop-shadow(0 0 6px ${c})` }}
          />
          {Array.from({ length: zone.max - zone.min + 1 }, (_, i) => {
            const a = ((START + (i / (zone.max - zone.min)) * SWEEP) * Math.PI) / 180
            return <line key={i} x1={C + 34 * Math.cos(a)} y1={C + 34 * Math.sin(a)} x2={C + (i % 5 ? 37 : 39) * Math.cos(a)} y2={C + (i % 5 ? 37 : 39) * Math.sin(a)} stroke="rgb(255 255 255 / .25)" strokeWidth="1" />
          })}
          <circle cx={C} cy={C} r="28" fill={`url(#${gid})`} stroke="rgb(255 255 255 / .1)" />
          <motion.circle cx={kx} cy={ky} r="3" fill={c} style={{ filter: `drop-shadow(0 0 4px ${c})` }} />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span dir="ltr" className="flex items-start font-display text-[26px] leading-none" style={{ color: c }}>
            <Rolling value={value} /><span className="text-sm">°C</span>
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <div className="font-display text-lg">{zone.name}</div>
        <div className="text-sm text-mist">{zone.types.map(t => TYPE_LABEL[t]).join(' · ')}</div>
        <div className="num mt-1 text-xs text-mist/80">טווח <bdi dir="ltr">{zone.min}–{zone.max}°C</bdi></div>
      </div>
    </div>
  )
}
