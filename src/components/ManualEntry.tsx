import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BottleSize, Kashrut, Wine, WineType } from '../lib/types'
import { KASHRUT_LABEL, KASHRUT_ORDER, SIZES, SIZE_LABEL, SIZE_SHORT } from '../lib/bottle'
import { ALL_WINES, SHOP_KEYS, SHOP_NAMES, WINERIES, type CatalogWine, type Winery } from '../data/catalog'
import { norm } from '../lib/sommelier/text'
import { TYPE_LABEL, YEAR } from '../lib/logic'
import { cutoutBottle, photoToDataUrl } from '../lib/photo'
import { aiError, canAsk, canRecognize, describeWine, recognize, searchWines, type Recognized, type WebHit } from '../lib/ai'
import { catalogWine, composeWine, matchCatalog, shelf } from '../lib/compose'
import { BottleImage } from './BottleImage'

const YEARS = Array.from({ length: 30 }, (_, i) => YEAR - i)

// search text for every catalogue wine, built once
let INDEX: { w: Winery; x: CatalogWine; text: string; name: string }[] | null = null
const index = () => INDEX ??= ALL_WINES.map(({ w, x }) => ({ w, x, name: norm(x.name), text: norm([x.name, x.en, w.name, w.en, x.varietal, x.region ?? w.region, x.country ?? w.country, x.kosher ? 'כשר' : '', x.mevushal ? 'מבושל' : '', x.size ? SIZE_SHORT[x.size as BottleSize] + ' ' + x.size : ''].join(' ')) }))
/** " · כשר מבושל · מגנום" */
const tags = (x: CatalogWine) => (x.mevushal ? ' · כשר מבושל' : x.kosher ? ' · כשר' : '') + (x.size ? ` · ${SIZE_SHORT[x.size as BottleSize] || x.size + ' מ״ל'}` : '')
// a Hebrew prefix letter (ו ה ב ל מ ש כ) may stick to a word
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// and the query may carry one too: "מרקנאטי" is "from Recanati"
const tokenRe = (t: string) => new RegExp(`(^|\\s)[והבלמשכ]?(?:${esc(t)}${/^[והבלמשכ]/.test(t) && t.length > 3 ? '|' + esc(t.slice(1)) : ''})`)
export function searchCatalog(q: string) {
  const toks = norm(q).split(/\s+/).filter(Boolean)
  if (!toks.length) return []
  const res = toks.map(tokenRe)
  return index().filter(e => res.every(r => r.test(e.text))).map(e => {
    let s = 0
    if (e.name.startsWith(toks[0])) s += 4
    if (res.every(r => r.test(e.name))) s += 3
    if (e.x.shops) s += 1
    return { ...e, s }
  }).sort((a, b) => b.s - a.s || a.x.name.length - b.x.name.length)
}
/** "₪59.90 · בנא משקאות" for a catalogue wine on a shelf */
const shelfLine = (x: CatalogWine) => {
  const l = SHOP_KEYS.filter(s => x.shops?.[s]).map(s => ({ s, p: x.shops![s]![1] })).sort((a, b) => a.p - b.p)
  return l.length ? `₪${l[0].p % 1 ? l[0].p.toFixed(2) : l[0].p} · ${SHOP_NAMES[l[0].s]}${l.length > 1 ? ' ועוד' : ''}` : x.price ? `~₪${x.price}` : ''
}
const BIG = [...WINERIES].sort((a, b) => b.wines.length - a.wines.length).slice(0, 18)

/**
 * Pick a winery, then one of its wines and the vintage — or type an unlisted
 * boutique wine. A photo from the gallery is sent for recognition (inside
 * Claude), fills in the details, and becomes the bottle itself when the
 * background can be cut away.
 */
