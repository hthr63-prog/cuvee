import { safeUrl } from '../lib/shop'
import { AnimatePresence, motion } from 'framer-motion'
import { KASHRUT_LABEL, SIZE_SHORT, isKosher, kashrutOf, sizeOf } from '../lib/bottle'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Wine } from '../lib/types'
import { ils } from '../lib/logic'
import { aiError, alexPrices, askAlex, canAsk, type AlexTurn } from '../lib/ai'
import { fridgeModel } from '../data/modelsData'
import { canListen, listen } from '../lib/voice'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { ask, newCtx, prefsLine, type Ctx, type Entry } from '../lib/sommelier/engine'
import { ALCOHOL_WARNING } from './Legal'
import { WishMini } from './Shopping'
import { BottleImage } from './BottleImage'

const ASK = ['מה לפתוח הערב?', 'מה מתאים לסטייק?', 'רוזה ישראלי עד 100 ₪', 'מה כדאי לשתות השנה?', 'מה אני אוהב?', 'מתנה לחבר שמבין ביין', 'מה ההבדל בין מרלו לקברנה?']

/** Alex's monogram: a gold seal with an italic A. */
export function AlexSeal({ size = 48 }: { size?: number }) {
  return (
    <span aria-hidden className="relative inline-flex shrink-0 items-center justify-center rounded-full font-display italic text-obsidian shadow-[0_8px_24px_-8px_rgb(212_175_55/.6),inset_0_1px_0_rgb(255_255_255/.5)]"
      style={{ width: size, height: size, fontSize: size * 0.5, background: 'radial-gradient(120% 120% at 30% 20%, #f3dc94, #c79a3c 55%, #8a6a1e)' }}>
      A
    </span>
  )
}

/** Alex's words: **bold** for bottles, "• " lines for lists. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => {
        const bullet = line.startsWith('• ')
        const parts = (bullet ? line.slice(2) : line).split(/\*\*(.+?)\*\*/g)
        const body = parts.map((p, j) => j % 2 ? <strong key={j} className="font-semibold text-gold-2">{p}</strong> : <Fragment key={j}>{p}</Fragment>)
        if (!line.trim()) return <span key={i} className="block h-2" />
        return bullet
          ? <span key={i} className="flex gap-2"><span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-gold-2" /><span>{body}</span></span>
          : <span key={i} className="block">{body}</span>
      })}
    </>
  )
}

interface Turn extends AlexTurn { ids?: string[]; buy?: Wine[]; follow?: string[]; claude?: boolean; quiz?: boolean }

/**
 * Alex, everyone's personal sommelier. He lives in the app itself: he reads
 * the question, looks at every bottle in every fridge and answers at once,
 * with no server and nothing sent anywhere. Inside Claude he can also check
 * prices against Israeli shops, and hand Claude what he does not know.
 */
