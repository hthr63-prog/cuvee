import { useMemo, useState } from 'react'
import type { Wine } from '../lib/types'
import { outPlan, outSteps } from '../lib/later'
import { startTimer } from '../lib/decant'
import { useUi } from '../lib/ui'

/** The next sensible time to drink: 20:00 tonight, or the next half hour if that's passed. */
function nextTime(now = new Date()) {
  if (now.getHours() < 19) return '20:00'
  const d = new Date(+now + 45 * 60_000); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * On a bottle's card: "we're drinking it at 20:00". When to take it out of the wine fridge
 * (or into ice), when to open it, and a reminder for the first step.
 */
export function Tonight({ w, temp, accent }: { w: Wine; temp: number; accent: string }) {
  const { say } = useUi()
  const [time, setTime] = useState(nextTime)
  const plan = outPlan(w, temp)
  const steps = useMemo(() => {
    const [h, m] = time.split(':').map(Number)
    const d = new Date(); d.setHours(h || 20, m || 0, 0, 0)
    // a time already gone means tomorrow
    if (+d < Date.now() - 5 * 60_000) d.setDate(d.getDate() + 1)
    return outSteps(plan, d)
  }, [time, plan.out, plan.chill, plan.open]) // eslint-disable-line react-hooks/exhaustive-deps
  const first = steps[0]
  const wait = Math.round((+first.at - Date.now()) / 60_000)
  const remind = () => {
    const t = startTimer(`${w.id}:out`, `${w.name} ${w.vintage}`, Math.max(1, wait), Date.now(), first.what.replace(/ \(.*\)$/, ''))
    say(`תזכורת ב־${new Date(t.end).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}: ${first.what.replace(/ \(.*\)$/, '')}`)
  }
  return (
    <div className="mt-8 rounded-2xl border px-4 py-4" style={{ borderColor: 'rgb(36 23 19 / .18)' }} data-tonight>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold" style={{ color: accent }}>שותים אותו היום</h3>
        <label className="flex items-center gap-2 text-[15px]">בשעה
          <input type="time" value={time} onChange={e => setTime(e.target.value || '20:00')} aria-label="שעת השתייה" className="num min-h-11 rounded-xl border bg-white/50 px-3 text-base" style={{ borderColor: 'rgb(36 23 19 / .2)' }} />
        </label>
      </div>
      <ol className="mt-3 grid gap-1.5">
        {steps.map((x, i) => (
          <li key={i} className="flex items-baseline gap-3 text-[15px]">
            <span className="num w-12 shrink-0 font-semibold" style={{ color: accent }}>{x.time}</span>
            <span>{x.what}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs opacity-70">לפי <bdi dir="ltr">{temp}°</bdi> במקרר, <bdi dir="ltr">{w.serveTemp}°</bdi> בכוס וחדר של <bdi dir="ltr">24°</bdi>.</p>
      {wait >= 2 && steps.length > 1 && (
        <button type="button" onClick={remind} className="mt-3 min-h-11 rounded-full border px-5 text-[15px]" style={{ borderColor: 'rgb(36 23 19 / .3)' }}>להזכיר לי ב־{first.time}</button>
      )}
    </div>
  )
}
