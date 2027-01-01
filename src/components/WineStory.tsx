import { Lock } from './Bits'
import { safeUrl } from '../lib/shop'
import { sameWinery, similar } from '../lib/similar'
import { vintageLine } from '../lib/vintage'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Bottle, Wine, WineType, Seal } from '../lib/types'
import { MEALS, STATUS, TYPE_LABEL, YEAR, bestZone, freeSlot, ils, key, occupancy, status } from '../lib/logic'
import { createLiveBottle, type LiveBottle } from '../lib/bottleRender'
import { useCellar } from '../lib/store'
import { ALCOHOL_WARNING } from './Legal'
import { useUi } from '../lib/ui'
import { useTakeOut } from '../lib/takeout'
import { WishButton } from './Shopping'
import { DecantButton } from './Decant'
import { BottleImage } from './BottleImage'
import { Sheet } from './Sheet'
import { Tonight } from './Tonight'
import { SEALS, keepDays, openBottle } from '../lib/later'
import { guessHue, hueScale, swatch } from '../lib/wineColor'
import { KASHRUT_LABEL, KASHRUT_ORDER, SIZES, SIZE_LABEL, SIZE_SHORT, isKosher, kashrutOf, sizeOf } from '../lib/bottle'
import type { BottleSize, Kashrut } from '../lib/types'
import { TastingForm } from './TastingForm'

// the pour, with its glass and its three.js scene, only once a bottle is opened
const Pour = lazy(() => import('./Pour').then(m => ({ default: m.Pour })))

const ACCENT: Record<WineType, string> = { red: '#7a1426', white: '#7d6316', rose: '#b4475a', sparkling: '#6a5520', dessert: '#94520f' }
const INK = '#241713'

function useViewport() {
  const [v, setV] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const f = () => setV({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return v
}

/** Split a name into at most two balanced lines. */
function lines(name: string) {
  const w = name.split(' ')
  if (w.length < 2) return [name]
  let best = 1, diff = Infinity
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length)
    if (d < diff) { diff = d; best = i }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')]
}

function Scale({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="grid grid-cols-[6.5em_minmax(0,1fr)] items-center gap-4">
      <span className="text-[15px]" style={{ color: INK }}>{label}</span>
      <span className="flex gap-1.5" dir="rtl">
        {[1, 2, 3, 4, 5].map(i => (
          <motion.span
            key={i}
            className="h-2.5 flex-1 rounded-full"
            initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}
            transition={{ delay: i * 0.06, type: 'spring', stiffness: 200, damping: 20 }}
            style={{ background: i <= value ? color : 'rgb(36 23 19 / .1)', originX: 1 }}
          />
        ))}
      </span>
    </div>
  )
}

