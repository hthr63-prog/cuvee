import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Kashrut, LovedWine, Prefs, WineType } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { WINERIES } from '../data/catalog'
import { GRAPES } from '../lib/sommelier/kb'
import { norm } from '../lib/sommelier/text'
import { searchCatalog } from './ManualEntry'
import { Sheet } from './Sheet'

/*
 * A minute about your taste: what you drink, how you like it, grapes, places,
 * wineries, the bottles you remember, the budget and kashrut. Alex reads it in
 * every recommendation, and keeps learning from the journal and the chat.
 */

const TYPES: [WineType, string][] = [['red', 'אדום'], ['white', 'לבן'], ['rose', 'רוזה'], ['sparkling', 'מבעבע'], ['dessert', 'קינוח']]
const RED = ['cabernet-sauvignon', 'merlot', 'cabernet-franc', 'syrah', 'pinot-noir', 'malbec', 'carignan', 'petite-sirah', 'grenache', 'sangiovese', 'nebbiolo', 'tempranillo', 'zinfandel', 'barbera', 'marselan', 'argaman']
const WHITE = ['chardonnay', 'sauvignon-blanc', 'riesling', 'gewurztraminer', 'viognier', 'chenin-blanc', 'pinot-grigio', 'semillon', 'roussanne', 'albarino', 'muscat', 'dabouki']
const COUNTRY = ['ישראל', 'צרפת', 'איטליה', 'ספרד', 'פורטוגל', 'גרמניה', 'ארה״ב', 'ארגנטינה', 'צ׳ילה', 'אוסטרליה', 'ניו זילנד', 'דרום אפריקה', 'יוון', 'גאורגיה']
const BUDGET: [number | undefined, string][] = [[80, 'עד ₪80'], [150, 'עד ₪150'], [250, 'עד ₪250'], [400, 'עד ₪400'], [undefined, 'לא משנה']]
const KOSHER: [Kashrut | undefined, string][] = [[undefined, 'לא משנה לי'], ['kosher', 'רק כשר'], ['mevushal', 'כשר מבושל']]
const he = (id: string) => GRAPES.find(g => g.id === id)?.he ?? id
const toggle = <T,>(xs: T[] | undefined, x: T) => (xs ?? []).includes(x) ? (xs ?? []).filter(y => y !== x) : [...(xs ?? []), x]

