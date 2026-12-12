import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { HOUSE_STYLES, drawHouse, normHouse, type House } from '../lib/house'
import { LABEL_FONTS } from '../lib/labelSpec'
import type { Wine } from '../lib/types'
import { useCellar } from '../lib/store'
import { WINES } from '../data/winesData'

const fonts = typeof document !== 'undefined' ? Promise.all(LABEL_FONTS.map(f => document.fonts.load(f).catch(() => null))) : Promise.resolve([])

function Preview({ w, h }: { w: Wine; h: House }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let on = true
    fonts.then(() => {
      const c = ref.current
      if (!on || !c) return
      drawHouse(c.getContext('2d')!, w, h, c.width, c.height)
    })
    return () => { on = false }
  }, [w, h])
  return <canvas ref={ref} width={600} height={760} className="block h-auto w-full" />
}

/** The house label: pick the style and language every bottle (except scanned ones) wears. */
export function HouseLabelPicker() {
  const { s, wine, dispatch } = useCellar()
  const h = normHouse(s.house)
  const sample = (s.bottles.map(b => wine(b.wineId)).find(w => w && !w.photo && !w.cutout) as Wine | undefined) ?? WINES[0]
  const set = (p: Partial<House>) => dispatch({ t: 'house', house: { ...h, ...p } })
  return (
    <section className="mt-8">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-medium">תווית הבית</h3>
        <div className="flex rounded-full border border-white/12 p-1 text-sm" role="group" aria-label="שפת התווית">
          {(['he', 'en'] as const).map(l => (
            <button key={l} type="button" aria-pressed={h.lang === l} onClick={() => set({ lang: l })}
              className={`min-h-9 rounded-full px-4 ${h.lang === l ? 'bg-gold-2 text-obsidian' : 'text-mist hover:text-alabaster'}`}>{l === 'he' ? 'עברית' : 'English'}</button>
          ))}
        </div>
      </div>
      <p className="mb-4 text-sm text-mist">תווית אחת לכל הבקבוקים, עם הפרטים של כל יין. בקבוק שסרקתם מופיע עם התווית האמיתית שצילמתם.</p>
      <div className="grid grid-cols-3 gap-3">
        {HOUSE_STYLES.map(st => {
          const on = h.style === st.id
          return (
            <motion.button key={st.id} type="button" whileTap={{ scale: 0.97 }} aria-pressed={on} onClick={() => set({ style: st.id })}
              className={`group overflow-hidden rounded-2xl border p-2 text-start transition-colors ${on ? 'border-gold/70 bg-gold/[0.07]' : 'border-white/10 hover:border-white/25'}`}>
              <div className="overflow-hidden rounded-xl bg-[#2a2420] p-2 shadow-inner"><Preview w={sample} h={{ ...h, style: st.id }} /></div>
              <div className="mt-2 flex items-center gap-2 px-1"><span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${on ? 'border-gold bg-gold' : 'border-white/30'}`} /><span className="font-medium">{st.name}</span></div>
              <div className="px-1 pb-1 text-xs leading-snug text-mist">{st.hint}</div>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
