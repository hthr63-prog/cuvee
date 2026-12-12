import { motion, useTransform, type MotionValue } from 'framer-motion'
import type { Bottle, Shelf, Zone } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { textures } from '../lib/textures'
import { BottleNode } from './BottleNode'

/** One shelf inside the cabinet: bottles standing on a real wood (or steel) shelf with a front lip. */
export function ShelfRow({ shelf, index, zone, occ, progress, depth, first, onPull }: {
  shelf: Shelf; index: number; zone: Zone; occ: Map<string, Bottle>
  progress: MotionValue<number>; depth: number; first: boolean
  onPull?: (i: number | null) => void
}) {
  const { wine } = useCellar()
  const { selected, openScanner, shelf: picked } = useUi()
  const y = useTransform(progress, [0, 1], [depth * 3, -depth * 3])
  const tx = textures()
  const mat = shelf.material === 'steel' ? tx.steel : shelf.material === 'beech' ? tx.beech : tx.oak
  const on = picked === index

  return (
    <div data-shelf-row={index} data-on={on} className="pointer-events-none relative flex min-h-0 flex-1 flex-col transition-[filter] duration-500" style={{ filter: picked === null || on ? 'none' : 'brightness(.62) saturate(.8)' }}>
      <motion.div style={{ y }} className="relative flex min-h-0 flex-1 items-end justify-around gap-[1.5%] px-[4%]">
        {Array.from({ length: shelf.slots }, (_, j) => {
          const b = occ.get(`${index}:${j}`)
          const w = b && wine(b.wineId)
          return (
            <div
              key={j}
              data-slot={`${index}:${j}`}
              data-zone={shelf.zone}
              data-types={zone.types.join(',')}
              className="pointer-events-auto relative flex h-full flex-1 items-end justify-center rounded-sm transition-colors data-[over]:bg-gold/20 data-[over]:shadow-[inset_0_0_0_1px_rgb(229_193_88/.7)]"
            >
              {b && w && selected !== b.uid ? (
                <BottleNode bottle={b} wine={w} peekBelow={first} />
              ) : b && w ? (
                <div className="h-[92%] w-[30%] rounded-t-full border border-dashed border-gold/40" aria-hidden />
              ) : (
                <button
                  type="button"
                  onClick={() => openScanner({ shelf: index, idx: j }, 'manual')}
                  aria-label={`מקום פנוי, מדף ${index + 1}, תא ${j + 1}`}
                  className="mb-[2px] flex h-[55%] w-[70%] max-w-8 items-center justify-center rounded-full text-transparent transition-all duration-300 hover:bg-gold/10 hover:text-gold-2 hover:shadow-[inset_0_0_0_1px_rgb(229_193_88/.5)] focus-visible:text-gold-2"
                >
                  <span className="text-base leading-none">+</span>
                </button>
              )}
            </div>
          )
        })}
      </motion.div>

      {/* shelf: top surface seen slightly from above, then the front lip */}
      <div
        aria-hidden
        className="relative mx-[1%] h-[5px] shrink-0"
        style={{ backgroundImage: `linear-gradient(rgb(0 0 0 / .45), rgb(0 0 0 / .05)), url(${mat})`, backgroundSize: 'cover', clipPath: 'polygon(1.5% 0, 98.5% 0, 100% 100%, 0 100%)' }}
      />
      <button
        type="button"
        onClick={() => onPull?.(on ? null : index)}
        aria-label={`מדף ${index + 1}: שליפת המדף`}
        aria-pressed={on}
        className="pointer-events-auto relative h-[9px] shrink-0 cursor-pointer rounded-[2px] shadow-[0_5px_8px_rgb(0_0_0/.75)] transition-[filter] hover:brightness-125"
        style={{ backgroundImage: `linear-gradient(rgb(255 255 255 / .28) 0 1px, transparent 1px 60%, rgb(0 0 0 / .35)), url(${mat})`, backgroundSize: 'cover' }}
      >
        {/* steel runners at the ends */}
        <span className="absolute inset-y-0 left-0 w-[3%] rounded-l-[2px] bg-gradient-to-b from-[#d6d3cf] to-[#6c6966]" />
        <span className="absolute inset-y-0 right-0 w-[3%] rounded-r-[2px] bg-gradient-to-b from-[#d6d3cf] to-[#6c6966]" />
        {on && <motion.span layoutId="shelf-on" className="shelf-glow absolute -inset-[2px] rounded-[3px] shadow-[0_0_0_1.5px_#e5c158,0_0_14px_rgb(229_193_88/.6)]" />}
      </button>
    </div>
  )
}
