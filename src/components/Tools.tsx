import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Bottle, Fridge, Slot, Wine } from '../lib/types'
import { STATUS, TYPE_LABEL, status } from '../lib/logic'
import { KASHRUT_LABEL, kashrutOf } from '../lib/bottle'
import { arrange, type Move } from '../lib/arrange'
import { localDay, priceNow, safeUrl } from '../lib/shop'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { ils } from '../lib/logic'
import { norm } from '../lib/sommelier/text'
import { tokenRe } from '../lib/catalogSearch'
import { BUDGETS, giftPicks, type GiftKind, type GiftWho } from '../lib/gift'
import { useTakeOut } from '../lib/takeout'
import { BottleImage } from './BottleImage'
import { Sheet } from './Sheet'
import { WishMini, ago } from './Shopping'

const where = (b: Bottle) => (b.slot ? `מדף ${b.slot.shelf + 1} · מקום ${b.slot.idx + 1}` : 'במגש, מחכה למקום')
/** Several bottles of a wine: by shelf, "מדף 2 · מקומות 1, 2 · מדף 5 · מקום 4". */
function places(bs: Bottle[]) {
  if (bs.length === 1) return where(bs[0])
  const by = new Map<number, number[]>()
  let tray = 0
  for (const b of bs) if (b.slot) by.set(b.slot.shelf, [...(by.get(b.slot.shelf) ?? []), b.slot.idx + 1]); else tray++
  const out = [...by.entries()].map(([sh, ix]) => `מדף ${sh + 1} · ${ix.length > 1 ? 'מקומות' : 'מקום'} ${ix.join(', ')}`)
  if (tray) out.push(tray > 1 ? `${tray} במגש` : 'אחד במגש')
  return out.join(' · ')
}

/* ───────────────────────── "where is the bottle?" ───────────────────────── */

