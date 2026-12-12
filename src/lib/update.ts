/**
 * Keeps an installed copy (a bookmark on the home screen) on the newest version.
 * Every build writes version.json with its id. The app looks at it when it opens, when it
 * comes back to the screen, and every 20 minutes. A newer version is put in place right
 * away when nothing is in the middle of being done; otherwise a small note offers it.
 * Everything is saved as it changes (on the device and in the account), so a reload loses nothing.
 * There's no version.json inside Claude or in development, and then this does nothing.
 */
export const BUILD: string = __BUILD__

type Listener = (v: string | null) => void
const listeners = new Set<Listener>()
let pending: string | null = null
const set = (v: string | null) => { pending = v; listeners.forEach(f => f(v)) }
export const onUpdate = (f: Listener) => { listeners.add(f); f(pending); return () => { listeners.delete(f) } }

async function latest(): Promise<string | null> {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null
    const j = await r.json() as { v?: unknown }
    return typeof j.v === 'string' ? j.v : null
  } catch { return null }
}

/** Something open or being typed: don't pull the page from under it. */
const busy = () => !!document.querySelector('[role="dialog"]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '')

export async function apply(v: string) {
  try { sessionStorage.setItem('cellar-update', v) } catch { /* private mode */ }
  // refresh the browser's own copies first, so the reload gets the new page and not a cached one
  await Promise.allSettled(['./', './index.html', './config.js'].map(u => fetch(u, { cache: 'reload' })))
  const u = new URL(location.href)
  u.searchParams.set('v', v)
  location.replace(u.toString())
}

/** quiet: put it in place now if nothing is going on. Returns whether a newer version is out. */
export async function check(quiet = true): Promise<boolean> {
  const v = await latest()
  if (!v || v === BUILD) { set(null); return false }
  let tried = false
  try { tried = sessionStorage.getItem('cellar-update') === v } catch { /* private mode */ }
  // already reloaded for this one and still old (a slow cache): ask instead of looping
  if (quiet && !tried && !busy()) { await apply(v); return true }
  set(v)
  return true
}

let started = false
export function startUpdates() {
  if (started) return
  started = true
  // the ?v= that forced a fresh page has done its job
  if (new URLSearchParams(location.search).has('v')) {
    const u = new URL(location.href); u.searchParams.delete('v'); history.replaceState(history.state, '', u.toString())
  }
  setTimeout(() => void check(true), 2500)
  let hiddenAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return }
    if (Date.now() - hiddenAt > 30_000) void check(true)
  })
  // iOS brings a home-screen app back from memory without reloading it
  window.addEventListener('pageshow', e => { if (e.persisted) void check(true) })
  setInterval(() => void check(false), 20 * 60_000)
}
