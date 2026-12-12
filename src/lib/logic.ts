import type { Bottle, CoolerModel, Slot, Wine, Tasting, Pairing, WineType } from './types'

export const YEAR = new Date().getFullYear()

export const TYPE_LABEL: Record<WineType, string> = {
  red: 'אדום', white: 'לבן', rose: 'רוזה', sparkling: 'מבעבע', dessert: 'קינוח',
}
export const TYPE_COLOR: Record<WineType, string> = {
  red: '#7a1730', white: '#e5d38a', rose: '#e79a9f', sparkling: '#efe0a2', dessert: '#c47a2a',
}

export const fmt = new Intl.NumberFormat('he-IL')
export const ils = (n: number) => '₪' + fmt.format(Math.round(n))

/* ── Drinking window ─────────────────────────────────────────── */
export type Status = 'young' | 'peak' | 'soon' | 'past'
export const STATUS: Record<Status, { label: string; color: string; hint: string }> = {
  young: { label: 'להמתין', color: '#8fb3d9', hint: 'עדיין צעיר, ישתפר במרתף' },
  peak: { label: 'בשיאו לפתיחה', color: '#d4af37', hint: 'בחלון השיא שלו עכשיו' },
  soon: { label: 'לפתוח בקרוב', color: '#e07a5f', hint: 'בסוף חלון השיא' },
  past: { label: 'עבר את שיאו', color: '#b0505f', hint: 'עדיף לפתוח בהקדם' },
}
export function status(w: Wine, year = YEAR): Status {
  if (year < w.peakFrom) return 'young'
  if (year > w.drinkTo) return 'past'
  if (year >= w.peakTo) return 'soon'
  return 'peak'
}

/* ── Slots & placement ───────────────────────────────────────── */
export const key = (s: Slot) => `${s.shelf}:${s.idx}`

export function occupancy(bottles: Bottle[]) {
  const m = new Map<string, Bottle>()
  for (const b of bottles) if (b.slot) m.set(key(b.slot), b)
  return m
}

/** Best zone for a wine: one that lists its type, closest to its serving temperature. */
export function bestZone(model: CoolerModel, wine: Wine, temps: number[]) {
  let best = 0, bestScore = Infinity
  model.zones.forEach((z, i) => {
    const s = (z.types.includes(wine.type) ? 0 : 20) + Math.abs((temps[i] ?? z.temp) - wine.serveTemp)
    if (s < bestScore) { bestScore = s; best = i }
  })
  return best
}

/** First free slot in a zone, filling from the middle shelves outward. */
export function freeSlot(model: CoolerModel, taken: Set<string>, zone: number): Slot | null {
  const shelves = model.shelves.map((s, i) => ({ s, i })).filter(x => x.s.zone === zone)
  const mid = (shelves.length - 1) / 2
  shelves.sort((a, b) => Math.abs(a.i - shelves[0].i - mid) - Math.abs(b.i - shelves[0].i - mid))
  for (const { s, i } of shelves) for (let j = 0; j < s.slots; j++) {
    if (!taken.has(`${i}:${j}`)) return { shelf: i, idx: j }
  }
  return null
}

export function anyFree(model: CoolerModel, taken: Set<string>): Slot | null {
  for (let z = 0; z < model.zones.length; z++) { const s = freeSlot(model, taken, z); if (s) return s }
  return null
}

/** Fit a bottle list to a model: keep valid positions, re-home the rest. */
export function fitToModel(bottles: Bottle[], model: CoolerModel, temps: number[], wine: (id: string) => Wine | undefined): Bottle[] {
  const taken = new Set<string>()
  const valid = (s: Slot | null) => !!s && s.shelf < model.shelves.length && s.idx < model.shelves[s.shelf].slots
  const out = bottles.map(b => {
    if (valid(b.slot) && !taken.has(key(b.slot!))) { taken.add(key(b.slot!)); return b }
    return { ...b, slot: null }
  })
  return out.map(b => {
    if (b.slot) return b
    const w = wine(b.wineId); if (!w) return b
    const s = freeSlot(model, taken, bestZone(model, w, temps)) ?? anyFree(model, taken)
    if (s) taken.add(key(s))
    return { ...b, slot: s }
  })
}