/** Every bottle in every fridge: type a name, tap it, and the fridge opens on its shelf. */
export function FindBottle() {
  const { s, dispatch, wine } = useCellar()
  const { tool, setTool, setShelf, flash, select, say } = useUi()
  const [q, setQ] = useState('')
  useEffect(() => { if (tool === 'find') setQ('') }, [tool])
  const all = useMemo(() => s.fridges.flatMap(f => f.bottles.map(b => ({ f, b, w: wine(b.wineId) })).filter((x): x is { f: typeof f; b: Bottle; w: Wine } => !!x.w)), [s.fridges, wine])
  const hits = useMemo(() => {
    const toks = norm(q).split(/\s+/).filter(Boolean)
    const res = toks.map(tokenRe)
    const list = all.filter(({ w }) => {
      if (!res.length) return true
      const text = norm([w.name, w.nameEn, w.winery, w.wineryEn ?? '', w.varietal, w.region, String(w.vintage)].join(' '))
      return res.every(r => r.test(text))
    })
    // the open fridge first, then by name, and the shelf
    list.sort((a, b) => Number(b.f.id === s.active) - Number(a.f.id === s.active) || a.w.name.localeCompare(b.w.name, 'he') || (a.b.slot?.shelf ?? 99) - (b.b.slot?.shelf ?? 99) || (a.b.slot?.idx ?? 0) - (b.b.slot?.idx ?? 0))
    // the same wine in the same fridge is one row: "×3", and every place it stands
    const rows: { f: typeof list[0]['f']; w: Wine; bs: Bottle[] }[] = []
    for (const x of list) {
      const r = rows.find(r => r.f.id === x.f.id && r.w.id === x.w.id)
      if (r) r.bs.push(x.b); else rows.push({ f: x.f, w: x.w, bs: [x.b] })
    }
    return rows
  }, [all, q, s.active])
  const count = hits.reduce((n, r) => n + r.bs.length, 0)
  const many = s.fridges.length > 1

  const go = (fid: string, b: Bottle, w: Wine) => {
    setTool(null)
    const other = fid !== s.active
    if (other) dispatch({ t: 'fridge-switch', id: fid })
    setTimeout(() => {
      if (!b.slot) { select(b.uid); return }
      document.getElementById('cellar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      const sh = b.slot.shelf
      setTimeout(() => { setShelf(sh); setTimeout(() => flash(b.uid), 1100) }, 550)
      say(`${w.name}: ${other ? s.fridges.find(f => f.id === fid)?.name + ', ' : ''}${where(b)}`)
    }, other ? 300 : 80)
  }

  return (
    <Sheet open={tool === 'find'} onClose={() => setTool(null)} label="איפה הבקבוק?">
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">איפה הבקבוק?</h2>
        <p className="mt-1 pe-12 text-sm text-mist">{many ? `מחפשים בכל ${s.fridges.length} המקררים. ` : ''}לוחצים על בקבוק, והמקרר נפתח בדיוק על המדף שלו.</p>
        <label className="mt-4 flex items-center gap-2 rounded-2xl border border-white/15 bg-black/20 px-4 focus-within:border-gold/60">
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-mist" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={q} onChange={e => setQ(e.target.value)} type="search" enterKeyHint="search" placeholder="שם היין, יקב, זן או בציר" aria-label="חיפוש בקבוק"
            className="min-h-12 w-full bg-transparent text-base outline-none placeholder:text-mist/70" />
        </label>
        <div className="mt-3 text-xs text-mist" aria-live="polite">{q.trim() ? (count ? `${count === 1 ? 'בקבוק אחד' : `${count} בקבוקים`}` : 'לא מצאתי בקבוק כזה באף מקרר') : `${all.length} בקבוקים בסך הכל`}</div>
        <ul className="mt-2 grid gap-1">
          {hits.slice(0, 60).map(({ f, bs, w }) => (
            <li key={f.id + w.id}>
              <button type="button" onClick={() => go(f.id, bs[0], w)} className="flex w-full items-center gap-3 rounded-2xl border border-transparent p-2 text-start transition hover:border-white/10 hover:bg-white/[0.04]">
                <BottleImage wine={w} className="h-14 w-auto shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span>{bs.length > 1 && <span className="num shrink-0 text-gold-2">×{bs.length}</span>}</span>
                  <span className="block truncate text-xs text-mist">{many && <span className={f.id === s.active ? 'text-gold-2' : ''}>{f.name} · </span>}{places(bs)}</span>
                </span>
                <span aria-hidden className="shrink-0 text-gold-2">←</span>
              </button>
            </li>
          ))}
        </ul>
        {hits.length > 60 && <p className="mt-2 text-xs text-mist">ועוד {hits.length - 60}. אפשר לדייק בחיפוש.</p>}
      </div>
    </Sheet>
  )
}

/* ───────────────────────── the inventory count ───────────────────────── */

type Mark = 'y' | 'n'
const KEY = (id: string) => `cuvee-count:${id}`

/** Shelf by shelf: is the bottle really there? At the end, take out what is missing. */
export function InventoryCount() {
  const { s, dispatch, wine } = useCellar()
  const { tool, setTool, openScanner, say } = useUi()
  const takeOut = useTakeOut()
  const f = s.fridges.find(x => x.id === s.active)
  const [marks, setMarks] = useState<Record<string, Mark>>({})
  const [done, setDone] = useState(false)
  const [peek, setPeek] = useState<string | null>(null)
  // a count put down half way goes on from where it stopped
  useEffect(() => {
    if (tool !== 'count' || !f) return
    setDone(false)
    try { setMarks(JSON.parse(localStorage.getItem(KEY(f.id)) ?? '{}')) } catch { setMarks({}) }
  }, [tool, f?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (m: Record<string, Mark>) => { setMarks(m); try { if (f) localStorage.setItem(KEY(f.id), JSON.stringify(m)) } catch { /* private mode */ } }

  const groups = useMemo(() => {
    if (!f) return []
    const bs = s.bottles.map(b => ({ b, w: wine(b.wineId) })).filter((x): x is { b: Bottle; w: Wine } => !!x.w)
    const g = s.model.shelves.map((_, i) => ({ title: `מדף ${i + 1}`, items: bs.filter(x => x.b.slot?.shelf === i).sort((a, b) => a.b.slot!.idx - b.b.slot!.idx) }))
    g.push({ title: 'במגש', items: bs.filter(x => !x.b.slot) })
    return g.filter(x => x.items.length)
  }, [f, s.bottles, s.model, wine])
  const total = groups.reduce((n, g) => n + g.items.length, 0)
  const live = new Set(groups.flatMap(g => g.items.map(x => x.b.uid)))
  const marked = Object.keys(marks).filter(u => live.has(u)).length
  const missing = groups.flatMap(g => g.items).filter(x => marks[x.b.uid] === 'n')
  const last = f ? s.seen?.['count:' + f.id] : undefined

  const close = () => setTool(null)
  const finish = () => {
    if (!f) return
    dispatch({ t: 'seen', keys: ['count:' + f.id] })
    try { localStorage.removeItem(KEY(f.id)) } catch { /* private mode */ }
    setMarks({})
    close()
    say('הספירה נשמרה')
  }
  const takeMissing = () => {
    takeOut(missing.map(x => x.b.uid), missing.length === 1 ? 'בקבוק אחד יצא מהרשימה' : `${missing.length} בקבוקים יצאו מהרשימה`)
    const m = { ...marks }
    missing.forEach(x => delete m[x.b.uid])
    keep(m)
  }

  return (
    <Sheet open={tool === 'count'} onClose={close} label="ספירת מלאי" wide>
      <div className="p-5 pb-0 sm:p-7 sm:pb-0">
        <h2 className="font-display text-3xl">ספירת מלאי</h2>
        <p className="mt-1 pe-12 text-sm text-mist">{f?.name}{last ? ` · נספר לאחרונה ${ago(last)}` : ''}. עוברים מדף אחר מדף ומסמנים מה באמת נמצא. בסוף מוציאים מהרשימה את מה שכבר לא שם.</p>
      </div>
      {/* progress, always in view */}
      <div className="sticky top-0 z-[5] mt-4 border-y border-white/[0.07] bg-slate/95 px-5 py-3 backdrop-blur sm:px-7">
        <div className="flex items-baseline justify-between text-sm">
          <span className="num">{marked} מתוך {total} נבדקו</span>
          {missing.length > 0 && <span className="num text-[#e59a8a]">{missing.length === 1 ? 'אחד חסר' : `${missing.length} חסרים`}</span>}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={marked} aria-label="התקדמות הספירה">
          <motion.div className="h-full rounded-full bg-gold" animate={{ width: `${total ? (marked / total) * 100 : 0}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} />
        </div>
      </div>

      {!total ? <p className="p-5 text-mist sm:p-7">המקרר ריק, אין מה לספור.</p> : !done ? (
        <div className="grid gap-5 p-5 sm:p-7">
          {groups.map(g => {
            const rest = g.items.filter(x => !marks[x.b.uid])
            const shut = !rest.length && peek !== g.title
            const gone = g.items.filter(x => marks[x.b.uid] === 'n').length
            return (
              <section key={g.title} aria-label={g.title}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl">{g.title} <span className="num text-sm text-mist">· {g.items.length}</span></h3>
                  {rest.length ? (
                    <button type="button" onClick={() => keep({ ...marks, ...Object.fromEntries(rest.map(x => [x.b.uid, 'y' as Mark])) })}
                      className="min-h-10 rounded-full border border-white/15 px-3 text-sm transition hover:border-gold/60">הכל כאן</button>
                  ) : (
                    // a shelf that is done folds away, so the next one is right there
                    <button type="button" aria-expanded={!shut} onClick={() => setPeek(shut ? g.title : null)} className="min-h-10 rounded-full px-3 text-sm text-gold-2">
                      ✓ נבדק{gone ? <span className="text-[#e59a8a]"> · {gone === 1 ? 'אחד חסר' : `${gone} חסרים`}</span> : ''} · {shut ? 'הצגה' : 'קיפול'}
                    </button>
                  )}
                </div>
                {!shut && <ul className="grid gap-1">
                  {g.items.map(({ b, w }) => {
                    const m = marks[b.uid]
                    return (
                      <li key={b.uid} className={`flex items-center gap-3 rounded-2xl border p-1.5 transition ${m === 'n' ? 'border-[#e59a8a]/40 bg-[#e59a8a]/[0.06]' : m === 'y' ? 'border-white/[0.06] opacity-70' : 'border-white/10'}`}>
                        <BottleImage wine={w} className="h-12 w-auto shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 gap-1.5"><span className="truncate">{w.name}</span><span className="num shrink-0 text-mist">{w.vintage}</span></span>
                          <span className="num block text-xs text-mist">{b.slot ? `מקום ${b.slot.idx + 1}` : 'במגש'}</span>
                        </span>
                        <span className="flex shrink-0 gap-1" role="group" aria-label={`${w.name}: יש או אין`}>
                          <button type="button" aria-pressed={m === 'y'} onClick={() => keep({ ...marks, [b.uid]: 'y' })}
                            className={`min-h-11 min-w-12 rounded-full border px-3 text-sm transition ${m === 'y' ? 'border-gold bg-gold text-obsidian' : 'border-white/15 hover:border-gold/60'}`}>יש</button>
                          <button type="button" aria-pressed={m === 'n'} onClick={() => keep({ ...marks, [b.uid]: 'n' })}
                            className={`min-h-11 min-w-12 rounded-full border px-3 text-sm transition ${m === 'n' ? 'border-[#e59a8a] bg-[#e59a8a] text-obsidian' : 'border-white/15 hover:border-[#e59a8a]/70'}`}>אין</button>
                        </span>
                      </li>
                    )
                  })}
                </ul>}
              </section>
            )
          })}
          <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-white/[0.07] bg-slate/95 px-5 py-3 backdrop-blur sm:-mx-7 sm:px-7">
            <button type="button" onClick={() => setDone(true)} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian">{marked < total ? `סיכום (${total - marked} לא נבדקו)` : 'סיכום'}</button>
          </div>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key="sum" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4 p-5 sm:p-7">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[['במקום', Object.entries(marks).filter(([u, m]) => m === 'y' && live.has(u)).length, 'text-gold-2'], ['חסרים', missing.length, 'text-[#e59a8a]'], ['לא נבדקו', total - marked, 'text-mist']].map(([l, n, c]) => (
                <div key={l as string} className="rounded-2xl border border-white/10 p-3"><div className={`num font-display text-3xl ${c}`}>{n}</div><div className="text-xs text-mist">{l}</div></div>
              ))}
            </div>
            {missing.length > 0 ? (
              <div className="rounded-2xl border border-[#e59a8a]/30 p-3">
                <p className="text-sm">אלה סומנו כחסרים. אם נשתו או נמסרו, אפשר להוציא אותם מהרשימה:</p>
                <ul className="mt-2 grid gap-0.5 text-sm text-mist">{missing.map(x => <li key={x.b.uid}>{x.w.name} <span className="num">{x.w.vintage}</span> · {where(x.b)}</li>)}</ul>
                <button type="button" onClick={takeMissing} className="mt-3 min-h-11 w-full rounded-full border border-[#e59a8a]/60 text-sm text-[#f0b5a8] hover:bg-[#e59a8a]/10">{missing.length === 1 ? 'להוציא את החסר מהרשימה' : `להוציא את ${missing.length} החסרים מהרשימה`}</button>
              </div>
            ) : <p className="text-sm text-mist">אין חסרים. הרשימה תואמת את המקרר.</p>}
            <button type="button" onClick={() => { close(); openScanner(null, 'manual') }} className="min-h-11 rounded-full border border-white/15 text-sm hover:border-gold/60">יש במקרר בקבוק שלא ברשימה? להוספה</button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDone(false)} className="min-h-12 rounded-full border border-white/15 px-5 text-sm">חזרה לספירה</button>
              <button type="button" onClick={finish} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian">סיום הספירה</button>
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </Sheet>
  )
}

/* ───────────────────────── a bottle to give ───────────────────────── */

const WHO: [GiftWho, string][] = [['lover', 'אוהב יין'], ['expert', 'מבין ביין'], ['hosts', 'למארחים']]
const KIND: [GiftKind, string][] = [['any', 'לא משנה'], ['red', 'אדום'], ['white', 'לבן'], ['sparkling', 'מבעבע'], ['rose', 'רוזה']]

function Chips<T extends string | number>({ label, value, options, onChange, cols }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; cols: string }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <div className="mb-1.5 text-xs tracking-wide text-mist">{label}</div>
      <div className={`grid gap-1.5 ${cols} sm:flex sm:flex-wrap`}>
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className={`min-h-10 rounded-full border px-3 text-sm whitespace-nowrap transition ${value === v ? 'border-gold/70 bg-gold/10 text-alabaster' : 'border-white/10 text-alabaster/75 hover:border-white/25'}`}>{l}</button>
        ))}
      </div>
    </div>
  )
}

/** Who it is for, how much, what kind: a few bottles from different wineries, and where they are cheapest. */
export function GiftFinder() {
  const { setPeek } = useUi()
  const [who, setWho] = useState<GiftWho>('lover')
  const [budget, setBudget] = useState(1)
  const [kind, setKind] = useState<GiftKind>('any')
  const [kosher, setKosher] = useState(false)
  const [page, setPage] = useState(0)
  const b = BUDGETS[budget]
  const all = useMemo(() => giftPicks({ lo: b.lo, hi: b.hi, who, kind, kosher }), [b, who, kind, kosher])
  useEffect(() => setPage(0), [all])
  const per = 4
  const pages = Math.max(1, Math.ceil(Math.min(all.length, 24) / per))
  const shown = all.slice(page * per, page * per + per)

  return (
    <div id="gift" className="scroll-mt-24 rounded-[28px] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgb(255_255_255/.06)] backdrop-blur-xl sm:p-7">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-3xl">יין למתנה</h3>
        <span className="num text-sm text-mist">{all.length ? `${all.length} מתאימים` : ''}</span>
      </div>
      <p className="mt-1 text-sm text-mist">בוחרים למי ובאיזה תקציב, ואלכס מציע כמה בקבוקים מיקבים שונים, עם החנות שבה הם הכי זולים היום.</p>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-8">
        <div className="grid content-start gap-4">
          <Chips label="למי" value={who} options={WHO} onChange={setWho} cols="grid-cols-3" />
          <Chips label="תקציב" value={budget} options={BUDGETS.map((x, i) => [i, x.label] as [number, string])} onChange={setBudget} cols="grid-cols-2" />
          <Chips label="סוג" value={kind} options={KIND} onChange={setKind} cols="grid-cols-3" />
          <label className="flex min-h-10 w-max cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={kosher} onChange={e => setKosher(e.target.checked)} className="h-5 w-5 accent-[#c9a25a]" />
            רק כשר
          </label>
        </div>
        <div>
          {shown.length ? (
            <ul className="grid gap-1.5" aria-live="polite">
              {shown.map(p => (
                <li key={p.wine.id} className="flex items-center gap-2 rounded-2xl border border-white/[0.07] p-1.5">
                  <button type="button" onClick={() => setPeek(p.wine)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-white/[0.04]">
                    <BottleImage wine={p.wine} className="h-14 w-auto shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.wine.name}</span>
                      <span className="block text-xs leading-snug text-mist">{p.why}</span>
                    </span>
                  </button>
                  <a href={safeUrl(p.offer.url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl px-2 py-1 text-end hover:bg-white/5">
                    <span className="num block text-sm text-gold-2">{ils(p.offer.price)}</span>
                    <span className="block text-[11px] text-mist">{p.offer.store} ↗</span>
                  </a>
                  <WishMini wine={p.wine} />
                </li>
              ))}
            </ul>
          ) : <p className="rounded-2xl border border-white/10 p-4 text-sm text-mist">לא מצאתי במדפים בקבוק שמתאים לכל הבחירות. אפשר לנסות תקציב אחר או סוג אחר.</p>}
          {pages > 1 && <button type="button" onClick={() => setPage(x => (x + 1) % pages)} className="mt-2 min-h-10 text-sm text-gold-2 hover:underline">{page + 1 < pages ? 'עוד אפשרויות' : 'חזרה להתחלה'}</button>}
          <p className="mt-2 text-[11px] text-mist/80">מחירים מאתרי החנויות, מתעדכנים כל לילה. כדאי לבדוק זמינות לפני שיוצאים.</p>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── sort my fridge ───────────────────────── */

/** Alex's suggested order for the open fridge: the moves, why, and one tap to make them. */
export function ArrangeSheet() {
  const { s, dispatch, wine, temps } = useCellar()
  const { tool, setTool, say } = useUi()
  const [plan, setPlan] = useState<Move[] | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const [applied, setApplied] = useState(false)
  useEffect(() => {
    if (tool !== 'arrange') return
    setPlan(arrange(s.model, temps, s.bottles, wine)); setApplied(false); setDone(new Set())
  }, [tool]) // eslint-disable-line react-hooks/exhaustive-deps
  const moves = plan ?? []
  const where = (x: Slot | null) => (x ? `מדף ${x.shelf + 1} · מקום ${x.idx + 1}` : 'המגש')
  const apply = () => {
    const to = Object.fromEntries(moves.map(m => [m.uid, m.to]))
    const back = Object.fromEntries(moves.map(m => [m.uid, m.from]))
    dispatch({ t: 'arrange', slots: to })
    setApplied(true)
    say(moves.length === 1 ? 'בקבוק אחד הועבר' : `${moves.length} בקבוקים הועברו`, () => { dispatch({ t: 'arrange', slots: back }); setTool(null) })
  }
  return (
    <Sheet open={tool === 'arrange'} onClose={() => setTool(null)} label="סדר לי את המקרר" wide>
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">סדר לי את המקרר</h2>
        <p className="mt-1 pe-12 text-sm text-mist">אלכס מציע: לבנים ומבעבעים באזור הקר, אדומים בחם. בכל אזור, מה שכדאי לפתוח עכשיו על המדפים האמצעיים שהכי נוח להגיע אליהם, והצעירים רחוק יותר. מה שכבר במקום טוב נשאר.</p>
        {!moves.length ? (
          <p className="mt-5 rounded-2xl border border-gold/30 bg-gold/[0.05] p-4">המקרר כבר מסודר טוב. אין מה להזיז.</p>
        ) : (
          <>
            <div className="mt-5 flex items-baseline justify-between text-sm">
              <span>{applied ? 'עכשיו מעבירים גם במקרר האמיתי. מסמנים כל בקבוק שהועבר:' : moves.length === 1 ? 'העברה אחת' : `${moves.length} העברות`}</span>
              {applied && <span className="num text-mist">{done.size}/{moves.length}</span>}
            </div>
            <ul className="mt-2 grid gap-1.5">
              {moves.map(m => {
                const ok = done.has(m.uid)
                return (
                  <li key={m.uid} className={`flex items-center gap-3 rounded-2xl border p-1.5 transition ${ok ? 'border-white/[0.05] opacity-55' : 'border-white/10'}`}>
                    <BottleImage wine={m.wine} className="h-12 w-auto shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 gap-1.5"><span className="truncate">{m.wine.name}</span><span className="num shrink-0 text-mist">{m.wine.vintage}</span></span>
                      <span className="num block text-xs"><span className="text-mist">{where(m.from)}</span> <span aria-hidden className="text-gold-2">←</span><span className="sr-only">אל</span> <span className="text-gold-2">{where(m.to)}</span></span>
                      <span className="block text-xs text-mist">{m.why}</span>
                    </span>
                    {applied && <button type="button" aria-pressed={ok} aria-label={`${m.wine.name}: הועבר`} onClick={() => setDone(d => { const n = new Set(d); if (ok) n.delete(m.uid); else n.add(m.uid); return n })}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-base ${ok ? 'border-gold bg-gold text-obsidian' : 'border-white/20'}`}>✓</button>}
                  </li>
                )
              })}
            </ul>
            <div className="sticky bottom-0 -mx-5 mt-4 flex gap-2 border-t border-white/[0.07] bg-slate/95 px-5 py-3 backdrop-blur sm:-mx-7 sm:px-7">
              {applied
                ? <button type="button" onClick={() => setTool(null)} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian">{done.size === moves.length ? 'סיימתי' : 'סגירה'}</button>
                : <>
                  <button type="button" onClick={apply} className="min-h-12 flex-1 rounded-full bg-gold text-sm font-medium text-obsidian">לסדר ({moves.length})</button>
                  <button type="button" onClick={() => setTool(null)} className="min-h-12 rounded-full border border-white/15 px-5 text-sm">לא עכשיו</button>
                </>}
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}