/** The owner's own note on a bottle, and a day to open it on. */
function BottleNote({ b, accent }: { b: Bottle; accent: string }) {
  const { dispatch } = useCellar()
  const { say } = useUi()
  const [note, setNote] = useState(b.note ?? '')
  const [on, setOn] = useState(b.on ?? '')
  const [edit, setEdit] = useState(false)
  const line = { borderColor: 'rgb(36 23 19 / .25)' }
  const save = () => { dispatch({ t: 'bottle-note', uid: b.uid, note, on }); setEdit(false); say(note.trim() || on ? 'ההערה נשמרה' : 'ההערה נמחקה') }
  const when = b.on ? new Date(b.on + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  if (!edit) return (
    <div className="mt-8" data-note>
      <div className="mb-2 text-sm font-semibold" style={{ color: accent }}>הערה אישית</div>
      {b.note || b.on ? (
        <button type="button" onClick={() => setEdit(true)} className="w-full rounded-2xl border px-4 py-3 text-start text-[15px]" style={line}>
          {b.note && <span className="block">{b.note}</span>}
          {b.on && <span className="mt-1 block text-sm opacity-75">לפתוח ב־{when}</span>}
          <span className="mt-1 block text-xs opacity-60">לחיצה לעריכה</span>
        </button>
      ) : (
        <button type="button" onClick={() => setEdit(true)} className="min-h-11 rounded-full border px-5 text-[15px]" style={line}>+ הערה או תאריך לפתיחה</button>
      )}
    </div>
  )
  return (
    <div className="mt-8 rounded-2xl border p-4" style={line} data-note>
      <div className="mb-2 text-sm font-semibold" style={{ color: accent }}>הערה אישית</div>
      <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={200} placeholder="למשל: מתנה מאבא, לפתוח כשהבת מסיימת צבא" aria-label="הערה לבקבוק"
        className="w-full resize-none rounded-xl border bg-white/50 px-3 py-2 text-base outline-none" style={line} />
      <label className="mt-3 flex flex-wrap items-center gap-2 text-[15px]">
        <span>תאריך לפתיחה (לא חובה)</span>
        <input type="date" value={on} onChange={e => setOn(e.target.value)} aria-label="תאריך לפתיחה" className="min-h-11 rounded-xl border bg-white/50 px-3 text-base" style={line} />
        {on && <button type="button" onClick={() => setOn('')} className="min-h-11 px-2 text-sm underline opacity-70">בלי תאריך</button>}
      </label>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={save} className="min-h-11 rounded-full px-5 text-[15px] font-semibold text-white" style={{ background: accent }}>שמירה</button>
        <button type="button" onClick={() => { setNote(b.note ?? ''); setOn(b.on ?? ''); setEdit(false) }} className="min-h-11 rounded-full border px-5 text-[15px]" style={line}>ביטול</button>
      </div>
    </div>
  )
}

/** Saved for an occasion: nobody opens it without asking. In a shared fridge everyone sees who saved it. */
function BottleHold({ b, accent }: { b: Bottle; accent: string }) {
  const { dispatch } = useCellar()
  const { say } = useUi()
  const [edit, setEdit] = useState(false)
  const [why, setWhy] = useState(b.hold?.why ?? '')
  const line = { borderColor: 'rgb(36 23 19 / .25)' }
  const save = () => { dispatch({ t: 'bottle-hold', uid: b.uid, hold: { why } }); setEdit(false); say('הבקבוק סומן כשמור') }
  const free = () => { dispatch({ t: 'bottle-hold', uid: b.uid, hold: null }); setWhy(''); setEdit(false); say('הבקבוק כבר לא שמור') }
  if (edit) return (
    <div className="mt-6 rounded-2xl border p-4" style={line} data-hold>
      <div className="mb-2 text-sm font-semibold" style={{ color: accent }}>בקבוק שמור</div>
      <p className="mb-2 text-sm opacity-75">מי שינסה לפתוח או להוציא אותו יקבל אזהרה. במקרר משותף כולם רואים שהוא שמור.</p>
      <input value={why} onChange={e => setWhy(e.target.value)} maxLength={80} placeholder="למה? למשל: ליום הנישואין" aria-label="למה הבקבוק שמור"
        className="min-h-11 w-full rounded-xl border bg-white/50 px-3 text-base outline-none" style={line} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={save} className="min-h-11 rounded-full px-5 text-[15px] font-semibold text-white" style={{ background: accent }}>{b.hold ? 'שמירה' : 'לשמור את הבקבוק'}</button>
        {b.hold && <button type="button" onClick={free} className="min-h-11 rounded-full border px-5 text-[15px]" style={line}>כבר לא שמור</button>}
        <button type="button" onClick={() => { setWhy(b.hold?.why ?? ''); setEdit(false) }} className="min-h-11 rounded-full border px-5 text-[15px]" style={line}>ביטול</button>
      </div>
    </div>
  )
  return b.hold ? (
    <button type="button" onClick={() => setEdit(true)} data-hold className="mt-6 flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-start" style={{ borderColor: accent, background: 'rgb(122 20 38 / .05)' }}>
      <Lock className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">שמור{b.hold.why ? `: ${b.hold.why}` : ''}</span>
        <span className="block text-sm opacity-70">{b.hold.by ? `${b.hold.by} סימן שלא פותחים בלי לשאול` : 'לא פותחים בלי לשאול'} · לחיצה לעריכה</span>
      </span>
    </button>
  ) : (
    <div className="mt-4" data-hold>
      <button type="button" onClick={() => setEdit(true)} className="min-h-11 rounded-full border px-5 text-[15px]" style={line}><span className="inline-flex items-center gap-2"><Lock />לשמור לאירוע</span></button>
    </div>
  )
}

/** Wines in the same style on the stores' shelves: a new choice, near the same price. */
function SimilarWines({ w, accent }: { w: Wine; accent: string }) {
  const { setPeek } = useUi()
  const list = useMemo(() => similar(w), [w])
  if (!list.length) return null
  return (
    <div id="similar" className="mt-10" data-similar>
      <div className="mb-1 text-sm font-semibold" style={{ color: accent }}>יינות דומים בחנויות</div>
      <p className="mb-3 text-sm opacity-70">באותו סגנון ובמחיר דומה, מיקבים אחרים</p>
      <ul className="grid gap-1.5">
        {list.map(x => (
          <li key={x.wine.id} className="flex items-center gap-2 rounded-2xl border p-1.5" style={{ borderColor: 'rgb(36 23 19 / .15)' }}>
            <button type="button" onClick={() => setPeek(x.wine)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-black/[0.03]">
              <BottleImage wine={x.wine} className="h-14 w-auto shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{x.wine.name}</span>
                <span className="block text-xs leading-snug opacity-70">{x.why.map((p, i) => <span key={i}>{i > 0 && ' · '}<span>{p}</span></span>)}</span>
              </span>
            </button>
            <a href={safeUrl(x.offer.url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl px-2 py-1 text-end hover:bg-black/[0.03]">
              <span className="num block text-sm font-semibold" style={{ color: accent }}>{ils(x.offer.price)}</span>
              <span className="block text-[11px] opacity-70">{x.offer.store} ↗</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The year on the label, in one line: only what is widely agreed. */
function VintageLine({ w, accent }: { w: Wine; accent: string }) {
  const v = vintageLine(w)
  if (!v) return null
  return (
    <div className="mt-6 rounded-2xl border px-4 py-3" style={{ borderColor: 'rgb(36 23 19 / .15)' }} data-vintage>
      <div className="text-sm font-semibold" style={{ color: accent }}>{v.title}</div>
      <p className="mt-1 text-[15px] leading-relaxed opacity-80">{v.text}</p>
    </div>
  )
}

/** The winery's other wines on the shelves. */
function SameWinery({ w, accent }: { w: Wine; accent: string }) {
  const { setPeek } = useUi()
  const list = useMemo(() => sameWinery(w), [w])
  if (!list.length) return null
  return (
    <div className="mt-10" data-winery>
      <div className="mb-1 text-sm font-semibold" style={{ color: accent }}>עוד מיקב {w.winery}</div>
      <p className="mb-3 text-sm opacity-70">על המדפים בחנויות עכשיו</p>
      <ul className="grid gap-1.5">
        {list.map(x => (
          <li key={x.wine.id} className="flex items-center gap-2 rounded-2xl border p-1.5" style={{ borderColor: 'rgb(36 23 19 / .15)' }}>
            <button type="button" onClick={() => setPeek(x.wine)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-black/[0.03]">
              <BottleImage wine={x.wine} className="h-14 w-auto shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{x.wine.name}</span>
                <span className="block text-xs leading-snug opacity-70">{TYPE_LABEL[x.wine.type]}{x.why[0] && <> · {x.why[0]}</>}</span>
              </span>
            </button>
            <a href={safeUrl(x.offer.url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl px-2 py-1 text-end hover:bg-black/[0.03]">
              <span className="num block text-sm font-semibold" style={{ color: accent }}>{ils(x.offer.price)}</span>
              <span className="block text-[11px] opacity-70">{x.offer.store} ↗</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Put a wine next to others: the compare sheet opens with it. */
function CompareButton({ w, className, style }: { w: Wine; className: string; style?: React.CSSProperties }) {
  const { compare, setCompare, setTool, select, setPeek } = useUi()
  const inIt = compare.some(x => x.id === w.id)
  return (
    <motion.button whileTap={{ scale: 0.96 }} type="button" className={className} style={style}
      onClick={() => { if (!inIt) setCompare([...compare.filter(x => x.id !== w.id), w].slice(-3)); select(null); setPeek(null); setTool('compare') }}>
      {inIt ? `בהשוואה (${compare.length})` : 'להשוואה'}
    </motion.button>
  )
}

/** A bottle of the cellar (b), or any wine to read about before buying (no b). */
function Story({ b, w, onClose }: { b?: Bottle; w: Wine; onClose: () => void }) {
  const { select, setRating, say, flash, burstAtBottle } = useUi()
  const takeOut = useTakeOut()
  const { s, dispatch, temps } = useCellar()
  const model = s.model
  const scroller = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = useRef<LiveBottle | null>(null)
  const [ready, setReady] = useState(false)
  const [sure, setSure] = useState(false)
  // a saved bottle: one more tap to say "yes, open it anyway"
  const [holdAsk, setHoldAsk] = useState<null | 'rate' | 'out'>(null)
  const vp = useViewport()
  const mobile = vp.w < 1024
  const accent = ACCENT[w.type]

  // reveal from where the bottle sits in the cooler
  const [origin, setOrigin] = useState('50% 50%')
  useLayoutEffect(() => {
    const el = (b && document.querySelector(`[data-bottle="${b.uid}"]`)) ?? document.querySelector('[data-story-origin]')
    if (el) { const r = el.getBoundingClientRect(); setOrigin(`${r.left + r.width / 2}px ${r.top + r.height / 2}px`) }
  }, [b])

  const { scrollYProgress } = useScroll({ container: scroller })
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 26, restDelta: 0.0005 })

  useEffect(() => {
    let on = true
    if (!canvas.current || w.cutout) return
    createLiveBottle(canvas.current, w).then(l => {
      if (!on) { l.dispose(); return }
      live.current = l
      l.setRotation(-0.25)
      setReady(true)
    }).catch(() => null)
    return () => { on = false; live.current?.dispose(); live.current = null }
  }, [w])
  const photoTurn = useTransform(p, [0, 1], [-8, 352])
  const photoRot = useTransform(photoTurn, v => Math.sin((v * Math.PI) / 180) * 16)
  useMotionValueEvent(p, 'change', v => { live.current?.setRotation(-0.25 + v * Math.PI * 2); live.current?.setTilt(Math.sin(v * Math.PI * 2) * 0.05) })

  // phones: the bottle steps aside to the empty margin and stays solid, like on desktop
  const bottleW = vp.h * 0.68 * 0.38
  const parkS = 0.5
  const park = mobile ? Math.round(bottleW * parkS + 18) : 0
  const shift = -(vp.w / 2 - (bottleW * parkS) / 2 - 8)
  const nameLines = lines(w.name)
  const longest = Math.max(...nameLines.map(l => l.length))
  const titlePx = Math.max(46, Math.min(230, (vp.w * 0.94) / (longest * 0.56)))
  // on a standing screen the name sits on top and the bottle stands under it, only its neck
  // touching the last line, so the name is never hidden behind the glass
  const portrait = mobile || vp.h > vp.w
  const bottleH = vp.h * (mobile ? 0.68 : 0.86)
  const top0 = 84 + nameLines.length * titlePx * 0.9 - vp.h * 0.035, bot0 = vp.h - 92
  const s0 = portrait ? Math.min(1, (bot0 - top0) / bottleH) : 1
  const y0 = !portrait || s0 < 0.55 ? 0 : s0 === 1 ? Math.max(0, top0 - (vp.h - bottleH) / 2) : (top0 + bot0) / 2 - vp.h / 2
  const first = s0 >= 0.55 ? s0 : 1
  const x = useTransform(p, [0, 0.16, 0.3, 0.5, 0.72, 1], mobile ? [0, 0, shift, shift, shift, shift] : [0, 0, 0, -0.25 * vp.w, -0.25 * vp.w, 0.25 * vp.w])
  const y = useTransform(p, [0, 0.16, 0.3], [y0, y0, 0])
  const scale = useTransform(p, [0, 0.16, 0.3, 0.6, 1], mobile ? [first, first, parkS, parkS, parkS] : [first, first * 0.94, 0.9, 0.86, 0.82])
  const bar = useTransform(p, [0, 1], [0, 1])
  const word2Px = Math.max(80, Math.min(300, vp.w * 0.24))

  const st = STATUS[status(w)]
  const zi = bestZone(model, w, temps)
  const here = b?.slot ? model.shelves[b.slot.shelf]?.zone ?? null : null
  const mine = s.journal.filter(t => t.wineId === w.id)
  const aromas = w.notes.split(/[,.]/).map(t => t.trim()).filter(t => t && t.length < 28).slice(0, 4)

  const relocate = () => {
    if (!b) return
    const taken = new Set(occupancy(s.bottles).keys())
    if (b.slot) taken.delete(key(b.slot))
    const to = freeSlot(model, taken, zi)
    if (!to) { say('אין מקום פנוי באזור המומלץ'); return }
    dispatch({ t: 'move', uid: b.uid, to })
    select(null)
    setTimeout(() => { burstAtBottle(b.uid); flash(b.uid) }, 700)
    say(`הועבר ל${model.zones[zi].name}, מדף ${to.shelf + 1}`)
  }

  const specs: [string, string][] = [
    ['אלכוהול', `${w.abv}%`], ['בציר', String(w.vintage)], ['בשיאו', `${w.peakFrom}–${w.peakTo}`],
    ['הגשה', `${w.serveTemp}°C`], ['דקנטציה', w.decant ? `${w.decant} דק׳` : 'ללא'], ['מחיר', w.price ? ils(w.price) : '—'],
  ]

  return (
    <motion.div
      className={`fixed inset-0 ${b ? 'z-[66]' : 'z-[80]'}`}
      initial={{ clipPath: `circle(0% at ${origin})` }}
      animate={{ clipPath: `circle(150% at ${origin})` }}
      exit={{ clipPath: `circle(0% at ${origin})`, transition: { duration: 0.55, ease: [0.6, 0, 0.4, 1] } }}
      transition={{ duration: 0.85, ease: [0.7, 0, 0.2, 1] }}
      style={{ backgroundColor: '#efe7da', backgroundImage: 'radial-gradient(rgb(36 23 19 / .045) 1px, transparent 1px), radial-gradient(120% 80% at 50% 0%, rgb(255 255 255 / .55), transparent 60%)', backgroundSize: '3px 3px, 100% 100%', color: INK }}
      role="dialog" aria-modal="true" aria-label={w.name}
    >
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-30 grid h-16 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 backdrop-blur-md sm:px-8" style={{ background: 'rgb(239 231 218 / .96)' }}>
        <div className="min-w-0 truncate text-sm"><span className="font-semibold tracking-wide" style={{ color: accent }}>{w.winery}</span><span className="hidden opacity-60 sm:inline"> · {w.region}</span></div>
        <div className="font-display text-xl" style={{ color: accent }}>המרתף</div>
        <button type="button" onClick={onClose} aria-label="סגירה" className="flex h-11 w-11 items-center justify-center justify-self-end rounded-full border border-[#241713]/15 bg-white/40 text-lg transition-colors hover:bg-white/70">✕</button>
        <motion.div className="absolute inset-x-0 bottom-0 h-[2px] origin-left rtl:origin-right" style={{ scaleX: bar, background: accent }} />
      </div>

      <div ref={scroller} data-story-scroll className="h-full overflow-y-auto overscroll-contain">
        {/* sticky stage with the live 3D bottle */}
        <div className="pointer-events-none sticky top-0 z-10 flex h-svh items-center justify-center">
          <motion.div style={{ x, y, scale }} className="relative">
            {w.cutout ? (
              <div className="flex items-end justify-center [perspective:900px]" style={{ height: mobile ? '68svh' : '82svh', width: mobile ? 'calc(68svh * .38)' : 'calc(86svh * .38)' }}>
                <motion.img src={w.cutout} alt="" style={{ rotateY: photoRot }} className="max-h-full max-w-full object-contain drop-shadow-[0_30px_30px_rgb(40_20_10/.35)]" />
              </div>
            ) : (
              <canvas ref={canvas} className="block" style={{ height: mobile ? '68svh' : '86svh', width: mobile ? 'calc(68svh * .38)' : 'calc(86svh * .38)' }} />
            )}
            <AnimatePresence>
              {!ready && !w.cutout && (
                <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0 flex items-center justify-center">
                  <BottleImage wine={w} className="h-[84%]" />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        <div className="relative z-0 -mt-[100svh]">
          {/* 1 · the name, huge, behind the bottle */}
          <section className={`relative flex min-h-svh flex-col items-center px-4 pb-10 text-center ${portrait ? 'justify-start pt-[84px]' : 'justify-center pt-16'}`}>
            <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, type: 'spring', stiffness: 80, damping: 18 }}>
              {nameLines.map((l, i) => (
                <div key={i} className="font-display font-black leading-[0.9] tracking-tight" style={{ fontSize: titlePx, color: accent }}>{l}</div>
              ))}
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2 text-sm">
              <span className="num tracking-wide">{[TYPE_LABEL[w.type], w.varietal, String(w.vintage), SIZE_SHORT[sizeOf(w)], isKosher(w) ? KASHRUT_LABEL[kashrutOf(w)!] : ''].filter(Boolean).join(' · ')}</span>
              <span className="flex items-center gap-2 opacity-60">גללו לסיפור של היין <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↓</motion.span></span>
            </motion.div>
          </section>

          {/* 2 · spec sheet around the bottle */}
          <section style={{ paddingLeft: park || undefined }} className="relative grid min-h-svh items-center gap-8 px-5 py-24 lg:grid-cols-[minmax(0,1fr)_30vw_minmax(0,1fr)] lg:px-[5vw]">
            <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }}>
              <div className="mb-3 text-sm font-semibold tracking-wide" style={{ color: accent }}>{w.winery}</div>
              <h2 className="font-display text-[clamp(30px,3.4vw,46px)] font-bold leading-[1.1] [text-wrap:balance]">{w.name.split(' ').map((x, i) => <span key={i} className="whitespace-nowrap">{i ? ' ' : ''}{x}</span>)}</h2>
              <p className="mt-5 max-w-[34ch] font-display text-[clamp(19px,1.6vw,23px)] leading-relaxed">{w.notes}</p>
              <dl className="mt-6 grid max-w-[34ch] grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                <div><dt className="opacity-60">זן</dt><dd>{w.varietal}</dd></div>
                <div><dt className="opacity-60">אזור</dt><dd>{w.region}, {w.country}</dd></div>
                {b && <><div>
                  <dt><label htmlFor="ws-kosher" className="opacity-60">כשרות</label></dt>
                  <dd><select id="ws-kosher" value={kashrutOf(w) ?? ''} onChange={e => { const v = e.target.value as Kashrut | ''; dispatch({ t: 'meta', id: w.id, meta: { kashrut: v || undefined } }); say(v ? `${w.name}: ${KASHRUT_LABEL[v]}` : 'הכשרות לא מוגדרת') }}
                    className="pointer-events-auto mt-0.5 min-h-10 w-full rounded-lg border bg-white/50 px-2 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .25)' }}>
                    <option value="">לא מוגדר</option>
                    {KASHRUT_ORDER.map(k => <option key={k} value={k}>{KASHRUT_LABEL[k]}</option>)}
                  </select></dd>
                </div>
                <div>
                  <dt><label htmlFor="ws-size" className="opacity-60">גודל בקבוק</label></dt>
                  <dd><select id="ws-size" value={sizeOf(w)} onChange={e => { const v = Number(e.target.value) as BottleSize; dispatch({ t: 'meta', id: w.id, meta: { size: v } }); say(`${w.name}: ${SIZE_LABEL[v]}`) }}
                    className="pointer-events-auto mt-0.5 min-h-10 w-full rounded-lg border bg-white/50 px-2 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .25)' }}>
                    {SIZES.map(z => <option key={z} value={z}>{SIZE_LABEL[z]}</option>)}
                  </select></dd>
                </div></>}
                {!b && isKosher(w) && <div><dt className="opacity-60">כשרות</dt><dd>{KASHRUT_LABEL[kashrutOf(w)!]}</dd></div>}
                {!b && sizeOf(w) !== 750 && <div><dt className="opacity-60">גודל בקבוק</dt><dd>{SIZE_LABEL[sizeOf(w)]}</dd></div>}
              </dl>
            </motion.div>
            <div className="hidden lg:block" />
            <div className="w-full max-w-md justify-self-center lg:justify-self-stretch">
            <motion.dl
              initial="h" whileInView="v" viewport={{ once: true, amount: 0.4 }} variants={{ v: { transition: { staggerChildren: 0.07 } } }}
              className="grid w-full grid-cols-2 border-t border-r" style={{ borderColor: 'rgb(36 23 19 / .25)' }}
            >
              {specs.map(([k, v]) => (
                <motion.div key={k} variants={{ h: { opacity: 0, y: 16 }, v: { opacity: 1, y: 0 } }} className="min-w-0 border-b border-l p-4 [container-type:inline-size]" style={{ borderColor: 'rgb(36 23 19 / .25)' }}>
                  <dt className="text-xs opacity-60">{k}</dt>
                  <dd className="num mt-1.5 overflow-hidden font-display font-bold leading-none whitespace-nowrap" style={{ fontSize: `min(40px, ${Math.round(94 / Math.max(3.2, v.length * 0.6))}cqw)` }}>
                    {/[א-ת]/.test(v) ? v : <bdi dir="ltr">{v}</bdi>}
                  </dd>
                </motion.div>
              ))}
            </motion.dl>
            {w.market && (
              <p className="mt-3 text-[13px] leading-relaxed opacity-75">
                {w.market.estimate ? 'מחיר שוק משוער' : 'מחיר מדף'} לפי אלכס · {safeUrl(w.market.url) ? <a href={safeUrl(w.market.url)} target="_blank" rel="noreferrer" className="underline underline-offset-2">{w.market.store}</a> : w.market.store} · <span className="num">{w.market.at.split('-').reverse().join('/')}</span>
                {w.market.newVintage ? <> · על המדפים עכשיו בציר <span className="num">{w.market.newVintage}</span>{w.market.newPrice ? <> ב־<span className="num">{ils(w.market.newPrice)}</span></> : null}</> : null}
              </p>
            )}
            </div>
          </section>

          {/* 3 · mouthfeel: structure, aromas, pairings */}
          <section style={{ paddingLeft: park || undefined }} className="relative min-h-svh px-5 py-24 lg:px-[5vw]">
            <div aria-hidden className="pointer-events-none select-none text-center font-display font-black leading-none tracking-tight opacity-90" style={{ fontSize: word2Px, color: accent }}>בפה</div>
            <div className="grid gap-10 lg:grid-cols-2">
              <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} className="relative z-20 max-w-xl">
                <h3 className="mb-5 text-sm font-semibold tracking-wide" style={{ color: accent }}>מבנה</h3>
                <div className="grid gap-3.5">
                  <Scale label="גוף" value={w.body} color={accent} />
                  <Scale label="טאנינים" value={w.tannin} color={accent} />
                  <Scale label="חמיצות" value={w.acidity} color={accent} />
                  <Scale label="מתיקות" value={w.sweetness} color={accent} />
                  <Scale label="עץ" value={w.oak} color={accent} />
                </div>
                {aromas.length > 0 && (
                  <>
                    <h3 className="mt-9 mb-3 text-sm font-semibold tracking-wide" style={{ color: accent }}>באף ובחך</h3>
                    <ul className="flex flex-wrap gap-2">{aromas.map(a => <li key={a} className="rounded-full border px-3.5 py-1.5 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .2)' }}>{a}</li>)}</ul>
                  </>
                )}
                <h3 className="mt-9 mb-3 text-sm font-semibold tracking-wide" style={{ color: accent }}>מתאים במיוחד ל</h3>
                <ul className="flex flex-wrap gap-2">{w.pairings.map(pp => <li key={pp} className="rounded-full px-3.5 py-1.5 text-[15px] text-white" style={{ background: accent }}>{MEALS.find(m => m.id === pp)?.label ?? 'אפריטיף'}</li>)}</ul>
              </motion.div>
            </div>
          </section>

          {/* 4 · in your cellar, or not yet */}
          {b ? (
          <section style={{ paddingLeft: park || undefined }} className="relative min-h-svh px-5 py-24 lg:px-[5vw]">
            <div className="grid gap-10 lg:grid-cols-2">
              <div className="hidden lg:block" />
              <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} className="relative z-20">
                <h2 className="font-display text-[clamp(34px,4vw,56px)] font-bold leading-[1.05]">במרתף שלך</h2>
                <p className="num mt-3 text-lg">
                  {b.slot ? <>מדף {b.slot.shelf + 1} · תא {b.slot.idx + 1} · {model.zones[here!]?.name} ({temps[here!]}°C)</> : 'ממתין במגש, עדיין בלי מקום במקרר'}
                </p>

                <div className="mt-8">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold" style={{ color: accent }}>חלון שתייה</span>
                    <span className="text-sm font-semibold" style={{ color: st.color === '#d4af37' ? '#8a6a12' : st.color }}>{st.label}</span>
                  </div>
                  <TimelineLight w={w} accent={accent} />
                </div>
                <VintageLine w={w} accent={accent} />

                {here !== null && here !== zi && (
                  <p className="mt-6 rounded-2xl border px-4 py-3 text-[15px]" style={{ borderColor: 'rgb(122 20 38 / .3)', background: 'rgb(122 20 38 / .06)' }}>
                    אלכס ממליץ על {model.zones[zi].name} ({temps[zi]}°C) ולא על {model.zones[here].name}.
                  </p>
                )}

                <BottleNote key={b.uid} b={b} accent={accent} />
                <BottleHold key={'h' + b.uid} b={b} accent={accent} />
                <Tonight w={w} temp={temps[here ?? zi] ?? 14} accent={accent} />

                {mine.length > 0 && (
                  <div className="mt-8">
                    <div className="mb-2 text-sm font-semibold" style={{ color: accent }}>הטעימות שלך מהיין הזה</div>
                    <ul className="divide-y" style={{ borderColor: 'rgb(36 23 19 / .15)' }}>
                      {mine.map(t => (
                        <li key={t.id} className="flex items-baseline justify-between gap-4 py-2.5">
                          <span className="min-w-0 text-[15px]">{t.notes || t.pairing}</span>
                          <span className="num shrink-0 font-display text-2xl font-bold" style={{ color: accent }}>{t.score}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-9 flex flex-wrap gap-2">
                  <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={() => { if (b.hold && holdAsk !== 'rate') { setHoldAsk('rate'); return } setRating(b.uid) }} className="min-h-12 rounded-full px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/.5)]" style={{ background: accent }}>פתחנו את הבקבוק · דירוג</motion.button>
                  {here !== zi && <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={relocate} className="min-h-12 rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }}>להעביר לאזור המומלץ</motion.button>}
                  <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={() => { if (b.hold && holdAsk !== 'out') { setHoldAsk('out'); return } if (!sure) { setSure(true); return } takeOut([b.uid], `${w.name} הוסר מהמקרר`); select(null) }} className="min-h-12 rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }}>{sure ? 'בטוח? הסרה' : 'הסרה מהמקרר'}</motion.button>
                  <WishButton wine={w} light className="min-h-12 px-6 text-[15px]" />
                  {w.decant > 0 && <DecantButton wine={w} className="min-h-12 rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }} />}
                  <CompareButton w={w} className="min-h-12 rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }} />
                </div>
                {b.hold && holdAsk && (
                  <div role="alert" className="mt-4 rounded-2xl border px-4 py-3 text-[15px]" style={{ borderColor: accent, background: 'rgb(122 20 38 / .06)' }}>
                    <p><strong>הבקבוק הזה שמור{b.hold.why ? ` ל${b.hold.why.replace(/^ל/, '')}` : ''}.</strong> {b.hold.by ? `${b.hold.by} ביקש לא לפתוח בלי לשאול.` : 'סימנת שלא פותחים אותו בלי לשאול.'}</p>
                    <p className="mt-1 opacity-75">{holdAsk === 'rate' ? 'לפתוח בכל זאת? לחיצה נוספת על ״פתחנו את הבקבוק״.' : 'להוציא בכל זאת? לחיצה נוספת על ״הסרה מהמקרר״.'}</p>
                  </div>
                )}
                {s.fridges.length > 1 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[15px]">
                    <span className="opacity-70">להעביר למקרר אחר:</span>
                    {s.fridges.filter(f => f.id !== s.active).map(f => (
                      <motion.button key={f.id} whileTap={{ scale: 0.96 }} type="button" onClick={() => { dispatch({ t: 'to-fridge', uid: b.uid, fridgeId: f.id }); select(null); say(`${w.name} הועבר ל${f.name}`) }}
                        className="min-h-10 rounded-full border px-4" style={{ borderColor: 'rgb(36 23 19 / .3)' }}>{f.name}</motion.button>
                    ))}
                  </div>
                )}
                <SimilarWines w={w} accent={accent} />
                <SameWinery w={w} accent={accent} />
              </motion.div>
            </div>
          </section>
          ) : (
          <section style={{ paddingLeft: park || undefined }} className="relative min-h-[80svh] px-5 py-24 lg:px-[5vw]">
            <div className="grid gap-10 lg:grid-cols-2">
              <div className="hidden lg:block" />
              <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} className="relative z-20">
                <h2 className="font-display text-[clamp(34px,4vw,56px)] font-bold leading-[1.05]">עוד לא במרתף שלך</h2>
                <p className="mt-3 text-lg">{w.market && !w.market.estimate ? <>על המדף ב{safeUrl(w.market.url) ? <a href={safeUrl(w.market.url)} target="_blank" rel="noreferrer" className="underline underline-offset-2">{w.market.store}</a> : w.market.store}, <span className="num">{ils(w.market.price)}</span>.</> : w.price ? <>בערך <span className="num">{ils(w.price)}</span>.</> : null}</p>
                <div className="mt-8">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold" style={{ color: accent }}>חלון שתייה משוער, לבציר {w.vintage}</span>
                    <span className="text-sm font-semibold" style={{ color: st.color === '#d4af37' ? '#8a6a12' : st.color }}>{st.label}</span>
                  </div>
                  <TimelineLight w={w} accent={accent} />
                </div>
                <VintageLine w={w} accent={accent} />
                <div className="mt-9 flex flex-wrap gap-2">
                  <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={onClose} className="min-h-12 rounded-full px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/.5)]" style={{ background: accent }}>חזרה</motion.button>
                  {safeUrl(w.market?.url) && <a href={safeUrl(w.market?.url)} target="_blank" rel="noreferrer" className="flex min-h-12 items-center rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }}>לחנות ↗</a>}
                  <WishButton wine={w} light className="min-h-12 px-6 text-[15px]" />
                  <CompareButton w={w} className="min-h-12 rounded-full border px-6 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }} />
                </div>
                <SimilarWines w={w} accent={accent} />
                <SameWinery w={w} accent={accent} />
                <p className="mt-4 text-xs opacity-60">המחיר מאתר החנות, לתאריך שנבדק, ואינו הצעה למכירה · {ALCOHOL_WARNING}</p>
              </motion.div>
            </div>
          </section>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function TimelineLight({ w, accent }: { w: Wine; accent: string }) {
  const start = Math.min(w.vintage, YEAR - 1), end = Math.max(w.drinkTo + 1, YEAR + 1)
  const pos = (y: number) => ((y - start) / (end - start)) * 100
  return (
    <div dir="ltr">
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-4 h-1.5 rounded-full" style={{ background: 'rgb(36 23 19 / .1)' }} />
        <motion.div className="absolute top-3 h-3.5 rounded-full" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 70, damping: 18 }}
          style={{ left: `${pos(w.peakFrom)}%`, width: `${pos(w.peakTo) - pos(w.peakFrom)}%`, background: accent, originX: 0 }} />
        <div className="absolute top-4 h-1.5 rounded-full" style={{ left: `${pos(w.drinkFrom)}%`, width: `${pos(w.peakFrom) - pos(w.drinkFrom)}%`, background: 'rgb(36 23 19 / .25)' }} />
        <div className="absolute top-4 h-1.5 rounded-full" style={{ left: `${pos(w.peakTo)}%`, width: `${pos(w.drinkTo) - pos(w.peakTo)}%`, background: 'rgb(36 23 19 / .25)' }} />
        <div className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos(YEAR)}%` }}>
          <span className="h-[30px] w-[2px]" style={{ background: INK }} />
        </div>
      </div>
      <div className="num flex justify-between text-sm opacity-70"><span>{start}</span><span>{end}</span></div>
      {/* own line, right-to-left, with the year range isolated so it never reads backwards */}
      <div dir="rtl" className="num mt-2 text-sm font-semibold" style={{ color: accent }}>שיא <bdi dir="ltr">{w.peakFrom}–{w.peakTo}</bdi> · היום {YEAR}</div>
    </div>
  )
}

/** Opens the bottle's story; also hosts the rating sheet. */
export function WineStory() {
  const { selected, select, rating, setRating, say, peek, setPeek } = useUi()
  const { s, wine, dispatch } = useCellar()
  const b = s.bottles.find(x => x.uid === selected)
  const w = b && wine(b.wineId)
  const rb = s.bottles.find(x => x.uid === rating)
  const rw = rb && wine(rb.wineId)
  const [left, setLeft] = useState<Seal | null>(null)
  const [hue, setHue] = useState<number | null>(null)
  useEffect(() => { if (rating) setLeft(null) }, [rating])

  useEffect(() => {
    if (!selected && !peek) return
    // first in line (capture), so a sheet under the page stays open
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !rating) { e.preventDefault(); if (peek) setPeek(null); else select(null) } }
    window.addEventListener('keydown', k, true)
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k, true); document.body.style.overflow = o }
  }, [selected, select, rating, peek, setPeek])

  return (
    <>
      <AnimatePresence>{b && w && <Story key={b.uid} b={b} w={w} onClose={() => select(null)} />}</AnimatePresence>
      <AnimatePresence>{peek && <Story key={'peek-' + peek.id} w={peek} onClose={() => setPeek(null)} />}</AnimatePresence>
      <Sheet open={!!rw} onClose={() => { setRating(null); setHue(null) }} label="כרטיס טעימה" wide>
        {rb && rw && (
          <div className="p-5 sm:p-7">
            <h2 className="mb-1 font-display text-3xl">כרטיס טעימה</h2>
            <p className="mb-5 text-mist">{rw.name} {rw.vintage}</p>
            <Suspense fallback={<div className="mb-5 h-[230px] rounded-2xl border border-white/10 bg-[#0d0b0e] sm:h-[270px]" />}><Pour wine={rw} hue={hue ?? undefined} /></Suspense>
            <HuePick wine={rw} hue={hue} setHue={setHue} />
            <fieldset className="mb-6">
              <legend className="mb-2 text-sm text-mist">נשאר יין בבקבוק?</legend>
              <div className="flex flex-wrap gap-2">
                {([[null, 'לא, סיימנו'], ...SEALS.map(([k, l]) => [k, k === 'cork' ? 'נשאר, סגרנו בפקק' : l])] as [Seal | null, string][]).map(([k, l]) => (
                  <button key={l} type="button" aria-pressed={left === k} onClick={() => setLeft(k)}
                    className={`min-h-11 rounded-full border px-4 text-sm ${left === k ? 'border-gold bg-gold/15 text-gold-2' : 'border-white/15 text-alabaster/85'}`}>{l}</button>
                ))}
              </div>
              {left && <p className="mt-2 text-sm text-gold-2">טוב עוד {keepDays(rw, left)} ימים במקרר של המטבח. אלכס יזכיר לפני שיתקלקל.</p>}
            </fieldset>
            <TastingForm wine={rw} submitLabel="שמירה והוצאה מהמקרר" onSave={t => {
              dispatch({ t: 'taste', tasting: hue === null ? t : { ...t, hue: Math.round(hue * 100) / 100 }, openUid: rb.uid })
              setHue(null)
              if (left) dispatch({ t: 'open-add', o: openBottle(rw, left) })
              setRating(null); select(null)
              // the last bottle of a wine loved: Alex offers it again on the shopping list
              const last = !s.fridges.some(f => f.bottles.some(x => x.uid !== rb.uid && x.wineId === rb.wineId))
              say(last && t.score >= 88 ? `נשמר ביומן · ${t.score} נק׳. זה היה הבקבוק האחרון: אלכס מציע אותו ברשימת הקניות` : `נשמר ביומן הטעימות · ${t.score} נק׳`)
            }} />
          </div>
        )}
      </Sheet>
    </>
  )
}

/** What colour is it? A strip of the style's colours, young to old; the glass above takes the one picked. */
function HuePick({ wine, hue, setHue }: { wine: Wine; hue: number | null; setHue: (h: number) => void }) {
  const { words } = hueScale(wine.type)
  const h = hue ?? guessHue(wine)
  const word = words[h < 0.3 ? 0 : h > 0.7 ? 2 : 1]
  const strip = `linear-gradient(to left, ${[0, 0.25, 0.5, 0.75, 1].map(x => swatch(wine.type, x)).join(', ')})`
  return (
    <div className="mb-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor="hue" className="text-sm text-mist">איזה צבע יש ליין?</label>
        <span className="flex items-center gap-2 text-sm text-alabaster"><span aria-hidden className="inline-block size-3.5 rounded-full border border-white/20" style={{ background: swatch(wine.type, h) }} />{hue === null ? 'לא נבחר' : word}</span>
      </div>
      <input id="hue" type="range" min={0} max={100} value={Math.round(h * 100)} onChange={e => setHue(+e.target.value / 100)}
        aria-valuetext={hue === null ? 'לא נבחר' : word}
        className="hue h-11 w-full cursor-pointer appearance-none rounded-full bg-transparent" style={{ ['--strip' as string]: strip }} />
      <div className="mt-1 flex justify-between text-xs text-mist"><span>{words[0]}</span><span>{words[2]}</span></div>
    </div>
  )
}
