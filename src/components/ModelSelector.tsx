import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { allCoolers } from '../data/modelsData'
import { buildModel, slugOf, type Install } from '../data/fridges'
import { canAsk, searchFridges, aiError, type FridgeHit } from '../lib/ai'
import { useCellar } from '../lib/store'
import type { CoolerModel } from '../lib/types'

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_.]+/g, '')

function Silhouette({ c }: { c: Pick<CoolerModel, 'heightCm' | 'aspect' | 'zones'> }) {
  return (
    <span className="flex h-14 w-10 shrink-0 items-end justify-center">
      <span className="flex flex-col overflow-hidden rounded-[3px] border border-white/20 bg-gradient-to-b from-[#2a252c] to-[#121013]"
        style={{ height: `${Math.min(100, (c.heightCm / 192) * 100)}%`, aspectRatio: c.aspect }}>
        {c.zones.length > 1 && Array.from({ length: c.zones.length - 1 }, (_, i) => <span key={i} className="block flex-1 border-b border-gold/50" />)}
      </span>
    </span>
  )
}

/**
 * Every wine cooler in the catalogue, searchable by maker or model number.
 * Not listed? Claude can look the model up (when this page may ask it), or
 * the size and zones can be typed in by hand.
 */
export function ModelSelector({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  const { s, dispatch } = useCellar()
  const list = useMemo(() => allCoolers(), [s.customModels])
  const brands = useMemo(() => [...new Set(list.map(c => c.brand))].sort((a, b) => a.localeCompare(b)), [list])
  const [q, setQ] = useState('')
  const [brand, setBrand] = useState<string | null>(null)
  const current = list.find(c => c.id === value)
  const shown = useMemo(() => {
    const n = norm(q)
    return list.filter(c => (!brand || c.brand === brand) && (!n || norm(`${c.brand}${c.model}${c.family}`).includes(n)))
  }, [list, q, brand])

  // the wider market, through Claude
  const [ai, setAi] = useState(false)
  useEffect(() => { canAsk().then(setAi) }, [])
  const [hits, setHits] = useState<FridgeHit[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    setHits(null); setErr('')
    if (!ai || q.trim().length < 3) return
    const ac = new AbortController()
    const t = setTimeout(() => {
      setBusy(true)
      searchFridges(q.trim(), ac.signal)
        .then(r => setHits(r.filter(h => !list.some(c => c.id === slugOf(h.brand, h.model)))))
        .catch(e => { if (!ac.signal.aborted) setErr(aiError(e) ? 'החיפוש לא זמין כרגע' : '') })
        .finally(() => !ac.signal.aborted && setBusy(false))
    }, 800)
    return () => { clearTimeout(t); ac.abort(); setBusy(false) }
  }, [q, ai, list])

  const add = (h: FridgeHit) => {
    const m = buildModel(h.brand, h.model, h.family || h.brand, h.capacity, h.zones, h.install, h.heightCm, h.widthCm)
    dispatch({ t: 'model-add', model: m })
    onPick(m.id)
  }

  const [manual, setManual] = useState(false)
  const [f, setF] = useState({ brand: '', model: '', capacity: 46, zones: 2 as 1 | 2 | 3, install: 'uc' as Install, heightCm: 85, widthCm: 60 })

  return (
    <div>
      {current && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/[0.06] p-3">
          <Silhouette c={current} />
          <div className="min-w-0">
            <div className="text-right text-xs text-mist" dir="ltr">{current.brand} · {current.family}</div>
            <div className="truncate text-right font-medium" dir="ltr">{current.model}</div>
            <div className="num text-xs text-mist">{current.capacity} בקבוקים · {current.install} · {current.heightCm} ס״מ</div>
          </div>
        </div>
      )}
      <input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="יצרן או מספר דגם" aria-label="חיפוש דגם" />
      <div className="scrollbar-none -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button type="button" onClick={() => setBrand(null)} className={`min-h-10 shrink-0 rounded-full border px-3.5 text-xs ${!brand ? 'border-gold/60 bg-gold/10' : 'border-white/10 text-mist'}`}>כל היצרנים</button>
        {brands.map(b => (
          <button key={b} type="button" dir="ltr" onClick={() => setBrand(brand === b ? null : b)} className={`min-h-10 shrink-0 rounded-full border px-3.5 text-xs ${brand === b ? 'border-gold/60 bg-gold/10' : 'border-white/10 text-mist hover:text-alabaster'}`}>{b}</button>
        ))}
      </div>
      <div className="num mt-1 text-xs text-mist">{shown.length} דגמים</div>
      <div className="scrollbar-none mt-2 grid max-h-[42svh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
        {shown.slice(0, 80).map(c => {
          const on = c.id === value
          return (
            <motion.button key={c.id} type="button" onClick={() => onPick(c.id)} whileTap={{ scale: 0.97 }} aria-pressed={on}
              className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border p-2.5 text-start transition-colors ${on ? 'border-gold/60 bg-gold/[0.07]' : 'border-white/10 bg-white/[0.03] hover:border-white/20'}`}>
              <Silhouette c={c} />
              <span className="min-w-0">
                <span className="block truncate text-right text-xs text-mist" dir="ltr">{c.brand} · {c.family}</span>
                <span className="block truncate text-right font-medium" dir="ltr">{c.model}</span>
                <span className="num block truncate text-xs text-mist">{c.capacity} בקבוקים · {c.zones.length === 1 ? 'אזור אחד' : `${c.zones.length} אזורים`}</span>
              </span>
            </motion.button>
          )
        })}
      </div>
      {shown.length > 80 && <p className="mt-1 text-xs text-mist">מוצגים 80 הראשונים. חפשו כדי לצמצם.</p>}

      <AnimatePresence>
        {ai && q.trim().length >= 3 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-mist">
              <span>מכל המקררים בשוק</span>
              {busy && <span className="h-3 w-3 animate-spin rounded-full border border-gold border-t-transparent" />}
            </div>
            {err && <p className="text-xs text-mist">{err}</p>}
            {hits && !hits.length && !busy && <p className="text-xs text-mist">לא נמצאו דגמים נוספים</p>}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {hits?.map(h => (
                <button key={`${h.brand}-${h.model}`} type="button" onClick={() => add(h)} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-start hover:border-gold/50">
                  <Silhouette c={{ heightCm: h.heightCm, aspect: Math.min(1.1, h.widthCm / h.heightCm), zones: Array.from({ length: h.zones }) as CoolerModel['zones'] }} />
                  <span className="min-w-0">
                    <span className="block truncate text-right text-xs text-mist" dir="ltr">{h.brand} · {h.family}</span>
                    <span className="block truncate text-right font-medium" dir="ltr">{h.model}</span>
                    <span className="num block text-xs text-mist">{h.capacity} בקבוקים · {h.zones === 1 ? 'אזור אחד' : `${h.zones} אזורים`} · {h.heightCm}×{h.widthCm} ס״מ</span>
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4">
        <button type="button" onClick={() => setManual(m => !m)} className="text-sm text-gold-2 underline-offset-4 hover:underline">{manual ? 'סגירה' : 'הדגם שלי לא ברשימה: הוספה ידנית'}</button>
        <AnimatePresence>
          {manual && (
            <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden"
              onSubmit={e => {
                e.preventDefault()
                if (!f.brand.trim() || !f.model.trim()) return
                add({ ...f, brand: f.brand.trim(), model: f.model.trim(), family: '' })
                setManual(false)
              }}>
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/20 p-3">
                <label className="grid gap-1 text-xs text-mist">יצרן<input className="field" dir="ltr" required value={f.brand} onChange={e => setF({ ...f, brand: e.target.value })} /></label>
                <label className="grid gap-1 text-xs text-mist">דגם<input className="field" dir="ltr" required value={f.model} onChange={e => setF({ ...f, model: e.target.value })} /></label>
                <label className="grid gap-1 text-xs text-mist">קיבולת (בקבוקים)<input className="field num" type="number" min={4} max={600} value={f.capacity} onChange={e => setF({ ...f, capacity: Number(e.target.value) || 4 })} /></label>
                <label className="grid gap-1 text-xs text-mist">אזורי טמפרטורה
                  <select className="field" value={f.zones} onChange={e => setF({ ...f, zones: Number(e.target.value) as 1 | 2 | 3 })}>
                    <option value={1}>אזור אחד</option><option value={2}>2 אזורים</option><option value={3}>3 אזורים</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs text-mist">גובה (ס״מ)<input className="field num" type="number" min={30} max={230} value={f.heightCm} onChange={e => setF({ ...f, heightCm: Number(e.target.value) || 85 })} /></label>
                <label className="grid gap-1 text-xs text-mist">רוחב (ס״מ)<input className="field num" type="number" min={15} max={160} value={f.widthCm} onChange={e => setF({ ...f, widthCm: Number(e.target.value) || 60 })} /></label>
                <label className="col-span-2 grid gap-1 text-xs text-mist">התקנה
                  <select className="field" value={f.install} onChange={e => setF({ ...f, install: e.target.value as Install })}>
                    <option value="fs">עומד חופשי</option><option value="uc">מתחת לשיש</option><option value="bi">אינטגרלי</option><option value="tc">שולחני</option>
                  </select>
                </label>
                <button type="submit" className="col-span-2 min-h-10 rounded-full bg-gold text-sm font-medium text-obsidian">הוספת הדגם</button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        <p className="mt-2 text-xs text-mist/80">{ai ? 'הקלידו דגם כדי לחפש גם בכל המקררים שבשוק. ' : ''}המדפים במסך נבנים לפי הקיבולת, הגובה והרוחב של הדגם, בקירוב.</p>
      </div>
    </div>
  )
}
