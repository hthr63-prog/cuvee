/*
 * Alex, the sommelier, on the device. A question in plain Hebrew (or English)
 * is read for what it asks (a pairing, a bottle, a grape, a region, a word of
 * the trade, the state of the cellar, what to buy), answered from the cellar
 * and from the knowledge in kb.ts, and remembered for the follow-up.
 */
import type { Pairing, Tasting, Wine, WineType } from '../types'
import { STATUS, TYPE_LABEL, YEAR, ils, palate, status } from '../logic'
import { WINERIES } from '../../data/catalog'
import { MARKET } from '../../data/winesData'
import { catalogWine } from '../compose'
import { ACID, BODY, COUNTRIES, DISHES, DRY_WORDS, GRAPES, KOSHER_WORDS, REGIONS, SWEET_WORDS, TANNIN, TOPICS, TYPE_WORDS, WINERY_AREA, type Dish, type Grape, type Region, type Topic } from './kb'
import { grapesOf } from './profile'
import { anyOf, decantText, has, list, longest, norm, pick, tokens } from './text'

/** One bottle in the cellar, with where it stands. */
export interface Entry { uid: string; w: Wine; fridge: string; where: string; tray: boolean }

export interface Filters {
  type?: WineType; max?: number; min?: number; cheap?: boolean; special?: boolean; country?: string; grape?: string
  /** off-dry or sweeter / dry only */
  sweet?: boolean; dry?: boolean
  kosher?: boolean
  /** a wine region, by its Hebrew name in REGIONS ("רמת הגולן") */
  area?: string
  /** a winery, by its catalogue name */
  winery?: string
}

type Intent = 'pair' | 'pick' | 'occasion' | 'buy' | 'soon' | 'wait' | 'peak' | 'wine' | 'where' | 'grape' | 'compare' | 'region' | 'topic'
  | 'count' | 'value' | 'oldest' | 'youngest' | 'pricey' | 'cheapest' | 'missing' | 'palate' | 'greet' | 'thanks' | 'help' | 'why' | 'unknown'

/** What Alex remembers between questions. */
export interface Ctx { intent?: Intent; dish?: string; occasion?: string; filters: Filters; shown: string[]; wineId?: string; grape?: string; why?: string }
export const newCtx = (): Ctx => ({ filters: {}, shown: [] })

export interface Answer {
  text: string
  /** bottles from the cellar the answer is about */
  wineIds: string[]
  /** wines to buy, not in the cellar */
  buy: Wine[]
  /** questions worth asking next */
  follow: string[]
  ctx: Ctx
  /** false when Alex did not understand (Claude may take over, where available) */
  sure: boolean
}

export interface Input { q: string; cellar: Entry[]; journal: Tasting[]; wine: (id: string) => Wine | undefined; ctx: Ctx }

/* ── reading the question ─────────────────────────────────────────── */

const W = {
  greet: ['שלום', 'היי', 'הי', 'הלו', 'אהלן', 'בוקר טוב', 'ערב טוב', 'צהריים טובים', 'מה נשמע', 'מה קורה', 'hello', 'hi', 'hey'],
  thanks: ['תודה', 'תודה רבה', 'תודות', 'מעולה', 'אחלה', 'מושלם', 'יופי', 'סבבה', 'thanks', 'thank you', 'great'],
  help: ['מה אתה יודע', 'מה אפשר לשאול', 'עזרה', 'מה אתה יכול', 'במה אתה יכול', 'איך אתה עובד', 'help'],
  reco: ['לפתוח', 'לשתות', 'להגיש', 'תמליץ', 'תמליצי', 'המלצה', 'ממליץ', 'תציע', 'מה מתאים', 'מתאים ל', 'מה הולך עם', 'הולך עם', 'בא לי', 'משהו ל', 'משהו', 'איזה יין', 'איזה בקבוק', 'מה כדאי', 'recommend', 'what to open', 'pair', 'goes with', 'with'],
  info: ['מה זה', 'מה זו', 'מהו', 'מהי', 'ספר לי', 'תספר', 'תסביר', 'הסבר', 'מה ההבדל', 'מה אתה יודע על', 'מה הכוונה', 'איך', 'למה', 'what is', 'explain', 'tell me'],
  where: ['איפה', 'באיזה מדף', 'באיזה מקרר', 'איפה נמצא', 'איפה שמתי', 'where'],
  buy: ['לקנות', 'קנייה', 'לקניה', 'לקנייה', 'להזמין', 'בחנות', 'שווה לקנות', 'לרכוש', 'מה חסר', 'buy', 'shop'],
  gift: ['מתנה', 'למתנה', 'gift'],
  soon: ['לשתות השנה', 'השנה', 'בקרוב', 'דחוף', 'לפני שיעבור', 'לפני שיתקלקל', 'עומד לעבור', 'עוברים', 'עבר את', 'לא לחכות', 'לפתוח קודם', 'להזדרז', 'soon', 'this year'],
  wait: ['לשמור', 'להמתין', 'ליישן', 'לא לפתוח', 'לחכות', 'צעירים', 'צעיר מדי', 'מתי יהיה מוכן', 'keep', 'age'],
  peak: ['בשיא', 'בשיאו', 'בשיאם', 'מוכן לשתייה', 'מוכנים', 'peak', 'ready'],
  count: ['כמה בקבוקים', 'כמה יש לי', 'מה יש לי', 'מה יש במקרר', 'מה יש במרתף', 'רשימה', 'כמה יינות', 'כמה אדומים', 'כמה לבנים', 'מלאי', 'how many'],
  value: ['כמה שווה', 'שווי', 'כמה עולה המרתף', 'שווה המרתף', 'value', 'worth'],
  pricey: ['הכי יקר', 'היקר ביותר', 'היקרים', 'most expensive'],
  cheapest: ['הכי זול', 'הזול ביותר', 'cheapest'],
  oldest: ['הכי ישן', 'הכי עתיק', 'הוותיק', 'הכי ותיק', 'oldest'],
  youngest: ['הכי צעיר', 'הכי חדש', 'youngest', 'newest'],
  missing: ['מה חסר', 'חסר לי', 'לגוון', 'גיוון', 'מאוזן', 'להשלים', 'missing'],
  palate: ['מה אני אוהב', 'מה אני אוהבת', 'הטעם שלי', 'החך שלי', 'פרופיל', 'מה אהבתי', 'my taste'],
  cheap: ['זול', 'זולה', 'זולים', 'זול יותר', 'לא יקר', 'יומיומי', 'משתלם', 'חסכוני', 'בתקציב', 'cheap', 'cheaper', 'budget'],
  special: ['מיוחד', 'יוקרתי', 'הכי טוב', 'מרשים', 'נדיר', 'יקר', 'special', 'best'],
  other: ['עוד', 'משהו אחר', 'אחר', 'אחרת', 'אופציה נוספת', 'עוד אופציה', 'עוד המלצה', 'חוץ מזה', 'לא את זה', 'another', 'else', 'more'],
  why: ['למה', 'למה דווקא', 'למה הוא', 'למה זה', 'why'],
  compare: ['ההבדל', 'הבדל', 'לעומת', 'מול', 'versus', 'vs', 'difference'],
  temp: ['טמפרטורה', 'טמפרטורת', 'כמה קר', 'לקרר', 'לצנן', 'מעלות', 'temperature'],
  decant: ['דקנטר', 'דקנטציה', 'לאוורר', 'לנשום', 'decant'],
  when: ['מתי', 'עד מתי', 'כמה זמן', 'חלון', 'when'],
  food: ['עם מה', 'מה לאכול', 'איזה אוכל', 'לאיזה אוכל', 'מנה', 'לצד', 'food'],
  price: ['כמה עולה', 'מחיר', 'כמה שילמתי', 'price', 'cost'],
}

const OCCASIONS: { id: string; label: string; words: string[] }[] = [
  { id: 'celebrate', label: 'חגיגה', words: ['חגיגה', 'לחגוג', 'יום הולדת', 'יומולדת', 'יום נישואין', 'נישואים', 'אירוסין', 'קידום', 'מזל טוב', 'הרמת כוסית', 'חג', 'ראש השנה', 'סדר', 'ליל הסדר', 'celebrate', 'birthday'] },
  { id: 'romantic', label: 'ערב זוגי', words: ['רומנטי', 'רומנטית', 'דייט', 'זוגי', 'ערב זוגי', 'ולנטיין', 'אהבה', 'romantic', 'date'] },
  { id: 'friends', label: 'ערב עם חברים', words: ['חברים', 'חברה', 'חברות', 'מסיבה', 'ערב חברים', 'אורחים', 'מארחים', 'party', 'friends'] },
  { id: 'impress', label: 'ערב שצריך להרשים', words: ['להרשים', 'אורח חשוב', 'הבוס', 'חותן', 'חמות', 'מבין ביין', 'מבינים ביין', 'impress'] },
  { id: 'quiet', label: 'ערב שקט', words: ['ערב שקט', 'לבד', 'סרט', 'נטפליקס', 'ספה', 'אחרי העבודה', 'יום ארוך', 'רגוע', 'quiet', 'relax'] },
  { id: 'summer', label: 'יום חם', words: ['חם', 'חם בחוץ', 'קיץ', 'שרב', 'בריכה', 'ים', 'חוף', 'צהריים', 'hot', 'summer'] },
  { id: 'winter', label: 'ערב חורף', words: ['חורף', 'קר בחוץ', 'גשם', 'קר', 'winter', 'cold'] },
]

