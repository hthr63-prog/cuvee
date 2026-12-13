import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Slot, Wine } from '../lib/types'
import { MARKET, WINES } from '../data/winesData'
import { TYPE_LABEL, YEAR, anyFree, ils, bestZone, freeSlot, key, occupancy, uid } from '../lib/logic'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { Sheet } from './Sheet'
import { BottleImage } from './BottleImage'
import { MagneticButton } from './MagneticButton'
import { ManualEntry } from './ManualEntry'
import { ScanMany } from './ScanMany'
import { WishButton } from './Shopping'
import { findInCatalog } from '../lib/catalogSearch'
import { cropLabel, cutoutBottle, photoToDataUrl } from '../lib/photo'
import { aiError, canRecognize, recognize } from '../lib/ai'
import { listWine, wineFromRecognition } from '../lib/compose'

/* Bottles the simulated scanner "recognises", in turn. */
const POOL = ['m-chablis', 'm-brunello', 'm-vitkin-carignan', 'm-pinot', 'm-bandol', 'm-champ-krug', 'tzora-misty-19', 'loosen-wehlener-20']
  .map(id => [...MARKET, ...WINES].find(w => w.id === id)!)
const STEPS = ['מאתר את התווית…', 'קורא יקב ושם יין…', 'מזהה זן ובציר…', 'מנתח את התווית האחורית…', 'מחשב חלון שתייה ומיקום…']

function LabelArt({ wine, side }: { wine: Wine; side: 'front' | 'back' }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-4 text-center" style={{ background: wine.label, color: '#2a211c' }}>
      {side === 'front' ? (
        <>
          <div className="h-[3px] w-10" style={{ background: wine.capsule }} />
          <div className="font-display text-[11px] tracking-wide" dir="ltr">{wine.winery}</div>
          <div className="font-display text-lg leading-tight" dir="ltr">{wine.nameEn}</div>
          <div className="text-[11px]" dir="ltr">{wine.region} · {wine.vintage}</div>
          <div className="h-[3px] w-10" style={{ background: wine.capsule }} />
        </>
      ) : (
        <div className="space-y-1 text-[10px] leading-snug" dir="ltr">
          <div className="font-semibold">{wine.varietal}</div>
          <div>{wine.notes.slice(0, 60)}…</div>
          <div className="pt-1">{wine.abv}% vol · 750 ml</div>
          <div className="mx-auto mt-1 h-5 w-20 bg-[repeating-linear-gradient(90deg,#2a211c_0_1px,transparent_1px_3px,#2a211c_3px_5px,transparent_5px_6px)]" />
        </div>
      )}
    </div>
  )
}

