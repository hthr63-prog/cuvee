import { useState } from 'react'
import type { Tasting, Wine } from '../lib/types'
import { today, uid } from '../lib/logic'
import { Radar, Rolling } from './Bits'
import { MagneticButton } from './MagneticButton'

export const AXES = [
  { k: 'aroma', label: 'ארומה' },
  { k: 'body', label: 'גוף וטאנינים' },
  { k: 'acidity', label: 'חמיצות' },
  { k: 'finish', label: 'סיומת' },
] as const

function scoreWord(n: number) {
  return n >= 95 ? 'יוצא דופן' : n >= 90 ? 'מצוין' : n >= 85 ? 'טוב מאוד' : n >= 80 ? 'טוב' : n >= 70 ? 'בינוני' : 'חלש'
}

/** Multi-dimensional scorecard: four 1–10 sliders driving a live radar, plus a 50–100 score. */
export function TastingForm({ wine, wines, onSave, submitLabel = 'שמירה ביומן', initial }: {
  wine?: Wine; wines?: Wine[]; onSave: (t: Tasting) => void; submitLabel?: string; initial?: { place?: string; score?: number }
}) {
  const [wineId, setWineId] = useState(wine?.id ?? wines?.[0]?.id ?? '')
  const [v, setV] = useState({ aroma: 7, body: 7, acidity: 6, finish: 7 })
  const [score, setScore] = useState(initial?.score ?? 88)
  const [pairing, setPairing] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(today())
  const [place, setPlace] = useState(initial?.place ?? '')
  const [withWho, setWith] = useState('')
  const id = wine?.id ?? wineId
  // a bottle can't be tasted before its harvest
  const w = wine ?? wines?.find(x => x.id === wineId)
  const early = !!(w?.vintage && date && +date.slice(0, 4) < w.vintage)

  return (
    <form
      className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]"
      onSubmit={e => { e.preventDefault(); if (id && !early) onSave({ id: uid(), wineId: id, date: date || today(), ...v, score, pairing, notes, ...(place.trim() ? { place: place.trim().slice(0, 60) } : {}), ...(withWho.trim() ? { with: withWho.trim().slice(0, 60) } : {}) }) }}
    >
      <div className="grid gap-3">
        {wines && !wine && (
          <label className="grid gap-1 text-xs text-mist">יין
            <select id="t-wine" className="field" value={wineId} onChange={e => setWineId(e.target.value)}>
              {wines.map(w => <option key={w.id} value={w.id}>{w.name} {w.vintage}</option>)}
            </select>
          </label>
        )}
        {AXES.map(({ k, label }) => (
          <label key={k} className="grid gap-0.5">
            <span className="flex justify-between text-sm"><span>{label}</span><span className="num text-gold-2">{v[k]}/10</span></span>
            <input
              id={`t-${k}`} type="range" min={1} max={10} value={v[k]} className="wine"
              style={{ ['--p' as string]: `${((v[k] - 1) / 9) * 100}%` }}
              onChange={e => setV(o => ({ ...o, [k]: +e.target.value }))}
            />
          </label>
        ))}
        <label className="grid gap-1 text-xs text-mist">התאמה לאוכל<input id="t-pairing" className="field" value={pairing} onChange={e => setPairing(e.target.value)} placeholder="אנטריקוט, ריזוטו פטריות…" /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs text-mist">איפה<input id="t-place" className="field" value={place} onChange={e => setPlace(e.target.value)} placeholder="בבית, מסעדה…" maxLength={60} /></label>
          <label className="grid gap-1 text-xs text-mist">עם מי<input id="t-with" className="field" value={withWho} onChange={e => setWith(e.target.value)} placeholder="לא חובה" maxLength={60} /></label>
        </div>
        <label className="grid gap-1 text-xs text-mist">מתי שתית<input id="t-date" type="date" className="field" value={date} max={today()} onChange={e => setDate(e.target.value)} />{early && <span role="alert" className="text-xs text-gold-2">התאריך לפני בציר {w!.vintage}. כדאי לבחור את הבציר ששתית למעלה, או לתקן את התאריך.</span>}</label>
        <label className="grid gap-1 text-xs text-mist">רשמי טעימה<textarea id="t-notes" rows={2} className="field" value={notes} onChange={e => setNotes(e.target.value)} placeholder="אף, חך, סיומת" /></label>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="h-[180px] w-[180px]"><Radar values={AXES.map(a => v[a.k])} labels={AXES.map(a => a.label)} size={180} /></div>
        <div className="text-center">
          <div className="font-display text-5xl leading-none text-gold-2"><Rolling value={score} /></div>
          <div className="mt-1 text-sm text-mist">{scoreWord(score)}</div>
        </div>
        <input
          id="t-score" type="range" min={50} max={100} value={score} className="wine" aria-label="ציון כולל"
          style={{ ['--p' as string]: `${((score - 50) / 50) * 100}%` }}
          onChange={e => setScore(+e.target.value)}
        />
        <MagneticButton variant="gold" type="submit" className="w-full" disabled={!id || early}>{submitLabel}</MagneticButton>
      </div>
    </form>
  )
}
