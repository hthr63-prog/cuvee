/**
 * Real label recognition: the photo goes to Claude through the artifact's
 * `sample` capability (on the viewer's own Claude account, after they allow it).
 * Outside Claude, or when the viewer declines, the feature simply isn't offered.
 */
import type { BottleShape, Pairing, Wine, WineType } from './types'
import type { Box } from './photo'
import { YEAR } from './logic'

type SampleFn = {
  json: <T>(input: string, opts?: { images?: Blob[]; signal?: AbortSignal; modelTier?: string }) => Promise<T>
  limits: () => Promise<{ images?: { maxCount: number } }>
}

let sampleP: Promise<SampleFn | null> | null = null
function getSample(): Promise<SampleFn | null> {
  sampleP ??= (async () => {
    const c = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude
    if (!c?.use) return null
    try { return (await c.use('sample')) as SampleFn | null } catch { return null }
  })()
  return sampleP
}

/** Whether this view can send photos to Claude. Resolves false outside Claude. */
export async function canRecognize(): Promise<boolean> {
  const s = await getSample()
  if (!s) return false
  const l = await s.limits().catch(() => null)
  return !!l?.images
}

export interface Recognized {
  found: boolean
  confidence: number
  wine: Partial<Wine> & { name: string; type: WineType }
  bottleBox: Box | null
  labelBox: Box | null
}

const TYPES: WineType[] = ['red', 'white', 'rose', 'sparkling', 'dessert']
const SHAPES: BottleShape[] = ['bordeaux', 'burgundy', 'champagne', 'flute']
const PAIRS: Pairing[] = ['beef', 'lamb', 'poultry', 'fish', 'seafood', 'pasta', 'cheese', 'spicy', 'veg', 'dessert', 'aperitif']
const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d)
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const str = (v: unknown, d = '') => (typeof v === 'string' ? v.trim().slice(0, 160) : d)

const PROMPT = `You are an expert sommelier looking at photo(s) of a wine bottle or its label (front, and maybe back).
Identify the exact wine. Use what is printed on the label; fill the rest from your knowledge of this wine.
The app is in Hebrew: give display names in Hebrew as an Israeli wine shop would write them (keep well-known foreign names transliterated, e.g. "שאטו מרגו").
Reply with ONLY one JSON object, no other text:
{"found": true|false, "confidence": 0..1,
 "name": "Hebrew wine name without the winery if the winery is separate, e.g. 'קברנה סוביניון'", "nameEn": "English/original name",
 "winery": "Hebrew winery name", "wineryEn": "original winery name",
 "country": "Hebrew country", "region": "Hebrew region", "varietal": "Hebrew grape(s)",
 "vintage": number or null, "type": "red|white|rose|sparkling|dessert", "abv": number,
 "priceIls": typical retail price in Israel in shekels,
 "drinkFrom": year, "peakFrom": year, "peakTo": year, "drinkTo": year,
 "serveTemp": °C, "decant": minutes, "body": 1-5, "tannin": 1-5, "acidity": 1-5, "sweetness": 1-5, "oak": 1-5,
 "notes": "1-2 Hebrew sentences of tasting notes",
 "pairings": subset of ["beef","lamb","poultry","fish","seafood","pasta","cheese","spicy","veg","dessert","aperitif"],
 "shape": "bordeaux|burgundy|champagne|flute", "glass": "#hex colour of the bottle glass", "capsule": "#hex colour of the foil/capsule", "label": "#hex main colour of the label paper",
 "labelBox": {"x0":0..1,"y0":0..1,"x1":0..1,"y1":0..1} tight box around the FRONT LABEL only (the printed paper, not the glass) in the first image (normalised), or null if no front label is visible,
 "bottleBox": {"x0":0..1,"y0":0..1,"x1":0..1,"y1":0..1} tight box around the WHOLE bottle in the first image (normalised), or null if no full bottle is visible}
If you cannot read the label at all, set found to false and give your best guesses.`

