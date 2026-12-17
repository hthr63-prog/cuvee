import type { OpenBottle, Saved, Seal, Wine, WineType } from './types'
import { YEAR } from './logic'

const DAY = 864e5

/* ───────────── a bottle opened and not finished ───────────── */

/** How many days an opened bottle stays good in the kitchen fridge, closed as it was. */
export function keepDays(w: Pick<Wine, 'type' | 'body' | 'tannin' | 'oak'>, seal: Seal): number {
  if (seal === 'coravin' && w.type !== 'sparkling') return 30
  const base = w.type === 'sparkling' ? 2
    : w.type === 'dessert' ? 10
    : w.type === 'red' ? (w.body <= 2 ? 3 : w.tannin >= 4 ? 5 : 4)
    : w.body >= 4 || w.oak >= 4 ? 4 : 3
  // a vacuum pump helps a still wine, not the bubbles
  return seal === 'vacuum' && w.type !== 'sparkling' ? base + 2 : base
}

export const SEALS: [Seal, string][] = [['cork', 'בפקק'], ['vacuum', 'משאבת ואקום'], ['coravin', 'קורווין']]

export function openBottle(w: Wine, seal: Seal, now = Date.now()): OpenBottle {
  // good until the end of its last day
  const end = new Date(now + keepDays(w, seal) * DAY); end.setHours(23, 59, 0, 0)
  return { id: Math.random().toString(36).slice(2, 10), wineId: w.id, wine: `${w.name}${w.vintage ? ' ' + w.vintage : ''}`, at: now, seal, until: +end }
}

/** Whole days left: 0 is its last day, below 0 it's gone. */
export function daysLeft(o: OpenBottle, now = Date.now()): number {
  const a = new Date(now); a.setHours(0, 0, 0, 0)
  const b = new Date(o.until); b.setHours(0, 0, 0, 0)
  return Math.round((+b - +a) / DAY)
}

export function leftText(o: OpenBottle, now = Date.now()): string {
  const d = daysLeft(o, now)
  return d < 0 ? 'כבר עבר את השיא. עדיף לבישול' : d === 0 ? 'היום היום האחרון' : d === 1 ? 'טוב עד מחר' : `טוב עוד ${d} ימים`
}

/* ───────────── out of the fridge in time ───────────── */

/** Minutes, by Newton's cooling: a bottle (τ≈55 min in a 24° room) going from `from` to `to`. */
const warm = (from: number, to: number, room = 24, tau = 55) => (to <= from + 0.5 ? 0 : Math.round(-tau * Math.log((room - to) / (room - from))))
/** In a bucket of ice and water (τ≈22 min toward 0°). */
const ice = (from: number, to: number) => (to >= from - 0.5 ? 0 : Math.round(-22 * Math.log(Math.max(to, 1) / from)))

export interface OutPlan {
  /** minutes before drinking: out of the wine fridge, to warm up */
  out: number
  /** minutes before drinking: into ice and water, to cool down */
  chill: number
  /** minutes before drinking: open it (decanter) */
  open: number
}

export function outPlan(w: Pick<Wine, 'serveTemp' | 'decant'>, fridgeTemp: number): OutPlan {
  return { out: warm(fridgeTemp, w.serveTemp), chill: ice(fridgeTemp, w.serveTemp), open: w.decant || 0 }
}

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** Round to 5 minutes, and never in the past. */
const at = (drink: Date, min: number) => { const d = new Date(+drink - min * 60_000); d.setMinutes(Math.floor(d.getMinutes() / 5) * 5, 0, 0); return d }

/** What to do when, for a bottle drunk at `drink`: earliest first. */
export function outSteps(p: OutPlan, drink: Date): { at: Date; time: string; what: string }[] {
  const xs: { at: Date; what: string }[] = []
  const ready = p.out < 5 && p.chill < 5
  if (p.chill >= 5) xs.push({ at: at(drink, p.chill), what: `לשים בדלי קרח עם מים (${p.chill} דקות)` })
  if (p.out >= 5) xs.push({ at: at(drink, p.out), what: 'להוציא מהמקרר' })
  if (p.open >= 10) xs.push({ at: at(drink, p.open), what: ready ? `להוציא, לפתוח ולמזוג לדקנטר (${p.open} דקות). הטמפרטורה כבר נכונה` : `לפתוח ולמזוג לדקנטר (${p.open} דקות)` })
  xs.push({ at: drink, what: ready && p.open < 10 ? 'להוציא ולמזוג. הטמפרטורה כבר נכונה' : 'למזוג' })
  return xs.sort((a, b) => +a.at - +b.at).map(x => ({ ...x, time: hm(x.at) }))
}

