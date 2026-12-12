import { motion } from 'framer-motion'
import { useState } from 'react'
import { coolerById } from '../data/modelsData'
import { TYPE_LABEL, uid } from '../lib/logic'
import { allWines, useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { BottleImage } from './BottleImage'
import { Sheet } from './Sheet'
import { MagneticButton } from './MagneticButton'

/** Opened from an empty slot: scan, type in, move a bottle here, or add another of a known wine. */
export function PlaceBottleSheet() {
  const { picker, setPicker, openScanner, burstAtBottle, flash, say } = useUi()
  const { s, wine, dispatch, temps } = useCellar()
  const [q, setQ] = useState('')
  const model = coolerById(s.modelId)
  const shelf = picker ? model.shelves[picker.shelf] : null
  const zone = shelf ? model.zones[shelf.zone] : null

  const fits = (t: string) => !!zone?.types.includes(t as never)
  const done = (id: string, name: string, ok: boolean) => {
    setPicker(null)
    setTimeout(() => { flash(id); if (ok) burstAtBottle(id) }, 380)
    say(ok ? `${name} הונח באזור המתאים לו` : `${name} הונח, אך מחוץ לאזור המומלץ`)
  }

  const waiting = s.bottles.filter(b => !b.slot)
  const placed = s.bottles.filter(b => b.slot)
  const wines = allWines(s).filter(w => !q || (w.name + w.winery + w.varietal).includes(q))
    .sort((a, b) => Number(fits(b.type)) - Number(fits(a.type)))

  const Row = ({ id, name, sub, w, onPick }: { id: string; name: string; sub: string; w: NonNullable<ReturnType<typeof wine>>; onPick: () => void }) => (
    <motion.button
      key={id} type="button" onClick={onPick}
      whileHover={{ x: -3 }} whileTap={{ scale: 0.98 }}
      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-white/[0.05]"
    >
      <BottleImage wine={w} className="h-12 w-auto shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        <span className="block truncate text-xs text-mist">{sub}</span>
      </span>
      {fits(w.type) && <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-xs text-gold-2">מומלץ כאן</span>}
    </motion.button>
  )

  return (
    <Sheet open={!!picker} onClose={() => setPicker(null)} label="הנחת בקבוק">
      {picker && zone && (
        <div className="p-5 sm:p-7">
          <h2 className="font-display text-3xl">מקום פנוי</h2>
          <p className="num mt-1 text-mist">מדף {picker.shelf + 1} · תא {picker.idx + 1} · {zone.name} · {temps[shelf!.zone]}°C</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <MagneticButton variant="gold" onClick={() => { const p = picker; setPicker(null); openScanner(p, 'scan') }}>סריקת תווית בקבוק</MagneticButton>
            <MagneticButton variant="ghost" onClick={() => { const p = picker; setPicker(null); openScanner(p, 'manual') }}>יין בוטיק / ידני</MagneticButton>
          </div>

          {waiting.length > 0 && (
            <section className="mt-6">
              <h3 className="mb-1 text-sm text-mist">ממתינים במגש</h3>
              {waiting.map(b => { const w = wine(b.wineId)!; return <Row key={b.uid} id={b.uid} name={w.name} sub={`${w.vintage} · ${TYPE_LABEL[w.type]}`} w={w} onPick={() => { dispatch({ t: 'move', uid: b.uid, to: picker }); done(b.uid, w.name, fits(w.type)) }} /> })}
            </section>
          )}

          <section className="mt-6">
            <h3 className="mb-2 text-sm text-mist">בקבוק נוסף מיין מוכר</h3>
            <input id="pick-q" className="field mb-2" placeholder="חיפוש יין, יקב או זן" value={q} onChange={e => setQ(e.target.value)} />
            <div className="max-h-64 overflow-y-auto">
              {wines.map(w => <Row key={w.id} id={w.id} name={w.name} sub={`${w.winery} · ${w.vintage}`} w={w} onPick={() => { const id = uid(); dispatch({ t: 'add', wine: w, slot: picker, uid: id }); done(id, w.name, fits(w.type)) }} />)}
            </div>
          </section>

          <details className="mt-6">
            <summary className="min-h-10 cursor-pointer text-sm text-mist">להעביר לכאן בקבוק מהמקרר ({placed.length})</summary>
            <div className="max-h-64 overflow-y-auto">
              {placed.map(b => { const w = wine(b.wineId)!; return <Row key={b.uid} id={b.uid} name={w.name} sub={`כעת במדף ${b.slot!.shelf + 1}`} w={w} onPick={() => { dispatch({ t: 'move', uid: b.uid, to: picker }); done(b.uid, w.name, fits(w.type)) }} /> })}
            </div>
          </details>
        </div>
      )}
    </Sheet>
  )
}