function Chip({ on, onClick, children, tone = 'gold' }: { on: boolean; onClick: () => void; children: ReactNode; tone?: 'gold' | 'red' }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm transition-colors ${on ? (tone === 'gold' ? 'border-gold bg-gold/15 text-gold-2' : 'border-[#e07a5f] bg-[#e07a5f]/15 text-[#f0a48c]') : 'border-white/15 text-alabaster/85 hover:border-white/35'}`}>
      {on && (tone === 'gold' ? '✓ ' : '✕ ')}{children}
    </button>
  )
}
const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="mb-5"><legend className="mb-2 text-sm text-mist">{label}</legend><div className="flex flex-wrap gap-2">{children}</div></fieldset>
)

const STEPS = ['מה שותים', 'הסגנון', 'זנים', 'מדינות ויקבים', 'יינות שאהבת', 'תקציב וכשרות']

export function TasteQuiz() {
  const { s, dispatch } = useCellar()
  const { quiz, setQuiz, say } = useUi()
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Prefs>(s.prefs ?? {})
  const [wq, setWq] = useState('')
  const [lq, setLq] = useState('')
  // a new cellar is asked once, a moment after it has its first fridge
  useEffect(() => {
    // (after it was asked what to call you)
    if (s.prefs || !s.fridges.length || !s.you) return
    const t = setTimeout(() => setQuiz(true), 900)
    return () => clearTimeout(t)
  }, [s.prefs, s.fridges.length, s.you, setQuiz])
  useEffect(() => { if (quiz) { setP(s.prefs ?? {}); setStep(0); setWq(''); setLq('') } }, [quiz]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (o: Partial<Prefs>) => setP(x => ({ ...x, ...o }))
  const later = () => { if (!s.prefs) dispatch({ t: 'prefs', prefs: { later: true } }); setQuiz(false) }
  const save = () => {
    const { later: _l, ...rest } = p
    void _l
    dispatch({ t: 'prefs', prefs: rest }); setQuiz(false)
    say('אלכס למד את הטעם שלך')
  }

  const wineries = useMemo(() => {
    const t = norm(wq)
    if (t.length < 2) return []
    return WINERIES.filter(w => norm(w.name + ' ' + w.en).includes(t) && !p.wineries?.includes(w.name)).slice(0, 6)
  }, [wq, p.wineries])
  const loved = useMemo(() => lq.trim().length < 2 ? [] : searchCatalog(lq).slice(0, 6), [lq])
  const addLoved = (l: LovedWine) => { if (!p.loved?.some(x => x.name === l.name)) set({ loved: [...(p.loved ?? []), l] }); setLq('') }
  const types = p.types ?? []
  const showRed = !types.length || types.includes('red') || types.includes('rose')
  const showWhite = !types.length || types.some(x => x !== 'red')

  const body = [
    <Row key="t" label="אפשר לבחור כמה">{TYPES.map(([t, l]) => <Chip key={t} on={types.includes(t)} onClick={() => set({ types: toggle(p.types, t) })}>{l}</Chip>)}</Row>,
    <div key="s">
      <Row label="גוף">{([[1, 'קליל'], [2, 'בינוני'], [3, 'מלא ועשיר']] as const).map(([v, l]) => <Chip key={v} on={p.body === v} onClick={() => set({ body: p.body === v ? undefined : v })}>{l}</Chip>)}</Row>
      <Row label="מתיקות">{([['dry', 'יבש'], ['off', 'חצי יבש'], ['sweet', 'מתוק']] as const).map(([v, l]) => <Chip key={v} on={p.sweet === v} onClick={() => set({ sweet: p.sweet === v ? undefined : v })}>{l}</Chip>)}</Row>
      <Row label="עץ (חבית)">{([['none', 'בלי עץ, פירותי'], ['some', 'קצת'], ['lots', 'הרבה עץ ווניל']] as const).map(([v, l]) => <Chip key={v} on={p.oak === v} onClick={() => set({ oak: p.oak === v ? undefined : v })}>{l}</Chip>)}</Row>
    </div>,
    <div key="g">
      <p className="mb-3 text-sm text-alabaster/80">לחיצה אחת: אהבתי. לחיצה שנייה: פחות. לחיצה שלישית: ביטול.</p>
      {[showRed && ['אדומים', RED], showWhite && ['לבנים', WHITE]].filter(Boolean).map(x => {
        const [label, ids] = x as [string, string[]]
        return <Row key={label} label={label}>{ids.map(id => {
          const love = p.grapes?.includes(id), hate = p.avoidGrapes?.includes(id)
          return <Chip key={id} on={!!love || !!hate} tone={hate ? 'red' : 'gold'} onClick={() => love ? set({ grapes: toggle(p.grapes, id), avoidGrapes: toggle(p.avoidGrapes, id) }) : hate ? set({ avoidGrapes: toggle(p.avoidGrapes, id) }) : set({ grapes: toggle(p.grapes, id) })}>{he(id)}</Chip>
        })}</Row>
      })}
    </div>,
    <div key="c">
      <Row label="מדינות">{COUNTRY.map(c => <Chip key={c} on={!!p.countries?.includes(c)} onClick={() => set({ countries: toggle(p.countries, c) })}>{c}</Chip>)}</Row>
      <label className="mb-2 grid gap-1 text-sm text-mist">יקבים אהובים
        <input id="q-winery" className="field" value={wq} onChange={e => setWq(e.target.value)} placeholder="למשל: קסטל, ירדן, פלם, רקנאטי" autoComplete="off" />
      </label>
      {wineries.length > 0 && <div className="mb-3 flex flex-wrap gap-2">{wineries.map(w => <button key={w.name} type="button" onClick={() => { set({ wineries: [...(p.wineries ?? []), w.name] }); setWq('') }} className="min-h-11 rounded-full border border-white/15 px-4 text-sm hover:border-gold/60">+ {w.name}</button>)}</div>}
      <div className="flex flex-wrap gap-2">{p.wineries?.map(w => <Chip key={w} on onClick={() => set({ wineries: toggle(p.wineries, w) })}>{w}</Chip>)}</div>
    </div>,
    <div key="l">
      <label className="mb-2 grid gap-1 text-sm text-mist">יין שאהבת ונשאר בזיכרון, גם אם שתית אותו מזמן
        <input id="q-loved" className="field" value={lq} onChange={e => setLq(e.target.value)} placeholder="שם היין או היקב" autoComplete="off" />
      </label>
      {lq.trim().length >= 2 && (
        <ul className="mb-3 grid gap-1">
          {loved.map(({ w, x }) => (
            <li key={w.name + x.name + (x.size ?? '')}><button type="button" onClick={() => addLoved({ name: x.name, winery: w.name, varietal: x.varietal, type: x.type, country: x.country ?? w.country })}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-white/10 px-3 text-start text-sm hover:border-gold/50"><span className="truncate">{x.name}</span><span className="shrink-0 text-xs text-mist">{w.name}</span></button></li>
          ))}
          <li><button type="button" onClick={() => addLoved({ name: lq.trim() })} className="min-h-11 w-full rounded-xl border border-dashed border-white/20 px-3 text-start text-sm text-mist hover:border-gold/50">+ להוסיף ״{lq.trim()}״ כמו שכתבתי</button></li>
        </ul>
      )}
      <div className="flex flex-wrap gap-2">{p.loved?.map(l => <Chip key={l.name} on onClick={() => set({ loved: p.loved!.filter(x => x.name !== l.name) })}>{l.name}</Chip>)}</div>
      {!p.loved?.length && <p className="text-sm text-mist">אפשר לדלג. כל טעימה ביומן תלמד אותי עוד.</p>}
    </div>,
    <div key="b">
      <Row label="בקבוק רגיל, לא לאירוע מיוחד">{BUDGET.map(([v, l]) => <Chip key={l} on={p.budget === v} onClick={() => set({ budget: v })}>{l}</Chip>)}</Row>
      <Row label="כשרות">{KOSHER.map(([v, l]) => <Chip key={l} on={p.kosher === v} onClick={() => set({ kosher: v })}>{l}</Chip>)}</Row>
    </div>,
  ]
  const last = step === STEPS.length - 1

  return (
    <Sheet open={quiz} onClose={later} label="שאלון הטעם">
      <div className="p-6 pt-8 sm:p-8">
        <div className="text-sm text-gold-2">שאלון הטעם · {step + 1} מתוך {STEPS.length}</div>
        <h2 className="mt-1 font-display text-3xl">{STEPS[step]}</h2>
        {step === 0 && <p className="mt-2 text-sm leading-relaxed text-alabaster/80">דקה אחת, ואלכס יכיר את הטעם שלך: מה להמליץ לקנות, מה לפתוח, ומה פחות. אפשר לדלג על כל שאלה ולשנות הכל אחר כך.</p>}
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10"><motion.div className="h-full bg-gold" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.22 }} className="mt-5 min-h-[220px]">
            {body[step]}
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button type="button" onClick={last ? save : () => setStep(step + 1)} className="min-h-12 flex-1 rounded-full bg-gold px-6 font-medium text-obsidian">{last ? 'סיום ושמירה' : 'הבא'}</button>
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="min-h-12 rounded-full border border-white/15 px-5">הקודם</button>}
        </div>
        <div className="mt-3 flex justify-between text-sm text-mist">
          <button type="button" onClick={later} className="min-h-11 underline-offset-4 hover:underline">{s.prefs && !s.prefs.later ? 'ביטול' : 'אחר כך'}</button>
          {!last && <button type="button" onClick={save} className="min-h-11 underline-offset-4 hover:underline">לשמור עכשיו</button>}
        </div>
      </div>
    </Sheet>
  )
}