function filtersOf(t: string): Filters {
  const f: Filters = {}
  for (const x of TYPE_WORDS) if (anyOf(t, x.words)) { f.type = x.type; break }
  const between = t.match(/בין (\d{2,6}) (?:ל|לבין |ו)?(\d{2,6})/)
  const max = t.match(/(?:עד|מתחת ל|מתחת|פחות מ|לא יותר מ|מקסימום|תקציב(?: של)?|under|below|max)\s*(\d{2,6})/)
  const min = t.match(/(?:מעל|יותר מ|לפחות|above|over)\s*(\d{2,6})/)
  const bare = t.match(/(\d{2,6})\s*(?:₪|שח|שקל|שקלים|nis)/)
  if (between) { f.min = +between[1]; f.max = +between[2] }
  else {
    if (max) f.max = +max[1]
    if (min) f.min = +min[1]
    if (!max && !min && bare) f.max = +bare[1]
  }
  if (anyOf(t, ['לא מתוק', 'בלי מתיקות', 'not sweet'])) f.dry = true
  else if (anyOf(t, SWEET_WORDS)) f.sweet = true
  else if (anyOf(t, DRY_WORDS)) f.dry = true
  if (anyOf(t, KOSHER_WORDS) && !anyOf(t, ['לא כשר', 'לא משנה כשר'])) f.kosher = true
  const rg = REGIONS.find(r => anyOf(t, r.names))
  if (rg) f.area = rg.he
  const wy = wineryIn(t)
  if (wy) f.winery = wy
  if (anyOf(t, W.cheap)) f.cheap = true
  if (anyOf(t, ['מיוחד', 'יוקרתי', 'הכי טוב', 'מרשים', 'נדיר', 'special'])) f.special = true
  for (const c of COUNTRIES) if (anyOf(t, c.words)) { f.country = c.he; break }
  return f
}

function dishIn(t0: string): Dish | null {
  // "dessert wine" and "rosé" name a wine, not a dish
  const t = t0.replace(/(^| )(יין|יינות) (קינוח|מתוק)/g, ' ')
  let best: Dish | null = null, score = 0
  for (const d of DISHES) {
    const w = longest(t, d.words)
    if (!w) continue
    const s = w.length + (['pasta-cream', 'duck', 'foie', 'salmon', 'sushi', 'ceviche', 'cheese-blue', 'cheese-soft', 'chocolate'].includes(d.id) ? 6 : 0)
    if (s > score) { score = s; best = d }
  }
  return best
}

const grapesInQ = (t: string): Grape[] => {
  const hits: { g: Grape; n: number; at: number }[] = []
  for (const g of GRAPES) {
    const w = longest(t, g.names)
    if (w) hits.push({ g, n: w.length, at: t.indexOf(norm(w)) })
  }
  // "קברנה פרנק" is not also "קברנה"
  const out = hits.filter(h => !hits.some(o => o !== h && o.n > h.n && norm(o.g.names.find(n => has(t, n)) ?? '').includes(norm(h.g.names.find(n => has(t, n)) ?? '~'))))
  return out.sort((a, b) => a.at - b.at).map(h => h.g)
}
const regionIn = (t: string): Region | null => REGIONS.find(r => anyOf(t, r.names)) ?? null
const topicIn = (t: string): Topic | null => {
  let best: Topic | null = null, n = 0
  for (const x of TOPICS) { const w = longest(t, x.words); if (w.length > n) { n = w.length; best = x } }
  return best
}
const occasionIn = (t: string) => OCCASIONS.find(o => anyOf(t, o.words)) ?? null

const coreOf = (s: string) => norm(s).replace(/^(יקבי|יקב) /, '')
// winery names that are also everyday words or places: only with "יקב" in front
const COMMON = new Set(['מדבר', 'גבעות', 'אדיר', 'סגל', 'מטר', 'ירושלים', 'כרמל', 'תבור', 'שילה', 'בזלת', 'צובה', 'מוני', 'טורא', 'תניא', 'כישור', 'עגור', 'להט', 'אמפורה', 'דדה', 'זיו', 'יער', 'בת שלמה', 'ספר', 'גליל', 'גולן', 'נגב'].map(norm))
const BRANDS: Record<string, string> = { 'ירדן': 'יקבי רמת הגולן', 'גמלא': 'יקבי רמת הגולן', 'yarden': 'יקבי רמת הגולן', 'gamla': 'יקבי רמת הגולן' }
const AREA_WORDS = new Set(REGIONS.flatMap(r => r.names.map(norm)))
let WY: { core: string; name: string }[] | null = null
/** A winery the question names: "something from Recanati", "יקב טפרברג". */
function wineryIn(t: string): string | undefined {
  for (const [b, n] of Object.entries(BRANDS)) if (has(t, b)) return n
  WY ??= WINERIES.map(w => ({ core: coreOf(w.name), name: w.name })).filter(w => w.core.length >= 3).sort((a, b) => b.core.length - a.core.length)
  for (const w of WY) {
    if (has(t, 'יקב ' + w.core) || has(t, 'יקבי ' + w.core)) return w.name
    if (w.core.length >= 4 && !COMMON.has(w.core) && !AREA_WORDS.has(w.core) && has(t, w.core)) return w.name
  }
}

/** Is the wine from that region? The stores rarely say, so Israeli wineries are placed by where they grow. */
function inArea(w: Wine, area: string): boolean {
  const r = REGIONS.find(x => x.he === area)
  if (!r) return false
  const where = norm(`${w.region} ${WINERY_AREA[coreOf(w.winery)] ?? ''}`)
  return [r.he, ...r.names].some(n => where.includes(norm(n)))
}

const STOP = new Set([...REGIONS.flatMap(r => r.names.flatMap(n => norm(n).split(' '))), 'הרי', 'רמת', 'עמק', 'יין', 'יינות', 'יקב', 'יקבי', 'wine', 'winery', 'wines', 'the', 'de', 'du', 'la', 'le', 'di', 'del', 'des', 'chateau', 'שאטו', 'domaine', 'דומיין', 'רזרב', 'reserve', 'riserva', 'אדום', 'לבן', 'red', 'white', 'rose', 'רוזה', 'כרמי', 'כרם', 'vineyards', 'vineyard', 'estate', 'grand', 'גראן', 'גרנד', 'special', 'ספשל', 'limited', 'edition', 'אדישן', 'cru', 'קרו', 'and', 'בקבוק', 'יקבים', 'brut', 'ברוט', 'cuvee', 'קוביה', 'dr', 'פרמייה', 'premier'])
const GRAPE_TOKENS = new Set(GRAPES.flatMap(g => g.names.flatMap(n => norm(n).split(' '))))

/** Bottles of the cellar the question names, best match first. */
function winesNamed(t: string, cellar: Entry[]): Wine[] {
  const qt = tokens(t)
  const years = new Set((t.match(/\b(19|20)\d{2}\b/g) ?? []).map(Number))
  const seen = new Map<string, { w: Wine; s: number }>()
  for (const { w } of cellar) {
    if (seen.has(w.id)) continue
    const words = norm(`${w.name} ${w.nameEn} ${w.winery} ${w.wineryEn ?? ''}`).split(' ').filter(x => x.length >= 3 && !STOP.has(x) && !/^\d+$/.test(x))
    let s = 0, strong = 0
    for (const x of new Set(words)) if (qt.has(x)) { if (GRAPE_TOKENS.has(x)) s += 0.5; else { s += 1; strong++ } }
    if (years.has(w.vintage)) s += 0.5
    if (strong) seen.set(w.id, { w, s })
  }
  const xs = [...seen.values()].sort((a, b) => b.s - a.s)
  return xs.filter(x => x.s === xs[0]?.s).map(x => x.w)
}

/* ── weighing bottles ─────────────────────────────────────────────── */

function ready(w: Wine): number {
  const st = status(w)
  if (st === 'young') return YEAR < w.drinkFrom ? -40 : -20
  return st === 'peak' ? 20 : st === 'soon' ? 26 : 22
}