/* ───────────────────────── a map to print ───────────────────────── */

/** The fridge on paper: every shelf and what stands on it. */
function MapSheetBody({ paper = false }: { paper?: boolean }) {
  const { s, wine, temps } = useCellar()
  const f = s.fridges.find(x => x.id === s.active)
  const m = s.model
  const tray = s.bottles.filter(b => !b.slot)
  const day = new Date().toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div dir="rtl" className={paper ? 'map-paper' : 'rounded-2xl bg-[#f6f1e7] p-4 text-[#241713] sm:p-6'}>
      <div className="flex items-baseline justify-between gap-3 border-b border-[#241713]/20 pb-2">
        <div><div className="font-display text-2xl">{f?.name}</div><div className="text-xs opacity-70" dir="ltr">{m.brand} {m.model}</div></div>
        <div className="text-end text-xs opacity-70">המרתף · {day}<br /><span className="num">{s.bottles.length} בקבוקים</span></div>
      </div>
      {m.shelves.map((sh, i) => {
        const items = s.bottles.filter(b => b.slot?.shelf === i).sort((a, b) => a.slot!.idx - b.slot!.idx)
        const z = m.zones[sh.zone]
        const first = i === 0 || m.shelves[i - 1].zone !== sh.zone
        return (
          <div key={i} className="map-shelf">
            {first && <div className="mt-3 text-xs font-semibold tracking-wide opacity-70">{z.name} · <span className="num">{temps[sh.zone] ?? z.temp}°</span></div>}
            <div className="flex gap-3 border-b border-[#241713]/10 py-1.5 text-[13px]">
              <span className="num w-14 shrink-0 font-semibold">מדף {i + 1}</span>
              <span className="min-w-0 flex-1">{items.length ? items.map((b, k) => { const w = wine(b.wineId); return <span key={b.uid}>{k > 0 && <span className="opacity-40"> · </span>}<span className="num opacity-50">{b.slot!.idx + 1}.</span> {w?.name} <span className="num opacity-70">{w?.vintage}</span></span> }) : <span className="opacity-40">ריק</span>}</span>
            </div>
          </div>
        )
      })}
      {tray.length > 0 && <div className="mt-3 text-[13px]"><span className="font-semibold">במגש:</span> {tray.map(b => { const w = wine(b.wineId); return `${w?.name} ${w?.vintage}` }).join(' · ')}</div>}
    </div>
  )
}

