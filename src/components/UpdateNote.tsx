import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { apply, onUpdate } from '../lib/update'

/** A newer version is out while something is open: offer it, without interrupting. */
export function UpdateNote() {
  const [v, setV] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => onUpdate(setV), [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),12px)] z-[95] flex justify-center px-4">
      <AnimatePresence>
        {v && (
          <motion.div role="status" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-gold/40 bg-slate/90 py-1.5 ps-4 pe-1.5 text-sm backdrop-blur-xl shadow-[0_20px_60px_-20px_rgb(0_0_0/.8)]">
            <span>גרסה חדשה של המרתף מוכנה</span>
            <button type="button" disabled={busy} onClick={() => { setBusy(true); void apply(v) }}
              className="min-h-9 rounded-full bg-gold px-4 text-xs font-medium text-obsidian disabled:opacity-60">{busy ? 'מתעדכן…' : 'עדכון'}</button>
            <button type="button" aria-label="אחר כך" onClick={() => setV(null)} className="min-h-9 min-w-9 rounded-full text-mist hover:text-alabaster">✕</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
