import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Wine } from '../lib/types'
import { STATUS, status } from '../lib/logic'
import { aiError, alexPrices, askAlex, canAsk, type AlexTurn } from '../lib/ai'
import { coolerById } from '../data/modelsData'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { BottleImage } from './BottleImage'

const ASK = ['מה לפתוח הערב לסטייק?', 'אילו בקבוקים כדאי לשתות השנה?', 'מה כדאי לקנות עד 150 ₪?', 'כמה שווה המרתף שלי היום?']

/** Alex's monogram: a gold seal with an italic A. */
export function AlexSeal({ size = 48 }: { size?: number }) {
  return (
    <span aria-hidden className="relative inline-flex shrink-0 items-center justify-center rounded-full font-display italic text-obsidian shadow-[0_8px_24px_-8px_rgb(212_175_55/.6),inset_0_1px_0_rgb(255_255_255/.5)]"
      style={{ width: size, height: size, fontSize: size * 0.5, background: 'radial-gradient(120% 120% at 30% 20%, #f3dc94, #c79a3c 55%, #8a6a1e)' }}>
      A
    </span>
  )
}

/**
 * Alex, everyone's personal sommelier: answers questions about the cellar in
 * plain Hebrew, and keeps the prices in line with what Israeli shops charge.
 */