function fitDish(w: Wine, d: Dish): { s: number; why: string[] } {
  let s = 0; const why: string[] = []
  const gs = grapesOf(w)
  if (w.pairings.includes(d.p)) s += 22
  if (d.types.includes(w.type)) s += d.types[0] === w.type ? 22 : 14
  else s -= 30
  const g = gs.find(x => d.grapes.includes(x.id))
  if (g) { s += 16; why.push(`${g.he} הוא בדיוק מה שהמנה מבקשת`) }
  s -= Math.abs(w.body - d.weight) * 6
  if ((d.fat ?? 0) >= 2 && w.type === 'red') { if (w.tannin >= 4) { s += 8; why.push('הטאנינים יתרככו מול השומן') } }
  if ((d.fat ?? 0) === 0 && w.tannin >= 4) s -= 14
  if (d.acid) { if (w.acidity >= 4) { s += 8; why.push('יש לו חמיצות שתעמוד מול המנה') } else s -= 6 }
  if ((d.spice ?? 0) >= 2) {
    if (w.tannin >= 4) s -= 12
    if (w.abv >= 14.5) s -= 6
    if (w.sweetness >= 2) { s += 10; why.push('נגיעת המתיקות תרגיע את החריף') }
    if (w.acidity >= 4) s += 4
  }
  if (d.sweet) { if (w.sweetness >= 4) { s += 28; why.push('מתוק לפחות כמו המנה') } else if (w.type !== 'sparkling') s -= 30 }
  else if (w.sweetness >= 4) s -= 20
  if (d.umami && w.oak >= 4 && w.type === 'white') s -= 6
  return { s, why }
}

function fitFilters(w: Wine, f: Filters): boolean {
  if (f.type && w.type !== f.type) return false
  if (f.max && w.price > f.max) return false
  if (f.min && w.price < f.min) return false
  if (f.country && w.country !== f.country) return false
  if (f.grape && !grapesOf(w).some(g => g.id === f.grape)) return false
  if (f.sweet && w.sweetness < 2 && w.type !== 'dessert') return false
  if (f.dry && w.sweetness >= 3) return false
  if (f.kosher && !w.kosher) return false
  if (f.area && !inArea(w, f.area)) return false
  if (f.winery && coreOf(w.winery) !== coreOf(f.winery)) return false
  return true
}

function occasionScore(w: Wine, o: string): { s: number; why?: string } {
  switch (o) {
    case 'celebrate': return w.type === 'sparkling' ? { s: 40, why: 'בועות לחגיגה' } : w.price >= 250 ? { s: 14, why: 'בקבוק לרגע מיוחד' } : { s: 0 }
    case 'romantic': return w.type === 'sparkling' || w.type === 'rose' ? { s: 22, why: 'קליל ומלא חן' } : grapesOf(w).some(g => g.id === 'pinot-noir') ? { s: 28, why: 'פינו נואר: עדין ומפתה' } : w.body <= 4 && w.type === 'red' ? { s: 10 } : { s: 0 }
    case 'friends': return w.price <= 200 ? { s: 18, why: 'לא חבל לחלוק' } : w.price >= 500 ? { s: -20 } : { s: 0 }
    case 'impress': return w.price >= 400 ? { s: 30 + Math.min(20, w.price / 200), why: 'בקבוק שמרשים' } : w.price >= 220 ? { s: 14 } : { s: -10 }
    case 'quiet': return w.price <= 250 ? { s: 12, why: 'לא צריך סיבה כדי לפתוח אותו' } : { s: -6 }
    case 'summer': return ['white', 'rose', 'sparkling'].includes(w.type) ? { s: 30, why: 'מוגש קר ומרענן' } : w.body <= 2 ? { s: 10, why: 'אדום קליל שאפשר לצנן' } : { s: -20 }
    case 'winter': return w.type === 'red' && w.body >= 4 ? { s: 24, why: 'אדום מלא שמחמם' } : w.type === 'dessert' ? { s: 10 } : { s: -6 }
  }
  return { s: 0 }
}

const unique = (cellar: Entry[]) => [...new Map(cellar.map(e => [e.w.id, e.w])).values()]
const count = (cellar: Entry[], id: string) => cellar.filter(e => e.w.id === id).length
const B = (w: Wine) => `**${w.name}${w.vintage ? ' ' + w.vintage : ''}**`
const serve = (w: Wine) => `להגיש ב־${w.serveTemp}°${w.decant ? `, עם ${decantText(w.decant)} בדקנטר` : ''}`
function statusLine(w: Wine): string {
  const st = status(w)
  if (st === 'young') return YEAR < w.drinkFrom ? `עוד צעיר מאוד: אפשר להתחיל לפתוח ב־${w.drinkFrom}, והשיא מ־${w.peakFrom}.` : `עוד צעיר: השיא מתחיל ב־${w.peakFrom}. אם פותחים עכשיו, כדאי לתת לו ${decantText(w.decant + 30) || 'חצי שעה'} בדקנטר.`
  if (st === 'peak') return `בשיאו עכשיו, וימשיך להיות עד ${w.peakTo}.`
  if (st === 'soon') return `בסוף חלון השיא (עד ${w.peakTo}): כדאי לפתוח בשנה הקרובה.`
  return `עבר את השיא (${w.peakTo}), ואפשר לשתות אותו עד ${w.drinkTo}. לא לחכות איתו יותר.`
}
const PAIR_HE: Record<Pairing, string> = { beef: 'בקר', lamb: 'טלה', poultry: 'עוף', fish: 'דגים', seafood: 'פירות ים', pasta: 'פסטה', cheese: 'גבינות', spicy: 'אוכל מתובל', veg: 'ירקות', dessert: 'קינוח', aperitif: 'אפריטיף' }
const whereOf = (cellar: Entry[], id: string) => {
  const es = cellar.filter(e => e.w.id === id)
  const m = new Map<string, number>()
  es.forEach(e => m.set(e.where, (m.get(e.where) ?? 0) + 1))
  return [...m.entries()].map(([w, n]) => n > 1 ? `${w} (${n})` : w)
}

/* ── what to buy ──────────────────────────────────────────────────── */

let shop: Wine[] | null = null
function market(): Wine[] {
  if (shop) return shop
  const v = (t: WineType) => YEAR - (t === 'red' ? 3 : t === 'dessert' ? 5 : t === 'sparkling' ? 4 : 1)
  const cat = WINERIES.flatMap(wy => wy.wines.filter(x => x.price).map(x => catalogWine(wy, x, v(x.type))))
  const seen = new Set<string>()
  shop = [...MARKET, ...cat].filter(w => { const k = norm(w.nameEn || w.name); if (seen.has(k)) return false; seen.add(k); return true })
  return shop
}

function buyFor(cellar: Entry[], journal: Tasting[], wine: Input['wine'], f: Filters, d: Dish | null, occasion: string | null, n = 3): Wine[] {
  const owned = new Set(unique(cellar).map(w => norm(w.nameEn || w.name)))
  const prof = journal.length >= 2 ? palate(journal, wine) : null
  const max = f.max ?? (f.cheap ? 120 : undefined)
  return market().filter(w => !owned.has(norm(w.nameEn || w.name)) && fitFilters(w, { ...f, max })).map(w => {
    let s = 0
    if (d) s += fitDish(w, d).s
    if (occasion) s += occasionScore(w, occasion).s
    if (prof) s -= Math.sqrt([w.body, w.tannin, w.acidity, w.sweetness, w.oak].reduce((a, v, i) => a + (v - prof.ideal[i]) ** 2, 0)) * 6
    if (max) s += (w.price / max) * 10 // within the budget, more is usually better
    if (f.special) s += Math.min(25, w.price / 40)
    if (f.sweet) s += w.sweetness * 4
    // "a cabernet" is a cabernet first, not a blend with a little of it
    if (f.grape) { const gs = grapesOf(w); s += gs[0]?.id === f.grape ? (gs.length === 1 ? 18 : 10) : 0 }
    if (w.country === 'ישראל') s += 3
    if (w.market && !w.market.estimate) s += 2 // on a shelf right now
    return { w, s }
  }).sort((a, b) => b.s - a.s).slice(0, n).map(x => x.w)
}
const buyLine = (ws: Wine[]) => ws.map(w => `• ${w.winery && !w.name.includes(w.winery.replace(/^יקבי? /, '')) ? w.winery + ', ' : ''}${w.name} · ${ils(w.price)}${w.market && !w.market.estimate ? ` ב${w.market.store}` : ''}`).join('\n')

const TYPE_NOUN: Record<WineType, string> = { red: 'יין אדום', white: 'יין לבן', rose: 'רוזה', sparkling: 'מבעבע', dessert: 'יין קינוח' }
const ADJ: Record<string, [string, string]> = { 'ישראל': ['ישראלי', 'ישראלי'], 'צרפת': ['צרפתי', 'צרפתי'], 'איטליה': ['איטלקי', 'איטלקי'], 'ספרד': ['ספרדי', 'ספרדי'], 'פורטוגל': ['פורטוגלי', 'פורטוגלי'], 'גרמניה': ['גרמני', 'גרמני'] }
/** "רוזה ישראלי, חצי יבש או מתוק, מרמת הגולן, עד ₪120, לדג" */
function describe(f: Filters, d?: Dish | null): string {
  const noun = f.type ? TYPE_NOUN[f.type] : f.grape ? GRAPES.find(g => g.id === f.grape)!.he : 'יין'
  const head = [noun, f.country && !f.area ? ADJ[f.country]?.[0] ?? `מ${f.country}` : '', f.kosher ? 'כשר' : '', f.dry ? 'יבש' : '',
    f.winery ? `של ${f.winery.replace(/^(יקבי|יקב) /, '')}` : ''].filter(Boolean).join(' ')
  const parts = [head]
  if (f.grape && f.type) parts.push(`מ${GRAPES.find(g => g.id === f.grape)!.he}`)
  if (f.sweet) parts.push(f.type === 'dessert' ? 'מתוק' : 'חצי יבש או מתוק')
  if (f.area) parts.push(`מ${f.area}`)
  const price = f.min && f.max ? `בין ${ils(f.min)} ל־${ils(f.max)}` : f.max ? `עד ${ils(f.max)}` : f.min ? `מעל ${ils(f.min)}` : ''
  return parts.join(', ') + (price ? ' ' + price : '') + (d ? `, ל${d.label}` : '')
}
const DROP_LABEL: Partial<Record<keyof Filters, string>> = { sweet: 'המתיקות', dry: 'היובש', area: 'האזור', winery: 'היקב', grape: 'הזן', kosher: 'הכשרות', country: 'המדינה', min: 'המחיר המינימלי', max: 'התקציב' }

