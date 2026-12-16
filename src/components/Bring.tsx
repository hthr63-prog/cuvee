/**
 * Two ways to bring a list of wines in: a spreadsheet of the owner's cellar (import), and a
 * restaurant's wine list (what suits you, what is worth it). Loaded the first time either opens.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { ils, TYPE_LABEL } from '../lib/logic'
import { parseCsv, plan, readTable, rowsOf, type Planned } from '../lib/importer'
import { judge, parseMenu, picks, fromPhoto, type Judged, type MenuItem } from '../lib/menu'
import { aiError, canRecognize, readWineList } from '../lib/ai'
import { BottleImage } from './BottleImage'
import { Sheet } from './Sheet'

/* ───────────────────────── import from a spreadsheet ───────────────────────── */

export function ImportSheet() {
  const { s, dispatch } = useCellar()
  const tray = s.bottles.filter(b => !b.slot).length
  const { tool, setTool, say } = useUi()
  const open = tool === 'import'
  const [rows, setRows] = useState<Planned[] | null>(null)
  const [off, setOff] = useState<Set<number>>(new Set())
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setRows(null); setOff(new Set()); setText(''); setErr(''); setDone(0) } }, [open])

  const take = (p: Planned[]) => {
    if (!p.length) { setErr('לא מצאנו בקובץ שורות של יינות. צריך עמודה עם שם היין, ואפשר גם יקב, בציר וכמות.'); return }
    setErr(''); setRows(p); setOff(new Set())
  }
  const onFile = async (f: File | undefined) => {
    if (!f) return
    try { take(plan(rowsOf(await readTable(f)))) } catch { setErr('את הקובץ הזה לא הצלחנו לקרוא. אפשר לשמור אותו כ־CSV או כ־Excel (xlsx) ולנסות שוב.') }
  }
  const picked = rows?.filter((_, i) => !off.has(i)) ?? []
  const count = picked.reduce((n, p) => n + p.row.qty, 0)
  const add = () => {
    dispatch({ t: 'add-many', items: picked.map(p => ({ wine: p.wine, count: p.row.qty })) })
    setDone(count)
    say(count === 1 ? 'בקבוק אחד נוסף למקרר' : `${count} בקבוקים נוספו למקרר`)
  }

  return (
    <Sheet open={open} onClose={() => setTool(null)} label="ייבוא מאקסל" wide>
      <div className="p-5 sm:p-7" data-import>
        <h2 className="font-display text-3xl">ייבוא מאקסל</h2>
        {done ? (
          <div className="mt-4">
            <p className="text-base" data-import-done>{done === 1 ? 'בקבוק אחד נוסף למקרר.' : `${done} בקבוקים נוספו למקרר.`} {tray ? (tray === 1 ? 'בקבוק אחד מחכה במגש למקום.' : `${tray} בקבוקים מחכים במגש למקום.`) : 'כולם כבר על המדפים, במקומות הפנויים.'}</p>
            <div className="mt-4 flex gap-2">
              {tray > 0 && <button type="button" onClick={() => setTool('arrange')} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian">סדר לי את המקרר</button>}
              <button type="button" onClick={() => setTool(null)} className={`min-h-12 rounded-full px-5 text-sm ${tray ? 'border border-white/15' : 'flex-1 bg-gold font-medium text-obsidian'}`}>{tray ? 'אחר כך' : 'סיום'}</button>
            </div>
          </div>
        ) : !rows ? (
          <>
            <p className="mt-1 pe-12 text-sm text-mist">רשימת היינות שלך מ־Excel, Numbers או Google Sheets. אנחנו מזהים את העמודות לפי הכותרות (יין, יקב, בציר, כמות, מחיר), בעברית או באנגלית.</p>
            <input ref={file} type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" aria-label="בחירת קובץ" onChange={e => onFile(e.target.files?.[0])} data-import-file />
            <button type="button" onClick={() => file.current?.click()} className="mt-4 min-h-12 w-full rounded-full bg-gold text-sm font-medium text-obsidian">בחירת קובץ (xlsx או csv)</button>
            <div className="mt-5 text-sm">או מדביקים כאן את השורות</div>
            <textarea value={text} onChange={e => setText(e.target.value)} rows={5} aria-label="הדבקת שורות מהגיליון" placeholder={'יין, יקב, בציר, כמות\nקברנה סוביניון, ירדן, 2019, 2'}
              className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-base outline-none placeholder:text-mist/60 focus:border-gold/60" />
            <button type="button" disabled={!text.trim()} onClick={() => take(plan(rowsOf(parseCsv(text))))} className="mt-2 min-h-11 rounded-full border border-white/15 px-5 text-sm disabled:opacity-40">לבדוק את השורות</button>
          </>
        ) : (
          <>
            <p className="mt-1 pe-12 text-sm text-mist">{rows.length === 1 ? 'יין אחד' : `${rows.length} יינות`} בקובץ. מסמנים את מה שמוסיפים.</p>
            <ul className="mt-3 grid gap-1" aria-label="היינות בקובץ">
              {rows.map((p, i) => (
                <li key={i}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl p-1.5 hover:bg-white/[0.04]">
                    <input type="checkbox" checked={!off.has(i)} onChange={() => { const n = new Set(off); if (n.has(i)) n.delete(i); else n.add(i); setOff(n) }} className="h-5 w-5 shrink-0 accent-[#c9a24d]" />
                    <BottleImage wine={p.wine} className="h-11 w-auto shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.wine.name} <span className="num text-mist">{p.wine.vintage}</span></span>
                      <span className="block truncate text-xs text-mist">{[p.wine.winery, TYPE_LABEL[p.wine.type]].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="num shrink-0 text-sm">×{p.row.qty}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${p.found ? 'bg-gold/15 text-gold-2' : 'border border-white/15 text-mist'}`}>{p.found ? 'מהמאגר' : 'יין חדש'}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={!count} onClick={add} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian disabled:opacity-40">{count === 1 ? 'להוסיף בקבוק אחד' : `להוסיף ${count} בקבוקים`}</button>
              <button type="button" onClick={() => setRows(null)} className="min-h-12 rounded-full border border-white/15 px-5 text-sm">קובץ אחר</button>
            </div>
          </>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-[#f0a8a0]">{err}</p>}
      </div>
    </Sheet>
  )
}

/* ───────────────────────── at a restaurant ───────────────────────── */

export function MenuSheet() {
  const { s } = useCellar()
  const { tool, setTool, setPeek, setQuiz } = useUi()
  const open = tool === 'menu'
  const [text, setText] = useState('')
  const [items, setItems] = useState<MenuItem[] | null>(null)
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const photo = useRef<HTMLInputElement>(null)
  useEffect(() => { canRecognize().then(setAi).catch(() => setAi(false)) }, [])
  useEffect(() => { if (open) { setErr(''); setBusy(false) } }, [open])

  const js = useMemo(() => (items ? judge(items, s.prefs ?? {}) : []), [items, s.prefs])
  const best = useMemo(() => picks(js), [js])
  // with no taste to go by, "for you" would only be a guess
  const tasteKnown = js.some(j => j.fit !== 0)
  const fair = tasteKnown ? best.fair : js.filter(j => j.times).sort((a, b) => a.times! - b.times!).slice(0, 3)
  const read = () => {
    const xs = parseMenu(text)
    if (!xs.length) { setErr('לא מצאנו יינות בטקסט. כל יין בשורה משלו, עם המחיר בסוף השורה.'); return }
    setErr(''); setItems(xs)
  }
  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    setBusy(true); setErr('')
    try {
      const xs = fromPhoto(await readWineList(f))
      if (!xs.length) setErr('לא הצלחנו לקרוא יינות בתמונה. אפשר לצלם שוב, קרוב וישר יותר.')
      else setItems(xs)
    } catch (e) { const m = aiError(e); setErr(m.startsWith('לא הצלחנו לזהות') ? 'לא הצלחנו לקרוא את הרשימה. נסו תמונה חדה וישרה יותר.' : m) } finally { setBusy(false) }
  }
  const fitTag = (j: Judged) => j.fit >= 12 ? 'בדיוק הטעם שלך' : j.fit >= 4 ? 'מתאים לטעם שלך' : j.fit <= -15 ? 'פחות הסגנון שלך' : ''
  const Line = ({ j, why }: { j: Judged; why?: 'fit' | 'fair' }) => (
    <li>
      <button type="button" disabled={!j.known} onClick={() => j.known && setPeek(j.wine)} className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-start enabled:hover:bg-white/[0.04]">
        {j.known ? <BottleImage wine={j.wine} className="h-11 w-auto shrink-0" /> : <span className="h-11 w-6 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{j.item.name}{j.item.vintage ? <span className="num text-mist"> {j.item.vintage}</span> : null}</span>
          <span className="block text-xs text-mist">
            {[j.item.bottle && `במסעדה ${ils(j.item.bottle)}`, j.item.glass && `כוס ${ils(j.item.glass)}`, j.store && `${j.shelf ? 'בחנות' : 'בערך'} ${ils(j.store)}`].filter(Boolean).join(' · ') || 'אין מחיר'}
          </span>
          {why === 'fit' && fitTag(j) && <span className="block text-xs text-gold-2">{fitTag(j)}</span>}
        </span>
        {j.times ? <span className={`num shrink-0 text-sm ${j.times <= 2 ? 'text-gold-2' : j.times >= 3 ? 'text-[#f0a8a0]' : ''}`}>פי {j.times}</span> : null}
      </button>
    </li>
  )

  return (
    <Sheet open={open} onClose={() => setTool(null)} label="במסעדה" wide>
      <div className="p-5 sm:p-7" data-menu>
        <h2 className="font-display text-3xl">במסעדה</h2>
        {!items ? (
          <>
            <p className="mt-1 pe-12 text-sm text-mist">רשימת היינות של המסעדה: אלכס אומר מה מתאים לטעם שלך, ומה המחיר לעומת החנות.</p>
            {ai && (
              <>
                <input ref={photo} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="צילום רשימת היינות" onChange={e => onPhoto(e.target.files?.[0])} />
                <button type="button" disabled={busy} onClick={() => photo.current?.click()} className="mt-4 min-h-12 w-full rounded-full bg-gold text-sm font-medium text-obsidian disabled:opacity-60">{busy ? 'קוראים את הרשימה…' : 'צילום רשימת היינות'}</button>
                <div className="mt-5 text-sm">או מקלידים או מדביקים</div>
              </>
            )}
            <textarea value={text} onChange={e => setText(e.target.value)} rows={7} aria-label="רשימת היינות של המסעדה" placeholder={'יינות אדומים\nירדן קברנה סוביניון 2019 ... 320\nקסטל גראנד וין 2018  65 / 590'}
              className="mt-3 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-base outline-none placeholder:text-mist/60 focus:border-gold/60" />
            {!ai && <p className="mt-1.5 text-xs text-mist">טיפ: באייפון אפשר לכוון את המצלמה אל התפריט, ללחוץ על סמל הטקסט (Live Text), לסמן ולהעתיק, ולהדביק כאן.</p>}
            <button type="button" disabled={!text.trim()} onClick={read} className="mt-3 min-h-12 w-full rounded-full border border-gold/50 text-sm text-gold-2 disabled:opacity-40">מה כדאי להזמין?</button>
          </>
        ) : (
          <>
            <p className="mt-1 pe-12 text-sm text-mist">{items.length === 1 ? 'יין אחד ברשימה' : `${items.length} יינות ברשימה`}, {js.filter(j => j.known).length} מהם אלכס מכיר. ״פי 2״ אומר כפול ממחיר החנות.</p>
            {!tasteKnown && <p className="mt-3 text-sm">כדי שאלכס יגיד מה מתאים לטעם שלך, צריך לענות על שאלון הטעם. <button type="button" onClick={() => { setTool(null); setQuiz(true) }} className="min-h-10 text-gold-2 underline">לשאלון</button></p>}
            {tasteKnown && best.fits.length > 0 && <section className="mt-4" aria-labelledby="m-fit"><h3 id="m-fit" className="text-sm text-gold-2">הכי מתאים לך</h3><ul className="mt-1 grid gap-1">{best.fits.map((j, i) => <Line key={i} j={j} why="fit" />)}</ul></section>}
            {fair.length > 0 && <section className="mt-4" aria-labelledby="m-fair"><h3 id="m-fair" className="text-sm text-gold-2">הכי משתלם</h3><ul className="mt-1 grid gap-1">{fair.map((j, i) => <Line key={i} j={j} why="fair" />)}</ul></section>}
            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-2 text-sm">כל הרשימה</summary>
              <ul className="grid gap-1">{js.map((j, i) => <Line key={i} j={j} />)}</ul>
            </details>
            <button type="button" onClick={() => setItems(null)} className="mt-4 min-h-11 rounded-full border border-white/15 px-5 text-sm">רשימה אחרת</button>
          </>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-[#f0a8a0]">{err}</p>}
      </div>
    </Sheet>
  )
}
