import { useRef, useState } from 'react'
import { useCellar } from '../lib/store'
import { backupText, readBackup, saveFile, stamp, workbook } from '../lib/backup'
import type { Saved } from '../lib/types'
import { backupAgo, lastBackup, markBackup } from '../lib/nag'
import { useUi } from '../lib/ui'

/** Backup to a file, restore from one, and the cellar as an Excel workbook. */
export function Backup() {
  const { s, dispatch, wine } = useCellar()
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<Saved | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(lastBackup)
  const { setTool } = useUi()

  const saved = (): Saved => { const { modelId: _m, bottles: _b, zoneTemps: _z, model: _x, ...rest } = s; void [_m, _b, _z, _x]; return rest }

  const excel = async () => {
    const r = await saveFile(workbook(saved(), wine), `cellar-${stamp()}.xlsx`)
    setMsg(r === 'cancel' ? '' : 'קובץ האקסל מוכן: בקבוקים, יומן טעימות ורשימת קניות.')
  }
  const backup = async () => {
    const r = await saveFile(new Blob([backupText(saved())], { type: 'application/json' }), `cellar-backup-${stamp()}.json`)
    if (r !== 'cancel') { markBackup(); setLast(lastBackup()) }
    setMsg(r === 'cancel' ? '' : 'הגיבוי נשמר. כדאי לשמור אותו ב־iCloud Drive או במייל.')
  }
  const pick = async (f: File) => {
    const x = readBackup(await f.text())
    if (!x) { setMsg('זה לא קובץ גיבוי של המרתף.'); setPending(null); return }
    setPending(x); setMsg('')
  }
  const n = (x: Saved) => x.fridges.reduce((a, f) => a + f.bottles.length, 0)

  return (
    <div className="mt-6">
      <h3 className="mb-1 text-lg font-medium">גיבוי וייצוא</h3>
      <p className="mb-2 text-sm text-mist" data-last-backup>{last ? <>הגיבוי האחרון: {backupAgo(last)}</> : 'עוד לא נשמר גיבוי במכשיר הזה'}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={excel} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">ייצוא לאקסל</button>
        <button type="button" onClick={backup} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">גיבוי לקובץ</button>
        <button type="button" onClick={() => input.current?.click()} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">שחזור מגיבוי</button>
        <button type="button" onClick={() => setTool('import')} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">ייבוא מאקסל</button>
        <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="קובץ גיבוי" onChange={e => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = '' }} />
      </div>
      {pending && (
        <div className="mt-3 rounded-2xl border border-[#e07a5f]/40 bg-[#e07a5f]/[0.06] p-3 text-sm" role="alert">
          <p>בגיבוי: <span className="num">{pending.fridges.length}</span> מקררים, <span className="num">{n(pending)}</span> בקבוקים ו־<span className="num">{pending.journal.length}</span> טעימות{pending.updatedAt ? <>, מתאריך <span className="num">{new Date(pending.updatedAt).toLocaleDateString('he-IL')}</span></> : null}.
            השחזור מחליף את מה שיש עכשיו במרתף (<span className="num">{s.fridges.length}</span> מקררים, <span className="num">{n(s)}</span> בקבוקים).</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { dispatch({ t: 'load', saved: { ...pending, updatedAt: Date.now() } }); setPending(null); setMsg('המרתף שוחזר מהגיבוי.') }} className="min-h-10 rounded-full bg-[#e07a5f] px-4 font-medium text-obsidian">כן, לשחזר</button>
            <button type="button" onClick={() => setPending(null)} className="min-h-10 rounded-full border border-white/15 px-4">ביטול</button>
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-sm text-mist" role="status">{msg}</p>}
      <p className="mt-2 text-xs text-mist">הגיבוי כולל הכל, גם תמונות של תוויות. האקסל נוח לקריאה, להדפסה ולשיתוף.</p>
    </div>
  )
}