/** What to buy, from the stores' shelves: everything asked for, or the nearest thing and what had to give. */
function buyAnswer(inp: Input, f: Filters, d: Dish | null, occ: string | null, opts: { gift?: boolean; intro?: string; prev?: Ctx } = {}): Answer {
  let ff: Filters = { ...f }
  const dropped: string[] = []
  let buy = buyFor(inp.cellar, inp.journal, inp.wine, ff, d, occ)
  for (const k of ['sweet', 'dry', 'area', 'winery', 'grape', 'kosher', 'country', 'min', 'max'] as (keyof Filters)[]) {
    if (buy.length) break
    if (ff[k] === undefined) continue
    dropped.push(DROP_LABEL[k]!)
    ff = { ...ff }; delete ff[k]
    buy = buyFor(inp.cellar, inp.journal, inp.wine, ff, d, occ)
  }
  const ctx: Ctx = { intent: 'buy', filters: f, dish: d?.id, occasion: occ ?? undefined, shown: [] }
  const what = describe(f, d)
  if (!buy.length) return out(`לא מצאתי ${what}, גם אחרי שהרחבתי את החיפוש. אפשר לנסות בלי אחד התנאים.`, ctx, [], ['מה לקנות עד 150 ₪?'])
  const ack = opts.prev && /^(התכוונתי|לא, |לא |רגע)/.test(norm(inp.q)) ? 'הבנתי. ' : ''
  const head = ack + (opts.intro ?? (dropped.length
    ? `אין במדפים ${what}. הכי קרוב, בלי ${list(dropped)}:`
    : `${opts.gift ? 'למתנה' : pick(['לקנייה', 'מהמדפים', 'הייתי קונה'])}: ${what}.`))
  const tip = !d ? '' : !f.type || f.type === d.types[0] ? `\n\n${d.tip}.`
    : d.types.includes(f.type) ? `\n\n${TYPE_NOUN[f.type]} ${f.type === 'sparkling' ? 'יבש' : 'יבש ורענן'} מסתדר יפה עם ${d.label}${f.sweet && d.p !== 'dessert' && !(d.spice ?? 0) ? ', ועדיף בלי מתיקות' : ''}.` : ''
  // the journal note once per conversation, and only where oak and tannin mean something
  const why = opts.prev?.intent === 'buy' || (f.type && !['red', 'white'].includes(f.type)) ? '' : journalNote(inp)
  const follow = [
    !f.max ? 'ומשהו עד 100 ₪?' : 'ומשהו מיוחד יותר?',
    !f.kosher ? 'ורק כשר?' : !f.type || f.type === 'red' ? 'ומשהו לבן?' : 'ומשהו אדום?',
    !d ? 'ואם זה לדג?' : 'מה יש לי במקרר שמתאים?',
  ]
  return out(`${head}\n${buyLine(buy)}${tip}${why ? '\n\n' + why : ''}`, ctx, [], follow, buy)
}

/* ── answers ──────────────────────────────────────────────────────── */

const out = (text: string, ctx: Ctx, wineIds: string[] = [], follow: string[] = [], buy: Wine[] = [], sure = true): Answer => ({ text, wineIds: [...new Set(wineIds)].slice(0, 4), buy, follow: follow.slice(0, 3), ctx, sure })

function recommend(inp: Input, _t: string, f: Filters, d: Dish | null, occIn: string | null, intent: Intent, exclude: string[]): Answer {
  const { cellar } = inp
  const all = unique(cellar)
  let occ = occIn
  const ctx: Ctx = { intent, dish: d?.id, occasion: occ ?? undefined, filters: f, shown: [] }
  // "something special, with friends": the bottle matters more than the price
  if (f.special && occ === 'friends') occ = 'impress'
  if (!all.length) {
    const buy = buyFor(cellar, inp.journal, inp.wine, f, d, occ)
    return out(`המקרר עוד ריק, אז אני ממליץ מה להביא${d ? ` ל${d.label}` : ''}:\n${buyLine(buy)}${d ? `\n\n${d.tip}.` : ''}`, ctx, [], ['מה לקנות עד 100 ₪?', 'איך שומרים יין?'], buy)
  }
  const pool = all.filter(w => fitFilters(w, f) && !exclude.includes(w.id))
  const scored = pool.map(w => {
    const fd = d ? fitDish(w, d) : { s: 0, why: [] as string[] }
    const oc = occ ? occasionScore(w, occ) : { s: 0 }
    let s = fd.s + oc.s + ready(w) * (d ? 0.6 : 1)
    if (f.cheap) s -= w.price / 30
    if (d?.casual && w.price > 200) s -= (w.price - 200) / 15
    if (f.special) s += Math.min(25, w.price / 40)
    // a dessert wine is for dessert, or when asked for something sweet
    if (w.type === 'dessert' && !d?.sweet && f.type !== 'dessert') s -= 45
    const why = [...fd.why, oc.why].filter(Boolean) as string[]
    const st = status(w)
    if (st === 'peak') why.push('בשיאו עכשיו')
    else if (st === 'soon' || st === 'past') why.push('וגם כדאי לא לחכות איתו')
    else if (YEAR >= w.drinkFrom) why.push('עוד צעיר, אז לתת לו זמן בדקנטר')
    return { w, s, why }
  }).sort((a, b) => b.s - a.s)

  const ol = OCCASIONS.find(o => o.id === (occIn ?? occ))?.label
  const head = d ? `ל${d.label}: ${d.tip}.` : ol ? pick([`${ol}? יש לי בדיוק את הבקבוק.`, `ל${ol} הייתי הולך על משהו כזה.`]) : ''
  const good = scored.filter(x => x.s >= (d ? 30 : 0))

  if (scored.length && !good.length && d && f.type && !d.types.includes(f.type)) {
    const [a, b] = scored
    return out(`${f.type === 'white' ? 'לבן' : f.type === 'red' ? 'אדום' : TYPE_LABEL[f.type]} עם ${d.label} זה פחות קלאסי. ${d.tip}.\n\nאבל אם ${TYPE_LABEL[f.type]}, אז ${B(a.w)}: ${a.w.body >= 4 ? 'יש לו מספיק גוף כדי לעמוד מול המנה' : 'הכי מתאים מבין מה שיש'}. ${serve(a.w)}.${b ? `\nאו ${B(b.w)}.` : ''}`,
      { ...ctx, shown: [a, b].filter(Boolean).map(x => x!.w.id), wineId: a.w.id, why: `${B(a.w)}: ${statusLine(a.w)}` }, [a, b].filter(Boolean).map(x => x!.w.id), [`ומה עם ${TYPE_LABEL[d.types[0]]}?`, 'למה דווקא הוא?'])
  }

  if (!scored.length || !good.length) {
    const buy = buyFor(cellar, inp.journal, inp.wine, f, d, occ)
    const near = scored[0]
    const miss = !pool.length
      ? (exclude.length ? 'אלה כל האפשרויות שיש במקרר כרגע.' : `אין לך כרגע במקרר ${describe(f)}.`)
      : `במקרר אין כרגע יין שמתאים באמת${d ? ` ל${d.label}` : ''}. הכי קרוב: ${B(near.w)}.`
    const grapes = d && (!f.type || f.type === d.types[0]) ? ` (${list(d.grapes.slice(0, 3).map(id => GRAPES.find(g => g.id === id)!.he))} יעבדו הכי טוב)` : ''
    const want = buy.length ? `\n\nלקנייה: ${describe(f, d)}${grapes}. למשל:\n${buyLine(buy)}` : ''
    return out([head, miss].filter(Boolean).join('\n\n') + want, { ...ctx, shown: near ? [near.w.id] : [] }, near ? [near.w.id] : [], ['ומשהו אדום?', 'מה כדאי לשתות השנה?'], buy)
  }

  const [a, b, c] = good
  const why = a.why.slice(0, 2)
  const reason = why.length ? why.join(', ') + '.' : ''
  const opener = pick(['מהמקרר שלך הייתי פותח את', 'הבחירה שלי מהמקרר:', 'הייתי הולך על'])
  let text = `${head ? head + '\n\n' : ''}${opener} ${B(a.w)}. ${reason} ${serve(a.w)}.`
  if (b) text += `\n\nחלופה: ${B(b.w)}${b.why[0] ? ` (${b.why[0]})` : ''}${c ? `, או ${B(c.w)}` : ''}.`
  const n = count(cellar, a.w.id)
  if (n > 1) text += `\nיש לך ${n} בקבוקים ממנו.`
  const alt = d?.types.find(x => x !== a.w.type)
  const follow = d
    ? [alt ? `ומשהו ${TYPE_LABEL[alt]}?` : pick(['ואם זה טלה?', 'ואם זה פסטה?', 'ואם זה דג?', 'ואם זה עוף?'].filter(x => dishIn(norm(x))?.p !== d.p)), 'משהו זול יותר', 'למה דווקא הוא?']
    : ['מה מתאים לסטייק?', a.w.type === 'sparkling' ? 'ומשהו אדום?' : 'ומשהו מבעבע?', 'למה דווקא הוא?']
  return out(text, { ...ctx, shown: [a, b, c].filter(Boolean).map(x => x!.w.id), wineId: a.w.id, why: `${B(a.w)}: ${[...a.why, `גוף ${BODY[a.w.body]}`, a.w.type === 'red' ? TANNIN[a.w.tannin] : ACID[a.w.acidity]].join(', ')}. ${statusLine(a.w)}` }, [a, b, c].filter(Boolean).map(x => x!.w.id), follow)
}