function parse(r: Record<string, unknown>): Recognized {
  const type = TYPES.includes(r.type as WineType) ? (r.type as WineType) : 'red'
  const vintage = r.vintage == null ? YEAR - 4 : Math.round(num(r.vintage, 1900, YEAR, YEAR - 4))
  const peakFrom = Math.round(num(r.peakFrom, 1900, 2100, vintage + 2))
  const peakTo = Math.round(num(r.peakTo, peakFrom, 2120, peakFrom + 4))
  const b = r.bottleBox as Record<string, unknown> | null
  const box = b && typeof b === 'object' ? { x0: num(b.x0, 0, 1, 0), y0: num(b.y0, 0, 1, 0), x1: num(b.x1, 0, 1, 1), y1: num(b.y1, 0, 1, 1) } : null
  const lb = r.labelBox as Record<string, unknown> | null
  const label = lb && typeof lb === 'object' ? { x0: num(lb.x0, 0, 1, 0), y0: num(lb.y0, 0, 1, 0), x1: num(lb.x1, 0, 1, 1), y1: num(lb.y1, 0, 1, 1) } : null
  return {
    found: r.found !== false,
    confidence: num(r.confidence, 0, 1, 0.5),
    bottleBox: box,
    labelBox: label && label.x1 - label.x0 > 0.05 && label.y1 - label.y0 > 0.05 ? label : null,
    wine: {
      name: str(r.name) || str(r.nameEn) || 'יין לא מזוהה',
      nameEn: str(r.nameEn), winery: str(r.winery, 'יקב'), wineryEn: str(r.wineryEn),
      country: str(r.country), region: str(r.region), varietal: str(r.varietal),
      vintage, type, abv: num(r.abv, 5, 22, 13.5), price: Math.round(num(r.priceIls, 0, 100000, 0)),
      drinkFrom: Math.round(num(r.drinkFrom, 1900, 2100, vintage + 1)), peakFrom, peakTo,
      drinkTo: Math.round(num(r.drinkTo, peakTo, 2150, peakTo + 3)),
      serveTemp: Math.round(num(r.serveTemp, 4, 20, 14)), decant: Math.round(num(r.decant, 0, 180, 0)),
      body: Math.round(num(r.body, 1, 5, 3)), tannin: Math.round(num(r.tannin, 1, 5, 2)), acidity: Math.round(num(r.acidity, 1, 5, 3)),
      sweetness: Math.round(num(r.sweetness, 1, 5, 1)), oak: Math.round(num(r.oak, 1, 5, 2)),
      notes: str(r.notes),
      pairings: Array.isArray(r.pairings) ? (r.pairings.filter(p => PAIRS.includes(p as Pairing)) as Pairing[]).slice(0, 4) : undefined,
      shape: SHAPES.includes(r.shape as BottleShape) ? (r.shape as BottleShape) : undefined,
      glass: hex(r.glass, ''), capsule: hex(r.capsule, ''), label: hex(r.label, ''),
    },
  }
}

export async function recognize(images: Blob[], signal?: AbortSignal): Promise<Recognized> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  return parse(await s.json<Record<string, unknown>>(PROMPT, { images: images.slice(0, 2), signal }))
}

const MANY = `You are an expert sommelier looking at ONE photo of several wine bottles (on a table, a shelf or in a box).
Identify every distinct wine you can see. Bottles of the same wine and vintage are ONE entry with a count.
Use what is printed on the labels; fill the rest from your knowledge of each wine. Skip bottles whose label you cannot read at all.
Give display names in Hebrew as an Israeli wine shop would write them.
Reply with ONLY one JSON object, no other text:
{"bottles": [ {"count": number of bottles of this wine in the photo,
  "confidence": 0..1, "name": "Hebrew wine name without the winery", "nameEn": "original name", "winery": "Hebrew winery name", "wineryEn": "original winery name",
  "country": "Hebrew", "region": "Hebrew", "varietal": "Hebrew grape(s)", "vintage": number or null, "type": "red|white|rose|sparkling|dessert", "abv": number,
  "priceIls": typical retail price in Israel in shekels, "drinkFrom": year, "peakFrom": year, "peakTo": year, "drinkTo": year,
  "serveTemp": °C, "decant": minutes, "body": 1-5, "tannin": 1-5, "acidity": 1-5, "sweetness": 1-5, "oak": 1-5,
  "notes": "1-2 Hebrew sentences", "pairings": subset of ["beef","lamb","poultry","fish","seafood","pasta","cheese","spicy","veg","dessert","aperitif"],
  "shape": "bordeaux|burgundy|champagne|flute", "glass": "#hex", "capsule": "#hex", "label": "#hex",
  "bottleBox": {"x0":0..1,"y0":0..1,"x1":0..1,"y1":0..1} box around ONE bottle of this wine (normalised), or null } ],
 "unreadable": number of bottles you could not identify}
At most 24 entries.`

