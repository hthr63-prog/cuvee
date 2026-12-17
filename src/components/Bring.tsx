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
import { readText, warmOcr } from '../lib/ocr'
import { BottleImage } from './BottleImage'
import { TastingForm } from './TastingForm'
import { sameWine, wish } from '../lib/shop'
import type { Tasting } from '../lib/types'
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
  const { s, wine, dispatch } = useCellar()
  const { tool, setTool, setPeek, setQuiz, say } = useUi()
  const [liked, setLiked] = useState<Judged | null>(null)
  const saveLiked = (t: Tasting) => {
    if (!liked) return
    const w = liked.wine
    // the same wine already in the cellar or the journal: the tasting goes with it
    const mine = [...s.fridges.flatMap(f => f.bottles.map(b => b.wineId)), ...s.journal.map(j => j.wineId), ...s.customWines.map(c => c.id)]
      .map(id => wine(id)).find(x => x && sameWine(x, w) && x.vintage === w.vintage)
    if (mine) { dispatch({ t: 'taste', tasting: { ...t, wineId: mine.id } }); say(`נשמר ביומן · ${w.name} · ${t.score} נק׳`); setLiked(null); return }
    // a wine the cellar doesn't know yet is kept with the tasting, so the journal can show it
    dispatch({ t: 'taste', tasting: t, ...(wine(w.id) ? {} : { wine: { ...w, custom: true } }) })
    say(`נשמר ביומן · ${w.name} · ${t.score} נק׳`)
    setLiked(null)
  }
  const open = tool === 'menu'
  const [text, setText] = useState('')
  const [items, setItems] = useState<MenuItem[] | null>(null)
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState<false | number>(false)
  const [err, setErr] = useState('')
  const [fromCam, setFromCam] = useState(false)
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
  // in the Claude version Claude reads the photo; everywhere else the phone reads it itself
  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    setBusy(0); setErr('')
    try {
      if (ai) {
        try {
          const xs = fromPhoto(await readWineList(f))
          if (xs.length) { setFromCam(true); setItems(xs); return }
        } catch (e) { if ((e as { code?: string })?.code === 'cancelled') return }
      }
      const raw = await readText(f, p => setBusy(p))
      const xs = parseMenu(raw)
      setText(raw.trim())
      if (!xs.length) { setErr('לא הצלחנו לקרוא יינות בתמונה. כדאי לצלם קרוב יותר, ישר ובאור טוב, דף אחד בכל פעם. אפשר גם לתקן את הטקסט למטה.'); return }
      setFromCam(true); setItems(xs)
    } catch (e) { const m = aiError(e); setErr(m && !m.startsWith('לא הצלחנו לזהות') ? m : 'לא הצלחנו לקרוא את התמונה. נסו שוב, עם תמונה חדה וישרה.') } finally { setBusy(false) }
  }
  const fitTag = (j: Judged) => j.fit >= 12 ? 'בדיוק הטעם שלך' : j.fit >= 4 ? 'מתאים לטעם שלך' : j.fit <= -15 ? 'פחות הסגנון שלך' : ''
  const Line = ({ j, why }: { j: Judged; why?: 'fit' | 'fair' }) => (
    <li className="flex items-center gap-1">
      <button type="button" disabled={!j.known} onClick={() => j.known && setPeek(j.wine)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-1.5 text-start enabled:hover:bg-white/[0.04]">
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
      <button type="button" onClick={() => setLiked(j)} aria-label={`אהבתי את ${j.item.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mist hover:text-gold-2" data-liked>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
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
            <input ref={photo} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={e => { onPhoto(e.target.files?.[0]); e.target.value = '' }} data-menu-photo />
            <button type="button" disabled={busy !== false} onClick={() => photo.current?.click()} onPointerDown={() => { if (!ai) warmOcr() }}
              className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-gold text-[15px] font-medium text-obsidian disabled:opacity-70">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>
              {busy === false ? 'צילום התפריט' : busy > 0 ? `קוראים את התפריט… ${Math.round(busy * 100)}%` : 'קוראים את התפריט…'}
            </button>
            <p className="mt-1.5 text-xs text-mist">{ai ? 'מצלמים את דף היינות, או בוחרים תמונה מהגלריה.' : 'מצלמים את דף היינות, או בוחרים תמונה מהגלריה. התמונה נקראת בטלפון עצמו ולא נשלחת לשום מקום. בפעם הראשונה זה לוקח כמה שניות.'}</p>
            <details className="mt-4" open={!!text}>
              <summary className="min-h-11 cursor-pointer py-2 text-sm">{text ? 'הטקסט שנקרא (אפשר לתקן)' : 'או מקלידים או מדביקים'}</summary>
            <textarea value={text} onChange={e => setText(e.target.value)} rows={7} aria-label="רשימת היינות של המסעדה" placeholder={'יינות אדומים\nירדן קברנה סוביניון 2019 ... 320\nקסטל גראנד וין 2018  65 / 590'}
              className="mt-1 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-base outline-none placeholder:text-mist/60 focus:border-gold/60" />
            <button type="button" disabled={!text.trim()} onClick={read} className="mt-2 min-h-12 w-full rounded-full border border-gold/50 text-sm text-gold-2 disabled:opacity-40">מה כדאי להזמין?</button>
            </details>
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
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setItems(null); setText(''); setFromCam(false) }} className="min-h-11 rounded-full border border-white/15 px-5 text-sm">רשימה אחרת</button>
              {fromCam && text && <button type="button" onClick={() => setItems(null)} className="min-h-11 rounded-full border border-white/15 px-5 text-sm">תיקון הטקסט שנקרא</button>}
            </div>
          </>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-[#f0a8a0]">{err}</p>}
      </div>
      <Sheet open={!!liked} onClose={() => setLiked(null)} label="אהבתי במסעדה" wide>
        {liked && (
          <div className="p-5 sm:p-7">
            <h2 className="font-display text-3xl">אהבתי</h2>
            <p className="mt-1 mb-4 text-mist">{liked.item.name}{liked.item.vintage ? ` ${liked.item.vintage}` : ''}. נשמר ביומן הטעימות. בשדה ״איפה״ אפשר להוסיף את שם המסעדה.</p>
            {liked.known && (
              <button type="button" onClick={() => { dispatch({ t: 'wish-add', wish: wish(liked.wine) }); say(`${liked.wine.name} ברשימת הקניות${liked.store ? ` · בחנות ${ils(liked.store)}` : ''}`) }}
                disabled={!!s.wish?.some(x => x.id === liked.wine.id)} className="mb-5 min-h-11 rounded-full border border-gold/50 px-5 text-sm text-gold-2 disabled:opacity-50">
                {s.wish?.some(x => x.id === liked.wine.id) ? 'כבר ברשימת הקניות' : `גם לרשימת הקניות${liked.store ? ` (בחנות ${ils(liked.store)})` : ''}`}
              </button>
            )}
            <TastingForm key={liked.item.name} wine={liked.wine} initial={{ place: 'במסעדה', score: 90 }} onSave={saveLiked} />
          </div>
        )}
      </Sheet>
    </Sheet>
  )
}