function aboutWine(inp: Input, w: Wine, t: string): Answer {
  const { cellar } = inp
  const gs = grapesOf(w)
  const ctx: Ctx = { intent: 'wine', wineId: w.id, filters: {}, shown: [w.id] }
  const where = whereOf(cellar, w.id)
  const foods = w.pairings.map(p => PAIR_HE[p])
  const follow = ['באיזו טמפרטורה להגיש?', 'עם מה הוא מתאים?', 'איפה הוא במקרר?']
  if (anyOf(t, W.where)) return out(where.length ? `${B(w)}: ${list(where)}.` : `${B(w)} כבר לא במקרר.`, ctx, [w.id], ['מתי לפתוח אותו?', 'עם מה הוא מתאים?'])
  if (anyOf(t, W.temp)) return out(`${B(w)}: ${serve(w)}. ${w.type === 'red' && w.serveTemp >= 16 ? 'אם הוא עומד בחדר חם, רבע שעה במקרר לפני ההגשה.' : w.type !== 'red' ? 'אפשר להוציא מהמקרר כמה דקות לפני, כדי שהארומות ייפתחו.' : ''}`, ctx, [w.id], follow.filter(x => !x.includes('טמפרטורה')))
  if (anyOf(t, W.decant)) return out(w.decant ? `כן. ${B(w)} ירוויח ${decantText(status(w) === 'young' ? w.decant + 30 : w.decant)} בדקנטר${status(w) === 'young' ? ', כי הוא עוד צעיר וסגור' : ''}.` : `לא צריך. ${B(w)} מוכן מהבקבוק${w.type === 'white' && w.body >= 4 ? ', אבל כוס רחבה תעזור לו להיפתח' : ''}.`, ctx, [w.id], follow)
  if (anyOf(t, W.food)) {
    const ideas = gs[0]?.food
    return out(`${B(w)} מתאים ל${list(foods)}.${ideas ? ` הזן ${gs[0].he} אוהב במיוחד ${ideas}.` : ''}`, ctx, [w.id], follow.filter(x => !x.includes('עם מה')))
  }
  if (anyOf(t, W.price)) return out(`${B(w)}: ${w.price ? `בערך ${ils(w.price)} לבקבוק` : 'אין לי מחיר עבורו'}${w.market?.store ? ` (לפי ${w.market.store}, ${w.market.at.split('-').reverse().join('/')})` : ''}.${w.market?.newVintage ? ` על המדף עכשיו בציר ${w.market.newVintage}${w.market.newPrice ? ` ב־${ils(w.market.newPrice)}` : ''}.` : ''}`, ctx, [w.id], follow)
  if (anyOf(t, W.when) || anyOf(t, ['לפתוח', 'מוכן', 'שיא', 'ליישן', 'לשמור'])) return out(`${B(w)}: ${statusLine(w)}\nחלון השתייה: ${w.drinkFrom}–${w.drinkTo}, עם שיא ב־${w.peakFrom}–${w.peakTo}.`, ctx, [w.id], follow)
  const lines = [
    `${B(w)} · ${[w.winery, w.region, w.country].filter(Boolean).join(', ')}`,
    w.notes,
    `${gs.length ? list(gs.map(g => g.he)) + '. ' : ''}גוף ${BODY[w.body]}, ${w.type === 'red' ? TANNIN[w.tannin] + ', ' : ''}${ACID[w.acidity]}.`,
    `${STATUS[status(w)].label}: ${statusLine(w)}`,
    `${serve(w)}. מתאים ל${list(foods)}.`,
    where.length ? `יש לך ${count(cellar, w.id) > 1 ? count(cellar, w.id) + ' בקבוקים' : 'בקבוק אחד'}: ${list(where)}.` : '',
  ]
  return out(lines.filter(Boolean).join('\n'), ctx, [w.id], follow)
}

function aboutGrape(inp: Input, g: Grape): Answer {
  const mine = unique(inp.cellar).filter(w => grapesOf(w).some(x => x.id === g.id) && (g.color === 'red' ? ['red', 'rose'] : ['white', 'sparkling', 'dessert']).includes(w.type))
  const text = [
    `**${g.he}** (${g.color === 'red' ? 'ענב אדום' : 'ענב לבן'}). ${g.style}`,
    `ניחוחות: ${g.aromas}.`,
    `גוף ${BODY[g.body]}, ${g.color === 'red' ? TANNIN[g.tannin] + ', ' : ''}${ACID[g.acidity]}.`,
    `איפה הוא מצטיין: ${g.regions}.`,
    `להגיש ב־${g.serve}°${g.decant ? `, ${decantText(g.decant)} בדקנטר` : ''}. הולך מצוין עם ${g.food}.`,
    mine.length ? `במרתף שלך: ${list(mine.slice(0, 3).map(B))}.` : 'אין לך כרגע בקבוק מהזן הזה.',
  ].join('\n')
  const other = GRAPES.find(x => x.id !== g.id && x.color === g.color && Math.abs(x.body - g.body) <= 1)
  return out(text, { intent: 'grape', grape: g.id, filters: { grape: g.id }, shown: mine.map(w => w.id), wineId: mine[0]?.id }, mine.map(w => w.id),
    [other ? `מה ההבדל בין ${g.he} ל${other.he}?` : 'מה זה טאנינים?', `מה מתאים ל${g.food.split(',')[0]}?`, mine.length ? 'מתי לפתוח אותו?' : `מה לקנות מ${g.he}?`])
}

function compare(a: Grape, b: Grape): Answer {
  const d = (x: number, y: number, more: string, less: string) => x === y ? '' : x > y ? more : less
  const lines = [
    `**${a.he}** מול **${b.he}**:`,
    `• ${a.he}: ${a.style}`,
    `• ${b.he}: ${b.style}`,
    [d(a.body, b.body, `${a.he} מלא יותר`, `${b.he} מלא יותר`), a.color === 'red' && b.color === 'red' ? d(a.tannin, b.tannin, `ל${a.he} טאנינים חזקים יותר`, `ל${b.he} טאנינים חזקים יותר`) : '', d(a.acidity, b.acidity, `${a.he} חמוץ ורענן יותר`, `${b.he} חמוץ ורענן יותר`)].filter(Boolean).join(', ') + '.',
    `בניחוח: ${a.he} נותן ${a.aromas.split(', ').slice(0, 3).join(', ')}, ו${b.he} ${b.aromas.split(', ').slice(0, 3).join(', ')}.`,
    `באוכל: ${a.he} ל${a.food.split(',')[0]}, ${b.he} ל${b.food.split(',')[0]}.`,
  ]
  return out(lines.join('\n'), { intent: 'compare', filters: {}, shown: [] }, [], [`ספר לי על ${a.he}`, `ספר לי על ${b.he}`, 'מה לפתוח הערב?'])
}

function aboutRegion(inp: Input, r: Region): Answer {
  const mine = unique(inp.cellar).filter(w => anyOf(norm(`${w.region} ${w.country}`), r.names) || norm(w.region).includes(norm(r.he)))
  const gs = r.grapes.map(id => GRAPES.find(g => g.id === id)!.he)
  return out([`**${r.he}** (${r.country}). ${r.about}`, `הזנים החשובים: ${list(gs)}.`, mine.length ? `במרתף שלך משם: ${list(mine.slice(0, 3).map(B))}.` : ''].filter(Boolean).join('\n'),
    { intent: 'region', filters: {}, shown: mine.map(w => w.id) }, mine.map(w => w.id), [`ספר לי על ${gs[0]}`, 'מה לפתוח הערב?'])
}