export function AlexCard() {
  const { s, wine, dispatch } = useCellar()
  const { select, say } = useUi()
  const [can, setCan] = useState<boolean | null>(null)
  const [q, setQ] = useState('')
  const [log, setLog] = useState<AlexTurn[]>([])
  const [refs, setRefs] = useState<Record<number, string[]>>({})
  const [busy, setBusy] = useState<'ask' | 'prices' | null>(null)
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { canAsk().then(setCan).catch(() => setCan(false)) }, [])
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => { if (log.length) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [log.length, busy])

  const all = useMemo(() => s.fridges.flatMap(f => f.bottles.map(b => ({ b, f, w: wine(b.wineId) }))).filter((x): x is typeof x & { w: Wine } => !!x.w), [s.fridges, wine])
  const unique = useMemo(() => [...new Map(all.map(x => [x.w.id, x.w])).values()], [all])
  const checked = unique.filter(w => w.market)
  const lastAt = checked.map(w => w.market!.at).sort().pop()

  const context = () => all.slice(0, 80).map(({ b, f, w }) => {
    const m = coolerById(f.modelId)
    const where = b.slot ? `${f.name}, shelf ${b.slot.shelf + 1}, ${m.zones[m.shelves[b.slot.shelf]?.zone ?? 0]?.name ?? ''}` : `${f.name}, tray`
    return `${w.id} | ${w.name}${w.nameEn ? ` (${w.nameEn})` : ''} | ${w.vintage} | ${where} | ${STATUS[status(w)].label}, peak ${w.peakFrom}-${w.peakTo} | ${w.price}`
  }).join('\n')

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    setQ('')
    const next: AlexTurn[] = [...log, { who: 'me', text: t }]
    setLog(next); setBusy('ask')
    abort.current = new AbortController()
    try {
      const r = await askAlex(t, context(), log, abort.current.signal)
      setLog(l => [...l, { who: 'alex', text: r.text || 'לא הצלחתי לנסח תשובה. ננסה שוב?' }])
      setRefs(m => ({ ...m, [next.length]: r.wineIds.filter(id => unique.some(w => w.id === id)) }))
    } catch (e) {
      setLog(l => [...l, { who: 'alex', text: aiError(e) }])
    } finally { setBusy(null) }
  }

  const prices = async () => {
    if (busy) return
    setBusy('prices')
    abort.current = new AbortController()
    try {
      const p = await alexPrices(unique, abort.current.signal)
      const n = Object.keys(p).length
      if (n) dispatch({ t: 'prices', prices: p })
      const moved = unique.filter(w => p[w.id] && p[w.id].price !== w.price).length
      say(n ? `אלכס בדק ${n} יינות · ${moved} מחירים עודכנו` : 'אלכס לא מצא מחירים חדשים')
    } catch (e) { say(aiError(e)) } finally { setBusy(null) }
  }

  const open = (id: string) => {
    const b = all.find(x => x.w.id === id && x.b.slot && x.f.id === s.active) ?? all.find(x => x.w.id === id && x.f.id === s.active)
    if (b) select(b.b.uid)
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-gold/25 bg-[linear-gradient(135deg,rgb(94_18_36/.35),rgb(23_20_25/.6)_45%,rgb(13_11_14/.6))] p-5 backdrop-blur-xl sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <AlexSeal size={56} />
          <div className="min-w-0">
            <h3 className="font-display text-[28px] leading-tight">אלכס</h3>
            <p className="mt-1 max-w-[56ch] text-[15px] leading-relaxed text-mist">הסומלייה האישי שלך. מכיר כל בקבוק במקרר, יודע מה בשיאו, ועוקב אחרי המחירים בבנא משקאות וביין בעיר.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1.5 ps-[72px] md:items-end md:ps-0">
          {can !== false && <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={prices} disabled={!can || !!busy}
            className="min-h-11 rounded-full border border-gold/50 px-5 text-sm text-gold-2 hover:bg-gold/10 disabled:opacity-40">
            {busy === 'prices' ? 'אלכס בודק מחירים…' : 'עדכון מחירים מול השוק'}
          </motion.button>}
          <span className="num text-xs text-mist">{lastAt ? `${checked.length} מתוך ${unique.length} יינות נבדקו · ${lastAt.split('-').reverse().join('/')}` : 'המחירים עוד לא נבדקו'}</span>
        </div>
      </div>

      <div className="relative mt-5 grid max-h-[420px] gap-3 overflow-y-auto pe-1">
        {!log.length && (
          <div className="flex items-start gap-3">
            <AlexSeal size={30} />
            <div className="rounded-2xl rounded-ss-sm bg-white/[0.06] px-4 py-3 text-[15px] leading-relaxed">
              שלום, אני אלכס. שאלו אותי מה לפתוח הערב, מה לשתות לפני שיעבור, מה לקנות ובכמה. אני רואה את כל המקררים שלך.
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {log.map((t, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={`flex items-start gap-3 ${t.who === 'me' ? 'flex-row-reverse' : ''}`}>
              {t.who === 'alex' && <AlexSeal size={30} />}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap ${t.who === 'me' ? 'rounded-se-sm bg-gold-2 text-obsidian' : 'rounded-ss-sm bg-white/[0.06]'}`}>
                {t.text}
                {t.who === 'alex' && refs[i]?.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {refs[i].map(id => { const w = unique.find(x => x.id === id)!; return (
                      <button key={id} type="button" onClick={() => open(id)} className="flex items-center gap-2 rounded-full border border-white/15 bg-black/20 py-1 ps-1 pe-3 text-sm hover:border-gold/60">
                        <BottleImage wine={w} className="h-8 w-auto" /> <span className="max-w-[16ch] truncate">{w.name}</span> <span className="num text-mist">{w.vintage}</span>
                      </button>
                    ) })}
                  </div>
                ) : null}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {busy === 'ask' && (
          <div className="flex items-center gap-3"><AlexSeal size={30} />
            <span className="flex gap-1">{[0, 1, 2].map(i => <motion.span key={i} className="h-2 w-2 rounded-full bg-gold-2" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.18 }} />)}</span>
          </div>
        )}
        <div ref={end} />
      </div>

      {can === false ? (
        <p className="relative mt-5 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-mist">אלכס עונה כשהמרתף פתוח בתוך Claude. המחירים כאן נבדקו מול פנקו, דרך היין והטורקי בדצמבר 2026.</p>
      ) : (
        <>
          {!log.length && (
            <div className="relative mt-4 flex flex-wrap gap-2">
              {ASK.map(a => <button key={a} type="button" disabled={!can || !!busy} onClick={() => send(a)} className="min-h-11 rounded-full border border-white/12 px-4 text-sm transition-colors hover:border-gold/60 disabled:opacity-40">{a}</button>)}
            </div>
          )}
          <form className="relative mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); send(q) }}>
            <input value={q} onChange={e => setQ(e.target.value)} disabled={!can} placeholder="שאלה לאלכס…" aria-label="שאלה לאלכס"
              className="min-h-12 min-w-0 flex-1 rounded-full border border-white/12 bg-black/30 px-5 text-[15px] outline-none placeholder:text-mist/70 focus:border-gold/60 disabled:opacity-50" />
            <motion.button whileTap={{ scale: 0.95 }} type="submit" disabled={!can || !q.trim() || !!busy} className="min-h-12 rounded-full bg-gold-2 px-6 text-[15px] font-semibold text-obsidian disabled:opacity-40">שליחה</motion.button>
          </form>
        </>
      )}
    </div>
  )
}