export function PrintMap() {
  const { s } = useCellar()
  const { tool, setTool, say } = useUi()
  const open = tool === 'print'
  const f = s.fridges.find(x => x.id === s.active)
  // a page of its own, to share (on iPhone: share → print, or save to Files)
  const file = async () => {
    const el = document.querySelector('.map-paper')
    if (!el) return
    // the fridge's name is typed by people (a shared fridge: by others too), so it is escaped
    const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
    const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(f?.name ?? 'המקרר')}</title><style>body{font-family:-apple-system,'Segoe UI',Arial,sans-serif;color:#241713;margin:24px;font-size:13px}.flex{display:flex;gap:12px}.font-display{font-size:22px;font-weight:600}.num{font-variant-numeric:tabular-nums}.map-shelf>div:last-child{border-bottom:1px solid #ddd;padding:5px 0}.w-14{width:56px;flex-shrink:0;font-weight:600}.opacity-40,.opacity-50,.opacity-70{opacity:.6}.text-xs{font-size:11px}.mt-3{margin-top:12px}.border-b{border-bottom:1px solid #ccc;padding-bottom:8px}.justify-between{justify-content:space-between}</style></head><body>${el.innerHTML}</body></html>`
    const { saveFile } = await import('../lib/backup')
    const r = await saveFile(new Blob([html], { type: 'text/html' }), `fridge-map-${new Date().toISOString().slice(0, 10)}.html`)
    if (r === 'saved') say('המפה נשמרה כקובץ')
  }
  const print = () => {
    try { window.print() } catch { say('ההדפסה לא זמינה כאן. אפשר לשמור את המפה כקובץ ולהדפיס ממנו') }
  }
  return (
    <>
      <Sheet open={open} onClose={() => setTool(null)} label="מפת המקרר להדפסה" wide>
        <div className="p-5 sm:p-7">
          <h2 className="font-display text-3xl">מפת המקרר</h2>
          <p className="mt-1 pe-12 text-sm text-mist">דף אחד עם כל מדף ומה עומד בו. להדביק על המקרר, או לשמור.</p>
          <div className="mt-4"><MapSheetBody /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={print} className="min-h-12 flex-1 rounded-full bg-gold px-5 text-sm font-medium text-obsidian">הדפסה או PDF</button>
            <button type="button" onClick={file} className="min-h-12 flex-1 rounded-full border border-white/15 px-5 text-sm hover:border-gold/60">שמירה או שיתוף כקובץ</button>
          </div>
        </div>
      </Sheet>
      {/* what the printer gets: only the map */}
      {open && createPortal(<div id="print-root"><MapSheetBody paper /></div>, document.body)}
    </>
  )
}