function soonList(inp: Input, mode: 'soon' | 'wait' | 'peak'): Answer {
  const all = unique(inp.cellar)
  const ctx: Ctx = { intent: mode, filters: {}, shown: [] }
  const line = (w: Wine) => {
    const wh = whereOf(inp.cellar, w.id)[0]
    return `• ${B(w)} · ${mode === 'wait' ? `שיא מ־${w.peakFrom}` : mode === 'peak' ? `שיא עד ${w.peakTo}` : status(w) === 'past' ? `לשתות עד ${w.drinkTo}` : `שיא עד ${w.peakTo}`}${wh ? ` · ${wh}` : ''}`
  }
  if (mode === 'soon') {
    const xs = all.filter(w => ['soon', 'past'].includes(status(w)) || (status(w) === 'peak' && w.peakTo <= YEAR + 1)).sort((a, b) => a.drinkTo - b.drinkTo)
    if (!xs.length) {
      const next = all.filter(w => status(w) === 'peak').sort((a, b) => a.peakTo - b.peakTo)[0]
      return out(`אין במרתף שום בקבוק שעומד לעבור. ${next ? `הראשון שיגיע לסוף השיא הוא ${B(next)}, ב־${next.peakTo}.` : ''}`, ctx, next ? [next.id] : [], ['מה בשיאו עכשיו?', 'מה לשמור עוד?'])
    }
    return out(`${xs.length === 1 ? 'בקבוק אחד' : `${xs.length} בקבוקים`} כדאי לפתוח ${xs.some(w => status(w) === 'past') ? 'בהקדם' : 'בשנה הקרובה'}:\n${xs.slice(0, 6).map(line).join('\n')}${xs.length > 6 ? `\nועוד ${xs.length - 6}.` : ''}`, { ...ctx, shown: xs.map(w => w.id), wineId: xs[0].id }, xs.map(w => w.id), ['מה מתאים לסטייק?', 'מה בשיאו עכשיו?', 'מה לשמור עוד?'])
  }
  if (mode === 'peak') {
    const xs = all.filter(w => status(w) === 'peak').sort((a, b) => a.peakTo - b.peakTo)
    if (!xs.length) return out('אין כרגע בקבוק בשיאו. רובם עוד צעירים, או כבר בסוף החלון.', ctx, [], ['מה כדאי לשתות השנה?', 'מה לשמור עוד?'])
    return out(`${xs.length === 1 ? 'בקבוק אחד' : `${xs.length} בקבוקים`} בשיאם עכשיו:\n${xs.slice(0, 6).map(line).join('\n')}`, { ...ctx, shown: xs.map(w => w.id), wineId: xs[0].id }, xs.map(w => w.id), ['מה לפתוח הערב?', 'מה כדאי לשתות השנה?'])
  }
  const xs = all.filter(w => status(w) === 'young').sort((a, b) => b.peakFrom - a.peakFrom)
  if (!xs.length) return out('הכל במרתף כבר מוכן לשתייה. לא צריך לחכות לאף בקבוק.', ctx, [], ['מה כדאי לשתות השנה?', 'מה חסר לי במרתף?'])
  return out(`לא לגעת עדיין:\n${xs.slice(0, 6).map(line).join('\n')}\nהם ישתפרו במקרר. אם בכל זאת פותחים, דקנטר ארוך.`, { ...ctx, shown: xs.map(w => w.id), wineId: xs[0].id }, xs.map(w => w.id), ['מה כדאי לשתות השנה?', 'מה בשיאו עכשיו?'])
}

