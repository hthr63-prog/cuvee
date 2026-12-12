import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'

type Variant = 'wine' | 'gold' | 'ghost'

/**
 * Primary action: drifts toward the pointer (magnetic), fills with "wine"
 * from the bottom on hover, and presses with spring physics.
 */
export function MagneticButton({
  children, onClick, variant = 'wine', className = '', disabled, type = 'button', ariaLabel,
}: {
  children: ReactNode; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; variant?: Variant
  className?: string; disabled?: boolean; type?: 'button' | 'submit'; ariaLabel?: string
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.6 })
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.6 })
  const [hover, setHover] = useState(false)

  const base = variant === 'gold'
    ? 'bg-gradient-to-b from-gold-2 to-gold text-obsidian border-gold-2/60'
    : variant === 'ghost'
      ? 'bg-white/[0.04] text-alabaster border-white/12 backdrop-blur-xl'
      : 'bg-cabernet text-alabaster border-white/10'
  const fill = variant === 'gold' ? '#f3dc8c' : '#8f1d38'

  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      style={{ x, y }}
      onPointerMove={e => {
        if (e.pointerType !== 'mouse') return
        const r = ref.current!.getBoundingClientRect()
        x.set((e.clientX - (r.left + r.width / 2)) * 0.22)
        y.set((e.clientY - (r.top + r.height / 2)) * 0.3)
      }}
      onHoverStart={() => setHover(true)}
      onHoverEnd={() => { setHover(false); x.set(0); y.set(0) }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={`relative isolate inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full border px-5 text-[15px] font-medium tracking-tight whitespace-nowrap disabled:opacity-40 ${base} ${className}`}
    >
      {/* liquid pour: a wave-topped fill rising from the base */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-10%] bottom-0 -z-10"
        initial={false}
        animate={{ height: hover && !disabled ? '135%' : '0%' }}
        transition={{ type: 'spring', stiffness: 90, damping: 16 }}
        style={{ background: fill }}
      >
        <motion.svg
          viewBox="0 0 120 10" preserveAspectRatio="none"
          className="absolute -top-[7px] left-0 h-2 w-[200%]"
          initial={false}
          animate={{ x: ['0%', '-50%'], opacity: hover && !disabled ? 1 : 0 }}
          transition={{ x: { repeat: Infinity, duration: 1.6, ease: 'linear' }, opacity: { duration: 0.2 } }}
        >
          <path d="M0 5 Q 15 0 30 5 T 60 5 T 90 5 T 120 5 V10 H0Z" fill={fill} />
        </motion.svg>
      </motion.span>
      {children}
    </motion.button>
  )
}