export interface RecognizedMany { bottles: (Recognized & { count: number })[]; unreadable: number }
/** Several bottles in one photo: each wine, how many of it, and where one of them stands. */
export async function recognizeMany(image: Blob, signal?: AbortSignal): Promise<RecognizedMany> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const r = await s.json<Record<string, unknown>>(MANY, { images: [image], signal })
  const list = Array.isArray(r?.bottles) ? (r.bottles as Record<string, unknown>[]).filter(x => x && typeof x === 'object').slice(0, 24) : []
  return {
    bottles: list.map(x => ({ ...parse(x), labelBox: null, count: Math.round(num(x.count, 1, 24, 1)) })),
    unreadable: Math.round(num(r?.unreadable, 0, 99, 0)),
  }
}

const LIST = `You are reading ONE photo of a restaurant's wine list (a menu page). List every wine on it, in order.
Reply with ONLY one JSON object, no other text:
{"wines": [ {"name": "the wine as written (keep the original language)", "winery": "winery if written, else empty",
  "vintage": number or null, "type": "red|white|rose|sparkling|dessert" (from the section or the wine),
  "bottle": price of a bottle as a number or null, "glass": price of a glass as a number or null } ]}
At most 60 entries. Prices are numbers only, no currency.`

export interface ListedWine { name: string; winery: string; vintage: number | null; type?: WineType; bottle: number | null; glass: number | null }
/** A photo of a restaurant's wine list: every wine on it, with its prices. */
export async function readWineList(image: Blob, signal?: AbortSignal): Promise<ListedWine[]> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const r = await s.json<Record<string, unknown>>(LIST, { images: [image], signal })
  const list = Array.isArray(r?.wines) ? (r.wines as Record<string, unknown>[]).filter(x => x && typeof x === 'object' && typeof x.name === 'string').slice(0, 60) : []
  const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x > 0 && x < 100000 ? x : null }
  const TYPES: WineType[] = ['red', 'white', 'rose', 'sparkling', 'dessert']
  return list.map(x => ({ name: String(x.name).slice(0, 100), winery: typeof x.winery === 'string' ? x.winery.slice(0, 60) : '', vintage: n(x.vintage) && n(x.vintage)! > 1900 && n(x.vintage)! <= YEAR + 1 ? n(x.vintage) : null,
    type: TYPES.includes(x.type as WineType) ? x.type as WineType : undefined, bottle: n(x.bottle), glass: n(x.glass) }))
}

/** Whether this view can ask Claude at all (text). */
export async function canAsk(): Promise<boolean> {
  return !!(await getSample())
}

export interface WebHit { name: string; nameEn: string; winery: string; wineryEn: string; country: string; region: string; varietal: string; type: WineType; price: number; shape?: BottleShape; glass?: string; capsule?: string; label?: string }

/** Any wine in the world, by name: Claude lists real wines that match what was typed. */
export async function searchWines(q: string, signal?: AbortSignal): Promise<WebHit[]> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const r = await s.json<unknown>(`You are a wine database with knowledge of wines sold worldwide and in Israel.
The user typed: ${JSON.stringify(q.slice(0, 80))}
List up to 8 REAL wines (existing labels from real wineries) that best match, most likely first. Match winery names, wine names, grapes or regions, in Hebrew or any language. Do not invent wines.
Reply with ONLY a JSON array of objects:
{"name": "Hebrew display name of the wine, as an Israeli wine shop writes it", "nameEn": "original name", "winery": "Hebrew winery name", "wineryEn": "original winery name",
 "country": "Hebrew", "region": "Hebrew", "varietal": "Hebrew grape(s)", "type": "red|white|rose|sparkling|dessert", "priceIls": typical retail price in Israel in shekels,
 "shape": "bordeaux|burgundy|champagne|flute", "glass": "#hex bottle glass colour", "capsule": "#hex capsule colour", "label": "#hex main label colour"}`, { signal, modelTier: 'quick' })
  if (!Array.isArray(r)) return []
  return r.slice(0, 8).filter(x => x && typeof x === 'object').map(x => {
    const o = x as Record<string, unknown>
    return {
      name: str(o.name) || str(o.nameEn), nameEn: str(o.nameEn), winery: str(o.winery), wineryEn: str(o.wineryEn),
      country: str(o.country), region: str(o.region), varietal: str(o.varietal),
      type: TYPES.includes(o.type as WineType) ? (o.type as WineType) : 'red', price: Math.round(num(o.priceIls, 0, 100000, 0)),
      shape: SHAPES.includes(o.shape as BottleShape) ? (o.shape as BottleShape) : undefined,
      glass: hex(o.glass, '') || undefined, capsule: hex(o.capsule, '') || undefined, label: hex(o.label, '') || undefined,
    }
  }).filter(h => h.name)
}