/* ── Sommelier ───────────────────────────────────────────────── */
export const MEALS: { id: Pairing; label: string }[] = [
  { id: 'beef', label: 'סטייק / בקר' }, { id: 'lamb', label: 'טלה' }, { id: 'poultry', label: 'עוף' },
  { id: 'fish', label: 'דג' }, { id: 'seafood', label: 'פירות ים' }, { id: 'pasta', label: 'פסטה' },
  { id: 'cheese', label: 'גבינות' }, { id: 'spicy', label: 'אסייתי חריף' }, { id: 'veg', label: 'צמחוני' },
  { id: 'dessert', label: 'קינוח' },
]
export const MOODS = [
  { id: 'celebrate', label: 'חגיגה' },
  { id: 'quiet', label: 'ערב שקט' },
  { id: 'friends', label: 'ארוחה עם חברים' },
  { id: 'impress', label: 'להרשים' },
] as const
export type Mood = typeof MOODS[number]['id']

export function pickTonight(wines: Wine[], meal: Pairing | null, mood: Mood | null) {
  const seen = new Set<string>()
  return wines.filter(w => !seen.has(w.id) && seen.add(w.id)).map(w => {
    const st = status(w)
    let s = 0; const why: string[] = []
    if (meal && w.pairings.includes(meal)) { s += 40; why.push(`מתאים ל${MEALS.find(m => m.id === meal)!.label}`) }
    else if (meal) s -= 10
    if (st === 'peak') { s += 25; why.push('בשיאו עכשיו') }
    if (st === 'soon' || st === 'past') { s += 30; why.push('כדאי לא לחכות איתו') }
    if (st === 'young') { s -= 30 }
    if (mood === 'celebrate') { if (w.type === 'sparkling') { s += 35; why.push('בועות לחגיגה') } }
    if (mood === 'quiet') { if (w.price < 300) s += 10; if (w.body <= 4) s += 5 }
    if (mood === 'friends') { if (w.price < 300) { s += 12; why.push('לא חבל לחלוק') } if (w.body >= 3 && w.acidity >= 4) s += 6 }
    if (mood === 'impress') { if (w.price > 600) { s += 25; why.push('בקבוק לרגע מיוחד') } }
    return { wine: w, score: s, why, st }
  }).sort((a, b) => b.score - a.score).slice(0, 3)
}

type Vec = [number, number, number, number, number]
const vec = (w: Wine): Vec => [w.body, w.tannin, w.acidity, w.sweetness, w.oak]

export function palate(journal: Tasting[], wine: (id: string) => Wine | undefined) {
  const rated = journal.map(t => ({ t, w: wine(t.wineId) })).filter((x): x is { t: Tasting; w: Wine } => !!x.w)
  const avg = rated.length ? rated.reduce((a, x) => a + x.t.score, 0) / rated.length : 85
  const pref: Vec = [0, 0, 0, 0, 0]; let wsum = 0
  for (const { t, w } of rated) {
    const weight = t.score - avg
    vec(w).forEach((v, i) => (pref[i] += weight * v)); wsum += Math.abs(weight)
  }
  const dir = pref.map(v => (wsum ? v / wsum : 0)) as Vec
  // ideal profile: centre of the scale pushed along the preference direction
  const ideal = dir.map(d => Math.max(1, Math.min(5, 3 + d * 2.2))) as Vec
  // styles rated poorly: wines scored ≤ 84
  const avoid = rated.filter(x => x.t.score <= 84).map(({ w, t }) => {
    const traits = [w.oak >= 4 && 'עץ כבד', w.acidity <= 3 && 'חמיצות נמוכה', w.body >= 5 && 'גוף כבד מאוד', w.sweetness >= 2 && w.type !== 'dessert' && 'שארית מתיקות'].filter(Boolean) as string[]
    return { wine: w, score: t.score, traits }
  })
  return { ideal, avg, avoid, count: rated.length }
}

export function suggestBuys(market: Wine[], ideal: number[], owned: Set<string>, avoidIds: Set<string>) {
  return market.filter(w => !owned.has(w.id) && !avoidIds.has(w.id)).map(w => {
    const d = Math.sqrt(vec(w).reduce((a, v, i) => a + (v - ideal[i]) ** 2, 0))
    return { wine: w, match: Math.round(Math.max(0, 100 - d * 18)) }
  }).sort((a, b) => b.match - a.match).slice(0, 4)
}

export const PALATE_AXES = ['גוף', 'טאנינים', 'חמיצות', 'מתיקות', 'עץ']

export const uid = () => Math.random().toString(36).slice(2, 10)
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
