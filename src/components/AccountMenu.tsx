import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useCellar } from '../lib/store'
import { LANGS } from '../lib/i18n'
import { Sheet } from './Sheet'

/** Language picker: the names are written in each language, so anyone can find theirs. */
export function LangMenu() {
  const { s, dispatch } = useCellar()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cur = LANGS.find(l => l.id === (s.lang ?? 'he'))!
  useEffect(() => {
    if (!open) return
    const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('pointerdown', f)
    return () => window.removeEventListener('pointerdown', f)
  }, [open])
  return (
    <div ref={ref} className="relative" data-no-tr>
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={`${cur.id.toUpperCase()} · Language: ${cur.label}`}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 text-sm text-alabaster/85 hover:border-gold/50">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3Z" /></svg>
        <span className="uppercase">{cur.id}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul role="listbox" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }}
            className="absolute end-0 top-12 z-[80] w-48 rounded-2xl border border-white/10 bg-slate/95 p-1.5 shadow-[0_24px_60px_-12px_rgb(0_0_0/.9)] backdrop-blur-xl">
            {LANGS.map(l => (
              <li key={l.id}>
                <button type="button" role="option" aria-selected={l.id === cur.id} dir={l.rtl ? 'rtl' : 'ltr'}
                  onClick={() => { dispatch({ t: 'lang', lang: l.id }); setOpen(false) }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm ${l.id === cur.id ? 'bg-gold/15 text-gold-2' : 'hover:bg-white/[0.06]'}`}>
                  <span>{l.label}</span><span className="text-xs uppercase text-mist">{l.id}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The person's own space: who is signed in, whether the cellar follows them between devices. */
export function AccountButton() {
  const { account, me, s } = useCellar()
  const [open, setOpen] = useState(false)
  const [ever, setEver] = useState(false)
  const initial = (s.you?.name || me.name).trim().charAt(0).toUpperCase()
  const dot = account.status === 'synced' ? '#7fc99a' : account.status === 'saving' || account.status === 'connecting' ? '#e5c158' : account.status === 'offline' ? '#e07a5f' : '#8a8580'
  return (
    <>
      <button type="button" onClick={() => { setEver(true); setOpen(true) }} onPointerEnter={() => void loadPanel()} aria-label="החשבון שלי"
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] transition-colors hover:border-gold/60">
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {initial ? <span className="font-display text-lg text-gold-2" data-no-tr>{initial}</span>
              : <svg viewBox="0 0 24 24" className="h-5 w-5 text-alabaster/80" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>}
        </span>
        {/* sync status: sits on the ring, outside the clipped avatar, so it reads as a whole dot */}
        <span className="absolute -end-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-obsidian" style={{ background: dot }} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="החשבון שלי">
        {ever && <Suspense fallback={<div className="h-64" />}><AccountPanel onClose={() => setOpen(false)} /></Suspense>}
      </Sheet>
    </>
  )
}

// the sheet's inside (with Alex's taste line, backups and admin) loads when first opened
const loadPanel = () => import('./AccountPanel')
const AccountPanel = lazy(() => loadPanel().then(m => ({ default: m.AccountPanel })))
