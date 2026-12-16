import { Lock } from './Bits'
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import type { Bottle, Wine } from '../lib/types'
import { STATUS, status } from '../lib/logic'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { BottleImage } from './BottleImage'

/** Find the slot element under a viewport point (the dragged node has pointer-events off). */
function slotAt(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  return el?.closest<HTMLElement>('[data-slot]') ?? null
}

export function BottleNode({ bottle, wine, peekBelow }: { bottle: Bottle; wine: Wine; peekBelow?: boolean }) {
  const { dispatch } = useCellar()
  const fine = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
  const { select, highlight, say, burstAtBottle, ripe } = useUi()
  const [hover, setHover] = useState(false)
  const [dragging, setDragging] = useState(false)
  const over = useRef<HTMLElement | null>(null)
  const dragged = useRef(0)
  const zoomed = useRef(false)
  const st = STATUS[status(wine)]
  const lit = highlight === bottle.uid

  const mark = (el: HTMLElement | null) => {
    if (over.current === el) return
    over.current?.removeAttribute('data-over')
    el?.setAttribute('data-over', '')
    over.current = el
  }

  return (
    <motion.div
      layoutId={`bottle-${bottle.uid}`}
      data-bottle={bottle.uid}
      className={`relative h-[96%] select-none ${fine ? 'touch-none' : ''}`}
      style={{ zIndex: dragging ? 60 : hover ? 30 : 1, pointerEvents: dragging ? 'none' : 'auto' }}
      drag={fine}
      dragSnapToOrigin
      dragElastic={0.9}
      dragTransition={{ bounceStiffness: 420, bounceDamping: 26 }}
      onDragStart={() => { setDragging(true); setHover(false); dragged.current = Date.now() }}
      onDrag={(e) => {
        const p = 'touches' in e ? (e as TouchEvent).touches[0] : (e as PointerEvent)
        if (p) mark(slotAt(p.clientX, p.clientY))
      }}
      onDragEnd={(e) => {
        const p = 'changedTouches' in e ? (e as TouchEvent).changedTouches[0] : (e as PointerEvent)
        const el = p ? slotAt(p.clientX, p.clientY) : null
        mark(null)
        setDragging(false)
        dragged.current = Date.now()
        if (!el) return
        const [shelf, idx] = el.dataset.slot!.split(':').map(Number)
        if (bottle.slot && bottle.slot.shelf === shelf && bottle.slot.idx === idx) return
        dispatch({ t: 'move', uid: bottle.uid, to: { shelf, idx } })
        const zone = Number(el.dataset.zone)
        if (el.dataset.types?.split(',').includes(wine.type)) { burstAtBottle(bottle.uid); say(`${wine.name} עבר לאזור המתאים לו`) }
        else say(`שימו לב: ${wine.name} מחוץ לאזור המומלץ (אזור ${zone + 1})`)
      }}
      onHoverStart={(e) => { zoomed.current = !!(e.target as HTMLElement).closest?.('[data-zoomed="true"]'); if (!dragging) setHover(true) }}
      onHoverEnd={() => setHover(false)}
      whileHover={zoomed.current ? { y: -1, scale: 1.02 } : { y: -7, rotateX: -12, scale: 1.12 }}
      whileDrag={{ scale: 1.18, rotateZ: -8, filter: 'drop-shadow(0 18px 18px rgb(0 0 0 / .6))' }}
      transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.7 }}
    >
      {/* warm spotlight pooling under the glass */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -bottom-1 left-1/2 h-3 w-[180%] -translate-x-1/2 rounded-[50%]"
        style={{ background: 'radial-gradient(closest-side, rgb(229 193 88 / .75), transparent)' }}
        initial={false}
        animate={{ opacity: hover || lit ? 1 : 0, scaleX: hover ? 1 : 0.6 }}
      />
      {/* "ready to drink" view: every bottle glows in its window's colour */}
      {ripe && (
        <motion.span aria-hidden data-ripe={status(wine)} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="pointer-events-none absolute inset-x-[-45%] -bottom-[4%] top-[4%] rounded-full"
          style={{ background: `radial-gradient(50% 50% at 50% 58%, ${st.color}${status(wine) === 'young' ? '66' : 'dd'}, transparent 74%)` }} />
      )}
      {lit && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-1.5 rounded-lg border border-gold-2"
          animate={{ opacity: [0.2, 1, 0.2], scale: [1, 1.08, 1] }}
          transition={{ repeat: Infinity, duration: 1.1 }}
        />
      )}
      <button
        type="button"
        className="relative block h-full cursor-grab active:cursor-grabbing"
        aria-label={`${wine.name} ${wine.vintage}, ${st.label}${bottle.hold ? ', שמור' : ''}`}
        onClick={() => { if (Date.now() - dragged.current > 250) select(bottle.uid) }}
        onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      >
        <span aria-hidden className="pointer-events-none absolute -bottom-[2px] left-1/2 h-[5%] w-[34%] -translate-x-1/2 rounded-[50%] bg-black/80 blur-[2px]" />
        <BottleImage wine={wine} className={`pointer-events-none relative h-full transition-opacity ${ripe && status(wine) === 'young' ? 'opacity-45' : ''}`} />
        {bottle.hold && <span aria-hidden data-held className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 text-[10px] leading-none drop-shadow"><Lock className="h-3 w-3 text-gold-2" /></span>}
      </button>

      <AnimatePresence>
        {hover && !dragging && (
          <motion.div
            initial={{ opacity: 0, y: peekBelow ? -6 : 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: peekBelow ? -4 : 4, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
            className={`peek pointer-events-none absolute left-1/2 z-50 w-max max-w-56 -translate-x-1/2 rounded-2xl border border-white/12 bg-obsidian/70 px-3 py-2 text-start shadow-[0_18px_40px_-12px_rgb(0_0_0/.9)] backdrop-blur-xl ${peekBelow ? 'top-full mt-3' : 'bottom-full mb-3'}`}
          >
            <div className="font-display text-[15px] leading-tight text-alabaster">{wine.name}</div>
            <div className="mt-1 flex items-center gap-2 text-xs text-mist">
              <span className="num">{wine.vintage}</span>
              <span className="h-3 w-px bg-white/15" />
              <span style={{ color: st.color }}>{st.label}</span>
              <span className="h-3 w-px bg-white/15" />
              <span className="num whitespace-nowrap">{wine.serveTemp}°C</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
