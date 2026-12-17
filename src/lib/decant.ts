/**
 * Decanting timers: a wine that needs to breathe gets a countdown. They are kept on the
 * device, so a reload or a trip to another app doesn't lose them; one that ended while the
 * app was away shows as ready when it comes back.
 */
export interface Timer { id: string; wineId: string; wine: string; min: number; start: number; end: number; done?: boolean; /** a reminder, not breathing: what to do when it ends */ what?: string }

const KEY = 'cuvee-decant'
let list: Timer[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Timer[] } catch { return [] } })()
const ls = new Set<(t: Timer[]) => void>()
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* private mode */ } ls.forEach(f => f(list)) }

export const timers = () => list
export const onTimers = (f: (t: Timer[]) => void) => { ls.add(f); return () => { ls.delete(f) } }

export function startTimer(wineId: string, wine: string, min: number, now = Date.now(), what?: string): Timer {
  const t: Timer = { id: Math.random().toString(36).slice(2, 9), wineId, wine, min, start: now, end: now + min * 60_000, ...(what ? { what } : {}) }
  list = [...list.filter(x => x.wineId !== wineId), t]
  save()
  unlock()
  return t
}
export function addMinutes(id: string, m: number) {
  list = list.map(t => (t.id === id ? { ...t, end: Math.max(Date.now() + 60_000, t.end + m * 60_000), min: t.min + m, done: false } : t))
  save()
}
export function stopTimer(id: string) { list = list.filter(t => t.id !== id); save() }
/** Marks the ones that ran out; returns them (once each). */
export function due(now = Date.now()): Timer[] {
  const d = list.filter(t => !t.done && t.end <= now)
  if (d.length) { list = list.map(t => (d.includes(t) ? { ...t, done: true } : t)); save() }
  return d
}

export const left = (t: Timer, now = Date.now()) => Math.max(0, t.end - now)
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}` }

// a soft chime, made on the spot (no sound file). iPhone lets a page play sound only after a tap: the tap that starts a timer opens it
let ctx: AudioContext | null = null
function unlock() {
  try {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!A) return
    ctx ??= new A()
    void ctx.resume()
  } catch { /* no sound here */ }
}
export function chime() {
  try {
    if (!ctx) return
    const t0 = ctx.currentTime
    ;[880, 1318.5, 1760].forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, t0 + i * 0.18); g.gain.linearRampToValueAtTime(0.18, t0 + i * 0.18 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 1.4)
      o.connect(g).connect(ctx!.destination); o.start(t0 + i * 0.18); o.stop(t0 + i * 0.18 + 1.5)
    })
    navigator.vibrate?.([120, 80, 120])
  } catch { /* no sound here */ }
}