/* ───────────────────────── a vertical tasting ───────────────────────── */

export interface Vertical { key: string; name: string; winery: string; items: { fridge: Fridge; b: Bottle; w: Wine }[] }
/** Wines with more than one vintage in the cellar (all fridges). */
export function useVerticals(): Vertical[] {
  const { s, wine } = useCellar()
  return useMemo(() => {
    const by = new Map<string, Vertical>()
    for (const fridge of s.fridges) for (const b of fridge.bottles) {
      const w = wine(b.wineId); if (!w) continue
      const k = norm(w.name) + '|' + norm(w.winery)
      const g = by.get(k) ?? { key: k, name: w.name, winery: w.winery, items: [] }
      g.items.push({ fridge, b, w }); by.set(k, g)
    }
    return [...by.values()].filter(g => new Set(g.items.map(x => x.w.vintage)).size > 1)
  }, [s.fridges, wine])
}

/** The panel: which wines could be tasted side by side, one vintage against another. */
export function VerticalPanel() {
  const v = useVerticals()
  const { setTool, setVertical } = useUi()
  if (!v.length) return null
  return (
    <div id="vertical" className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgb(255_255_255/.06)] backdrop-blur-xl sm:p-6">
      <div className="mb-1 flex items-baseline justify-between gap-3"><h2 className="font-display text-2xl">טעימה אנכית</h2><span className="num text-sm text-mist">{v.length}</span></div>
      <p className="mb-3 text-sm text-mist">יש לך כמה בצירים של אותו יין. פותחים אותם באותו ערב, ומגלים מה השנים עשו לו.</p>
      <ul className="grid gap-1.5">
        {v.map(g => {
          const years = [...new Set(g.items.map(x => x.w.vintage))].sort()
          return (
            <li key={g.key}>
              <button type="button" onClick={() => { setVertical(g.key); setTool('vertical') }} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] p-2 text-start hover:border-gold/40">
                <span className="flex shrink-0 -space-x-3 rtl:space-x-reverse">{years.slice(0, 3).map(y => <BottleImage key={y} wine={g.items.find(x => x.w.vintage === y)!.w} className="h-12 w-auto" />)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate">{g.name}</span><span className="num block text-xs text-mist">{years.join(' · ')}</span></span>
                <span className="shrink-0 text-sm text-gold-2">ערב אנכי ←</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The evening itself: the vintages youngest first, rate each, and see which one won. */
export function VerticalSheet() {
  const v = useVerticals()
  const { s, dispatch } = useCellar()
  const { tool, setTool, vertical, setRating, rating } = useUi()
  const back = useRef(false)
  // after rating a vintage, back to the evening
  useEffect(() => { if (!rating && back.current) { back.current = false; setTimeout(() => setTool('vertical'), 350) } }, [rating, setTool])
  // the evening keeps its wine even when the bottles it opened are gone from the fridge
  const [g, setG] = useState<Vertical | null>(null)
  useEffect(() => {
    if (tool !== 'vertical') return
    const now = v.find(x => x.key === vertical)
    if (now && (g?.key !== now.key || now.items.length >= g.items.length)) setG(now)
  }, [tool, vertical]) // eslint-disable-line react-hooks/exhaustive-deps
  const today = localDay()
  const ids = new Set(g?.items.map(x => x.w.id) ?? [])
  const tasted = s.journal.filter(t => t.date === today && ids.has(t.wineId))
  const live = new Set(s.fridges.flatMap(f => f.bottles.map(b => b.uid)))
  // one row per vintage: a bottle of it still in a fridge, if any
  const years = g ? [...new Set(g.items.map(x => x.w.vintage))].sort((a, b) => a - b).map(y => {
    const of = g.items.filter(x => x.w.vintage === y)
    const fr = s.fridges.find(f => f.bottles.some(b => of.some(x => x.b.uid === b.uid)))
    const b = fr?.bottles.find(b => of.some(x => x.b.uid === b.uid))
    return { w: of[0].w, fridge: fr ?? of[0].fridge, b: b ?? of[0].b, left: of.filter(x => live.has(x.b.uid)).length }
  }) : []
  const scores = tasted.map(t => ({ t, y: g?.items.find(x => x.w.id === t.wineId)?.w.vintage }))
  const ranked = [...scores].sort((a, b) => b.t.score - a.t.score)
  // a tie has no winner
  const tie = ranked.length > 1 && ranked[0].t.score === ranked[1].t.score
  const best = ranked.length > 1 && !tie ? ranked[0] : null
  const rate = (x: { fridge: Fridge; b: Bottle }) => {
    back.current = true
    setTool(null)
    if (x.fridge.id !== s.active) dispatch({ t: 'fridge-switch', id: x.fridge.id })
    setTimeout(() => setRating(x.b.uid), 400)
  }
  return (
    <Sheet open={tool === 'vertical' && !!g} onClose={() => setTool(null)} label="טעימה אנכית" wide>
      {g && <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">ערב אנכי</h2>
        <p className="mt-1 pe-12 text-sm text-mist">{g.name} · {g.winery}. פותחים מהצעיר לוותיק, כוס קטנה מכל בציר, ומדרגים כל אחד בנפרד. בסוף רואים מי ניצח.</p>
        <ol className="mt-5 grid gap-2">
          {[...years].reverse().map(x => {
            const sc = scores.find(y => y.y === x.w.vintage)
            const n = x.left
            return (
              <li key={x.w.vintage} className={`flex items-center gap-3 rounded-2xl border p-2 ${best && sc && best.t.id === sc.t.id ? 'border-gold/60 bg-gold/[0.06]' : 'border-white/10'}`}>
                <BottleImage wine={x.w} className="h-14 w-auto shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="num block font-display text-2xl leading-tight">{x.w.vintage}</span>
                  <span className="block truncate text-xs text-mist">{STATUS[status(x.w)].label} · {s.fridges.length > 1 ? x.fridge.name + ' · ' : ''}{!n ? 'נפתח' : x.b.slot ? `מדף ${x.b.slot.shelf + 1}` : 'במגש'}{n > 1 ? ` · ${n} בקבוקים` : ''}</span>
                </span>
                {sc ? <span className="num shrink-0 font-display text-3xl text-gold-2">{sc.t.score}{best && best.t.id === sc.t.id ? <span className="ms-1 text-base">· המנצח</span> : null}</span>
                  : !n ? <span className="shrink-0 text-sm text-mist">—</span> : <button type="button" onClick={() => rate(x)} className="min-h-11 shrink-0 rounded-full border border-gold/50 px-4 text-sm text-gold-2 hover:bg-gold/10">פתחנו · דירוג</button>}
              </li>
            )
          })}
        </ol>
        {tie && <p className="mt-4 rounded-2xl border border-white/15 p-3 text-sm">תיקו: <span className="num">{ranked.filter(x => x.t.score === ranked[0].t.score).map(x => x.y).join(' ו־')}</span> קיבלו <span className="num">{ranked[0].t.score}</span>. הציונים נשמרו ביומן הטעימות.</p>}
        {best && <p className="mt-4 rounded-2xl border border-gold/30 p-3 text-sm">הבציר של <span className="num">{best.y}</span> ניצח הערב, עם <span className="num">{best.t.score}</span>. הציונים נשמרו ביומן הטעימות.</p>}
      </div>}
    </Sheet>
  )
}

/* ───────────────────────── compare wines ───────────────────────── */

const dots = (n: number) => Array.from({ length: 5 }, (_, i) => i < Math.round(n))
/** Up to three wines side by side: the drinking window, the style, today's price and your score. */
export function CompareSheet() {
  const { s, wine } = useCellar()
  const { tool, setTool, compare, setCompare, setPeek } = useUi()
  const [q, setQ] = useState('')
  const cellar = useMemo(() => {
    const m = new Map<string, { w: Wine; n: number }>()
    for (const f of s.fridges) for (const b of f.bottles) { const w = wine(b.wineId); if (w) m.set(w.id, { w, n: (m.get(w.id)?.n ?? 0) + 1 }) }
    return m
  }, [s.fridges, wine])
  const picks = useMemo(() => {
    const res = norm(q).split(/\s+/).filter(Boolean).map(tokenRe)
    return [...cellar.values()].filter(({ w }) => !compare.some(c => c.id === w.id))
      .filter(({ w }) => !res.length || res.every(r => r.test(norm([w.name, w.nameEn, w.winery, w.varietal, String(w.vintage)].join(' ')))))
      .sort((a, b) => a.w.name.localeCompare(b.w.name, 'he')).slice(0, res.length ? 12 : 6)
  }, [cellar, compare, q])
  const score = (w: Wine) => s.journal.filter(t => t.wineId === w.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.score
  const ws = compare
  const prices = ws.map(w => priceNow(w) || 0)
  const scores = ws.map(score)
  const lo = Math.min(...prices.filter(Boolean)), hi = Math.max(...scores.map(x => x ?? 0))
  const cols = ws.length === 3 ? 'grid-cols-3' : ws.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
  const Row = ({ label, cells }: { label: string; cells: React.ReactNode[] }) => (
    <div className="border-t border-white/[0.07] py-2.5" role="row">
      <div className="mb-1 text-xs text-mist" role="rowheader">{label}</div>
      <div className={`grid ${cols} gap-3`}>{cells.map((c, i) => <div key={i} role="cell" className="min-w-0 text-sm">{c}</div>)}</div>
    </div>
  )
  const Scale = ({ v, name }: { v: number; name: string }) => (
    <span className="flex items-center gap-0.5" role="img" aria-label={`${name} ${Math.round(v)} מתוך 5`}>
      {dots(v).map((on, i) => <span key={i} className={`h-2 w-2 rounded-full ${on ? 'bg-gold-2' : 'bg-white/15'}`} />)}
    </span>
  )
  return (
    <Sheet open={tool === 'compare'} onClose={() => setTool(null)} label="השוואת יינות" wide>
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">השוואת יינות</h2>
        <p className="mt-1 pe-12 text-sm text-mist">עד שלושה יינות זה לצד זה. מוסיפים מהמרתף כאן, או מכל כרטיס יין בכפתור ״להשוואה״.</p>

        {ws.length > 0 && (
          <div className="mt-4" role="table" aria-label="השוואה">
            <div className={`grid ${cols} gap-3`} role="row">
              {ws.map(w => (
                <div key={w.id} role="columnheader" className="relative min-w-0 rounded-2xl border border-white/10 p-2 text-center">
                  <button type="button" onClick={() => setCompare(ws.filter(x => x.id !== w.id))} aria-label={`הסרה מההשוואה: ${w.name}`} className="absolute end-1 top-1 flex h-9 w-9 items-center justify-center rounded-full text-mist hover:text-alabaster">✕</button>
                  <button type="button" onClick={() => setPeek(w)} className="block w-full">
                    <BottleImage wine={w} className="mx-auto h-20 w-auto" />
                    <span className="mt-1 block text-sm leading-tight">{w.name}</span>
                    <span className="num block text-xs text-mist">{w.vintage}</span>
                  </button>
                </div>
              ))}
            </div>
            <Row label="סוג וזן" cells={ws.map(w => <>{TYPE_LABEL[w.type]}<span className="block text-xs text-mist">{w.varietal}</span></>)} />
            <Row label="מאיפה" cells={ws.map(w => <>{w.winery}<span className="block text-xs text-mist">{[w.region, w.country].filter(Boolean).join(', ')}</span></>)} />
            <Row label="חלון שתייה" cells={ws.map(w => { const st = STATUS[status(w)]; return <><span className="num" dir="ltr">{w.drinkFrom}–{w.drinkTo}</span><span className="block text-xs" style={{ color: st.color }}>● {st.label}</span></> })} />
            <Row label="גוף" cells={ws.map(w => <Scale v={w.body} name="גוף" />)} />
            <Row label="טאנינים" cells={ws.map(w => <Scale v={w.tannin} name="טאנינים" />)} />
            <Row label="חמיצות" cells={ws.map(w => <Scale v={w.acidity} name="חמיצות" />)} />
            <Row label="מתיקות" cells={ws.map(w => <Scale v={w.sweetness} name="מתיקות" />)} />
            <Row label="מחיר היום" cells={ws.map((_, i) => prices[i] ? <span className={`num ${ws.length > 1 && prices[i] === lo ? 'text-gold-2' : ''}`}>{ils(prices[i])}{ws.length > 1 && prices[i] === lo ? ' · הזול' : ''}</span> : <span className="text-mist">לא ידוע</span>)} />
            <Row label="הציון שלך" cells={ws.map((_, i) => scores[i] ? <span className={`num ${ws.length > 1 && scores[i] === hi ? 'text-gold-2' : ''}`}>{scores[i]}{ws.length > 1 && scores[i] === hi ? ' · הכי אהבת' : ''}</span> : <span className="text-mist">עוד לא טעמת</span>)} />
            <Row label="כשרות" cells={ws.map(w => { const k = kashrutOf(w); return k ? KASHRUT_LABEL[k] : <span className="text-mist">לא צוין</span> })} />
            <Row label="במרתף" cells={ws.map(w => { const n = cellar.get(w.id)?.n ?? 0; return n ? (n === 1 ? 'בקבוק אחד' : `${n} בקבוקים`) : <span className="text-mist">אין</span> })} />
          </div>
        )}

        {ws.length < 3 && (
          <div className="mt-5">
            <div className="mb-1.5 text-sm">{ws.length ? 'להוסיף עוד יין מהמרתף' : 'בוחרים יין מהמרתף'}</div>
            <input value={q} onChange={e => setQ(e.target.value)} type="search" placeholder="שם, יקב, זן או בציר" aria-label="חיפוש יין להשוואה"
              className="min-h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 text-base outline-none placeholder:text-mist/70 focus:border-gold/60" />
            <ul className="mt-2 grid gap-1">
              {picks.map(({ w }) => (
                <li key={w.id}>
                  <button type="button" onClick={() => { setCompare([...ws, w]); setQ('') }} className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-start hover:bg-white/[0.04]">
                    <BottleImage wine={w} className="h-11 w-auto shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{w.name} <span className="num text-mist">{w.vintage}</span></span>
                    <span className="shrink-0 text-sm text-gold-2">+ להשוואה</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {ws.length > 0 && <button type="button" onClick={() => setCompare([])} className="mt-4 min-h-10 text-sm text-mist underline">ניקוי ההשוואה</button>}
      </div>
    </Sheet>
  )
}
