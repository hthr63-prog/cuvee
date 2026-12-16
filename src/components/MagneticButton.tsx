import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

type Variant = 'wine' | 'gold' | 'ghost'

/**
 * A button: solid, the same everywhere, a short press under the finger. (The name stays from
 * an earlier version that drifted toward the pointer; that and the "pouring" fill were removed
 * as show without use.)
 */
export function MagneticButton({
  children, onClick, variant = 'wine', className = '', disabled, type = 'button', ariaLabel,
}: {
  children: ReactNode; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; variant?: Variant
  className?: string; disabled?: boolean; type?: 'button' | 'submit'; ariaLabel?: string
}) {
  const base = variant === 'gold'
    ? 'bg-gold text-obsidian border-gold hover:bg-gold-2'
    : variant === 'ghost'
      ? 'bg-white/[0.04] text-alabaster border-white/15 hover:border-white/30 hover:bg-white/[0.07]'
      : 'bg-cabernet text-alabaster border-white/10 hover:brightness-110'
  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.12 }}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 text-[15px] font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${base} ${className}`}
    >
      {children}
    </motion.button>
  )
}
