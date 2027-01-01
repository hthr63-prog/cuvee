import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useCellar } from './lib/store'
import { UiProvider, useUi } from './lib/ui'
import { coolerById } from './data/modelsData'
import { STATUS, TYPE_COLOR, TYPE_LABEL, YEAR, occupancy, status, type Status } from './lib/logic'
import type { WineType } from './lib/types'
import { BottleImage } from './components/BottleImage'
import { Bursts, Toast } from './components/Bits'
import { CoolerTwin, tempColor } from './components/CoolerTwin'
import { MagneticButton } from './components/MagneticButton'
import { HeroStage } from './components/HeroStage'
import { Hello } from './components/Hello'
import { JoinInvite } from './components/ShareFridge'
import { ActivityPanel, AlertPill, BackupPill, ShoppingPanel } from './components/Shopping'
import { DecantTimers } from './components/Decant'
import { ArrangeSheet, CompareSheet, FindBottle, GiftFinder, InventoryCount, PrintMap, VerticalPanel, VerticalSheet } from './components/Tools'
import { ago } from './components/Shopping'
import { localDay } from './lib/shop'
import { ShelfDrawer, type Rect } from './components/ShelfDrawer'
import { AccountButton, LangMenu } from './components/AccountMenu'
import { setLanguage } from './lib/i18n'
import { AuthGate, Brand, Mark } from './components/AuthGate'
import { ConsentBanner, LegalLinks, LegalSheet } from './components/Legal'

/*
 * The first screen needs only the fridge. Everything else (the scanner, a wine's card, the
 * settings, Alex, the journal) comes in its own file, fetched once the fridge is on screen,
 * so the app opens faster on a phone and nothing waits when it is tapped.
 */
const parts = {
  scanner: () => import('./components/LabelScannerModal'),
  story: () => import('./components/WineStory'),
  settings: () => import('./components/CoolerSettingsSheet'),
  alex: () => import('./components/SommelierPanel'),
  journal: () => import('./components/TastingJournal'),
  quiz: () => import('./components/TasteQuiz'),
  onboarding: () => import('./components/Onboarding'),
  account: () => import('./components/AccountPanel'),
}
const LabelScannerModal = lazy(() => parts.scanner().then(m => ({ default: m.LabelScannerModal })))
const WineStory = lazy(() => parts.story().then(m => ({ default: m.WineStory })))
const CoolerSettingsSheet = lazy(() => parts.settings().then(m => ({ default: m.CoolerSettingsSheet })))
const SommelierPanel = lazy(() => parts.alex().then(m => ({ default: m.SommelierPanel })))
const WorldMap = lazy(() => import('./components/WorldMap').then(m => ({ default: m.WorldMap })))
const TastingJournal = lazy(() => parts.journal().then(m => ({ default: m.TastingJournal })))
const OpenBottles = lazy(() => import('./components/Later').then(m => ({ default: m.OpenBottles })))
const YearsPanel = lazy(() => import('./components/Later').then(m => ({ default: m.YearsPanel })))
const School = lazy(() => import('./components/School').then(m => ({ default: m.School })))
const TasteQuiz = lazy(() => parts.quiz().then(m => ({ default: m.TasteQuiz })))
const ImportSheet = lazy(() => import('./components/Bring').then(m => ({ default: m.ImportSheet })))
const MenuSheet = lazy(() => import('./components/Bring').then(m => ({ default: m.MenuSheet })))
const Onboarding = lazy(() => parts.onboarding().then(m => ({ default: m.Onboarding })))
/** Fetch the rest in the quiet moment after the first screen. */
function usePrefetch() {
  useEffect(() => {
    const go = () => Object.values(parts).forEach(f => void f().catch(() => { /* offline: when tapped */ }))
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }
    const t = setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 2500 }) : go()), 900)
    return () => clearTimeout(t)
  }, [])
}
/** True from the first time `on` is true: a sheet's code loads when it is first opened, then stays. */
function useEver(on: boolean) {
  const [ever, setEver] = useState(on)
  useEffect(() => { if (on) setEver(true) }, [on])
  return ever || on
}