/* ───────────── the years ahead ───────────── */

export interface Year { y: number; peak: Wine[]; last: Wine[] }

/** For each of the next `n` years: what is at its peak, and what has to be drunk by then. */
export function drinkYears(wines: Wine[], n = 10, from = YEAR): Year[] {
  return Array.from({ length: n }, (_, i) => {
    const y = from + i
    return { y, peak: wines.filter(w => w.peakFrom <= y && y <= w.peakTo), last: wines.filter(w => w.drinkTo === y && w.peakTo < y) }
  })
}

/** Busy and empty years, against the owner's pace (bottles a year). */
export function yearNotes(ys: Year[], perYear: number | null): { busy: number[]; empty: number[] } {
  const counts = ys.map(y => y.peak.length)
  const avg = counts.reduce((a, b) => a + b, 0) / Math.max(1, counts.length)
  const top = Math.max(4, perYear ? perYear * 1.3 : avg * 1.8)
  return {
    busy: ys.filter(y => y.peak.length >= top).map(y => y.y),
    // a gap after the first year, while there are bottles later on
    empty: ys.filter((y, i) => i > 0 && y.peak.length === 0 && ys.slice(i + 1).some(z => z.peak.length)).map(y => y.y),
  }
}

/** Wines from the shelves that peak in a given year, as near as possible to the owner's usual buys. */
export function forYear(market: Wine[], y: number, like: (w: Wine) => number, max = 3): Wine[] {
  return market.filter(w => w.peakFrom <= y && y <= w.peakTo && w.price > 0)
    .map(w => ({ w, s: like(w) - Math.abs(y - (w.peakFrom + w.peakTo) / 2) }))
    .sort((a, b) => b.s - a.s).slice(0, max).map(x => x.w)
}

/* ───────────── at your pace ───────────── */

export interface Pace { type: WineType; have: number; perMonth: number; months: number | null }

/**
 * How long each kind lasts at the owner's pace: bottles that left the fridge over the last
 * year (and tastings from the journal before the app kept count). Null until there's enough.
 */
export function pace(s: Pick<Saved, 'drunk' | 'journal'>, stock: Wine[], wine: (id: string) => Wine | undefined, now = Date.now()): Pace[] | null {
  const since = now - 365 * DAY
  const kept = (s.drunk ?? []).filter(d => d.at >= since)
  const first = kept.length ? Math.min(...kept.map(d => d.at)) : now
  const older = s.journal.map(t => ({ at: +new Date(t.date), type: wine(t.wineId)?.type })).filter((d): d is { at: number; type: WineType } => !!d.type && d.at >= since && d.at < first)
  const ev = [...older, ...kept]
  if (ev.length < 3) return null
  const months = Math.max(2, (now - Math.min(...ev.map(d => d.at))) / (30.4 * DAY))
  const kinds: WineType[] = ['red', 'white', 'rose', 'sparkling', 'dessert']
  return kinds.map(type => {
    const have = stock.filter(w => w.type === type).length
    const perMonth = ev.filter(d => d.type === type).length / months
    return { type, have, perMonth, months: perMonth > 0 ? have / perMonth : null }
  }).filter(p => p.have || p.perMonth)
}

export function monthsText(m: number): string {
  if (m < 0.75) return 'פחות מחודש'
  if (m < 1.25) return 'כחודש'
  if (m < 1.75) return 'כחודש וחצי'
  if (m < 11.5) return `כ־${Math.round(m)} חודשים`
  const y = m / 12
  return y < 1.25 ? 'כשנה' : y < 1.75 ? 'כשנה וחצי' : y < 2.5 ? 'כשנתיים' : `כ־${Math.round(y)} שנים`
}
