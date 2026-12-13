import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import type { Wine } from '../lib/types'
import { MARKET, WINES } from '../data/winesData'
import { YEAR } from '../lib/logic'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { findInCatalog } from '../lib/catalogSearch'
import { listWine, wineFromRecognition } from '../lib/compose'
import { aiError, recognizeMany } from '../lib/ai'
import { cutoutBottle, photoToDataUrl } from '../lib/photo'
import { BottleImage } from './BottleImage'
import { MagneticButton } from './MagneticButton'

interface Item { key: string; wine: Wine; count: number; on: boolean; list: boolean; conf: number }

/* what the simulation "finds" outside Claude */
const DEMO = [['m-chablis', 2], ['tzora-misty-19', 1], ['m-pinot', 3]] as const

/** A photo of several bottles: every wine in it, how many, and all of them in at once. */
export function ScanMany({ aiOK }: { aiOK: boolean }) {
  const { s, dispatch } = useCellar()
  const { closeScanner, say, setPeek } = useUi()
  const [img, setImg] = useState<string | null>(null)
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'done'>('idle')
  const [items, setItems] = useState<Item[]>([])
  const [lost, setLost] = useState(0)
  const [err, setErr] = useState('')
  const file = useRef<File | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const ctl = useRef<AbortController | null>(null)

  const free = s.model.shelves.reduce((n, sh) => n + sh.slots, 0) - s.bottles.filter(b => b.slot).length
  const total = items.filter(i => i.on).reduce((n, i) => n + i.count, 0)

  const scan = async (f = file.current) => {
    if (!f) return
    ctl.current?.abort()
    const c = new AbortController(); ctl.current = c
    setPhase('scanning'); setErr('')
    try {
      const r = await recognizeMany(f, c.signal)
      const photo = img ?? await photoToDataUrl(f, 1400)
      const out: Item[] = []
      for (const rec of r.bottles) {
        const m = findInCatalog(rec.wine)
        let w: Wine
        if (m) w = listWine(m.winery, m.wine, rec.wine.vintage ?? m.wine.vintage ?? YEAR - 4)
        else {
          // a wine not in the catalogue wears its own bottle, cut out of the photo, when it can be
          const cut = rec.bottleBox ? await cutoutBottle(photo, rec.bottleBox).catch(() => null) : null
          w = wineFromRecognition(rec, null, cut)
        }
        const same = out.find(i => i.wine.id === w.id)
        if (same) same.count += rec.count
        else out.push({ key: w.id + out.length, wine: w, count: rec.count, on: true, list: !!m, conf: rec.confidence })
      }
      if (c.signal.aborted) return
      setItems(out); setLost(r.unreadable); setPhase('done')
    } catch (e) {
      if (c.signal.aborted) return
      setErr(aiError(e)); setPhase('idle')
    }
  }

  const demo = () => {
    setPhase('scanning')
    setTimeout(() => {
      setItems(DEMO.map(([id, n], k) => ({ key: id + k, wine: [...MARKET, ...WINES].find(w => w.id === id)!, count: n, on: true, list: true, conf: 1 })))
      setLost(0); setPhase('done')
    }, 1400)
  }

  const set = (key: string, p: Partial<Item>) => setItems(l => l.map(i => (i.key === key ? { ...i, ...p } : i)))

  const add = () => {
    const chosen = items.filter(i => i.on && i.count > 0)
    if (!chosen.length) return
    dispatch({ t: 'add-many', items: chosen.map(i => ({ wine: i.wine, count: i.count })) })
    closeScanner()
    const n = chosen.reduce((a, i) => a + i.count, 0)
    say(n > free ? `${n} בקבוקים נוספו. ${n - Math.max(0, free)} מחכים במגש` : `${n} בקבוקים נוספו למקרר`)
  }

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-mist">
          <span>תמונה אחת, כמה בקבוקים</span>
          <button type="button" onClick={() => input.current?.click()} className="min-h-8 rounded-full px-2 text-gold-2 hover:underline">מצלמה או גלריה</button>
          <input ref={input} type="file" accept="image/*" className="hidden" aria-label="תמונה של כמה בקבוקים" onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return
            file.current = f
            setImg(await photoToDataUrl(f, 1400))
            if (aiOK) scan(f)
          }} />
        </div>
        <button type="button" onClick={() => input.current?.click()} className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          {img ? <img src={img} alt="התמונה שנבחרה" className="h-full w-full object-cover" /> : (
            <span className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-mist">
              <span className="flex items-end gap-1.5" aria-hidden>{[40, 52, 46, 56, 44].map((h, i) => <span key={i} className="w-3 rounded-t-full border border-gold/50" style={{ height: h }} />)}</span>
              מעמידים את הבקבוקים בשורה, התוויות לכיוון המצלמה
            </span>
          )}
          {phase === 'scanning' && (
            <motion.span className="absolute inset-x-0 h-14 bg-gradient-to-b from-transparent to-[rgb(229_193_88/.25)]" animate={{ top: ['-10%', '90%', '-10%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
          )}
        </button>
        <p className="mt-2 text-xs text-mist/80">{aiOK ? 'עד 24 יינות בתמונה. יין שנמצא במאגר נכנס כמו בבחירה מהרשימה, ובקבוקים זהים נספרים יחד.' : 'הזיהוי האמיתי פועל בתוך Claude. כאן זו סימולציה עם בקבוקים לדוגמה.'}</p>
      </div>

      <div className="flex min-h-[300px] flex-col">
        <AnimatePresence mode="wait">
          {phase === 'idle' && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-start justify-center gap-4">
              <p className="text-mist">חזרתם מהחנות עם ארגז? מצלמים את כל הבקבוקים יחד, ואלכס מזהה כל יין, סופר כמה יש מכל אחד ומכניס את כולם למקרר בבת אחת.</p>
              {err && <p className="text-sm text-[#e07a5f]">{err}</p>}
              {aiOK
                ? <MagneticButton variant="gold" disabled={!img} onClick={() => scan()}>{img ? 'זיהוי הבקבוקים' : 'קודם בוחרים תמונה'}</MagneticButton>
                : <MagneticButton variant="gold" onClick={demo}>סימולציית סריקה</MagneticButton>}
            </motion.div>
          )}
          {phase === 'scanning' && (
            <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 items-center justify-center text-mist">
              <motion.span animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 1.6 }}>מזהה את הבקבוקים…</motion.span>
            </motion.div>
          )}
          {phase === 'done' && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3">
              <div className="text-sm text-gold-2">{items.length ? `נמצאו ${items.length} יינות` : 'לא נמצאו יינות בתמונה'}{lost ? (lost === 1 ? ' · בקבוק אחד לא זוהה' : ` · ${lost} בקבוקים לא זוהו`) : ''}</div>
              <ul className="grid gap-1.5" aria-label="היינות שנמצאו">
                {items.map(i => (
                  <li key={i.key} className={`flex items-center gap-2 rounded-2xl border p-1.5 transition ${i.on ? 'border-white/10 bg-white/[0.03]' : 'border-white/[0.05] opacity-50'}`}>
                    <label className="flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center">
                      <input type="checkbox" checked={i.on} onChange={e => set(i.key, { on: e.target.checked })} className="h-5 w-5 accent-[#d4af37]" aria-label={`להוסיף את ${i.wine.name}`} />
                    </label>
                    <button type="button" onClick={() => setPeek(i.wine)} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                      <BottleImage wine={i.wine} className="h-12 w-auto shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 gap-1.5"><span className="truncate">{i.wine.name}</span><span className="num shrink-0 text-mist">{i.wine.vintage}</span></span>
                        <span className="block truncate text-xs text-mist">{i.list ? 'מהמאגר' : `לפי התווית · ${Math.round(i.conf * 100)}%`} · {i.wine.winery}</span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center rounded-full border border-white/10">
                      <button type="button" className="h-10 w-9" onClick={() => set(i.key, { count: Math.max(1, i.count - 1) })} aria-label={`פחות ${i.wine.name}`}>−</button>
                      <span className="num w-5 text-center">{i.count}</span>
                      <button type="button" className="h-10 w-9" onClick={() => set(i.key, { count: Math.min(24, i.count + 1) })} aria-label={`עוד ${i.wine.name}`}>+</button>
                    </div>
                  </li>
                ))}
              </ul>
              {total > free && <p className="text-sm text-[#e07a5f]">יש במקרר מקום ל־{Math.max(0, free)} בקבוקים. השאר יחכו במגש.</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <MagneticButton variant="ghost" onClick={() => { setItems([]); setPhase('idle') }}>סריקה מחדש</MagneticButton>
                <MagneticButton variant="gold" disabled={!total} onClick={add}>{total === 1 ? 'להוסיף בקבוק אחד' : `להוסיף ${total} בקבוקים`}</MagneticButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