export function ManualEntry({ onChange }: { onChange: (w: Wine | null) => void }) {
  const [q, setQ] = useState('')
  const [winery, setWinery] = useState<Winery | null>(null)
  const [pick, setPick] = useState<CatalogWine | null>(null)
  const [more, setMore] = useState(false)
  const [custom, setCustom] = useState(false)
  const [vintage, setVintage] = useState(YEAR - 4)
  const [price, setPrice] = useState('')
  const [kashrut, setKashrut] = useState<Kashrut | ''>('')
  const [size, setSize] = useState<BottleSize>(750)
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [cutout, setCutout] = useState<string | null>(null)
  const [ai, setAi] = useState<Recognized | null>(null)
  const [aiState, setAiState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [aiMsg, setAiMsg] = useState('')
  const [canAI, setCanAI] = useState(false)
  const [canWeb, setCanWeb] = useState(false)
  const [web, setWeb] = useState<{ q: string; state: 'idle' | 'busy' | 'done' | 'error'; hits: WebHit[] }>({ q: '', state: 'idle', hits: [] })
  const webCtl = useRef<AbortController | null>(null)
  const [f, setF] = useState({ name: '', winery: '', varietal: '', region: '', country: 'ישראל', type: 'red' as WineType })
  const file = useRef<HTMLInputElement>(null)
  const ctl = useRef<AbortController | null>(null)

  useEffect(() => { canRecognize().then(setCanAI); canAsk().then(setCanWeb) }, [])

  // anything not in the local list: ask Claude for real wines that match, once typing pauses
  useEffect(() => {
    const t = q.trim()
    webCtl.current?.abort()
    if (!canWeb || t.length < 3) { setWeb({ q: t, state: 'idle', hits: [] }); return }
    const c = new AbortController(); webCtl.current = c
    const timer = setTimeout(async () => {
      setWeb({ q: t, state: 'busy', hits: [] })
      try {
        const hits = await searchWines(t, c.signal)
        if (!c.signal.aborted) setWeb({ q: t, state: 'done', hits })
      } catch (e) {
        if (!c.signal.aborted) setWeb({ q: t, state: (e as { code?: string })?.code === 'cancelled' ? 'idle' : 'error', hits: [] })
      }
    }, 750)
    return () => { clearTimeout(timer); c.abort() }
  }, [q, canWeb])

  const pickWeb = async (h: WebHit) => {
    setCustom(true); setWinery(null); setPick(null); setQ('')
    setF({ name: h.name, winery: h.winery, varietal: h.varietal, region: h.region, country: h.country || 'ישראל', type: h.type })
    if (h.price) setPrice(String(h.price))
    setAi({ found: true, confidence: 0.6, bottleBox: null, labelBox: null, wine: { ...h, vintage } })
    ctl.current?.abort()
    const c = new AbortController(); ctl.current = c
    setAiState('busy'); setAiMsg('מביא את פרטי היין…')
    try {
      const rec = await describeWine(h, vintage, c.signal)
      if (c.signal.aborted) return
      setAi({ ...rec, wine: { ...rec.wine, name: h.name, nameEn: h.nameEn, winery: h.winery, wineryEn: h.wineryEn, vintage } })
      setAiState('done'); setAiMsg(`הפרטים מולאו: ${h.winery ? h.winery + ' · ' : ''}${h.name}`)
    } catch (e) {
      if (c.signal.aborted) return
      setAiState('error'); setAiMsg(aiError(e))
    }
  }
  const webPreviews = useMemo(() => web.hits.map(h => ({ h, w: composeWine({ name: h.name, nameEn: h.nameEn, wineryEn: h.wineryEn, winery: h.winery, region: h.region, country: h.country, varietal: h.varietal, type: h.type, price: h.price }, YEAR - 3, { shape: h.shape, glass: h.glass, capsule: h.capsule, label: h.label }) })), [web.hits])
  useEffect(() => () => ctl.current?.abort(), [])

  const onPhoto = async (x: File) => {
    const url = await photoToDataUrl(x, 1000)
    setPhoto(url); setCutout(null); setAi(null); setAiMsg('')
    if (!canAI) {
      setAiState('idle')
      setCutout(await cutoutBottle(url).catch(() => null))
      return
    }
    ctl.current?.abort()
    const c = new AbortController(); ctl.current = c
    setAiState('busy')
    try {
      const rec = await recognize([x], c.signal)
      if (c.signal.aborted) return
      setAi(rec)
      const r = rec.wine
      const m = matchCatalog(r)
      if (m) { setCustom(false); setWinery(m.winery); setPick(m.wine) }
      else { setCustom(true); setF({ name: r.name, winery: r.winery ?? '', varietal: r.varietal ?? '', region: r.region ?? '', country: r.country || 'ישראל', type: r.type }) }
      if (r.vintage) setVintage(r.vintage)
      if (r.price) setPrice(String(r.price))
      setAiState('done')
      setAiMsg(rec.found ? `זוהה: ${r.winery ? r.winery + ' · ' : ''}${r.name}${r.vintage ? ' ' + r.vintage : ''}` : 'התווית לא ברורה. מילאנו הערכה, כדאי לבדוק.')
      setCutout(await cutoutBottle(url, rec.bottleBox).catch(() => null))
    } catch (e) {
      if (c.signal.aborted) return
      setAiState('error'); setAiMsg(aiError(e))
      setCutout(await cutoutBottle(url).catch(() => null))
    }
  }

  const hits = useMemo(() => {
    const t = q.trim()
    if (!t) return { wineries: BIG, wines: [] as { w: Winery; x: CatalogWine }[], total: 0 }
    const all = searchCatalog(t)
    const tn = norm(t)
    const tr = tokenRe(tn)
    const wineries = WINERIES.filter(w => tr.test(norm(w.name + ' ' + w.en))).slice(0, 6)
    return { wineries, wines: all.slice(0, 30), total: all.length }
  }, [q])

  const wine: Wine | null = useMemo(() => {
    const base = custom
      ? { name: f.name.trim(), nameEn: ai?.wine.nameEn ?? '', wineryEn: ai?.wine.wineryEn ?? '', winery: f.winery.trim() || 'יקב בוטיק', region: f.region, country: f.country, varietal: f.varietal, type: f.type, price: +price || 0 }
      : winery && pick
        ? { name: pick.name, nameEn: pick.en, wineryEn: winery.en, winery: winery.name, region: pick.region ?? winery.region, country: pick.country ?? winery.country, varietal: pick.varietal, type: pick.type, price: +price || pick.price || 0 }
        : null
    if (!base || !base.name) return null
    // recognition knows this wine's own window, structure and colours; the user keeps the vintage
    const r = ai?.wine
    const dv = vintage - (r?.vintage ?? vintage)
    const extra: Partial<Wine> = r && r.type === base.type ? {
      abv: r.abv, drinkFrom: r.drinkFrom && r.drinkFrom + dv, peakFrom: r.peakFrom && r.peakFrom + dv, peakTo: r.peakTo && r.peakTo + dv, drinkTo: r.drinkTo && r.drinkTo + dv,
      serveTemp: r.serveTemp, decant: r.decant, body: r.body, tannin: r.tannin, acidity: r.acidity, sweetness: r.sweetness, oak: r.oak,
      notes: r.notes, pairings: r.pairings, shape: r.shape, glass: r.glass, capsule: r.capsule, label: r.label,
    } : {}
    const shop = !custom && pick ? shelf(pick) : null
    const w = composeWine(base, vintage, { ...(shop ? { market: shop } : {}), ...(kashrut ? { kashrut, kosher: kashrut !== 'no' } : {}), ...(size !== 750 ? { size } : {}), ...(!custom && pick?.sweetness ? { sweetness: pick.sweetness } : {}), ...extra }, notes)
    return { ...w, photo: cutout ? undefined : photo ?? undefined, cutout: cutout ?? undefined }
  }, [custom, f, winery, pick, vintage, price, notes, photo, cutout, ai, kashrut, size])
  // a catalogue wine brings what the store knows: kashrut and bottle size
  useEffect(() => { if (pick) { setKashrut(pick.mevushal ? 'mevushal' : pick.kosher ? 'kosher' : ''); setSize((pick.size ?? 750) as BottleSize) } }, [pick])

  useEffect(() => { onChange(wine) }, [wine, onChange])

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(o => ({ ...o, [k]: e.target.value }))
  const choose = (w: Winery, x: CatalogWine) => { setWinery(w); setPick(x); setCustom(false); setMore(false); if (x.vintage) setVintage(x.vintage) }
  const clearPhoto = () => { ctl.current?.abort(); setPhoto(null); setCutout(null); setAi(null); setAiState('idle'); setAiMsg('') }

  return (
    <div className="grid gap-4">
      {/* a photo: recognised by Claude, and cut out to become the bottle */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center gap-3">
          <div className="relative flex h-20 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-black/40">
            {cutout ? <img src={cutout} alt="" className="h-full w-full object-contain" /> : photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <svg viewBox="0 0 24 24" className="h-6 w-6 text-mist" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 17-5-5-9 8" /></svg>}
            {aiState === 'busy' && (
              <motion.span className="absolute inset-x-0 h-6 bg-gradient-to-b from-transparent to-gold-2/40" animate={{ top: ['-20%', '100%'] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}>
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gold-2 shadow-[0_0_10px_2px_rgb(229_193_88/.8)]" />
              </motion.span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm">תמונת בקבוק או תווית</div>
            <div className="text-xs text-mist">
              {aiState === 'busy' ? 'מזהה את היין מהתמונה…' : canAI ? 'מהגלריה או מהמצלמה. היין יזוהה והפרטים יתמלאו לבד.' : 'מהגלריה או מהמצלמה. התמונה תהפוך לבקבוק במקרר.'}
            </div>
          </div>
          <button type="button" onClick={() => file.current?.click()} className="min-h-10 shrink-0 rounded-full border border-gold/40 px-4 text-sm text-gold-2 hover:bg-gold/10">{photo ? 'החלפה' : 'בחירת תמונה'}</button>
          {photo && <button type="button" onClick={clearPhoto} className="min-h-10 shrink-0 px-2 text-sm text-mist" aria-label="הסרת תמונה">✕</button>}
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={e => { const x = e.target.files?.[0]; if (x) onPhoto(x); e.target.value = '' }} />
        </div>
        <AnimatePresence>
          {aiMsg && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`mt-2 text-sm ${aiState === 'error' ? 'text-[#e07a5f]' : 'text-gold-2'}`}>
              {aiState === 'done' && '✓ '}{aiMsg}{aiState === 'done' && ai && <span className="num text-mist"> · ביטחון {Math.round(ai.confidence * 100)}%</span>}
            </motion.p>
          )}
        </AnimatePresence>
        {photo && !cutout && aiState !== 'busy' && <p className="mt-1 text-xs text-mist">לא הצלחנו להפריד את הבקבוק מהרקע, אז התמונה תודפס כתווית על הבקבוק. תמונה על רקע חלק עובדת הכי טוב.</p>}
      </div>

      <div className="inline-flex w-max rounded-full border border-white/10 bg-white/[0.03] p-1 text-sm">
        {[false, true].map(c => (
          <button key={String(c)} type="button" onClick={() => setCustom(c)} className="relative min-h-9 rounded-full px-4">
            {custom === c && <motion.span layoutId="m-mode" className="absolute inset-0 rounded-full bg-white/10" />}
            <span className="relative">{c ? 'יין שלא ברשימה' : 'בחירה מהרשימה'}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {!custom ? (
          <motion.div key="list" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-3">
            {!winery ? (
              <>
                <input id="m-q" className="field" type="search" enterKeyHint="search" autoComplete="off" placeholder={canWeb ? "חיפוש כל יין בעולם: שם, יקב או זן" : `חיפוש בין ${ALL_WINES.length.toLocaleString('he-IL')} יינות: שם, יקב או זן`} value={q} onChange={e => setQ(e.target.value)} />
                {!q.trim() && <p className="-mt-1 text-xs text-mist">כל היינות של בנא משקאות, יין בעיר ומנדלסון, עם המחיר על המדף. אפשר לכתוב גם כמה מילים, למשל ״ירדן קברנה״ או ״רוזה כשר״.</p>}
                <ul className="grid max-h-96 gap-1 overflow-y-auto overscroll-contain pe-1">
                  {hits.total > 0 && <li className="px-2 text-xs text-mist"><span className="num">{hits.total}</span> יינות{hits.total > hits.wines.length ? `, מוצגים ${hits.wines.length} הראשונים` : ''}</li>}
                  {hits.wines.map(({ w, x }) => (
                    <li key={w.name + '|' + x.name + (x.size ?? '')}>
                      <button type="button" onClick={() => { choose(w, x); setQ('') }} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start hover:bg-white/[0.06]">
                        <BottleImage wine={catalogWine(w, x, x.vintage ?? vintage)} className="h-16 shrink-0" />
                        <span className="min-w-0 flex-1"><span className="block truncate">{x.name}</span><span className="block truncate text-xs text-mist">{w.name} · {TYPE_LABEL[x.type]}{x.varietal ? ` · ${x.varietal}` : ''}{tags(x)}</span></span>
                        {shelfLine(x) && <span className="num shrink-0 text-xs text-mist">{shelfLine(x)}</span>}
                      </button>
                    </li>
                  ))}
                  {canWeb && q.trim().length >= 3 && (
                    <li className="flex items-center gap-2 px-2 pt-2 text-xs text-mist">
                      <span>מכל היינות בעולם</span>
                      {web.state === 'busy' && <motion.span className="h-1 w-16 overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full w-1/2 rounded-full bg-gold-2" animate={{ x: ['-100%', '200%'] }} transition={{ repeat: Infinity, duration: 1 }} /></motion.span>}
                      {web.state === 'error' && <span className="text-[#e07a5f]">החיפוש לא זמין כרגע</span>}
                      {web.state === 'done' && !web.hits.length && <span>לא נמצאו יינות נוספים</span>}
                    </li>
                  )}
                  {webPreviews.map(({ h, w }) => (
                    <li key={h.wineryEn + h.nameEn + h.name}>
                      <button type="button" onClick={() => pickWeb(h)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start hover:bg-white/[0.06]">
                        <BottleImage wine={w} className="h-16 shrink-0" />
                        <span className="min-w-0 flex-1"><span className="block truncate">{h.name}</span><span className="block truncate text-xs text-mist">{h.winery}{h.region ? ` · ${h.region}` : ''} · {TYPE_LABEL[h.type]}{h.varietal ? ` · ${h.varietal}` : ''}</span></span>
                        {h.price > 0 && <span className="num shrink-0 text-xs text-mist">~₪{h.price}</span>}
                      </button>
                    </li>
                  ))}
                  {hits.wines.length + webPreviews.length > 0 && hits.wineries.length > 0 && <li className="px-2 pt-2 text-xs text-mist">יקבים</li>}
                  {!q.trim() && <li className="px-2 pt-1 text-xs text-mist">יקבים גדולים</li>}
                  {hits.wineries.map(w => (
                    <li key={w.name}>
                      <button type="button" onClick={() => { setWinery(w); setPick(null); setQ(''); setMore(false) }} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start hover:bg-white/[0.06]">
                        <span className="flex h-14 shrink-0 items-end -space-x-2.5" aria-hidden>
                          {w.wines.slice(0, 3).map(x => <BottleImage key={x.name + (x.size ?? '')} wine={catalogWine(w, x, vintage)} className="h-14" />)}
                        </span>
                        <span className="min-w-0 flex-1"><span className="block truncate">{w.name}</span><span className="block truncate text-xs text-mist">{[w.region, w.country].filter(Boolean).join(' · ')}</span></span>
                        <span className="num shrink-0 text-xs text-mist">{w.wines.length} יינות ←</span>
                      </button>
                    </li>
                  ))}
                  {!hits.wines.length && !hits.wineries.length && !webPreviews.length && web.state !== 'busy' && <li className="px-3 py-4 text-sm text-mist">לא נמצא. אפשר לעבור ל"יין שלא ברשימה".</li>}
                </ul>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { setWinery(null); setPick(null) }} className="flex min-h-10 items-center gap-2 text-sm text-mist hover:text-alabaster">→ <span className="text-alabaster">{winery.name}</span> · כל היקבים</button>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {winery.wines.slice(0, more ? undefined : 24).map(x => (
                    <li key={x.name + (x.size ?? '')}>
                      <button type="button" onClick={() => { setPick(x); if (x.vintage) setVintage(x.vintage) }} aria-pressed={pick === x}
                        className={`flex h-full w-full flex-col items-center gap-1 rounded-xl border px-2 pt-3 pb-2.5 text-center transition ${pick === x ? 'border-gold/70 bg-gold/10' : 'border-white/10 hover:border-white/25'}`}>
                        <BottleImage wine={catalogWine(winery, x, vintage)} className="h-24" />
                        <span className="block text-sm leading-tight">{x.name}</span>
                        <span className="block text-xs text-mist">{TYPE_LABEL[x.type]}{x.varietal ? ` · ${x.varietal}` : ''}{tags(x)}</span>
                        {shelfLine(x) && <span className="num block text-xs text-gold-2/80">{shelfLine(x)}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
                {!more && winery.wines.length > 24 && <button type="button" onClick={() => setMore(true)} className="min-h-10 rounded-full border border-white/10 text-sm text-mist hover:text-alabaster">עוד {winery.wines.length - 24} יינות של {winery.name}</button>}
              </>
            )}
          </motion.div>
        ) : (
          <motion.div key="custom" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid grid-cols-2 gap-3">
            <label className="col-span-2 grid gap-1 text-xs text-mist">שם היין *<input id="m-name" className="field" value={f.name} onChange={set('name')} placeholder="למשל: בלנד אדום, חבית 7" /></label>
            <label className="grid gap-1 text-xs text-mist">יקב<input id="m-winery" list="m-wineries" className="field" value={f.winery} onChange={set('winery')} placeholder="יקב משפחתי" /></label>
            <datalist id="m-wineries">{WINERIES.map(w => <option key={w.name} value={w.name} />)}</datalist>
            <label className="grid gap-1 text-xs text-mist">סוג<select id="m-type" className="field" value={f.type} onChange={set('type')}>{(Object.keys(TYPE_LABEL) as WineType[]).map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></label>
            <label className="grid gap-1 text-xs text-mist">זן<input id="m-varietal" className="field" value={f.varietal} onChange={set('varietal')} placeholder="מרסלאן" /></label>
            <label className="grid gap-1 text-xs text-mist">אזור<input id="m-region" className="field" value={f.region} onChange={set('region')} placeholder="גליל עליון" /></label>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs text-mist">בציר
          <select id="m-vintage" className="field num" value={vintage} onChange={e => setVintage(+e.target.value)}>{YEARS.map(y => <option key={y} value={y}>{y}</option>)}</select>
        </label>
        <label className="grid gap-1 text-xs text-mist">מחיר ₪ (לא חובה)<input id="m-price" className="field num" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} placeholder={pick?.price ? String(pick.price) : ''} /></label>
        <label className="grid gap-1 text-xs text-mist">כשרות
          <select id="m-kosher" className="field" value={kashrut} onChange={e => setKashrut(e.target.value as Kashrut | '')}><option value="">לא מוגדר</option>{KASHRUT_ORDER.map(k => <option key={k} value={k}>{KASHRUT_LABEL[k]}</option>)}</select>
        </label>
        <label className="grid gap-1 text-xs text-mist">גודל בקבוק
          <select id="m-size" className="field" value={size} onChange={e => setSize(+e.target.value as BottleSize)}>{SIZES.map(z => <option key={z} value={z}>{SIZE_LABEL[z]}</option>)}</select>
        </label>
        <label className="col-span-2 grid gap-1 text-xs text-mist">הערות<input id="m-notes" className="field" value={notes} onChange={e => setNotes(e.target.value)} placeholder="מתנה מחבר, מהדורה מוגבלת…" /></label>
      </div>
    </div>
  )
}