/** The full card for one wine and vintage, from Claude's knowledge. */
export async function describeWine(h: WebHit, vintage: number, signal?: AbortSignal): Promise<Recognized> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const prompt = PROMPT.replace('looking at photo(s) of a wine bottle or its label (front, and maybe back).\nIdentify the exact wine. Use what is printed on the label; fill the rest from your knowledge of this wine.',
    `describing this exact wine: ${JSON.stringify(`${h.wineryEn || h.winery} ${h.nameEn || h.name}`)}, vintage ${vintage}. Use your knowledge of this wine and vintage.`)
    .replace(/\n "labelBox"[^\n]*/, '').replace(/,\n "bottleBox"[^\n]*\}/, '}')
  return parse(await s.json<Record<string, unknown>>(prompt, { signal, modelTier: 'quick' }))
}

/** Friendly Hebrew for a failed recognition. */
export function aiError(e: unknown) {
  const code = (e as { code?: string })?.code
  if (code === 'cancelled') return ''
  if (code === 'not_granted' || code === 'sampling_disabled' || code === 'images_unavailable') return 'הזיהוי האוטומטי לא אושר או לא זמין כאן. אפשר למלא ידנית.'
  if (code === 'rate_limited') return 'יותר מדי בקשות כרגע. נסו שוב בעוד רגע.'
  if (code === 'image_rejected') return 'התמונה לא נקלטה. נסו תמונה אחרת (JPG או PNG).'
  return 'לא הצלחנו לזהות את הבקבוק. נסו תמונה חדה יותר של התווית.'
}

export interface FridgeHit { brand: string; model: string; family: string; capacity: number; zones: 1 | 2 | 3; install: 'fs' | 'bi' | 'uc' | 'tc'; heightCm: number; widthCm: number }

/** Any wine cooler on the market: Claude lists real models that match what was typed, with their specs. */
export async function searchFridges(q: string, signal?: AbortSignal): Promise<FridgeHit[]> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const r = await s.json<unknown>(`You know the wine coolers / wine fridges / wine cabinets sold by manufacturers and retailers worldwide (including Israel).
The user typed: ${JSON.stringify(q.slice(0, 80))}
List up to 6 REAL models that best match (exact model first). Do not invent models.
Reply with ONLY a JSON array of objects:
{"brand": "maker", "model": "model number as printed by the maker", "family": "series or product line", "capacity": bottles (standard 75cl Bordeaux),
 "zones": 1|2|3 temperature zones, "install": "fs" freestanding | "bi" built-in column | "uc" under-counter | "tc" countertop,
 "heightCm": number, "widthCm": number}`, { signal, modelTier: 'quick' })
  if (!Array.isArray(r)) return []
  return r.slice(0, 6).filter(x => x && typeof x === 'object').map(x => {
    const o = x as Record<string, unknown>
    const z = Math.round(num(o.zones, 1, 3, 1)) as 1 | 2 | 3
    const inst = ['fs', 'bi', 'uc', 'tc'].includes(o.install as string) ? (o.install as FridgeHit['install']) : 'fs'
    return {
      brand: str(o.brand).slice(0, 40), model: str(o.model).slice(0, 60), family: str(o.family).slice(0, 40),
      capacity: Math.round(num(o.capacity, 4, 600, 40)), zones: z, install: inst,
      heightCm: Math.round(num(o.heightCm, 30, 230, 85)), widthCm: Math.round(num(o.widthCm, 15, 160, 60)),
    }
  }).filter(h => h.brand && h.model)
}