export function AlexCard() {
  const { s, wine, dispatch } = useCellar()
  const { select, say, setPeek, setQuiz } = useUi()
  const [claude, setClaude] = useState(false)
  const [q, setQ] = useState('')
  const [log, setLog] = useState<Turn[]>([])
  const [ctx, setCtx] = useState<Ctx>(newCtx)
  const [busy, setBusy] = useState<'ask' | 'prices' | null>(null)
  const abort = useRef<AbortController | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [mic, setMic] = useState(false)
  const [hearing, setHearing] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => { setMic(canListen()); return () => stop.current?.() }, [])
  const talk = () => {
    if (hearing) { stop.current?.(); return }
    setHearing(true); setQ('')
    stop.current = listen(s.lang ?? 'he', {
      partial: t => setQ(t),
      done: t => { setHearing(false); send(t) },
      fail: why => { setHearing(false); say(why) },
    })
  }
  useEffect(() => { canAsk().then(setClaude).catch(() => setClaude(false)) }, [])
  useEffect(() => () => abort.current?.abort(), [])
  // keep the newest turn in view, inside the conversation only (the page itself does not jump)
  useEffect(() => { const el = box.current; if (el && log.length) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }) }, [log.length, busy])

  const cellar: Entry[] = useMemo(() => s.fridges.flatMap(f => {
    const m = fridgeModel(f)
    return f.bottles.map(b => ({ b, w: wine(b.wineId) })).filter((x): x is { b: typeof x.b; w: Wine } => !!x.w).map(({ b, w }) => ({
      uid: b.uid, w, fridge: f.name, tray: !b.slot,
      where: b.slot ? `${f.name} · מדף ${b.slot.shelf + 1}${m.zones.length > 1 ? ` (${m.zones[m.shelves[b.slot.shelf]?.zone ?? 0]?.name ?? ''})` : ''}` : `${f.name} · במגש`,
    }))
  }), [s.fridges, wine])
  const unique = useMemo(() => [...new Map(cellar.map(x => [x.w.id, x.w])).values()], [cellar])
  const checked = unique.filter(w => w.market)
  const lastAt = checked.map(w => w.market!.at).sort().pop()

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    setQ('')
    const history = log
    setLog(l => [...l, { who: 'me', text: t }]); setBusy('ask')
    const a = ask({ q: t, cellar, journal: s.journal, wine, ctx, prefs: s.prefs, you: s.you })
    if (a.learn) dispatch({ t: 'prefs', prefs: a.learn })
    // a breath before answering, as a person would
    await new Promise(r => setTimeout(r, 380 + Math.min(700, a.text.length * 2)))
    if (!a.sure && claude) {
      // inside Claude, what Alex does not know goes to Claude
      abort.current = new AbortController()
      try {
        const taste = s.prefs ? prefsLine(s.prefs, true) : ''
        const context = (taste ? `The owner's taste: ${taste}\n` : '') + cellar.slice(0, 80).map(e => `${e.w.id} | ${e.w.name}${e.w.nameEn ? ` (${e.w.nameEn})` : ''} | ${e.w.vintage} | ${e.where} | peak ${e.w.peakFrom}-${e.w.peakTo} | ${e.w.price}`).join('\n')
        const r = await askAlex(t, context, history, abort.current.signal)
        if (r.text) {
          setLog(l => [...l, { who: 'alex', text: r.text, ids: r.wineIds.filter(id => unique.some(w => w.id === id)), claude: true }])
          setBusy(null); return
        }
      } catch { /* fall back to Alex's own answer */ }
    }
    setCtx(a.ctx)
    setLog(l => [...l, { who: 'alex', text: a.text, ids: a.wineIds.filter(id => unique.some(w => w.id === id)), buy: a.buy, follow: a.follow, quiz: a.quiz }])
    setBusy(null)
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
    const here = s.bottles.find(b => b.wineId === id && b.slot) ?? s.bottles.find(b => b.wineId === id)
    if (here) { select(here.uid); return }
    const f = s.fridges.find(x => x.bottles.some(b => b.wineId === id))
    const b = f?.bottles.find(x => x.wineId === id)
    if (f && b) { dispatch({ t: 'fridge-switch', id: f.id }); say(f.name); setTimeout(() => select(b.uid), 350) }
  }

  const last = log.length - 1
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-gold/25 bg-[linear-gradient(135deg,rgb(94_18_36/.35),rgb(23_20_25/.6)_45%,rgb(13_11_14/.6))] p-5 backdrop-blur-xl sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <AlexSeal size={56} />
          <div className="min-w-0">
            <h3 className="font-display text-[28px] leading-tight">אלכס</h3>
            <p className="mt-1 max-w-[58ch] text-[15px] text-mist">מכיר כל בקבוק במקרר. אפשר לשאול כל דבר.</p>
          </div>
        </div>
        {claude && (
          <div className="flex shrink-0 flex-col items-start gap-1.5 ps-[72px] md:items-end md:ps-0">
            <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={prices} disabled={!!busy}
              className="min-h-11 rounded-full border border-gold/50 px-5 text-sm text-gold-2 hover:bg-gold/10 disabled:opacity-40">
              {busy === 'prices' ? 'אלכס בודק מחירים…' : 'עדכון מחירים מול השוק'}
            </motion.button>
            <span className="num text-xs text-mist">{lastAt ? `${checked.length} מתוך ${unique.length} יינות נבדקו · ${lastAt.split('-').reverse().join('/')}` : 'המחירים עוד לא נבדקו'}</span>
          </div>
        )}
      </div>

      <div ref={box} className="scrollbar-none relative mt-5 grid max-h-[460px] gap-3 overflow-y-auto overscroll-contain pe-1" aria-live="polite">
        {!log.length && (
          <div className="flex items-start gap-3">
            <AlexSeal size={30} />
            <div className="rounded-2xl rounded-ss-sm bg-white/[0.06] px-4 py-3 text-[15px] leading-relaxed">
              {s.you?.name ? <><span>שלום</span> <bdi data-no-tr>{s.you.name}</bdi><span>, אני אלכס.</span></> : <span>שלום, אני אלכס.</span>}{' '}
              <span>{cellar.length
                ? `במרתף שלך ${cellar.length} בקבוקים, ואני מכיר כל אחד מהם. אפשר לשאול אותי מה לפתוח לארוחה, מה לשתות לפני שיעבור, מה לקנות ובכמה, או כל שאלה על יין.`
                : 'המקרר עוד ריק, אבל אפשר כבר לשאול אותי הכל: מה לקנות, מה מתאים לאיזו מנה, ואיך שומרים יין.'}</span>
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {log.map((t, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className={`flex items-start gap-3 ${t.who === 'me' ? 'flex-row-reverse' : ''}`}>
              {t.who === 'alex' && <AlexSeal size={30} />}
              <div className={`max-w-[88%] min-w-0 rounded-2xl [overflow-wrap:anywhere] px-4 py-3 text-[15px] leading-relaxed ${t.who === 'me' ? 'rounded-se-sm bg-gold-2 text-obsidian' : 'rounded-ss-sm bg-white/[0.06]'}`}>
                {t.who === 'me' ? t.text : <Rich text={t.buy?.length ? t.text.split('\n').filter(l => !(l.startsWith('• ') && l.includes(' · ₪') && t.buy!.some(w => l.includes(w.name)))).join('\n').replace(/\n{3,}/g, '\n\n') : t.text} />}
                {t.ids?.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.ids.map(id => { const w = unique.find(x => x.id === id)!; return (
                      <button key={id} type="button" onClick={() => open(id)} className="flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-black/20 py-1 ps-1 pe-3 text-sm transition-colors hover:border-gold/60">
                        <BottleImage wine={w} className="h-8 w-auto" /> <span className="max-w-[16ch] truncate">{w.name}</span> <span className="num text-mist">{w.vintage}</span>
                      </button>
                    ) })}
                  </div>
                ) : null}
                {t.buy?.length ? (
                  <div className="mt-3 grid gap-1.5">
                    {t.buy.map(w => (
                      <div key={w.id} className="flex items-center gap-1 rounded-2xl border border-white/10 bg-black/20 py-1.5 ps-2 pe-1 transition hover:border-gold/40">
                        <button type="button" onClick={() => setPeek(w)} aria-label={`פרטים על ${w.name}`} className="flex min-w-0 flex-1 items-center gap-3 text-start active:scale-[0.99]">
                          <BottleImage wine={w} className="h-10 w-auto shrink-0" />
                          <span className="min-w-0 flex-1"><span className="block truncate text-sm">{w.name}</span><span className="block truncate text-xs text-mist">{[w.winery, w.region, isKosher(w) ? KASHRUT_LABEL[kashrutOf(w)!] : '', SIZE_SHORT[sizeOf(w)]].filter(Boolean).join(' · ')}</span></span>
                        </button>
                        {w.market?.url ? (
                          <a href={safeUrl(w.market.url)} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl px-2 py-1 text-end hover:bg-white/5"><span className="num block text-sm text-gold-2">{ils(w.price)}</span><span className="block text-[11px] text-mist">{w.market.store} ↗</span></a>
                        ) : <span className="num shrink-0 px-2 text-sm text-gold-2">{ils(w.price)}</span>}
                        <WishMini wine={w} />
                      </div>
                    ))}
                    <p className="text-[11px] text-mist/80">מחירים מאתרי החנויות, לתאריך שנבדק · {ALCOHOL_WARNING}</p>
                  </div>
                ) : null}
                {t.quiz && <button type="button" onClick={() => setQuiz(true)} className="mt-3 min-h-11 rounded-full border border-gold/50 px-5 text-sm text-gold-2 hover:bg-gold/10">{s.prefs && !s.prefs.later ? 'לעדכון שאלון הטעם' : 'לשאלון הטעם (דקה)'}</button>}
                {t.claude && <div className="mt-2 text-xs text-mist">בעזרת Claude</div>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {busy === 'ask' && (
          <div className="flex items-center gap-3" aria-label="אלכס חושב"><AlexSeal size={30} />
            <span className="flex gap-1 rounded-2xl bg-white/[0.06] px-4 py-3">{[0, 1, 2].map(i => <motion.span key={i} className="h-2 w-2 rounded-full bg-gold-2" animate={{ opacity: [0.2, 1, 0.2], y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.18 }} />)}</span>
          </div>
        )}
      </div>

      {/* what to ask: at the start, then what is worth asking next */}
      <AnimatePresence mode="wait">
        {!busy && (
          <motion.div key={log.length} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="scrollbar-none relative -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 pe-6 [mask-image:linear-gradient(to_left,#000_calc(100%-28px),transparent)] sm:flex-wrap sm:pe-1 sm:[mask-image:none]">
            {(log.length ? log[last]?.follow ?? [] : ASK).map(a => (
              <button key={a} type="button" onClick={() => send(a)} className="min-h-11 shrink-0 rounded-full border border-white/12 bg-black/10 px-4 text-sm transition-colors hover:border-gold/60 hover:text-gold-2">{a}</button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <form className="relative mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); send(q); input.current?.blur() }}>
        <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder={hearing ? 'מקשיב…' : 'שאלה לאלכס…'} aria-label="שאלה לאלכס" enterKeyHint="send"
          className="min-h-12 min-w-0 flex-1 rounded-full border border-white/12 bg-black/30 px-5 text-[16px] outline-none placeholder:text-mist/70 focus:border-gold/60" />
        {mic && (
          <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={talk} disabled={!!busy} aria-pressed={hearing} aria-label={hearing ? 'סיום ההקלטה' : 'לשאול את אלכס בקול'}
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${hearing ? 'border-[#e07a5f] bg-[#e07a5f]/20 text-[#f0a48c]' : 'border-white/15 text-alabaster/85 hover:border-gold/60'}`} data-mic>
            {hearing && <motion.span aria-hidden className="absolute inset-0 rounded-full border border-[#e07a5f]" animate={{ scale: [1, 1.35], opacity: [0.8, 0] }} transition={{ repeat: Infinity, duration: 1.2 }} />}
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </motion.button>
        )}
        <motion.button whileTap={{ scale: 0.95 }} type="submit" disabled={!q.trim() || !!busy} className="min-h-12 rounded-full bg-gold-2 px-6 text-[15px] font-semibold text-obsidian disabled:opacity-40">שליחה</motion.button>
      </form>
      <p className="relative mt-3 text-xs text-mist/80">אלכס עובד בתוך המכשיר: השאלות שלך לא נשלחות לשום שרת.{claude ? ' בגרסה שבתוך Claude, שאלה שאלכס לא מכיר עוברת ל־Claude.' : ''}{mic ? ' שאלה בקול מתומללת על ידי הדפדפן (באייפון, ההכתבה של אפל).' : ''}</p>
    </div>
  )
}