function Viewfinder({ wine, side, scanning, img, onFile }: { wine: Wine; side: 'front' | 'back'; scanning: boolean; img: string | null; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between text-xs text-mist">
        <span>{side === 'front' ? 'תווית קדמית' : 'תווית אחורית'}</span>
        <button type="button" onClick={() => input.current?.click()} className="min-h-8 rounded-full px-2 text-gold-2 hover:underline">מצלמה או גלריה</button>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f) }} />
      </div>
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-black">
        {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : <div className="absolute inset-[14%] overflow-hidden rounded-sm shadow-[0_10px_30px_rgb(0_0_0/.6)]"><LabelArt wine={wine} side={side} /></div>}
        {/* corner brackets */}
        {['top-3 right-3 border-t border-r', 'top-3 left-3 border-t border-l', 'bottom-3 right-3 border-b border-r', 'bottom-3 left-3 border-b border-l'].map(c => (
          <span key={c} className={`absolute h-5 w-5 rounded-[3px] border-gold-2/80 ${c}`} />
        ))}
        <AnimatePresence>
          {scanning && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
              <div className="absolute inset-0 bg-[linear-gradient(rgb(229_193_88/.06)_1px,transparent_1px)] bg-[length:100%_6px]" />
              <motion.div
                className="absolute inset-x-0 h-16"
                animate={{ top: ['-10%', '92%', '-10%'] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: side === 'back' ? 0.35 : 0 }}
              >
                <div className="absolute inset-x-0 bottom-0 h-full bg-gradient-to-b from-transparent to-[rgb(229_193_88/.22)]" />
                <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gold-2 shadow-[0_0_14px_3px_rgb(229_193_88/.8)]" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export function LabelScannerModal() {
  const { scanner, closeScanner, burstAtBottle, flash, say, setShelf, setPeek } = useUi()
  const { s, dispatch, temps, wine: wineOf } = useCellar()
  const waiting = scanner.slot ? s.bottles.filter(b => !b.slot) : []
  const model = s.model
  const [tab, setTab] = useState<'scan' | 'manual'>('scan')
  const [many, setMany] = useState(false)
  const [turn, setTurn] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'done'>('idle')
  const [step, setStep] = useState(0)
  const [imgs, setImgs] = useState<{ front: string | null; back: string | null }>({ front: null, back: null })
  const [count, setCount] = useState(1)
  const [manual, setManual] = useState<Wine | null>(null)
  const [preview, setPreview] = useState<Wine | null>(null)
  const [aiOK, setAiOK] = useState(false)
  const [found, setFound] = useState<Wine | null>(null)
  // the scanned wine is in the catalogue: it goes in as if picked from the list; the label's own card stays at hand
  const [inList, setInList] = useState<{ list: Wine; label: Wine } | null>(null)
  const [conf, setConf] = useState(0)
  const [aiErr, setAiErr] = useState('')
  const files = useRef<{ front: File | null; back: File | null }>({ front: null, back: null })
  const ctl = useRef<AbortController | null>(null)
  useEffect(() => { canRecognize().then(setAiOK) }, [])
  // render the 3D preview only once typing settles
  useEffect(() => { const t = setTimeout(() => setPreview(manual), 450); return () => clearTimeout(t) }, [manual])

  useEffect(() => {
    if (scanner.open) { setTab(scanner.tab); setMany(false); setPhase('idle'); setStep(0); setCount(1); setImgs({ front: null, back: null }); setFound(null); setInList(null); setAiErr(''); files.current = { front: null, back: null } }
    else ctl.current?.abort()
  }, [scanner.open, scanner.tab])

  const wine = found ?? POOL[turn % POOL.length]

  const target = tab === 'scan' ? wine : manual ?? wine
  const occ = occupancy(s.bottles)
  const taken = new Set(occ.keys())
  const zi = bestZone(model, target, temps)
  const rec: Slot | null = freeSlot(model, taken, zi) ?? anyFree(model, taken)
  const chosen: Slot | null = scanner.slot && !taken.has(key(scanner.slot)) ? scanner.slot : rec
  const chosenZone = chosen ? model.shelves[chosen.shelf].zone : zi
  const inRec = chosenZone === zi

  /** Real recognition: the photos go to Claude, the answer fills the card. */
  const recognizeNow = async (front = files.current.front, back = files.current.back) => {
    if (!front) return
    ctl.current?.abort()
    const c = new AbortController(); ctl.current = c
    setPhase('scanning'); setStep(0); setAiErr('')
    const tick = setInterval(() => setStep(x => Math.min(STEPS.length - 2, x + 1)), 1600)
    try {
      const rec = await recognize(back ? [front, back] : [front], c.signal)
      const photo = imgs.front ?? await photoToDataUrl(front, 1000)
      const label = rec.labelBox ? await cropLabel(photo, rec.labelBox).catch(() => null) : null
      const cut = label ? null : await cutoutBottle(photo, rec.bottleBox).catch(() => null)
      if (c.signal.aborted) return
      const byLabel = wineFromRecognition(rec, photo, cut, label)
      const m = findInCatalog(rec.wine)
      if (m) {
        const list = listWine(m.winery, m.wine, rec.wine.vintage ?? m.wine.vintage ?? YEAR - 4)
        setInList({ list, label: byLabel }); setFound(list)
      } else { setInList(null); setFound(byLabel) }
      setConf(rec.confidence)
      setStep(STEPS.length - 1)
      setTimeout(() => setPhase('done'), 350)
    } catch (e) {
      if (c.signal.aborted) return
      setAiErr(aiError(e)); setPhase('idle')
    } finally { clearInterval(tick) }
  }

  const run = () => {
    setFound(null)
    setPhase('scanning'); setStep(0)
    STEPS.forEach((_, i) => setTimeout(() => setStep(i), i * 480))
    setTimeout(() => setPhase('done'), STEPS.length * 480 + 200)
  }

  const add = (w: Wine) => {
    const id = uid()
    const final = w.custom ? { ...w, id: 'c-' + uid() } : tab === 'scan' && imgs.front && !found ? { ...w, id: 'c-' + uid(), photo: imgs.front, custom: true } : w
    dispatch({ t: 'add', wine: final, slot: chosen, count, uid: id })
    if (chosen) setShelf(chosen.shelf)
    closeScanner()
    setTurn(t => t + 1)
    setTimeout(() => {
      flash(id)
      if (inRec) burstAtBottle(id)
      say(chosen ? `${w.name} הונח במדף ${chosen.shelf + 1}${inRec ? ', באזור המומלץ' : ''}` : 'המקרר מלא: הבקבוק ממתין במגש')
    }, 420)
  }

  const fields: [string, string][] = [
    ['יקב', wine.winery], ['זן', wine.varietal], ['בציר', String(wine.vintage)], ['אזור', `${wine.region}, ${wine.country}`],
    ['אלכוהול', `${wine.abv}%`], ['סוג', TYPE_LABEL[wine.type]],
  ]

  const Recommendation = (
    <div className="rounded-2xl border border-gold/30 bg-gold/[0.06] p-4">
      <div className="text-xs text-gold-2">מיקום מומלץ ב־{model.brand} {model.model}</div>
      <div className="mt-1 font-display text-lg">
        {model.zones[zi].name} · <span className="num">{temps[zi]}°C</span>
        {chosen && <span className="text-mist"> · מדף {chosen.shelf + 1}</span>}
      </div>
      <div className="num mt-1 text-sm text-mist">טמפרטורת הגשה {target.serveTemp}°C{target.decant ? ` · דקנטציה ${target.decant} דק׳` : ''}</div>
      {scanner.slot && !inRec && <div className="mt-2 text-sm text-[#e07a5f]">המקום שבחרתם נמצא ב{model.zones[chosenZone].name}, לא באזור המומלץ.</div>}
      {!chosen && <div className="mt-2 text-sm text-[#e07a5f]">אין מקום פנוי במקרר. הבקבוק יחכה במגש.</div>}
    </div>
  )

  const Count = (
    <div className="flex items-center gap-2">
      <span className="text-sm text-mist">בקבוקים</span>
      <div className="flex items-center rounded-full border border-white/10">
        <button type="button" className="h-10 w-10 text-lg" onClick={() => setCount(c => Math.max(1, c - 1))} aria-label="פחות">−</button>
        <span className="num w-6 text-center"><span>{count}</span></span>
        <button type="button" className="h-10 w-10 text-lg" onClick={() => setCount(c => Math.min(12, c + 1))} aria-label="יותר">+</button>
      </div>
    </div>
  )

  return (
    <Sheet open={scanner.open} onClose={closeScanner} label="סריקת תווית בקבוק" wide>
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">{tab === 'scan' ? 'סריקת תווית בקבוק' : 'הוספת בקבוק'}</h2>
        {scanner.slot && <p className="num mt-1 text-sm text-mist">מדף {scanner.slot.shelf + 1} · תא {scanner.slot.idx + 1}</p>}
        {waiting.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-mist">ממתינים במגש:</span>
            {waiting.slice(0, 4).map(b => { const w = wineOf(b.wineId); return w && (
              <button key={b.uid} type="button" onClick={() => { dispatch({ t: 'move', uid: b.uid, to: scanner.slot! }); closeScanner(); setShelf(scanner.slot!.shelf); setTimeout(() => { flash(b.uid); burstAtBottle(b.uid) }, 420); say(`${w.name} הונח כאן`) }}
                className="min-h-9 rounded-full border border-gold/30 px-3 text-alabaster hover:border-gold/60">{w.name} · להניח כאן</button>
            ) })}
          </div>
        )}
        <div className="mt-4 inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
          {(['scan', 'manual'] as const).map(t => (
            <button key={t} type="button" onClick={() => setTab(t)} className="relative min-h-10 rounded-full px-4 text-sm">
              {tab === t && <motion.span layoutId="scan-tab" className="absolute inset-0 rounded-full bg-cabernet" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
              <span className="relative">{t === 'scan' ? 'סריקה' : 'הזנה ידנית'}</span>
            </button>
          ))}
        </div>
        {tab === 'scan' && !scanner.slot && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="מה מצלמים">
            {([false, true] as const).map(m => (
              <button key={String(m)} type="button" aria-pressed={many === m} onClick={() => setMany(m)}
                className={`min-h-10 rounded-full border px-3.5 text-sm transition ${many === m ? 'border-gold/60 bg-gold/10 text-alabaster' : 'border-white/10 text-mist hover:border-white/25'}`}>
                {m ? 'כמה בקבוקים בתמונה' : 'בקבוק אחד'}
              </button>
            ))}
          </div>
        )}

        {tab === 'scan' && many && !scanner.slot ? <ScanMany aiOK={aiOK} /> : tab === 'scan' ? (
          <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div>
              <div className="grid grid-cols-2 gap-3">
                <Viewfinder wine={wine} side="front" scanning={phase === 'scanning'} img={imgs.front} onFile={async f => { files.current.front = f; const u = await photoToDataUrl(f, 1000); setImgs(i => ({ ...i, front: u })); if (aiOK) recognizeNow(f) }} />
                <Viewfinder wine={wine} side="back" scanning={phase === 'scanning'} img={imgs.back} onFile={async f => { files.current.back = f; const u = await photoToDataUrl(f); setImgs(i => ({ ...i, back: u })) }} />
              </div>
              <p className="mt-2 text-xs text-mist/80">{aiOK ? 'הזיהוי נעשה בעזרת Claude לפי התמונה. כדאי לבדוק את הפרטים לפני ההוספה.' : 'הזיהוי האמיתי פועל בתוך Claude. כאן זו סימולציה עם בקבוקים לדוגמה. אפשר להעלות תמונה בהזנה הידנית.'}</p>
            </div>
            <div className="flex min-h-[320px] flex-col">
              <AnimatePresence mode="wait">
                {phase === 'idle' && (
                  <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-start justify-center gap-4">
                    <p className="text-mist">צלמו או בחרו מהגלריה תמונה של התווית הקדמית (ואם יש, גם האחורית). הסורק מזהה יקב, זן, בציר, אזור, אחוז אלכוהול והערות טעימה, וממליץ על המדף המתאים במקרר שלכם.</p>
                    {aiErr && <p className="text-sm text-[#e07a5f]">{aiErr}</p>}
                    {aiOK
                      ? <MagneticButton variant="gold" disabled={!imgs.front} onClick={() => recognizeNow()}>{imgs.front ? 'זיהוי הבקבוק' : 'קודם בוחרים תמונה'}</MagneticButton>
                      : <MagneticButton variant="gold" onClick={run}>סימולציית סריקה</MagneticButton>}
                  </motion.div>
                )}
                {phase === 'scanning' && (
                  <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col justify-center gap-3">
                    {STEPS.map((t, i) => (
                      <motion.div key={t} initial={{ opacity: 0, x: 12 }} animate={{ opacity: i <= step ? 1 : 0.25, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 text-sm">
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${i < step ? 'border-gold bg-gold text-obsidian' : 'border-white/20'}`}>{i < step ? '✓' : ''}</span>
                        {t}
                      </motion.div>
                    ))}
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                      <motion.div className="h-full bg-gradient-to-r rtl:bg-gradient-to-l from-gold-2 to-cabernet-2" initial={{ width: '0%' }} animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 20 }} />
                    </div>
                  </motion.div>
                )}
                {phase === 'done' && (
                  <motion.div key="done" initial="h" animate="v" variants={{ v: { transition: { staggerChildren: 0.06 } } }} className="flex flex-col gap-3">
                    <motion.div variants={{ h: { opacity: 0, y: 10 }, v: { opacity: 1, y: 0 } }} className="flex items-center gap-3">
                      <BottleImage wine={wine} className="h-20 w-auto" />
                      <div>
                        <div className="text-xs text-gold-2">{found ? (inList && found === inList.list ? 'נמצא במאגר היינות' : `זוהה בביטחון ${Math.round(conf * 100)}%`) : 'סימולציה · בקבוק לדוגמה'}</div>
                        <div className="font-display text-2xl leading-tight">{wine.name}</div>
                        <div className="text-sm text-mist" dir="ltr" style={{ textAlign: 'right' }}>{wine.nameEn}</div>
                      </div>
                    </motion.div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      {fields.map(([k, v]) => (
                        <motion.div key={k} variants={{ h: { opacity: 0, y: 8 }, v: { opacity: 1, y: 0 } }} className="border-b border-white/[0.07] pb-1.5">
                          <dt className="text-xs text-mist">{k}</dt><dd className="num">{v}</dd>
                        </motion.div>
                      ))}
                    </dl>
                    {inList && (
                      <motion.div variants={{ h: { opacity: 0 }, v: { opacity: 1 } }} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-sm">
                        {found === inList.list ? (
                          <>
                            <p>היין נמצא במאגר, ונכנס בדיוק כמו בבחירה מהרשימה{inList.list.market ? <>: <span className="num">{ils(inList.list.market.price)}</span> ב{inList.list.market.store}</> : ''}.</p>
                            <button type="button" onClick={() => setFound(inList.label)} className="mt-1 min-h-10 text-gold-2 hover:underline">זה לא היין הזה? להוסיף לפי התווית שצולמה</button>
                          </>
                        ) : (
                          <button type="button" onClick={() => setFound(inList.list)} className="min-h-10 text-gold-2 hover:underline">חזרה ליין מהמאגר: {inList.list.name}</button>
                        )}
                      </motion.div>
                    )}
                    <motion.p variants={{ h: { opacity: 0 }, v: { opacity: 1 } }} className="text-sm text-mist">{wine.notes}</motion.p>
                    <motion.div variants={{ h: { opacity: 0, y: 8 }, v: { opacity: 1, y: 0 } }}>{Recommendation}</motion.div>
                    <motion.div variants={{ h: { opacity: 0 }, v: { opacity: 1 } }} className="flex flex-wrap items-center justify-between gap-3">
                      {Count}
                      <div className="flex gap-2">
                        <MagneticButton variant="ghost" onClick={() => { setTurn(t => t + 1); setFound(null); setInList(null); setPhase('idle') }}>{found ? 'סריקה מחדש' : 'בקבוק אחר'}</MagneticButton>
                        <MagneticButton variant="gold" onClick={() => add(wine)}>הוספה למדף</MagneticButton>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <ManualEntry onChange={setManual} />
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                {preview ? <BottleImage wine={preview} className="h-36" /> : <span className="flex h-36 w-12 items-center justify-center rounded-md border border-dashed border-white/15 text-xs text-mist" />}
                <div className="min-w-0">
                  <div className="font-display text-xl leading-tight">{manual?.name ?? 'בחרו יין'}</div>
                  {manual && <div className="text-sm text-mist">{[manual.winery, manual.varietal, manual.vintage].filter(Boolean).join(' · ')}</div>}
                  {manual && <div className="num mt-1 text-xs text-mist">שיא משוער <bdi dir="ltr">{manual.peakFrom}–{manual.peakTo}</bdi></div>}
                  {manual && <button type="button" onClick={() => setPeek(manual)} className="mt-2 min-h-9 rounded-full border border-gold/40 px-3 text-sm text-gold-2 hover:border-gold">לכל הפרטים על היין</button>}
                </div>
              </div>
              {manual && Recommendation}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {Count}
                <MagneticButton variant="gold" disabled={!manual} onClick={() => manual && add(manual)}>הוספה למדף</MagneticButton>
              </div>
              {manual && <WishButton wine={manual} className="self-start" />}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
