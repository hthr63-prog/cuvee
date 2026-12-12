import { useState } from 'react'
import { useCellar } from '../lib/store'
import type { Saved } from '../lib/types'

const PREFIX = 'CUVEE1:'
const pack = (s: Saved) => PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(s))))
const unpack = (t: string): Saved | null => {
  try {
    const raw = t.trim()
    const o = JSON.parse(raw.startsWith(PREFIX) ? decodeURIComponent(escape(atob(raw.slice(PREFIX.length)))) : raw) as Saved
    return o && o.v === 2 && Array.isArray(o.fridges) ? o : null
  } catch { return null }
}

/**
 * Moving a cellar between the app inside Claude and the public site (or any
 * two accounts): copy a code here, paste it there. Photos stay behind.
 */
export function Transfer() {
  const { s, dispatch } = useCellar()
  const [mode, setMode] = useState<'' | 'out' | 'in'>('')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState(false)

  const out = () => {
    const { modelId: _m, bottles: _b, zoneTemps: _z, ...rest } = s
    const saved: Saved = { ...rest, customWines: rest.customWines.map(w => ({ ...w, photo: undefined, cutout: undefined })) }
    const c = pack(saved)
    setCode(c); setMode('out'); setMsg('')
    navigator.clipboard?.writeText(c).then(() => setMsg('הקוד הועתק')).catch(() => setMsg('סמנו את הקוד והעתיקו אותו'))
  }
  const doImport = () => {
    const x = unpack(code)
    if (!x) { setMsg('הקוד לא תקין. ודאו שהעתקתם את כולו'); return }
    if (!sure) { setSure(true); setMsg('המרתף הנוכחי יוחלף במרתף מהקוד. לחצו שוב לאישור'); return }
    dispatch({ t: 'load', saved: { ...x, updatedAt: Date.now() } })
    setMsg('המרתף הועבר'); setSure(false); setCode('')
  }

  return (
    <details className="group mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-3">
        <span className="flex-1 font-medium">העברת המרתף בין חשבונות</span>
        <span className="text-mist transition group-open:rotate-180">⌄</span>
      </summary>
      <p className="mt-2 text-xs text-mist">מעתיקים קוד מהחשבון הישן ומדביקים אותו בחשבון החדש. המקררים, הבקבוקים, היומן וההגדרות עוברים; תמונות של תוויות סרוקות נשארות מאחור.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={out} className="min-h-10 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">העתקת קוד המרתף</button>
        <button type="button" onClick={() => { setMode('in'); setCode(''); setMsg(''); setSure(false) }} className="min-h-10 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">הדבקת קוד</button>
      </div>
      {mode && (
        <div className="mt-3 grid gap-2">
          <textarea className="field min-h-24 font-mono text-xs" dir="ltr" value={code} readOnly={mode === 'out'} onChange={e => { setCode(e.target.value); setSure(false) }}
            onFocus={e => mode === 'out' && e.currentTarget.select()} placeholder="CUVEE1:…" aria-label="קוד המרתף" />
          {mode === 'in' && <button type="button" onClick={doImport} disabled={!code.trim()} className={`min-h-10 rounded-full px-4 text-sm font-medium disabled:opacity-50 ${sure ? 'bg-[#c0533a] text-alabaster' : 'bg-gold text-obsidian'}`}>{sure ? 'כן, להחליף את המרתף' : 'העברה לחשבון הזה'}</button>}
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-sm text-gold-2">{msg}</p>}
    </details>
  )
}