/** Translate interface text (Hebrew → another language), in one batch. */
export async function translate(lang: string, strings: string[], signal?: AbortSignal): Promise<Record<string, string>> {
  const s = await getSample()
  if (!s || !strings.length) return {}
  const r = await s.json<unknown>(`Translate the interface strings of a luxury wine-cellar app from Hebrew into ${lang}.
Keep it short and natural, as a native app would say it. Keep wine names, winery names, numbers and symbols (°, ₪, ·) as they are; transliterate Hebrew proper names.
Reply with ONLY a JSON object mapping each original string to its translation.
${JSON.stringify(strings)}`, { signal, modelTier: 'quick' })
  const out: Record<string, string> = {}
  if (r && typeof r === 'object' && !Array.isArray(r)) for (const [k, v] of Object.entries(r)) if (typeof v === 'string' && strings.includes(k)) out[k] = v.slice(0, 600)
  return out
}


/* ── Alex, the personal sommelier ─────────────────────────────────────── */

const ALEX = `You are Alex (אלכס), an Israeli certified sommelier and the user's personal sommelier inside their wine-cellar app.
You know the Israeli market well: the shops בנא משקאות, יין בעיר, פנקו (Paneco), דרך היין, הטורקי, חינאווי, and winery shops, and their usual shelf prices.
Speak warm, precise, concise Hebrew (unless the question is in another language: then answer in that language). No marketing fluff. Never invent wines or facts; say when you are unsure.`

export interface AlexTurn { who: 'me' | 'alex'; text: string }
export interface AlexReply { text: string; wineIds: string[] }

/** A question to Alex, with the cellar as context. */
export async function askAlex(q: string, cellar: string, history: AlexTurn[], signal?: AbortSignal): Promise<AlexReply> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const r = await s.json<Record<string, unknown>>(`${ALEX}

Today is ${new Date().toISOString().slice(0, 10)}. The user's cellar right now (id | wine | vintage | where | drinking status | price ₪):
${cellar}

Conversation so far:
${history.slice(-8).map(t => `${t.who === 'me' ? 'User' : 'Alex'}: ${t.text}`).join('\n') || '(new conversation)'}

User: ${q.slice(0, 600)}

Answer as Alex in at most 120 words. When you recommend bottles from the cellar, name them and list their ids.
Reply with ONLY JSON: {"text": "your answer", "wineIds": ["ids from the cellar list you refer to, at most 4"]}`, { signal, modelTier: 'quick' })
  return { text: typeof r.text === 'string' ? r.text.trim().slice(0, 1500) : '', wineIds: Array.isArray(r.wineIds) ? r.wineIds.filter(x => typeof x === 'string').slice(0, 4) : [] }
}

/** Alex checks current Israeli shelf prices for a list of wines. */
export async function alexPrices(wines: Wine[], signal?: AbortSignal): Promise<Record<string, NonNullable<Wine['market']>>> {
  const s = await getSample()
  if (!s) throw { code: 'not_granted' }
  const at = new Date().toISOString().slice(0, 7)
  const out: Record<string, NonNullable<Wine['market']>> = {}
  for (let i = 0; i < wines.length; i += 12) {
    const batch = wines.slice(i, i + 12)
    const r = await s.json<Record<string, unknown>>(`${ALEX}

Today is ${new Date().toISOString().slice(0, 10)}. For each wine give the CURRENT typical shelf price in Israel in shekels, as sold at בנא משקאות or יין בעיר (or Paneco / דרך היין if they don't carry it). If the wine is not imported to Israel, estimate from the international retail price plus Israeli import costs and say so.
Wines (id | winery | wine | vintage):
${batch.map(w => `${w.id} | ${w.wineryEn || w.winery} | ${w.nameEn || w.name} | ${w.vintage}`).join('\n')}

Reply with ONLY JSON: {"<id>": {"price": integer shekels for this vintage, "store": "store name in Hebrew", "estimate": true if not a known Israeli shelf price, "newVintage": the vintage currently on shelves if different or null, "newPrice": its price or null}}`, { signal, modelTier: 'quick' })
    for (const w of batch) {
      const o = r?.[w.id] as Record<string, unknown> | undefined
      const price = o ? Math.round(num(o.price, 0, 200000, 0)) : 0
      if (!o || !price) continue
      const nv = Math.round(num(o.newVintage, 1900, 2100, 0)), np = Math.round(num(o.newPrice, 0, 200000, 0))
      out[w.id] = { price, store: str(o.store, 'אלכס'), url: '', at, estimate: !!o.estimate, ...(nv && nv !== w.vintage ? { newVintage: nv, newPrice: np || undefined } : {}) }
    }
  }
  return out
}
