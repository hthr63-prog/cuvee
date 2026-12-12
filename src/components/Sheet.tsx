import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const open_: object[] = []

/**
 * Glass sheet: bottom sheet on phones, centred panel on larger screens.
 * Portalled to <body> so a blurred/transformed ancestor (e.g. the sticky header) can't trap its fixed overlay.
 */
export function Sheet({ open, onClose, children, label, wide }: { open: boolean; onClose: () => void; children: ReactNode; label: string; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    // sheets can stack (a legal page over the account sheet): Escape closes only the top one
    const me = {}
    open_.push(me)
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && open_[open_.length - 1] === me) { e.preventDefault(); onClose() } }
    window.addEventListener('keydown', k)
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); open_.splice(open_.indexOf(me), 1); document.body.style.overflow = o }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
          <motion.div
            role="dialog" aria-modal="true" aria-label={label}
            initial={{ y: 80, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className={`relative max-h-[92svh] w-full overflow-y-auto rounded-t-[28px] border border-white/10 bg-slate/85 shadow-[0_40px_120px_-20px_rgb(0_0_0/.95)] backdrop-blur-2xl sm:rounded-[28px] ${wide ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`}
          >
            <button type="button" onClick={onClose} aria-label="סגירה" className="absolute top-4 end-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-mist transition hover:text-alabaster">✕</button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