function stats(inp: Input, kind: Intent, f: Filters): Answer {
  const { cellar } = inp
  const ctx: Ctx = { intent: kind, filters: f, shown: [] }
  const wines = cellar.filter(e => fitFilters(e.w, f))
  if (!cellar.length) return out('המקרר עוד ריק. מוסיפים בקבוק בסריקת תווית או בהקלדה, ואני כבר אדע עליו הכל.', ctx, [], ['מה לקנות עד 150 ₪?', 'איך שומרים יין?'])
  const all = unique(wines.length ? wines : cellar)
  if (kind === 'count') {
    const byT = new Map<WineType, number>()
    wines.forEach(e => byT.set(e.w.type, (byT.get(e.w.type) ?? 0) + 1))
    const fr = new Set(cellar.map(e => e.fridge))
    const tray = cellar.filter(e => e.tray).length
    if (f.type) return out(`יש לך ${wines.length === 1 ? 'בקבוק אחד של' : wines.length + ' בקבוקי'} ${f.type === 'rose' ? 'רוזה' : 'יין ' + TYPE_LABEL[f.type]}${wines.length ? `: ${list(unique(wines).slice(0, 4).map(B))}${unique(wines).length > 4 ? ' ועוד' : ''}` : ''}.`, { ...ctx, shown: all.map(w => w.id) }, unique(wines).map(w => w.id), ['מה מהם לפתוח?', 'כמה שווה המרתף?'])
    return out(`במרתף ${cellar.length} בקבוקים, ${unique(cellar).length} תוויות שונות${fr.size > 1 ? `, ב־${fr.size} מקררים` : ''}: ${[...byT.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n} ${TYPE_LABEL[t]}`).join(', ')}.${tray ? `\n${tray} ממתינים במגש, בלי מקום במקרר.` : ''}`, ctx, [], ['כמה שווה המרתף?', 'מה חסר לי במרתף?', 'מה כדאי לשתות השנה?'])
  }
  if (kind === 'value') {
    const sum = wines.reduce((a, e) => a + e.w.price, 0)
    const top = [...all].sort((a, b) => b.price - a.price).slice(0, 3)
    const checked = all.filter(w => w.market).length
    return out(`השווי המשוער של המרתף: **${ils(sum)}**, בממוצע ${ils(sum / Math.max(1, wines.length))} לבקבוק.\nהיקרים ביותר: ${list(top.map(w => `${B(w)} (${ils(w.price)})`))}.${checked ? `\nהמחירים של ${checked} יינות נבדקו מול חנויות בישראל.` : ''}`, { ...ctx, shown: top.map(w => w.id) }, top.map(w => w.id), ['מה הכי ישן במרתף?', 'מה כדאי לשתות השנה?'])
  }
  if (kind === 'pricey' || kind === 'cheapest') {
    const xs = [...all].sort((a, b) => kind === 'pricey' ? b.price - a.price : a.price - b.price).slice(0, 3)
    return out(`${kind === 'pricey' ? 'הבקבוק היקר ביותר' : 'הבקבוק הזול ביותר'}: ${B(xs[0])}, ${ils(xs[0].price)}.${xs[1] ? `\nאחריו: ${list(xs.slice(1).map(w => `${B(w)} (${ils(w.price)})`))}.` : ''}`, { ...ctx, shown: xs.map(w => w.id), wineId: xs[0].id }, xs.map(w => w.id), ['מתי לפתוח אותו?', 'כמה שווה המרתף?'])
  }
  if (kind === 'oldest' || kind === 'youngest') {
    const xs = [...all].sort((a, b) => kind === 'oldest' ? a.vintage - b.vintage : b.vintage - a.vintage).slice(0, 3)
    return out(`${kind === 'oldest' ? 'הבציר הוותיק ביותר במרתף' : 'הבציר הצעיר ביותר'}: ${B(xs[0])}. ${statusLine(xs[0])}`, { ...ctx, shown: xs.map(w => w.id), wineId: xs[0].id }, xs.map(w => w.id), ['באיזו טמפרטורה להגיש?', 'עם מה הוא מתאים?'])
  }
  if (kind === 'missing') {
    const byT = new Map<WineType, number>()
    cellar.forEach(e => byT.set(e.w.type, (byT.get(e.w.type) ?? 0) + 1))
    const n = cellar.length
    const tips: { text: string; f: Filters; occ?: string }[] = []
    if (!byT.get('sparkling')) tips.push({ text: 'אין אף בקבוק מבעבע. זה הראשון שהייתי מוסיף: לחגיגות, לאפריטיף ולסושי.', f: { type: 'sparkling' } })
    if ((byT.get('white') ?? 0) + (byT.get('rose') ?? 0) < n * 0.2) tips.push({ text: 'מעט מאוד לבן ורוזה. בישראל, רוב השנה חם: כדאי כמה בקבוקים רעננים לדגים ולסלטים.', f: { type: 'white' } })
    const young = cellar.filter(e => status(e.w) === 'young').length
    if (young > n * 0.6) tips.push({ text: 'רוב המרתף עוד צעיר. כדאי להוסיף כמה בקבוקים שמוכנים לשתייה עכשיו, כדי לא לפתוח את הטובים מוקדם מדי.', f: { cheap: true } })
    if (!byT.get('dessert') && n >= 12) tips.push({ text: 'אין יין קינוח. בקבוק אחד מספיק לשנה של סופי ארוחות וגבינות.', f: { type: 'dessert' } })
    const gs = new Map<string, number>()
    cellar.forEach(e => grapesOf(e.w).slice(0, 1).forEach(g => gs.set(g.he, (gs.get(g.he) ?? 0) + 1)))
    const [topG, topN] = [...gs.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
    if (topN > n * 0.45 && n >= 6) tips.push({ text: `כמעט חצי מהמרתף הוא ${topG}. שווה לגוון: פינו נואר, סנג׳ובזה או קריניאן.`, f: { type: 'red' } })
    if (!tips.length) return out('המרתף מאוזן יפה: יש אדום ולבן, צעיר ומוכן. אם להוסיף משהו, הייתי מוסיף בקבוק מיוחד אחד לרגע גדול.', ctx, [], ['מה לקנות עד 300 ₪?', 'מה כדאי לשתות השנה?'])
    const buy = buyFor(cellar, inp.journal, inp.wine, tips[0].f, null, null, 2)
    return out(`${tips.map(x => '• ' + x.text).join('\n')}\n\nלהתחלה:\n${buyLine(buy)}`, { ...ctx, intent: 'buy', filters: tips[0].f }, [], ['ומשהו עד 100 ₪?', 'כמה שווה המרתף?'], buy)
  }
  // palate
  const p = palate(inp.journal, inp.wine)
  if (p.count < 2) return out('עוד לא מספיק טעימות ביומן כדי להכיר את החך שלך. אחרי כמה דירוגים אדע לומר מה את/ה אוהב/ת, ומה כדאי לקנות.', ctx, [], ['איך טועמים?', 'מה לפתוח הערב?'])
  const [bo, ta, ac, sw, oa] = p.ideal
  const style = bo >= 3.6 ? 'יינות מלאים' : bo <= 2.4 ? 'יינות קלילים' : 'יינות'
  const feats = [ac >= 3.6 ? 'חמיצות רעננה' : ac <= 2.4 ? 'חמיצות עדינה' : '', ta >= 3.6 ? 'טאנינים מורגשים' : ta <= 2.4 ? 'טאנינים רכים' : '', oa <= 2.4 ? 'מעט עץ' : oa >= 3.6 ? 'הרבה עץ' : '', sw >= 2.5 ? 'נגיעת מתיקות' : ''].filter(Boolean)
  const like = [style + (feats.length ? ' עם ' + list(feats) : '')]
  const rated = inp.journal.map(t2 => ({ t: t2, w: inp.wine(t2.wineId) })).filter(x => x.w).sort((a, b) => b.t.score - a.t.score)
  return out(`מתוך ${p.count} טעימות: החך שלך נוטה ל${like[0] === 'יינות' ? 'סגנון מאוזן' : like[0]}.\nהציונים הגבוהים: ${list(rated.slice(0, 2).map(x => `${B(x.w!)} (${x.t.score})`))}.${p.avoid.length ? `\nפחות אהבת: ${list(p.avoid.slice(0, 2).map(a => `${a.wine.name}${a.traits.length ? ` (${a.traits.slice(0, 2).join(', ')})` : ''}`))}.` : ''}`, ctx, [], ['מה לקנות בפעם הבאה?', 'מה לפתוח הערב?'])
}

const HELP = `אני יודע לענות על דברים כאלה:
• מה לפתוח לארוחה: ״מה מתאים לסטייק?״, ״ואם זה דג?״
• מה לשתות בקרוב ומה לשמור: ״מה כדאי לשתות השנה?״
• כל בקבוק במרתף: מתי לפתוח, באיזו טמפרטורה, עם מה
• זנים, אזורים ומונחים: ״מה ההבדל בין מרלו לקברנה?״, ״מה זה טאנינים?״
• מה לקנות, מכל המדפים של בנא משקאות ויין בעיר: ״רוזה ישראלי חצי יבש עד 100 ₪״, ״קברנה כשר מהגולן״
• המרתף שלך: ״כמה שווה המרתף?״, ״מה חסר לי?״`

/* ── the conversation ─────────────────────────────────────────────── */

export function ask(inp: Input): Answer {
  const t = norm(inp.q)
  const prev = inp.ctx
  const words = t.split(' ').filter(Boolean)
  const all = unique(inp.cellar)
  if (!t) return out(HELP, prev, [], ['מה לפתוח הערב?'])

  const f = filtersOf(t)
  const d = dishIn(t)
  const gr = grapesInQ(t)
  const rg = regionIn(t)
  const tp = topicIn(t)
  const oc = occasionIn(t)
  const named = winesNamed(t, inp.cellar)
  const info = anyOf(t, W.info)
  const reco = anyOf(t, W.reco)
  const more = anyOf(t, W.other) && words.length <= 5

  // small talk
  if (words.length <= 4 && anyOf(t, W.thanks) && !reco && !d) return out(pick(['בשמחה. לחיים!', 'תמיד. ספרו לי אחר כך איך היה, ואני ארשום ביומן.', 'לחיים! אם תרצו, אפשר לדרג אותו ביומן הטעימות.']), prev, [], ['מה עוד כדאי לשתות השנה?'])
  if (words.length <= 4 && anyOf(t, W.greet) && !reco && !d) {
    const peak = all.filter(w => status(w) === 'peak').length
    const soon = all.filter(w => ['soon', 'past'].includes(status(w))).length
    return out(`${pick(['שלום!', 'ערב טוב!', 'היי!'])} ${inp.cellar.length ? `במרתף ${inp.cellar.length} בקבוקים, ${peak} בשיאם${soon ? ` ו־${soon} שכדאי לפתוח בקרוב` : ''}.` : 'המקרר עוד ריק, אבל אפשר כבר לשאול אותי הכל.'} במה אפשר לעזור?`, prev, [], ['מה לפתוח הערב?', 'מה כדאי לשתות השנה?', 'מה מתאים לסושי?'])
  }
  if (anyOf(t, W.help) && !d && !named.length) return out(HELP, prev, [], ['מה לפתוח הערב?', 'מה זה טאנינים?'])

  // "why that one?"
  if (anyOf(t, W.why) && words.length <= 4 && !d && !gr.length && !tp && (prev.why || prev.shown.length)) {
    if (prev.why) return out(prev.why, prev, prev.wineId ? [prev.wineId] : [], ['באיזו טמפרטורה להגיש?', 'ומשהו אחר?'])
    const w = all.find(x => x.id === prev.shown[0])
    if (w) return out(`${B(w)}: ${[`גוף ${BODY[w.body]}`, w.type === 'red' ? TANNIN[w.tannin] : ACID[w.acidity]].join(', ')}. ${statusLine(w)}`, { ...prev, wineId: w.id }, [w.id], ['באיזו טמפרטורה להגיש?'])
  }

  if (anyOf(t, W.why) && words.length <= 4 && !d && !gr.length && !tp && prev.intent && ['buy', 'pair', 'pick', 'occasion'].includes(prev.intent)) {
    const dish = prev.dish ? DISHES.find(x => x.id === prev.dish) : null
    return out(`בחרתי לפי מה שביקשת: ${describe(prev.filters, dish)}.${dish ? ` ${dish.tip}.` : ''} מבין כל מה שעונה על זה, העדפתי ${prev.filters.max ? 'את מה שנותן הכי הרבה בתקציב' : 'את מה שהכי מתאים לסגנון'}${inp.journal.length >= 2 ? ' ולמה שאהבת ביומן הטעימות' : ''}.`, prev, [], ['ומשהו זול יותר?', 'ומשהו מיוחד יותר?'])
  }

  // grape against grape
  if (gr.length >= 2 && (anyOf(t, W.compare) || has(t, 'או'))) return compare(gr[0], gr[1])

  // a bottle of the cellar, by name (unless they want to buy from that winery)
  const shopping = anyOf(t, W.buy) || anyOf(t, W.gift)
  if (named.length > 1 && anyOf(t, W.where) && !shopping)
    return out(named.slice(0, 4).map(w => `${B(w)}: ${list(whereOf(inp.cellar, w.id))}`).join('\n'), { ...prev, intent: 'where', shown: named.map(w => w.id), wineId: named[0].id }, named.map(w => w.id), ['באיזו טמפרטורה להגיש?'])
  if (shopping) named.length = 0
  if (named.length === 1 && !d) return aboutWine(inp, named[0], t)
  if (named.length > 1 && !d && !reco) return out(`יש לך כמה כאלה: ${list(named.slice(0, 4).map(B))}. על איזה מהם?`, { ...prev, shown: named.map(w => w.id) }, named.map(w => w.id), named.slice(0, 3).map(w => `ספר לי על ${w.name}${named.filter(x => x.name === w.name).length > 1 ? ' ' + w.vintage : ''}`))

  // "where is it?", "what temperature?" about the bottle we were talking about
  const lastW = prev.wineId ? all.find(w => w.id === prev.wineId) : undefined
  const mine = anyOf(t, ['במרתף', 'מהמרתף', 'במקרר', 'מהמקרר', 'שלי', 'יש לי', 'מהבקבוקים', 'מהם'])
  if (lastW && words.length <= 6 && !d && !gr.length && !rg && !mine && (anyOf(t, W.where) || anyOf(t, W.temp) || anyOf(t, W.decant) || anyOf(t, W.food) || anyOf(t, W.price) || (anyOf(t, W.when) && !anyOf(t, W.soon))))
    return aboutWine(inp, lastW, t)

  // the cellar itself
  if (anyOf(t, W.where) && !named.length) return out(prev.wineId ? 'על איזה בקבוק? אפשר לכתוב את השם שלו.' : 'על איזה בקבוק? אפשר לכתוב את השם, ואגיד באיזה מקרר ומדף הוא.', prev, [], [])
  if (anyOf(t, W.palate)) return stats(inp, 'palate', f)
  if (anyOf(t, W.missing) && !d) return stats(inp, 'missing', f)
  if (anyOf(t, W.value)) return stats(inp, 'value', f)
  if (anyOf(t, W.pricey)) return stats(inp, 'pricey', f)
  if (anyOf(t, W.cheapest)) return stats(inp, 'cheapest', f)
  if (anyOf(t, W.oldest)) return stats(inp, 'oldest', f)
  if (anyOf(t, W.youngest)) return stats(inp, 'youngest', f)
  if (anyOf(t, W.count) && !d) return stats(inp, 'count', f)

  // a follow-up to the last recommendation: "and if it's fish?", "something from the Golan", "I meant a rosé"
  const asksInfo = info && (!!tp || !!rg && !reco || gr.length > 0 && !reco)
  const explicit = asksInfo || anyOf(t, W.soon) || anyOf(t, W.peak) || anyOf(t, W.count) || anyOf(t, W.value) || anyOf(t, W.palate) || anyOf(t, W.missing) || named.length > 0
  const follows = !!prev.intent && ['pair', 'pick', 'occasion', 'buy'].includes(prev.intent) && !explicit &&
    (/^(ו|אז |אם |אולי |דווקא |התכוונתי|רגע|לא |עדיף |יותר |פחות |בלי |רק |גם )/.test(t) || words.length <= 5)
  const buyWords = anyOf(t, W.buy) || (anyOf(t, W.gift) && !reco)
  if (follows) {
    const nf: Filters = { ...prev.filters, ...f }
    if (f.type) { delete nf.grape; if (!f.sweet && f.type !== prev.filters.type) delete nf.sweet }
    if (gr[0]) nf.grape = gr[0].id
    if (f.sweet) delete nf.dry
    if (f.dry) delete nf.sweet
    if (f.area || f.winery) { if (f.area) delete nf.winery; else delete nf.area }
    if (f.cheap) { const shown = prev.shown.map(id => all.find(w => w.id === id)?.price ?? 0).filter(Boolean); if (shown.length) nf.max = Math.max(60, Math.round(Math.min(...shown) * 0.8)); delete nf.special }
    if (f.special) { delete nf.cheap; if (!f.max) delete nf.max }
    const dish = d ?? (prev.dish ? DISHES.find(x => x.id === prev.dish) ?? null : null)
    const occ = oc?.id ?? prev.occasion ?? null
    const intent: Intent = buyWords ? 'buy' : mine ? 'pair' : prev.intent!
    if (intent === 'buy') return buyAnswer(inp, nf, dish, occ, { prev })
    return recommend(inp, t, nf, dish, occ, dish ? 'pair' : intent, more ? prev.shown : [])
  }

  // buying
  if (buyWords) {
    const occ = anyOf(t, W.gift) ? 'impress' : oc?.id ?? null
    const gift = anyOf(t, W.gift)
    const range = gift && !f.max && !f.cheap ? { min: f.min ?? 120, max: f.special || anyOf(t, ['מבין ביין', 'מבינים ביין', 'אספן']) ? 450 : 300 } : {}
    return buyAnswer(inp, { ...f, ...range, ...(gr[0] ? { grape: gr[0].id } : {}) }, d, occ, { gift })
  }

  // a word of the trade, asked about ("how do I store wine?", "what are tannins?")
  const topic = (): Answer => {
    const tpx = tp!
    const more2 = tpx.id === 'serve-temp' && lastW ? `\n\nול${B(lastW)}: ${serve(lastW)}.` : ''
    return out(`**${tpx.title}**\n${tpx.text}${more2}`, { ...prev, intent: 'topic' }, lastW && more2 ? [lastW.id] : [], tpx.id === 'decant' ? ['מה מהמרתף צריך דקנטר?', 'באיזו טמפרטורה להגיש?'] : tpx.id === 'storage' ? ['מה כדאי לשתות השנה?', 'מה זה חלון שתייה?'] : ['מה לפתוח הערב?', 'מה זה טאנינים?'])
  }
  if (tp && info && !d && !gr.length && !(tp.id === 'decant' && mine)) return topic()

  // drinking windows
  if (anyOf(t, W.soon) && !d && !oc) return soonList(inp, 'soon')
  if (anyOf(t, W.peak) && !d && !oc) return soonList(inp, 'peak')
  if (anyOf(t, W.wait) && !d && !reco) return soonList(inp, 'wait')

  // food
  if (d) return recommend(inp, t, { ...f, ...(gr[0] ? { grape: gr[0].id } : {}) }, d, oc?.id ?? null, 'pair', [])

  // grape and region knowledge (unless they are asking to open one)
  if (gr.length && !(reco && !info)) return aboutGrape(inp, gr[0])
  if (gr.length) return recommend(inp, t, { ...f, grape: gr[0].id }, null, oc?.id ?? null, 'pick', [])
  if (rg && (info || !reco) && !f.type && !f.sweet && !f.kosher) return aboutRegion(inp, rg)

  // which of my bottles need a decanter?
  if (tp?.id === 'decant' && mine) {
    const xs = all.filter(w => w.decant >= 30).sort((a, b) => b.decant - a.decant)
    return out(xs.length ? `צריכים דקנטר: ${list(xs.slice(0, 4).map(w => `${B(w)} (${decantText(status(w) === 'young' ? w.decant + 30 : w.decant)})`))}.${xs.some(w => status(w) === 'young') ? ' לצעירים נתתי עוד חצי שעה.' : ''}` : 'אף בקבוק במרתף לא באמת צריך דקנטר.', { ...prev, shown: xs.map(w => w.id) }, xs.map(w => w.id), ['מה לפתוח הערב?'])
  }

  // words of the trade
  if (tp && !reco && !Object.keys(f).length && !(prev.intent && words.length <= 3 && more)) return topic()

  // an occasion, or just "what should I open?"
  if (oc) return recommend(inp, t, f, null, oc.id, 'occasion', [])

  if (reco || anyOf(t, ['הערב', 'היום', 'עכשיו', 'tonight'])) return recommend(inp, t, f, null, null, 'pick', [])
  // just a description: "kosher rosé up to 80", "a sweet white from the Golan"
  if (Object.keys(f).length) return anyOf(t, ['כמה', 'יש לי', 'מה יש']) && f.type ? stats(inp, 'count', f) : recommend(inp, t, f, null, null, 'pick', [])

  return out(`לא בטוח שהבנתי. ${HELP}`, prev, [], ['מה לפתוח הערב?', 'מה כדאי לשתות השנה?', 'מה זה טאנינים?'], [], false)
}

function journalNote(inp: Input): string {
  if (inp.journal.length < 2) return ''
  const p = palate(inp.journal, inp.wine)
  return p.avoid.length ? `בחרתי לפי מה שדירגת גבוה ביומן, ובלי ${p.avoid[0].traits[0] ?? 'הסגנון שפחות אהבת'}.` : 'בחרתי לפי מה שדירגת גבוה ביומן הטעימות.'
}

/* ── the "what to open tonight" board ─────────────────────────────── */

const MEAL_DISH: Record<Pairing, string> = { beef: 'steak', lamb: 'lamb', poultry: 'poultry', fish: 'fish', seafood: 'seafood', pasta: 'pasta-red', cheese: 'cheese-hard', spicy: 'asian', veg: 'salad', dessert: 'dessert', aperitif: 'aperitif' }

/** Alex's three picks from the cellar for a meal and a mood, with his reasons. */
export function tonight(wines: Wine[], meal: Pairing | null, mood: string | null) {
  const d = meal ? DISHES.find(x => x.id === MEAL_DISH[meal]) ?? null : null
  return [...new Map(wines.map(w => [w.id, w])).values()].map(w => {
    const fd = d ? fitDish(w, d) : { s: 0, why: [] as string[] }
    const oc = mood ? occasionScore(w, mood) : { s: 0 }
    let s = fd.s + oc.s + ready(w) * (d ? 0.6 : 1)
    if (w.type === 'dessert' && !d?.sweet) s -= 45
    if (d?.casual && w.price > 200) s -= (w.price - 200) / 15
    const why = [...(d && w.pairings.includes(d.p) ? [`מתאים ל${d.label}`] : []), ...fd.why.filter(x => !x.includes('בדיוק')).slice(0, 1), ...grapesOf(w).filter(g => d?.grapes.includes(g.id)).slice(0, 1).map(g => `${g.he} ל${d!.label}`), oc.why].filter(Boolean) as string[]
    return { wine: w, score: s, why: [...new Set(why)].slice(0, 3), st: status(w) }
  }).sort((a, b) => b.score - a.score).slice(0, 3)
}