const SECTIONS = [
  { id: 'cellar', label: 'המקרר', icon: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM6 10h12M9 6v2M9 13v3' },
  { id: 'shopping', label: 'קניות', icon: 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 0 1 6 0v2' },
  { id: 'sommelier', label: 'אלכס', icon: 'M4 5h16v11H9l-5 4V5zM8 9h8M8 12h5' },
  { id: 'journal', label: 'יומן', icon: 'M6 3h11a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1zM9 8h6M9 11h6' },
]

/** Which section is on the screen now (for the top links and the tab bar): the last one whose top has passed the upper third. */
function useActive() {
  const [active, setActive] = useState('')
  useEffect(() => {
    let raf = 0
    const look = () => {
      raf = 0
      const line = innerHeight * 0.35
      let on = ''
      for (const x of SECTIONS) { const el = document.getElementById(x.id); if (el && el.getBoundingClientRect().top < line) on = x.id }
      const top = document.getElementById('cellar')?.getBoundingClientRect().top ?? 0
      setActive(top > line ? '' : on)
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(look) }
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on)
    const t = setTimeout(look, 600)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); clearTimeout(t); cancelAnimationFrame(raf) }
  }, [])
  return active
}

/** On a phone: the app's four places at the bottom of the screen, under the thumb. */
function TabBar() {
  const active = useActive()
  const go = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    if (active === id) window.scrollTo({ top: id === 'cellar' ? 0 : el.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' })
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <nav aria-label="ניווט" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-obsidian/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {SECTIONS.map(x => (
          <button key={x.id} type="button" onClick={() => go(x.id)} aria-current={active === x.id ? 'true' : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${active === x.id ? 'text-gold-2' : 'text-alabaster/60'}`}>
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={active === x.id ? 1.9 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={x.icon} /></svg>
            {x.label}
          </button>
        ))}
      </div>
    </nav>
  )
}

/**
 * A glass in the corner that fills with wine as you go down the page, and
 * empties as you come back up. Tap it to return to the top.
 */
function WineGauge() {
  const { scrollYProgress, scrollY } = useScroll()
  const fill = useSpring(scrollYProgress, { stiffness: 80, damping: 20, restDelta: 0.001 })
  const level = useTransform(fill, [0, 1], [33, 9])
  // out of the way while the fridge's own controls are at the bottom of the screen
  const ref = useRef<HTMLButtonElement>(null)
  const overFridge = () => { const r = document.getElementById('cellar')?.getBoundingClientRect(); return !!r && r.top < window.innerHeight && r.bottom > window.innerHeight - 120 }
  // and never on top of something you might want to tap
  const overControl = () => {
    const r = ref.current?.getBoundingClientRect(); if (!r) return false
    return [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].some(([fx, fy]) =>
      document.elementsFromPoint(r.left + r.width * fx, r.top + r.height * fy).some(el => el !== ref.current && !ref.current?.contains(el) && el.closest('button,a,input,textarea,select,[role="button"]')))
  }
  const show = useTransform(scrollY, (v: number): number => (v > window.innerHeight * 2.2 && !overFridge() && !overControl() ? 1 : 0))
  const o = useSpring(show, { stiffness: 200, damping: 30 })
  const pe = useTransform(o, v => (v > 0.5 ? 'auto' : 'none'))
  const tilt = useTransform(useSpring(useTransform(scrollY, v => v), { stiffness: 40, damping: 12 }), v => Math.sin(v / 140) * 4)
  return (
    <motion.button ref={ref} type="button" aria-label="חזרה למעלה" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} style={{ opacity: o, pointerEvents: pe }}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] left-3 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-gold/25 bg-obsidian/70 shadow-[0_10px_30px_-10px_rgb(0_0_0/.8)] backdrop-blur-xl md:bottom-6">
      <motion.svg viewBox="0 0 32 48" className="h-8 w-[21px]" style={{ rotate: tilt }} aria-hidden>
        <defs><clipPath id="gauge-bowl"><path d="M6 3 C3 12 3 24 9 30 C12 33 20 33 23 30 C29 24 29 12 26 3 Z" /></clipPath></defs>
        <g clipPath="url(#gauge-bowl)"><motion.rect x="0" width="32" height="40" fill="#9b1b30" style={{ y: level }} /></g>
        <path d="M6 3 C3 12 3 24 9 30 C12 33 20 33 23 30 C29 24 29 12 26 3 Z" fill="none" stroke="#e5c158" strokeWidth="1.6" />
        <path d="M16 32 V43 M10 45 H22" stroke="#e5c158" strokeWidth="1.6" strokeLinecap="round" />
      </motion.svg>
    </motion.button>
  )
}

function useMedia(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const f = () => setM(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [q])
  return m
}

/** Fixed ambient light: cool white-wine LEDs at the top of the page, warming to Cabernet as you descend. */
function Ambient() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(80%_45%_at_70%_0%,rgb(125_26_49/.16),transparent_70%)]" />
}

function Header() {
  const { scrollYProgress } = useScroll()
  const x = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })
  const active = useActive()
  const { scrollY } = useScroll()
  const bgA = useTransform(scrollY, [0, 160], [0.35, 0.82])
  const headBg = useMotionTemplate`rgb(13 11 14 / ${bgA})`
  const { openScanner } = useUi()
  return (
    <motion.header style={{ backgroundColor: headBg }} className="sticky top-0 z-50 border-b border-white/[0.06] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <a href="#top" className="flex shrink-0 items-center gap-2">
          <Mark className="h-8 w-8" />
          <Brand />
        </a>
        {/* phones and small tablets have no room for the section links: the page itself is the navigation there */}
        <span className="flex-1 md:hidden" />
        <nav className="hidden flex-1 justify-center gap-1 md:flex" aria-label="ניווט">
          {SECTIONS.map(s => (
            <a key={s.id} href={`#${s.id}`} className="relative shrink-0 rounded-full px-3 py-2 text-sm text-alabaster/80 hover:text-alabaster">
              {active === s.id && <motion.span layoutId="nav-on" className="absolute inset-0 rounded-full bg-white/[0.08]" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
              <span className="relative">{s.label}</span>
            </a>
          ))}
        </nav>
        <LangMenu />
        <span className="hidden sm:block"><MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton></span>
        <button type="button" onClick={() => openScanner()} aria-label="סריקת תווית" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-gold-2 sm:hidden">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /></svg>
        </button>
        <AccountButton />
      </div>
      <motion.div className="absolute inset-x-0 bottom-0 h-px origin-left rtl:origin-right bg-gold-2/60" style={{ scaleX: x }} />
    </motion.header>
  )
}


function Panel({ title, children, aside, delay = 0 }: { title: string; children: React.ReactNode; aside?: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, ease: 'easeOut', delay: delay * 0.5 }}
      className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6"
    >
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">{title}</h2>{aside}
      </div>
      {children}
    </motion.section>
  )
}

/**
 * The fridge comes first. Its glass door opens only when you tap it. Tap a
 * shelf (on the fridge or in the list) and it slides out of the cabinet
 * toward you like a real wine-fridge drawer, with every bottle and its tag
 * readable. Close it and it slides back in. Scrolling just scrolls the page.
 */
function CellarSection() {
  const compact = useMedia('(max-width: 1023px)')
  const { s, temps, wine } = useCellar()
  const { shelf, setShelf, setSettings, setTool, ripe, setRipe } = useUi()
  const model = s.model
  const occ = useMemo(() => occupancy(s.bottles), [s.bottles])
  const filled = (i: number) => Array.from({ length: model.shelves[i].slots }, (_, j) => occ.get(`${i}:${j}`)).filter(Boolean).length

  const [open, setOpen] = useState(false)
  const door = useMotionValue(0)
  useEffect(() => { const c = animate(door, open ? 1 : 0, { type: 'spring', stiffness: 55, damping: 13 }); return () => c.stop() }, [open, door])
  const closeDoor = () => { setShelf(null); setTimeout(() => setOpen(false), shelf === null ? 0 : 450) }
  const pulled = open && shelf !== null && shelf < model.shelves.length ? shelf : null
  const pull = (i: number | null) => {
    if (i === null) { setShelf(null); return }
    if (open) { setShelf(i); return }
    setOpen(true)
    setTimeout(() => setShelf(i), 650)
  }
  useEffect(() => { setShelf(null) }, [s.active, model.id, setShelf])
  // a shelf asked for from outside ("where is the bottle?"): the door opens first
  useEffect(() => { if (shelf !== null) setOpen(true) }, [shelf])
  // the colours read best with the door open
  useEffect(() => { if (ripe) setOpen(true) }, [ripe])

  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, restDelta: 0.001 })

  const area = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const f = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    f()
    const ro = new ResizeObserver(f)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rectOf = useCallback((i: number): Rect | null => {
    const ar = area.current, row = ar?.querySelector<HTMLElement>(`[data-shelf-row="${i}"]`)
    if (!ar || !row) return null
    const a = ar.getBoundingClientRect(), r = row.getBoundingClientRect()
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }
  }, [])
  const hint = useTransform(door, [0, 0.3], [1, 0])

  const Find = (
    <button type="button" onClick={() => setTool('find')} aria-label="איפה הבקבוק? חיפוש בכל המקררים" title="איפה הבקבוק?"
      className={`flex ${compact ? 'h-11 w-11' : 'h-9 w-9'} shrink-0 items-center justify-center rounded-full border border-white/15 text-alabaster/85 transition hover:border-gold/60 hover:text-gold-2`}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    </button>
  )
  const Ripe = (
    <button type="button" aria-pressed={ripe} onClick={() => setRipe(!ripe)} aria-label="מוכן לשתייה: צביעת הבקבוקים לפי חלון השתייה" title="מוכן לשתייה"
      className={`flex ${compact ? 'h-11 w-11' : 'h-9 w-9'} shrink-0 items-center justify-center rounded-full border transition ${ripe ? 'border-gold bg-gold/15 text-gold-2' : 'border-white/15 text-alabaster/85 hover:border-gold/60 hover:text-gold-2'}`}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M7 3h10l-1 7a4 4 0 0 1-8 0L7 3zM12 14v6M8 21h8" /><path d="M7.6 7h8.8" /></svg>
    </button>
  )
  // what the colours mean, while they are on
  const counts = useMemo(() => {
    const c: Record<Status, number> = { peak: 0, soon: 0, past: 0, young: 0 }
    for (const b of s.bottles) { const w = wine(b.wineId); if (w && b.slot) c[status(w)]++ }
    return c
  }, [s.bottles, wine])
  const ShelfButtons = (
    <div className={compact ? 'scrollbar-none flex gap-1.5 overflow-x-auto pe-6 [mask-image:linear-gradient(to_left,#000_calc(100%-28px),transparent)]' : 'grid grid-cols-2 gap-1.5'} role="group" aria-label="מדפים">
      {model.shelves.map((sh, i) => {
        const n = filled(i)
        const on = pulled === i
        return (
          <button key={`${model.id}-${i}`} type="button" aria-pressed={on} onClick={() => pull(on ? null : i)}
            className={`flex ${compact ? 'min-h-11' : 'min-h-10'} shrink-0 items-center justify-between gap-2 rounded-xl border px-3 text-start text-sm transition ${on ? 'border-gold/70 bg-gold/10 text-alabaster' : 'border-white/10 text-alabaster/80 hover:border-white/25'}`}>
            <span>מדף {i + 1}</span>
            <span className="num text-xs" style={{ color: n ? tempColor(temps[sh.zone] ?? model.zones[sh.zone].temp) : undefined }}>{n ? `${n}/${sh.slots}` : 'ריק'}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <section id="cellar" ref={ref} className="relative scroll-mt-16">
      <div className="mx-auto flex h-[calc(100svh-4rem)] min-h-[560px] max-w-[1320px] flex-col gap-3 px-3 pb-3 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:pb-6">
        {/* the fridge, and the drawer that slides out of it */}
        <div ref={area} data-pulled={pulled ?? undefined} className="relative min-h-0 flex-1 rounded-[28px] lg:h-full">
          <div className="relative flex h-full w-full items-center">
            <div className="w-full">
              <CoolerTwin model={model} progress={progress} compact={compact} door={door} doorOpen={open} onDoor={() => setOpen(true)} onDoorClose={closeDoor} onShelf={pull} footer={false}
                maxH={compact ? 'calc(100svh - 4rem - 150px)' : 'min(calc(100svh - 7rem), 860px)'} />
            </div>
          </div>
          <motion.button type="button" onClick={() => setOpen(true)} style={{ opacity: hint }} className={`absolute inset-x-0 bottom-3 mx-auto w-max rounded-full border border-gold/40 bg-obsidian/70 px-4 py-2 text-sm text-gold-2 backdrop-blur ${open ? 'pointer-events-none' : ''}`}>
            <motion.span animate={{ opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 2 }}>לחצו על הדלת כדי לפתוח</motion.span>
          </motion.button>
          <AnimatePresence>
            {ripe && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="note" aria-label="מקרא הצבעים"
                className="absolute inset-x-0 top-2 z-40 mx-auto flex w-max max-w-[96%] flex-wrap justify-center gap-x-3 gap-y-1 rounded-2xl border border-white/10 bg-obsidian/80 px-3 py-1.5 text-xs backdrop-blur">
                {(['peak', 'soon', 'past', 'young'] as Status[]).filter(k => counts[k]).map(k => (
                  <span key={k} className="flex items-center gap-1.5 whitespace-nowrap"><span className="h-2 w-2 rounded-full" style={{ background: STATUS[k].color }} />{STATUS[k].label} <span className="num text-mist">{counts[k]}</span></span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          {box.w > 0 && <ShelfDrawer model={model} shelf={pulled} area={box} rectOf={rectOf} onClose={() => setShelf(null)} onNav={setShelf} />}
        </div>

        {/* controls: which fridge, door, shelves */}
        {compact ? (
          <div className="grid gap-2">
            <FridgeSwitcher compact />
            <div className="flex items-center gap-2">
              <button type="button" onClick={open ? closeDoor : () => setOpen(true)} className="min-h-11 shrink-0 rounded-full bg-gold px-4 text-sm font-medium text-obsidian">{open ? 'סגירת הדלת' : 'פתיחת הדלת'}</button>
              {Find}
              {Ripe}
              <div className="min-w-0 flex-1">{ShelfButtons}</div>
            </div>
          </div>
        ) : (
          <aside className="flex min-h-0 flex-col gap-4 self-center rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5">
            <FridgeSwitcher />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm text-mist" dir="ltr">{model.brand}</div>
                <div className="truncate font-display text-2xl leading-tight" dir="ltr">{model.model}</div>
                <div className="num mt-1 flex flex-wrap gap-x-3 text-sm">{model.zones.map((z, i) => <span key={i} style={{ color: tempColor(temps[i] ?? z.temp) }}>{z.name} {temps[i] ?? z.temp}°</span>)}</div>
              </div>
              <div className="flex shrink-0 gap-1.5">{Find}{Ripe}<button type="button" onClick={() => setSettings(true)} className="min-h-9 shrink-0 rounded-full border border-white/10 px-3 text-sm hover:border-gold/50">הגדרות</button></div>
            </div>
            <button type="button" onClick={open ? closeDoor : () => setOpen(true)} className="min-h-11 rounded-full bg-gold text-sm font-medium text-obsidian transition hover:bg-gold-2">{open ? 'סגירת הדלת' : 'פתיחת הדלת'}</button>
            <div className="scrollbar-none -mx-1 max-h-[38svh] overflow-y-auto px-1">{ShelfButtons}</div>
            <p className="text-xs text-mist/80">{open ? 'לחצו על מדף כדי לשלוף אותו החוצה ולראות את הבקבוקים מקרוב.' : 'הדלת נפתחת בלחיצה עליה או על הכפתור.'}</p>
          </aside>
        )}
      </div>
    </section>
  )
}

/** The fridges this person owns: switch between them, or add another. */
function FridgeSwitcher({ compact = false }: { compact?: boolean }) {
  const { s, dispatch } = useCellar()
  const { setSettings, say } = useUi()
  return (
    <div className={`-mx-1 flex items-center gap-1.5 px-1 pb-0.5 ${compact ? 'scrollbar-none overflow-x-auto' : 'flex-wrap'}`}>
      <div role="tablist" aria-label="המקררים שלי" className={`flex items-center gap-1.5 ${compact ? '' : 'flex-wrap'}`}>
      {s.fridges.map(f => {
        const on = f.id === s.active
        const m = coolerById(f.modelId)
        return (
          <button key={f.id} type="button" role="tab" aria-selected={on} onClick={() => { if (!on) { dispatch({ t: 'fridge-switch', id: f.id }); say(f.name) } }}
            className={`relative flex ${compact ? 'min-h-11' : 'min-h-9'} shrink-0 items-center gap-2 rounded-full border px-3 text-sm transition ${on ? 'border-gold/60 text-alabaster' : 'border-white/10 text-alabaster/70 hover:border-white/25'}`}>
            {on && <motion.span layoutId={compact ? 'fridge-on-c' : 'fridge-on'} className="absolute inset-0 rounded-full bg-gold/10" />}
            <span className="relative block h-4 rounded-[2px] border border-current/60" style={{ aspectRatio: m.aspect }} />
            <span className="relative max-w-36 truncate">{f.name}</span>
            <span className="num relative text-xs text-mist">{f.bottles.length}</span>
          </button>
        )
      })}
      </div>
      <button type="button" onClick={() => setSettings('add')} className={`flex ${compact ? 'min-h-11' : 'min-h-9'} shrink-0 items-center gap-1 rounded-full border border-dashed border-white/20 px-3 text-sm text-mist hover:border-gold/60 hover:text-gold-2`}>+ מקרר</button>
    </div>
  )
}

function CellarDetails() {
  const { s, wine } = useCellar()
  const { select, openScanner, setTool, ripe, setRipe } = useUi()
  const model = s.model
  const counted = s.seen?.['count:' + s.active]
  const wines = s.bottles.map(b => ({ b, w: wine(b.wineId)! })).filter(x => x.w)
  const byType = useMemo(() => {
    const m = new Map<WineType, number>()
    wines.forEach(({ w }) => m.set(w.type, (m.get(w.type) ?? 0) + 1))
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [wines])
  // past or near the end of the window first, then those that reach their peak this year
  const alerts = [...wines.filter(({ w }) => ['soon', 'past'].includes(status(w))), ...wines.filter(({ w }) => w.peakFrom === YEAR && status(w) === 'peak')]
  const seenAlert = new Set<string>()
  const waiting = wines.filter(({ b }) => !b.slot)
  // bottles with a day set to open them: from a week ago to two months ahead
  const today = new Date(localDay() + 'T12:00').getTime()
  const dated = wines.filter(({ b }) => b.on).map(x => ({ ...x, d: Math.round((new Date(x.b.on + 'T12:00').getTime() - today) / 864e5) }))
    .filter(x => x.d >= -7 && x.d <= 60).sort((a, b) => a.d - b.d)
  const inDays = (d: number) => (d === 0 ? 'היום' : d === 1 ? 'מחר' : d === -1 ? 'אתמול' : d < 0 ? `לפני ${-d} ימים` : d === 2 ? 'בעוד יומיים' : `בעוד ${d} ימים`)

  return (
    // one flow in two balanced columns (masonry), so a short panel never leaves a hole beside a long one
    <section className="mx-auto max-w-[1320px] px-4 pt-10 pb-24 sm:px-6 md:columns-2 md:gap-5 *:mb-5 *:break-inside-avoid">
      <div id="notes" className="grid scroll-mt-24 content-start gap-5">
      <Suspense fallback={null}><OpenBottles /></Suspense>
      <Panel title="לשים לב" aside={<span className="num text-sm text-mist">{alerts.length + dated.length} בקבוקים</span>}>
        {dated.length > 0 && (
          <ul className="mb-3 grid gap-1 border-b border-white/[0.07] pb-3" aria-label="תאריכים שסימנת">
            {dated.map(({ b, w, d }) => (
              <li key={b.uid}>
                <button type="button" onClick={() => select(b.uid)} className={`flex w-full items-center gap-3 rounded-xl p-2 text-start hover:bg-white/[0.04] ${d === 0 ? 'bg-gold/[0.07] ring-1 ring-gold/40' : ''}`}>
                  <BottleImage wine={w} className="h-14 w-auto shrink-0" />
                  <span className="min-w-0 flex-1"><span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                    <span className="block truncate text-xs text-mist">{b.note || 'תאריך שסימנת לפתיחה'}</span></span>
                  <span className={`num shrink-0 text-xs ${d <= 0 ? 'text-gold-2' : 'text-alabaster/80'}`}>{inDays(d)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {alerts.length ? (
          <ul className="grid gap-1">
            {alerts.filter(({ w }) => !seenAlert.has(w.id) && seenAlert.add(w.id)).map(({ b, w }, i) => {
              const st: Status = status(w)
              return (
                <motion.li key={b.uid} initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 140, damping: 20 }}>
                  <button type="button" onClick={() => select(b.uid)} className="flex w-full items-center gap-3 rounded-xl p-2 text-start hover:bg-white/[0.04]">
                    <BottleImage wine={w} className="h-14 w-auto shrink-0" />
                    <span className="min-w-0 flex-1"><span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                      <span className="num block text-xs text-mist">שיא עד {w.peakTo} · לשתות עד {w.drinkTo}</span></span>
                    <span className="shrink-0 text-xs" style={{ color: STATUS[st].color }}>{st === 'peak' ? 'מגיע לשיא השנה' : STATUS[st].label}</span>
                  </button>
                </motion.li>
              )
            })}
          </ul>
        ) : !dated.length && <p className="text-mist">אין בקבוקים שעומדים לצאת מחלון השתייה.</p>}
      </Panel>
      </div>
      <ActivityPanel />
        {waiting.length > 0 && (
          <Panel title="ממתינים במגש" aside={<span className="num text-sm text-mist">{waiting.length}</span>}>
            <p className="mb-3 text-sm text-mist">אין להם מקום במקרר הנוכחי. לחצו על מקום פנוי במדף כדי להניח אותם.</p>
            <div className="flex flex-wrap gap-3">
              {waiting.map(({ b, w }) => (
                <motion.button key={b.uid} layoutId={`bottle-${b.uid}`} type="button" onClick={() => select(b.uid)} whileHover={{ y: -6 }} className="h-20" aria-label={w.name}>
                  <BottleImage wine={w} className="h-full w-auto" />
                </motion.button>
              ))}
            </div>
          </Panel>
        )}
        <Panel title="מה יש במרתף" delay={0.08}>
          {!wines.length && (
            <div className="mb-4">
              <p className="text-alabaster/85">המקרר עוד ריק. מוסיפים בקבוק בסריקה של התווית, או בהקלדה של השם והבציר.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <MagneticButton variant="gold" onClick={() => openScanner()}>סריקת תווית</MagneticButton>
                <MagneticButton variant="ghost" onClick={() => openScanner(null, 'manual')}>הקלדה ידנית</MagneticButton>
              </div>
            </div>
          )}
          <ul className="grid gap-3">
            {byType.map(([t, n]) => (
              <li key={t} className="grid grid-cols-[4.5em_minmax(0,1fr)_2em] items-center gap-3 text-sm">
                <span>{TYPE_LABEL[t]}</span>
                <span className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.span className="block h-full rounded-full" style={{ background: TYPE_COLOR[t] }} initial={{ width: 0 }} whileInView={{ width: `${(n / wines.length) * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 60, damping: 16 }} />
                </span>
                <span className="num text-end text-mist">{n}</span>
              </li>
            ))}
          </ul>
          {wines.length > 0 && <div className="mt-5 grid grid-cols-3 gap-2" role="group" aria-label="פעולות במרתף">
            {([
              ['הוספת בקבוק', 'M12 5v14M5 12h14', () => {
                const occ = new Set(s.bottles.filter(b => b.slot).map(b => `${b.slot!.shelf}:${b.slot!.idx}`))
                for (let i = 0; i < model.shelves.length; i++) for (let j = 0; j < model.shelves[i].slots; j++) if (!occ.has(`${i}:${j}`)) { openScanner({ shelf: i, idx: j }, 'manual'); return }
                openScanner(null, 'manual')
              }],
              ['איפה הבקבוק?', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5', () => setTool('find')],
              ['ספירת מלאי', 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', () => setTool('count')],
              ['סדר לי', 'M4 7h10M4 12h7M4 17h4M17 4v16M14 17l3 3 3-3', () => setTool('arrange')],
              [ripe ? 'מוכן לשתייה ✓' : 'מוכן לשתייה', 'M7 3h10l-1 7a4 4 0 0 1-8 0L7 3zM12 14v6M8 21h8', () => { setRipe(!ripe); if (!ripe) document.getElementById('cellar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }],
              ['מאיפה היינות', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9', () => setTool('world')],
              ['מפה להדפסה', 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z', () => setTool('print')],
              ['השוואה', 'M4 5h6v14H4zM14 5h6v14h-6z', () => setTool('compare')],
              ['ייבוא מאקסל', 'M4 4h16v16H4zM4 10h16M10 4v16M12 13l3 3m0-3l-3 3', () => setTool('import')],
              ['במסעדה', 'M6 3v8a2 2 0 0 0 2 2v8M10 3v8M8 3v5M16 21V3c2 1 3 4 3 7h-3', () => setTool('menu')],
            ] as [string, string, () => void][]).map(([l, d, f]) => (
              <button key={l} type="button" onClick={f} aria-pressed={l.startsWith('מוכן') ? ripe : undefined} className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.02] px-1 text-[13px] transition hover:border-gold/50 hover:text-gold-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-gold-2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
                {l}
              </button>
            ))}
          </div>}
          {wines.length > 0 && <p className="mt-3 text-xs text-mist">{counted ? `נספר לאחרונה ${ago(counted)}` : 'עוד לא נעשתה ספירת מלאי במקרר הזה'}</p>}
        </Panel>
        <Suspense fallback={<div className="min-h-[24rem]" />}><YearsPanel /></Suspense>
        <VerticalPanel />
        <ShoppingPanel />
    </section>
  )
}

function SectionHead({ id, title, sub }: { id: string; title: string; sub?: string }) {
  return (
    <motion.div id={id} className="mb-6 scroll-mt-20" initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.4, ease: 'easeOut' }}>
      <h2 className="font-display text-[clamp(32px,4.5vw,52px)] leading-[1.05]">{title}</h2>
      {sub && <p className="mt-2 max-w-2xl text-base text-mist">{sub}</p>}
    </motion.div>
  )
}

/** The chosen language follows the account; the page is rebuilt once its dictionary is ready. */
function Language({ children }: { children: (key: string) => React.ReactNode }) {
  const { s } = useCellar()
  const [ready, setReady] = useState<string>('he')
  useEffect(() => { const l = s.lang ?? 'he'; setLanguage(l).then(() => setReady(l)) }, [s.lang])
  return <>{children(ready)}</>
}

function Footer() {
  const { account, s } = useCellar()
  if (!s.fridges.length) return null
  return (
    <footer className="border-t border-white/[0.06] px-4 pb-28 pt-8 text-center text-sm text-mist">
      <span className="font-display text-gold-2">המרתף</span> · נתוני הבקבוקים, חלונות השתייה ומפרטי המקררים הם הערכות · {account.status === 'local' ? 'הנתונים נשמרים בדפדפן הזה' : 'הנתונים נשמרים בחשבון שלך ומסונכרנים בין המכשירים'}
      <div className="mt-2 text-xs opacity-80" dir="ltr" data-no-tr>Cellar photos: Richard Alvin; Stephanie Chapman, Denbies (CC BY 2.0, via Open Images)</div>
      <LegalLinks className="mt-4" />
    </footer>
  )
}

export default function App() {
  return (
    <>
      <AuthGate>
        <Cellar />
      </AuthGate>
      <LegalSheet />
      <ConsentBanner />
    </>
  )
}

/** The sheets: each one's code comes the first time it opens (or earlier, from the prefetch). */
function Sheets() {
  const { scanner, selected, peek, rating, settings, tool } = useUi()
  usePrefetch()
  const scan = useEver(scanner.open), story = useEver(!!(selected || peek || rating)), set = useEver(!!settings)
  const bring = useEver(tool === 'import' || tool === 'menu')
  return (
    <Suspense fallback={null}>
      {scan && <LabelScannerModal />}
      {story && <WineStory />}
      {set && <CoolerSettingsSheet />}
      {bring && <><ImportSheet /><MenuSheet /></>}
      {tool === 'world' && <WorldMap />}
    </Suspense>
  )
}

function Cellar() {
  const { s } = useCellar()
  return (
      <UiProvider>
        <Ambient />
        <Language>{lang => !s.fridges.length ? <Suspense fallback={<div className="min-h-svh" />}><Onboarding key={lang} /></Suspense> : <>
        <Header />
        <main key={lang}>
          <HeroStage />
          <CellarSection />
          <CellarDetails />
          <section className="mx-auto max-w-[1320px] px-4 pb-24 sm:px-6">
            <SectionHead id="sommelier" title="אלכס" sub="הסומלייה שלך: מה לפתוח הערב, מה לקנות, מה מתאים לארוחה." />
            <Suspense fallback={<div className="min-h-[70svh]" />}><SommelierPanel /></Suspense>
            <div className="mt-6"><GiftFinder /></div>
          </section>
          <section className="mx-auto max-w-[1320px] px-4 pb-24 sm:px-6">
            <SectionHead id="journal" title="יומן טעימות" />
            <Suspense fallback={<div className="min-h-[50svh]" />}><TastingJournal /></Suspense>
          </section>
          <section className="mx-auto max-w-[1320px] px-4 pb-24 sm:px-6">
            <SectionHead id="school" title="בית ספר ליין" sub="שיעור של דקה על זן או מושג, עם שאלה אחת בסוף. מתחילים מהיינות שיש לך." />
            <Suspense fallback={<div className="min-h-[20rem]" />}><School /></Suspense>
          </section>
        </main>
        </>}</Language>
        <Footer />
        {s.fridges.length > 0 && <Sheets />}
        <JoinInvite />
        {s.fridges.length > 0 && <AlertPill />}
        {s.fridges.length > 0 && <BackupPill />}
        <DecantTimers />
        {s.fridges.length > 0 && <><FindBottle /><InventoryCount /><ArrangeSheet /><PrintMap /><VerticalSheet /><CompareSheet /></>}
        {s.fridges.length > 0 && <Hello />}
        <Suspense fallback={null}><TasteQuiz /></Suspense>
        {s.fridges.length > 0 && <><TabBar /><WineGauge /></>}
        <Bursts />
        <Toast />
      </UiProvider>
  )
}
