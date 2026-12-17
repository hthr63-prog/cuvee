import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { Wine } from '../lib/types'
import { addMinutes, chime, clock, due, left, onTimers, startTimer, stopTimer, timers, type Timer } from '../lib/decant'
import { useUi } from '../lib/ui'

function useTimers() {
  const [l, setL] = useState<Timer[]>(timers)
  useEffect(() => onTimers(setL), [])
  return l
}

/** On a wine's card: start breathing it. */
export function DecantButton({ wine, className = '', style }: { wine: Wine; className?: string; style?: React.CSSProperties }) {
  const l = useTimers()
  const { say } = useUi()
  const on = l.find(t => t.wineId === wine.id)
  const min = wine.decant || 30
  return (
    <button type="button" style={style} className={className}
      onClick={() => {
        if (on) { stopTimer(on.id); say('הטיימר בוטל'); return }
        const t = startTimer(wine.id, `${wine.name} ${wine.vintage}`, min)
        say(`דקנטציה ${min} דק׳: מוכן ב־${new Date(t.end).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`)
      }}>
      {on ? (on.done ? 'מוכן למזיגה · סגירה' : `בדקנטציה · ${clock(left(on))} · ביטול`) : `טיימר דקנטציה · ${min} דק׳`}
    </button>
  )
}

/** The running timers, in a corner, over everything; a chime and a note when one is ready. */
export function DecantTimers() {
  const l = useTimers()
  const { say, selected } = useUi()
  // on a phone a card or a sheet fills the screen: keep its buttons clear, show only what is due now
  const [phone, setPhone] = useState(() => matchMedia('(max-width: 767px)').matches)
  const [sheet, setSheet] = useState(false)
  useEffect(() => { const m = matchMedia('(max-width: 767px)'); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  useEffect(() => {
    if (!phone || !l.length) return
    const f = () => setSheet(!!document.querySelector('[role=dialog]'))
    f(); const o = new MutationObserver(f); o.observe(document.body, { childList: true, subtree: true })
    return () => o.disconnect()
  }, [phone, l.length])
  const shown = phone && (selected || sheet) ? l.filter(t => left(t) <= 0) : l
  const [, tick] = useState(0)
  useEffect(() => {
    if (!l.length) return
    const check = () => {
      const d = due()
      if (d.length) { chime(); say(d.length === 1 ? (d[0].what ? `הגיע הזמן ${d[0].what}: ${d[0].wine}` : `${d[0].wine} נשם מספיק. מוכן למזיגה`) : `${d.length} תזכורות יין`) }
      tick(x => x + 1)
    }
    check()
    const iv = setInterval(check, 1000)
    const vis = () => { if (!document.hidden) check() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis) }
  }, [l.length, say])
  return (
    <div className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] md:bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.75rem)] right-4 z-[85] flex flex-col items-end gap-2" aria-live="polite">
      <AnimatePresence>
        {shown.map(t => {
          const ms = left(t), ready = t.done || ms === 0
          const frac = ready ? 1 : 1 - ms / (t.end - t.start)
          // a reminder more than an hour away: a small note with its time, not a countdown
          if (!ready && ms > 3_600_000) {
            const at = new Date(t.end), hm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
            return (
              <motion.div key={t.id} role="timer" aria-label={`תזכורת ב־${hm}: ${t.what ?? 'דקנטציה'}, ${t.wine}`} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                className="pointer-events-auto flex items-center gap-1 rounded-full border border-gold/30 bg-obsidian/85 py-1 ps-3 pe-1 text-xs shadow-[0_12px_30px_-14px_rgb(0_0_0/.9)] backdrop-blur-xl">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-gold-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" /></svg>
                <span className="num" aria-hidden>{hm}</span>
                <button type="button" onClick={() => stopTimer(t.id)} className="flex h-9 w-9 items-center justify-center rounded-full text-base" aria-label={`ביטול התזכורת של ${t.wine}`}>×</button>
              </motion.div>
            )
          }
          return (
            <motion.div key={t.id} role="timer" aria-label={t.what ? `תזכורת: ${t.what}, ${t.wine}` : `דקנטציה: ${t.wine}`} layout initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}
              className={`pointer-events-auto flex max-w-[calc(100vw-6.5rem)] items-center gap-2.5 rounded-full border py-1.5 ps-1.5 pe-2 shadow-[0_16px_40px_-14px_rgb(0_0_0/.9)] backdrop-blur-xl ${ready ? 'border-gold bg-gold text-obsidian' : 'border-gold/30 bg-obsidian/85'}`}>
              <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0 -rotate-90" aria-hidden>
                <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth="3" />
                <circle cx="18" cy="18" r="15" fill="none" stroke={ready ? '#0d0b0e' : '#e5c158'} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${frac * 94.25} 94.25`} />
              </svg>
              <span className="min-w-0">
                <span className="block max-w-[11rem] truncate text-xs opacity-80">{t.wine}</span>
                <span className="num block text-sm font-medium">{ready ? (t.what ? `עכשיו ${t.what}` : 'מוכן למזיגה') : t.what ? `${t.what} בעוד ${clock(ms)}` : clock(ms)}</span>
              </span>
              {!ready && <button type="button" onClick={() => addMinutes(t.id, 5)} className="min-h-9 shrink-0 rounded-full border border-white/15 px-2 text-xs" aria-label={`עוד 5 דקות ל${t.wine}`}>+5</button>}
              <button type="button" onClick={() => stopTimer(t.id)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg" aria-label={ready ? 'סגירה' : `ביטול הטיימר של ${t.wine}`}>×</button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
