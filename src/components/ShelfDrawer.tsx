import { Lock } from './Bits'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useState } from 'react'
import type { Bottle, CoolerModel } from '../lib/types'
import { STATUS, status } from '../lib/logic'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { textures } from '../lib/textures'
import { BottleImage } from './BottleImage'
import { tempColor } from './CoolerTwin'

export interface Rect { x: number; y: number; w: number; h: number }
const alpha = (rgb: string, a: number) => rgb.replace(')', ` / ${a})`)

/**
 * A shelf pulled out of the fridge like a real wine-fridge drawer: it leaves
 * its place in the cabinet, slides out toward you on its rails and grows
 * until each bottle and its label can be read. Close it and it slides back in.
 */
export function ShelfDrawer({ model, shelf, area, rectOf, onClose, onNav }: {
  model: CoolerModel; shelf: number | null; area: { w: number; h: number }
  rectOf: (i: number) => Rect | null
  onClose: () => void; onNav: (i: number) => void
}) {
  useEffect(() => {
    if (shelf === null) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowUp' && shelf > 0) onNav(shelf - 1)
      if (e.key === 'ArrowDown' && shelf < model.shelves.length - 1) onNav(shelf + 1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [shelf, model.shelves.length, onClose, onNav])

  return (
    <AnimatePresence>
      {shelf !== null && (
        <motion.div key="scrim" className="absolute inset-0 z-40 rounded-[28px] bg-[radial-gradient(80%_70%_at_50%_55%,rgb(0_0_0/.35),rgb(0_0_0/.8))]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45, delay: 0.1 } }} onClick={onClose} />
      )}
      {shelf !== null && <Tray key={`${model.id}-${shelf}`} model={model} index={shelf} area={area} from={rectOf(shelf)} onClose={onClose} onNav={onNav} />}
    </AnimatePresence>
  )
}

function Tray({ model, index, area, from, onClose, onNav }: {
  model: CoolerModel; index: number; area: { w: number; h: number }; from: Rect | null
  onClose: () => void; onNav: (i: number) => void
}) {
  const { s, wine, temps } = useCellar()
  const { select, openScanner, highlight, ripe } = useUi()
  const sh = model.shelves[index]
  const zone = model.zones[sh.zone]
  const temp = temps[sh.zone] ?? zone.temp
  const c = tempColor(temp)
  const tx = textures()
  const mat = sh.material === 'steel' ? tx.steel : sh.material === 'beech' ? tx.beech : tx.oak
  const bySlot = new Map<number, Bottle>()
  s.bottles.forEach(b => b.slot?.shelf === index && bySlot.set(b.slot.idx, b))
  const count = bySlot.size

  // the drawer's size once fully out
  const W = Math.min(area.w * 0.97, 1000)
  const H = Math.min(area.h * 0.8, Math.max(W * 0.58, 330, area.h * 0.62))
  const left = (area.w - W) / 2
  const top = Math.max(8, (area.h - H) / 2 + 10)
  const minSlot = 78
  const scroll = W / sh.slots < minSlot

  // start exactly over the shelf in the cabinet (scaled from the drawer's front edge), then slide out
  const k = from ? Math.max(0.12, from.w / W) : 0.4
  const start = from
    ? { x: from.x + from.w / 2 - (left + W / 2), y: from.y + from.h - (top + H) + 6, scale: k }
    : { x: 0, y: -area.h * 0.2, scale: k }
  const [mounted, setMounted] = useState(false)
  useLayoutEffect(() => setMounted(true), [])

  return (
    <motion.div
      className="absolute z-50 [perspective:1400px]"
      style={{ left, top, width: W, height: H, transformOrigin: '50% 100%' }}
      initial={{ ...start, opacity: 0.4, rotateX: 0 }}
      animate={{ x: 0, y: 0, scale: 1, opacity: 1, rotateX: [10, 14, 0], transition: { duration: 1.15, ease: [0.5, 0, 0.15, 1], rotateX: { duration: 1.15, times: [0, 0.45, 1] }, opacity: { duration: 0.25 } } }}
      exit={{ ...start, opacity: 0, rotateX: 10, transition: { duration: 0.7, ease: [0.5, 0, 0.75, 0.6], opacity: { duration: 0.2, delay: 0.5 } } }}
      onClick={e => e.stopPropagation()}
      role="dialog" aria-label={`מדף ${index + 1}`}
    >
      <div className="relative flex h-full flex-col">
        {/* label strip above the drawer */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: mounted ? 1 : 0, y: 0, transition: { delay: 0.35 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}
          className="mb-2 flex items-center gap-2 px-1">
          <button type="button" onClick={onClose} className="min-h-10 shrink-0 rounded-full border border-white/15 bg-obsidian/80 px-4 text-sm backdrop-blur hover:border-gold/60">החזרה למקרר</button>
          <div className="mx-auto min-w-0 truncate rounded-full border border-white/10 bg-obsidian/80 px-4 py-2 text-center text-sm backdrop-blur">
            <span className="font-display text-lg">מדף {index + 1}</span>
            <span className="text-mist"><span className="max-sm:hidden"> · {zone.name}</span> · </span>
            <span className="num" style={{ color: c }}>{temp}°</span>
            <span className="num text-mist"> · {count}/{sh.slots}</span>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" aria-label="המדף שמעל" disabled={index === 0} onClick={() => onNav(index - 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-obsidian/80 disabled:opacity-30 hover:border-gold/60">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 15 6-6 6 6" /></svg>
            </button>
            <button type="button" aria-label="המדף שמתחת" disabled={index === model.shelves.length - 1} onClick={() => onNav(index + 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-obsidian/80 disabled:opacity-30 hover:border-gold/60">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </div>
        </motion.div>

        {/* the drawer */}
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-t-[10px] rounded-b-[6px] shadow-[0_50px_90px_-20px_rgb(0_0_0/.95),0_0_0_1px_rgb(255_255_255/.06)]"
          style={{ backgroundImage: `url(${tx.back})`, backgroundSize: 'cover' }}>
          {/* LED light falling on the back wall */}
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(80% 55% at 50% 0%, ${alpha(c, 0.32)}, transparent 70%), linear-gradient(rgb(0 0 0 / .1), rgb(0 0 0 / .55))` }} />
          <span aria-hidden className="pointer-events-none absolute inset-x-[8%] top-[6px] h-[3px] rounded-full bg-white" style={{ boxShadow: `0 0 4px 1px ${c}, 0 0 18px 5px ${alpha(c, 0.7)}` }} />

          {/* floor of the drawer: wood seen from above, narrowing toward the back */}
          <div aria-hidden className="absolute inset-x-0 bottom-[12%] h-[11%]"
            style={{ backgroundImage: `linear-gradient(rgb(0 0 0 / .65), rgb(0 0 0 / .1) 70%), url(${mat})`, backgroundSize: 'cover', clipPath: 'polygon(4% 0, 96% 0, 100% 100%, 0 100%)' }} />
          {/* telescopic rails on both sides */}
          <span aria-hidden className="absolute bottom-[12%] left-0 h-[11%] w-[4%] bg-gradient-to-r from-[#9b9893] via-[#e4e1dc] to-[#5d5a57] opacity-80" style={{ clipPath: 'polygon(100% 0, 100% 0, 100% 100%, 0 100%, 0 96%)' }} />
          <span aria-hidden className="absolute right-0 bottom-[12%] h-[11%] w-[4%] bg-gradient-to-l from-[#9b9893] via-[#e4e1dc] to-[#5d5a57] opacity-80" style={{ clipPath: 'polygon(0 0, 0 0, 100% 96%, 100% 100%, 0 100%)' }} />

          {/* front of the drawer: a wooden face across the whole width */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[12%] min-h-11 shadow-[0_-6px_14px_rgb(0_0_0/.6)]"
            style={{ backgroundImage: `linear-gradient(rgb(255 255 255 / .22) 0 1px, transparent 1px 55%, rgb(0 0 0 / .4)), url(${mat})`, backgroundSize: 'cover' }} />

          {/* each slot: the bottle standing in the drawer, and its brass tag on the front */}
          <div className={`absolute inset-x-[3%] top-[7%] bottom-0 ${scroll ? 'scrollbar-none overflow-x-auto overflow-y-hidden' : ''}`}>
            <div className="flex h-full justify-around" style={{ minWidth: scroll ? sh.slots * minSlot : undefined }}>
              {Array.from({ length: sh.slots }, (_, j) => {
                const b = bySlot.get(j)
                const w = b && wine(b.wineId)
                const st = w ? STATUS[status(w)] : null
                return (
                  <motion.div key={j} className="relative flex h-full min-w-0 flex-1 flex-col items-center"
                    initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { delay: 0.35 + j * 0.04, type: 'spring', stiffness: 260, damping: 20 } }}>
                    <div className="flex w-full items-end justify-center" style={{ height: '82.8%' }}>
                      {b && w ? (
                        <motion.button type="button" onClick={() => select(b.uid)} whileHover={{ y: -8 }} whileTap={{ scale: 0.97 }}
                          transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                          className="relative flex h-full w-full items-end justify-center" aria-label={`${w.name} ${w.vintage}, ${st!.label}${b.hold ? ', שמור' : ''}`}>
                          <span aria-hidden className="absolute -bottom-[1%] left-1/2 h-[4%] w-[46%] -translate-x-1/2 rounded-[50%] bg-black/80 blur-[3px]" />
                          {ripe && st && <span aria-hidden className="pointer-events-none absolute inset-x-[4%] bottom-0 top-[8%] rounded-full" style={{ background: `radial-gradient(50% 50% at 50% 60%, ${st.color}99, transparent 72%)` }} />}
                          {/* "where is the bottle?": the one that was looked for glows */}
                          {highlight === b.uid && <motion.span aria-hidden data-found={b.uid} className="absolute inset-x-[6%] bottom-0 top-[4%] rounded-full" initial={{ opacity: 0 }}
                            animate={{ opacity: [0, 1, 0.35, 1, 0.35, 1, 0], transition: { duration: 2.6 } }}
                            style={{ background: 'radial-gradient(50% 50% at 50% 55%, rgb(232 201 138 / .55), transparent 70%)', boxShadow: '0 0 0 2px rgb(232 201 138 / .8), 0 0 30px 6px rgb(232 201 138 / .5)' }}
                            ref={el => {
                              // a long shelf scrolls sideways: bring the bottle into view (only that row, never the page)
                              const row = el?.closest<HTMLElement>('.overflow-x-auto'), btn = el?.closest('button')
                              if (row && btn) { const r = row.getBoundingClientRect(), x = btn.getBoundingClientRect(); row.scrollBy({ left: x.left + x.width / 2 - (r.left + r.width / 2), behavior: 'smooth' }) }
                            }} />}
                          <BottleImage wine={w} className="relative h-[96%] max-w-full" />
                          {b.hold && <span aria-hidden data-held className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-obsidian/80 px-1.5 py-0.5 text-xs"><Lock className="h-3.5 w-3.5 text-gold-2" /></span>}
                        </motion.button>
                      ) : (
                        <button type="button" onClick={() => openScanner({ shelf: index, idx: j }, 'manual')} aria-label={`מקום פנוי ${j + 1}, הוספת בקבוק`}
                          className="mb-[2%] flex h-[62%] w-[56%] max-w-16 items-center justify-center rounded-t-full rounded-b-md border border-dashed border-white/15 text-white/30 transition hover:border-gold/60 hover:bg-gold/10 hover:text-gold-2">
                          <span className="text-xl leading-none">+</span>
                        </button>
                      )}
                    </div>
                    <div style={{ height: '4.3%' }} />
                    <div className="flex w-full justify-center px-[3px] py-[1.2%]" style={{ height: '12.9%' }}>
                      {w && st && (
                        <button type="button" onClick={() => select(b!.uid)} className="flex h-full w-full max-w-36 min-w-0 flex-col items-center justify-center rounded-[3px] bg-[linear-gradient(#e9d79e,#b8954a)] px-1 text-[#2b2113] shadow-[inset_0_1px_0_rgb(255_255_255/.6),0_1px_2px_rgb(0_0_0/.6)]">
                          <span className="block w-full truncate text-center text-[clamp(10px,1.25vw,12px)] font-semibold leading-tight">{w.name}</span>
                          <span className="num block w-full truncate text-center text-[clamp(9px,1vw,11px)] leading-tight text-[#5a4320]">{w.vintage} · {st.label}</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </div>
        {/* the handle */}
        <span aria-hidden className="absolute -bottom-[9px] left-1/2 h-[6px] w-[26%] -translate-x-1/2 rounded-full shadow-[0_4px_8px_rgb(0_0_0/.8),inset_0_1px_0_rgb(255_255_255/.7)]"
          style={{ backgroundImage: `linear-gradient(rgb(255 255 255 / .5), transparent 50%, rgb(0 0 0 / .45)), url(${tx.steel})`, backgroundSize: 'cover' }} />
      </div>
    </motion.div>
  )
}
