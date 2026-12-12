import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { coolerById } from '../data/modelsData'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { MAX_SLOTS } from '../lib/logic'

const MAT: Record<string, string> = { oak: 'bg-[#8a6239]', beech: 'bg-[#b38b5d]', steel: 'bg-[#9aa1a8]' }

/**
 * The shelves of the active fridge, drawn like the cabinet: take a shelf out, move it,
 * add one, or change how many bottles it holds, so the screen matches the fridge at home.
 */
export function ShelfEditor() {
  const { s, dispatch } = useCellar()
  const { say } = useUi()
  const model = s.model
  const active = s.fridges.find(f => f.id === s.active)
  const factory = coolerById(s.modelId)
  const [sel, setSel] = useState<number | null>(null)
  const occ = useMemo(() => new Set(s.bottles.filter(b => b.slot).map(b => `${b.slot!.shelf}:${b.slot!.idx}`)), [s.bottles])
  const onShelf = (i: number) => s.bottles.filter(b => b.slot?.shelf === i).length
  const cap = model.shelves.reduce((a, x) => a + x.slots, 0)
  const factoryCap = factory.shelves.reduce((a, x) => a + x.slots, 0)
  const custom = !!active?.shelves?.length
  const zoneCount = (z: number) => model.shelves.filter(x => x.zone === z).length
  if (!active) return null

  const act = (op: Parameters<typeof dispatch>[0] & { t: 'shelf' }, msg: string) => { dispatch(op); say(msg) }
  const sh = sel !== null ? model.shelves[sel] : null

  return (
    <section className="mt-8" aria-labelledby="shelves-h">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h3 id="shelves-h" className="text-lg font-medium">המדפים במקרר</h3>
        <span className="num text-xs text-mist">{model.shelves.length} מדפים · {cap} מקומות{custom && cap !== factoryCap ? ` (בדגם: ${factoryCap})` : ''}</span>
      </div>
      <p className="mb-3 text-sm text-mist">הוצאתם מדף, הזזתם או הוספתם? סדרו כאן כמו בבית: נגעו במדף כדי לשנות אותו. הבקבוקים זזים יחד עם המדף.</p>

      <div className="mx-auto max-w-md rounded-[22px] border border-white/15 bg-gradient-to-b from-black/50 to-black/20 p-2.5 shadow-[inset_0_0_40px_rgba(0,0,0,.6)]">
        {model.zones.map((z, zi) => (
          <div key={zi} className={zi ? 'mt-2 border-t-2 border-dashed border-white/15 pt-2' : ''}>
            {model.zones.length > 1 && <div className="mb-1 flex justify-between px-1 text-[11px] text-mist"><span>{z.name}</span><span className="num">{s.zoneTemps[s.modelId]?.[zi] ?? z.temp}°C</span></div>}
            <ul className="grid gap-1">
              {model.shelves.map((x, i) => x.zone !== zi ? null : (
                <li key={i}>
                  <button type="button" aria-pressed={sel === i} aria-label={`מדף ${i + 1}${x.display ? ', מדף תצוגה' : ''}, ${x.slots} מקומות, ${onShelf(i)} בקבוקים`}
                    onClick={() => setSel(sel === i ? null : i)}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-2 transition ${sel === i ? 'border-gold/70 bg-gold/[0.08]' : 'border-transparent hover:border-white/15'}`}>
                    <span className="num w-5 shrink-0 text-xs text-mist">{i + 1}</span>
                    <span className="relative flex flex-1 items-center justify-center gap-[3px] py-1.5">
                      <span className={`absolute inset-x-0 bottom-0 h-[3px] rounded-full opacity-70 ${MAT[x.material] ?? MAT.beech}`} />
                      {Array.from({ length: x.slots }, (_, j) => (
                        <span key={j} className={`${x.display ? 'h-4 w-2 rounded-t-full' : 'h-2.5 w-2.5 rounded-full'} ${occ.has(`${i}:${j}`) ? 'bg-gold-2' : 'border border-white/25'}`} />
                      ))}
                    </span>
                    <span className="num w-10 shrink-0 text-end text-xs text-mist">{onShelf(i)}/{x.slots}</span>
                  </button>
                  <AnimatePresence initial={false}>
                    {sel === i && sh && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="flex flex-wrap items-center gap-1.5 px-1 pb-2 pt-1.5" role="group" aria-label={`פעולות למדף ${i + 1}`}>
                          <Tool label="מדף למעלה" disabled={i === 0 || (model.shelves[i - 1].zone !== x.zone && zoneCount(x.zone) <= 1)}
                            onClick={() => { const cross = model.shelves[i - 1].zone !== x.zone; act({ t: 'shelf', op: { k: 'move', i, dir: -1 } }, cross ? `מדף ${i + 1} עבר ל${model.zones[model.shelves[i - 1].zone].name}` : 'המדף הוזז למעלה'); if (!cross) setSel(i - 1) }}>↑ למעלה</Tool>
                          <Tool label="מדף למטה" disabled={i === model.shelves.length - 1 || (model.shelves[i + 1].zone !== x.zone && zoneCount(x.zone) <= 1)}
                            onClick={() => { const cross = model.shelves[i + 1].zone !== x.zone; act({ t: 'shelf', op: { k: 'move', i, dir: 1 } }, cross ? `מדף ${i + 1} עבר ל${model.zones[model.shelves[i + 1].zone].name}` : 'המדף הוזז למטה'); if (!cross) setSel(i + 1) }}>↓ למטה</Tool>
                          <span className="inline-flex items-center rounded-full border border-white/10">
                            <Tool bare label="מקום אחד פחות" disabled={x.slots <= 1} onClick={() => act({ t: 'shelf', op: { k: 'slots', i, n: x.slots - 1 } }, `${x.slots - 1} מקומות במדף`)}>−</Tool>
                            <span className="num px-1 text-xs">{x.slots} בקבוקים</span>
                            <Tool bare label="מקום אחד יותר" disabled={x.slots >= MAX_SLOTS} onClick={() => act({ t: 'shelf', op: { k: 'slots', i, n: x.slots + 1 } }, `${x.slots + 1} מקומות במדף`)}>+</Tool>
                          </span>
                          <Tool label={x.display ? 'מדף רגיל' : 'מדף תצוגה'} pressed={!!x.display} onClick={() => act({ t: 'shelf', op: { k: 'display', i } }, x.display ? 'עכשיו מדף רגיל' : 'עכשיו מדף תצוגה')}>{x.display ? '✓ תצוגה' : 'תצוגה'}</Tool>
                          <Tool label="הוצאת המדף" danger disabled={zoneCount(x.zone) <= 1}
                            onClick={() => {
                              const n = onShelf(i)
                              // free places left elsewhere decide where its bottles go
                              const free = Math.max(0, cap - x.slots - (s.bottles.filter(b => b.slot).length - n))
                              dispatch({ t: 'shelf', op: { k: 'remove', i } }); setSel(null)
                              say(!n ? 'המדף הוצא' : free >= n ? `המדף הוצא · ${n} בקבוקים עברו למקום פנוי` : `המדף הוצא · ${n - free} בקבוקים עברו למגש, אין מקום פנוי`)
                            }}>הוצאה</Tool>
                        </div>
                        {zoneCount(x.zone) <= 1 && <p className="px-2 pb-2 text-[11px] text-mist">זה המדף האחרון ב{model.zones[x.zone].name}, ולכן אי אפשר להוציא אותו.</p>}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => { act({ t: 'shelf', op: { k: 'add', zone: zi } }, `נוסף מדף${model.zones.length > 1 ? ` ב${z.name}` : ''}`); setSel(null) }}
              className="mt-1 min-h-10 w-full rounded-xl border border-dashed border-white/15 text-xs text-mist hover:border-gold/60 hover:text-gold-2">
              + הוספת מדף{model.zones.length > 1 ? ` ב${z.name}` : ''}
            </button>
          </div>
        ))}
      </div>
      {custom && (
        <div className="mt-2 text-center">
          <button type="button" onClick={() => { act({ t: 'shelf', op: { k: 'reset' } }, `המדפים חזרו למבנה של ${factory.model}`); setSel(null) }}
            className="min-h-10 rounded-full px-3 text-xs text-mist underline-offset-4 hover:text-alabaster hover:underline">חזרה למדפים המקוריים של הדגם</button>
        </div>
      )}
    </section>
  )
}

function Tool({ children, label, onClick, disabled, danger, bare, pressed }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; danger?: boolean; bare?: boolean; pressed?: boolean }) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} title={label} disabled={disabled} onClick={onClick}
      className={`${bare ? 'min-h-10 min-w-10 px-2' : 'min-h-10 rounded-full border px-3'} text-xs transition disabled:opacity-30 ${danger ? 'border-red-400/40 text-red-300 hover:border-red-400/80' : pressed ? 'border-gold/60 text-gold-2' : 'border-white/10 text-alabaster hover:border-white/30'}`}>
      {children}
    </button>
  )
}
