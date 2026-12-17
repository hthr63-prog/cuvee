/*
 * Alex, the sommelier, on the device. A question in plain Hebrew (or English)
 * is read for what it asks (a pairing, a bottle, a grape, a region, a word of
 * the trade, the state of the cellar, what to buy), answered from the cellar
 * and from the knowledge in kb.ts, and remembered for the follow-up.
 */
import type { Kashrut, Pairing, Prefs, Tasting, Wine, WineType, You } from '../types'
import { mine, say3 } from '../you'
import { KASHRUT_LABEL, SIZE_SHORT, glasses, isKosher, kashrutOf, sizeOf } from '../bottle'
import { ISRAEL_VINTAGE, SERIES, TERMS, VINTAGES, type Series, type Tier } from './series'
import { STATUS, TYPE_LABEL, YEAR, ils, palate, status } from '../logic'
import { WINERIES } from '../../data/catalog'
import { MARKET } from '../../data/winesData'
import { catalogWine } from '../compose'
import { ACID, BODY, COUNTRIES, DISHES, DRY_WORDS, GRAPES, KOSHER_WORDS, REGIONS, SWEET_WORDS, TANNIN, TOPICS, TYPE_WORDS, WINERY_AREA, type Dish, type Grape, type Region, type Topic } from './kb'
import { grapesOf } from './profile'
import { anyOf, decantText, has, list, longest, norm, pick, spell, tokens } from './text'

/** One bottle in the cellar, with where it stands. */
export interface Entry { uid: string; w: Wine; fridge: string; where: string; tray: boolean }

export interface Filters {
  type?: WineType; max?: number; min?: number; /** "בסביבות 150": the price aimed at */ near?: number; cheap?: boolean; special?: boolean; country?: string; grape?: string
  /** off-dry or sweeter / dry only */
  sweet?: boolean; dry?: boolean
  /** 'kosher' is any kosher wine; 'mevushal' and 'pesach' narrow it; 'no' is not kosher */
  kosher?: Kashrut
  /** ml, or any bottle bigger / smaller than the usual 750 */
  size?: number | 'big' | 'small'
  /** style: light or full body, without or with oak, soft tannins, fresh acidity */
  light?: boolean; full?: boolean; unoaked?: boolean; oaky?: boolean; soft?: boolean; fresh?: boolean
  /** a wine region, by its Hebrew name in REGIONS ("רמת הגולן") */
  area?: string
  /** a winery, by its catalogue name */
  winery?: string
  /** which bubbles: Champagne itself, cava, prosecco, crémant, sweet moscato */
  sparkle?: Sparkle
}
type Sparkle = 'champagne' | 'cava' | 'prosecco' | 'cremant' | 'moscato'
const SPARKLE_NAME: Record<Sparkle, string> = { champagne: 'שמפניה', cava: 'קאווה', prosecco: 'פרוסקו', cremant: 'קרמן', moscato: 'מוסקטו מבעבע' }
/** Which kind of bubbles a wine is, by its name, region and country. */
function sparkleOf(w: Wine): Sparkle | null {
  if (w.type !== 'sparkling') return null
  const s = norm(`${w.name} ${w.nameEn} ${w.region} ${w.winery} ${w.wineryEn ?? ''}`)
  if (/קרמן|cremant/.test(s)) return 'cremant'
  if (/שמפ|champagne/.test(s) && (w.country === 'צרפת' || !w.country)) return 'champagne'
  if (/פרוסקו|prosecco/.test(s)) return 'prosecco'
  if (/קאווה|cava\b/.test(s) || w.country === 'ספרד') return 'cava'
  if (/מוסקט|moscato|אסטי|asti/.test(s)) return 'moscato'
  return null
}

type Intent = 'pair' | 'pick' | 'occasion' | 'buy' | 'soon' | 'wait' | 'peak' | 'wine' | 'where' | 'grape' | 'compare' | 'region' | 'topic'
  | 'count' | 'value' | 'oldest' | 'youngest' | 'pricey' | 'cheapest' | 'missing' | 'palate' | 'greet' | 'thanks' | 'help' | 'why' | 'unknown'

/** What Alex remembers between questions. */
export interface Ctx {
  intent?: Intent; dish?: string; occasion?: string; filters: Filters; shown: string[]; wineId?: string; grape?: string; why?: string
  /** the last wines suggested from the stores, for "the second one" */
  buy?: Wine[]
  /** a wine from the stores we are talking about (not in the cellar) */
  focus?: Wine
  /** guests at the event we are planning */
  guests?: number
  /** the present we are choosing: for whom, and whether they know wine */
  gift?: Gift
}
interface Gift { who?: string; expert?: boolean; novice?: boolean }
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
  /** what Alex learned about the owner's taste: the whole new profile, to save */
  learn?: Prefs
  /** offer the taste questionnaire */
  quiz?: boolean
}

export interface Input { q: string; cellar: Entry[]; journal: Tasting[]; wine: (id: string) => Wine | undefined; ctx: Ctx; prefs?: Prefs; you?: You }

/** who Alex is talking to: to say things to them in the masculine, the feminine, or the plural */
let YOU: You | undefined
const Y = (m: string, f: string, n: string) => say3(YOU, m, f, n)
const I = (m: string, f: string) => mine(YOU, m, f)

/* ── reading the question ─────────────────────────────────────────── */

const W = {
  greet: ['שלום', 'היי', 'הי', 'הלו', 'אהלן', 'בוקר טוב', 'ערב טוב', 'צהריים טובים', 'מה נשמע', 'מה קורה', 'hello', 'hi', 'hey'],
  thanks: ['תודה', 'תודה רבה', 'תודות', 'מעולה', 'אחלה', 'מושלם', 'יופי', 'סבבה', 'thanks', 'thank you', 'great'],
  help: ['מה אתה יודע', 'מה אפשר לשאול', 'עזרה', 'מה אתה יכול', 'במה אתה יכול', 'איך אתה עובד', 'help'],
  reco: ['לפתוח', 'לשתות', 'להגיש', 'תמליץ', 'תמליצי', 'המלצה', 'ממליץ', 'תציע', 'מה מתאים', 'מתאים ל', 'מה הולך עם', 'הולך עם', 'בא לי', 'משהו ל', 'משהו', 'איזה יין', 'איזה בקבוק', 'מה כדאי', 'recommend', 'what to open', 'pair', 'goes with', 'with'],
  info: ['מה זה', 'מה זו', 'מהו', 'מהי', 'ספר לי', 'תספר', 'תסביר', 'הסבר', 'מה ההבדל', 'מה אתה יודע על', 'מה הכוונה', 'איך', 'למה', 'יתרון', 'יתרונות', 'היתרון', 'חסרון', 'חסרונות', 'למה כדאי', 'what is', 'explain', 'tell me'],
  where: ['איפה', 'באיזה מדף', 'באיזה מקרר', 'איפה נמצא', 'איפה שמתי', 'where'],
  buy: ['לקנות', 'קנייה', 'לקניה', 'לקנייה', 'להזמין', 'בחנות', 'שווה לקנות', 'לרכוש', 'מה חסר', 'buy', 'shop'],
  gift: ['מתנה', 'למתנה', 'כמתנה', 'מתנות', 'להפתיע', 'להביא למארחים', 'gift', 'present'],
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
  price: ['כמה עולה', 'מחיר', 'המחיר', 'עולה', 'עולים', 'כמה שילמתי', 'price', 'cost'],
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

/** Prices said in words: "מאתיים", "מאה וחמישים", "שלוש מאות" → digits. */
const HUNDREDS: [RegExp, number][] = [[/תשע מאות/, 900], [/שמונה מאות/, 800], [/שבע מאות/, 700], [/שש מאות/, 600], [/חמש מאות/, 500], [/ארבע מאות/, 400], [/שלוש מאות/, 300], [/מאתיים/, 200], [/מאה/, 100], [/אלף/, 1000]]
const TENS: [RegExp, number][] = [[/תשעים/, 90], [/שמונים/, 80], [/שבעים/, 70], [/שישים/, 60], [/חמישים/, 50], [/ארבעים/, 40], [/שלושים/, 30], [/עשרים/, 20]]
function wordNumbers(t: string): string {
  const re = /(?:(?:ה|ב|כ)?(?:תשע מאות|שמונה מאות|שבע מאות|שש מאות|חמש מאות|ארבע מאות|שלוש מאות|מאתיים|מאה|אלף))(?: ו(?:תשעים|שמונים|שבעים|שישים|חמישים|ארבעים|שלושים|עשרים))?|(?:(?:ה|ב|כ)?(?:תשעים|שמונים|שבעים|שישים|חמישים|ארבעים|שלושים))(?= |$)/g
  return t.replace(re, m => {
    let n = 0
    const h = HUNDREDS.find(([r]) => r.test(m)); if (h) n += h[1]
    const x = TENS.find(([r]) => r.test(m)); if (x) n += x[1]
    return n ? String(n) : m
  })
}

function filtersOf(t0: string): Filters {
  const t = wordNumbers(t0).replace(/₪\s*(\d+)/g, '$1 ₪')
    // "150 שקל" is money, not "קל" (light): the currency becomes ₪ before anything reads the words
    .replace(/(^| )[הוב]?(?:שקלים|שקל|שח|ש ח|nis)(?= |$)/g, '$1₪')
    // "בסביבות ה150", "מ159": the number on its own
    .replace(/(^| )[הבכ](\d{2,6})(?= |$)/g, '$1$2')
    .replace(/(^| )מ(\d{2,6})(?= |$)/g, '$1מ $2')
  const f: Filters = {}
  for (const x of TYPE_WORDS) if (anyOf(t, x.words)) { f.type = x.type; break }
  // "ברוט", but not "ברוטב"
  if (!f.type && /(^| )[והבלמשכ]{0,3}ברוט( |$)/.test(t)) f.type = 'sparkling'
  // "שמפניה" is also what many call any bubbles: Champagne first, and the rest if there's none
  if (anyOf(t, ['קרמן', 'cremant'])) f.sparkle = 'cremant'
  else if (anyOf(t, ['שמפניה', 'שמפאן', 'champagne'])) f.sparkle = 'champagne'
  else if (anyOf(t, ['קאווה', 'cava'])) f.sparkle = 'cava'
  else if (anyOf(t, ['פרוסקו', 'prosecco'])) f.sparkle = 'prosecco'
  else if (anyOf(t, ['מוסקטו', 'אסטי', 'moscato', 'asti'])) f.sparkle = 'moscato'
  if (f.sparkle && !f.type) f.type = 'sparkling'
  if (f.sparkle && f.type !== 'sparkling') delete f.sparkle
  const between = t.match(/בין (\d{2,6}) (?:ל|לבין |ו)?(\d{2,6})/)
  // a ceiling, also said the long way round: "לא יותר יקר מ־159", "לא מעל 159", "שלא יעבור 200"
  const max = t.match(/(?:עד|מתחת ל|מתחת|פחות מ|לא יותר (?:יקר )?מ|לא יקר יותר מ|לא מעל|לא מעבר ל|שלא יעבור(?: את)?|לא יעבור(?: את)?|מקסימום|מקס|גג|תקרה של|תקציב(?: של)?|under|below|max|up to)\s*(\d{2,6})/)
  // a floor, unless it was said with "not" ("לא מעל 159" is a ceiling)
  const min = t.match(/(?<!לא )(?<!לא יותר )(?:מעל|יותר מ|יותר יקר מ|לפחות|above|over)\s*(\d{2,6})/)
  // "בסביבות 150", "באזור ה־400": a little either side
  const near = t.match(/(?:בסביבות|בסביבת|סביב|באזור|בערך|בקירוב|around|about)\s*(?:של )?(\d{2,6})/)
  const bare = t.match(/(\d{2,6})\s*(?:₪|nis)/)
  if (between) { f.min = +between[1]; f.max = +between[2] }
  else if (near && !max && !min) { f.near = +near[1]; f.min = Math.round(f.near * 0.75); f.max = Math.round(f.near * 1.15) }
  else {
    if (max) f.max = +max[1]
    if (min && !(max && max[1] === min[1])) f.min = +min[1]
    if (!max && !min && bare) f.max = +bare[1]
  }
  if (f.min && f.max && f.min > f.max) delete f.min
  if (anyOf(t, ['לא מתוק', 'בלי מתיקות', 'not sweet'])) f.dry = true
  else if (anyOf(t, SWEET_WORDS)) f.sweet = true
  else if (anyOf(t, DRY_WORDS)) f.dry = true
  if (anyOf(t, ['לא כשר', 'לא כשרים', 'לא כשרה', 'not kosher'])) f.kosher = 'no'
  else if (anyOf(t, ['מבושל', 'מבושלים', 'מבושלת', 'mevushal'])) f.kosher = 'mevushal'
  else if (anyOf(t, ['כשר לפסח', 'כשרים לפסח', 'כשרה לפסח', 'kosher for passover'])) f.kosher = 'pesach'
  else if (anyOf(t, KOSHER_WORDS) && !anyOf(t, ['לא משנה כשר'])) f.kosher = 'kosher'
  if (anyOf(t, ['דאבל מגנום', 'מגנום כפול', 'גרובואם', '3 ליטר', 'double magnum', 'jeroboam'])) f.size = 3000
  else if (anyOf(t, ['מגנום', 'מגנומים', '1 5 ליטר', 'ליטר וחצי', 'magnum'])) f.size = 1500
  else if (anyOf(t, ['בקבוק גדול', 'בקבוקים גדולים'])) f.size = 'big'
  else if (anyOf(t, ['חצי בקבוק', 'בקבוק קטן', 'בקבוקים קטנים', 'קטנים', '375 מל', '375 מ ל', '500 מל', '500 מ ל', 'half bottle'])) f.size = 'small'
  // style ("כבד" is also liver)
  const ts = t.replace(/כבד (אווז|עוף|עופות)/g, ' ')
  if (anyOf(ts, ['קליל', 'קלילה', 'קלילים', 'קל', 'קלה', 'לא כבד', 'לא כבדים', 'light'])) f.light = true
  else if (anyOf(ts, ['כבד', 'כבדה', 'כבדים', 'מלא', 'מלאה', 'גוף מלא', 'עשיר', 'עוצמתי', 'עוצמתיים', 'bold', 'full bodied'])) f.full = true
  if (anyOf(t, ['בלי עץ', 'בלי חבית', 'בלי חביות', 'ללא עץ', 'לא מעוץ', 'unoaked'])) f.unoaked = true
  else if (anyOf(t, ['מעוץ', 'הרבה עץ', 'עם עץ', 'oaky'])) f.oaky = true
  if (anyOf(t, ['רך', 'רכה', 'רכים', 'עגול', 'עגולה', 'בלי טאנינים', 'טאנינים רכים', 'soft', 'smooth'])) f.soft = true
  if (anyOf(t, ['רענן', 'רעננה', 'רעננים', 'פריך', 'פריכה', 'crisp', 'fresh'])) f.fresh = true
  const rg = REGIONS.find(r => anyOf(t, r.names))
  if (rg && !(f.sparkle === 'champagne' && rg.he === 'שמפאן')) f.area = rg.he
  const wy = wineryIn(t)
  if (wy) f.winery = wy
  // "לא יקר יותר מ־159" is a ceiling, not a request for something cheap
  if (anyOf(t, W.cheap) && !(f.max && /לא (?:יותר )?יקר/.test(t))) f.cheap = true
  if (anyOf(t, ['מיוחד', 'יוקרתי', 'יוקרה', 'מותג', 'מותג מוכר', 'שם מוכר', 'הכי טוב', 'מרשים', 'נדיר', 'special', 'premium'])) f.special = true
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
const COUNTRY_WORDS = new Set(COUNTRIES.flatMap(c => [c.he, ...c.words]).map(norm))
const AREA_WORDS = new Set(REGIONS.flatMap(r => r.names.map(norm)))
let WY: { core: string; name: string }[] | null = null
/** A winery the question names: "something from Recanati", "יקב טפרברג". */
function wineryIn(t: string): string | undefined {
  for (const [b, n] of Object.entries(BRANDS)) if (has(t, b)) return n
  WY ??= WINERIES.map(w => ({ core: coreOf(w.name), name: w.name })).filter(w => w.core.length >= 3).sort((a, b) => b.core.length - a.core.length)
  for (const w of WY) {
    if (has(t, 'יקב ' + w.core) || has(t, 'יקבי ' + w.core)) return w.name
    if (w.core.length >= 4 && !COMMON.has(w.core) && !AREA_WORDS.has(w.core) && !COUNTRY_WORDS.has(w.core) && has(t, w.core)) return w.name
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

/** How well a question names a wine: 1 a word of its name, ½ a grape; 0 with no real word. */
function nameScore(qt: Set<string>, w: Wine): number {
  const words = norm(`${w.name} ${w.nameEn} ${w.winery} ${w.wineryEn ?? ''}`).split(' ').filter(x => x.length >= 3 && !STOP.has(x) && !/^\d+$/.test(x))
  let s = 0, strong = 0
  for (const x of new Set(words)) if (qt.has(x)) { if (GRAPE_TOKENS.has(x)) s += 0.5; else { s += 1; strong++ } }
  return strong ? s : 0
}
/** Bottles of the cellar the question names, best match first. */
function winesNamed(t: string, cellar: Entry[]): Wine[] {
  const qt = tokens(t)
  const years = new Set((t.match(/\b(19|20)\d{2}\b/g) ?? []).map(Number))
  const seen = new Map<string, { w: Wine; s: number }>()
  for (const { w } of cellar) {
    if (seen.has(w.id)) continue
    const s = nameScore(qt, w)
    if (s) seen.set(w.id, { w, s: s + (years.has(w.vintage) ? 0.5 : 0) })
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
  // "a cabernet" is a red cabernet, not a rosé made from it
  if (f.grape && !f.type) { const red = GRAPES.find(g => g.id === f.grape)?.color === 'red'; if (red ? w.type !== 'red' : w.type === 'red' || w.type === 'rose') return false }
  if (f.sweet && w.sweetness < 2 && w.type !== 'dessert') return false
  if (f.dry && w.sweetness >= 3) return false
  if (f.kosher) {
    const k = kashrutOf(w)
    if (f.kosher === 'no' ? isKosher(w) : f.kosher === 'mevushal' ? k !== 'mevushal' : !isKosher(w)) return false
  }
  if (f.size) { const z = sizeOf(w); if (f.size === 'big' ? z <= 1000 : f.size === 'small' ? z >= 750 : z !== f.size) return false }
  if (f.light && w.body > (w.type === 'red' ? 3 : 2)) return false
  if (f.full && w.body < 4) return false
  if (f.unoaked && w.oak > 2) return false
  if (f.oaky && w.oak < 4) return false
  if (f.soft && (w.type === 'red' ? w.tannin > 3 : w.acidity > 4)) return false
  if (f.fresh && w.acidity < 4) return false
  if (f.area && !inArea(w, f.area)) return false
  if (f.winery && coreOf(w.winery) !== coreOf(f.winery)) return false
  if (f.sparkle && sparkleOf(w) !== f.sparkle) return false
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
const mkey = (w: Wine) => norm(w.nameEn || w.name) + '|' + sizeOf(w)
/** Every bottle on the stores' shelves (and the catalogue's), one of each. */
export function shelf(): Wine[] { return market() }
function market(): Wine[] {
  if (shop) return shop
  const v = (t: WineType) => YEAR - (t === 'red' ? 3 : t === 'dessert' ? 5 : t === 'sparkling' ? 4 : 1)
  const cat = WINERIES.flatMap(wy => wy.wines.filter(x => x.price).map(x => catalogWine(wy, x, v(x.type))))
  const seen = new Set<string>()
  shop = [...MARKET, ...cat].filter(w => { const k = mkey(w); if (seen.has(k)) return false; seen.add(k); return true })
  return shop
}

function buyFor(cellar: Entry[], journal: Tasting[], wine: Input['wine'], f0: Filters, d: Dish | null, occasion: string | null, n = 3, skip: string[] = []): Wine[] {
  // someone who keeps kosher gets kosher wines, unless they asked otherwise
  const f: Filters = PREFS.kosher && PREFS.kosher !== 'no' && !f0.kosher ? { ...f0, kosher: PREFS.kosher } : f0
  const owned = new Set([...unique(cellar).map(mkey), ...skip])
  const prof = journal.length >= 2 ? palate(journal, wine) : null
  const max = f.max ?? (f.cheap ? 120 : undefined)
  // the usual 750 unless a size was asked for
  return market().filter(w => !owned.has(mkey(w)) && (f.size || sizeOf(w) === 750) && fitFilters(w, { ...f, max })).map(w => {
    let s = 0
    if (d) s += fitDish(w, d).s
    if (occasion) s += occasionScore(w, occasion).s
    if (prof) s -= Math.sqrt([w.body, w.tannin, w.acidity, w.sweetness, w.oak].reduce((a, v, i) => a + (v - prof.ideal[i]) ** 2, 0)) * 6
    if (f.near) s -= Math.abs(Math.log(w.price / f.near)) * 60 // as near as it gets to the price asked
    else if (max) s += (w.price / max) * 10 // within the budget, more is usually better
    // no budget given: a sensible bottle, not the cheapest or a collector's piece
    else if (!f.special && !f.min && w.price) s -= Math.abs(Math.log(w.price / (f.sparkle === 'champagne' ? 300 : PREFS.budget ? PREFS.budget * 0.75 : f.type === 'sparkling' ? 130 : 150))) * 9
    if (f.special) s += Math.min(25, w.price / 40)
    if (f.sweet) s += w.sweetness * 4
    // off-dry only when asked for
    else if (w.sweetness >= 2 && w.type !== 'dessert' && f.type !== 'dessert') s -= 25
    // "a cabernet" is a cabernet first, not a blend with a little of it
    if (f.grape) { const gs = grapesOf(w); s += gs[0]?.id === f.grape ? (gs.length === 1 ? 18 : 10) : 0 }
    if (w.country === 'ישראל') s += 3
    if (w.market && !w.market.estimate) s += 2 // on a shelf right now
    s += prefScore(w, f)
    if (!f.max && !f.special && !f.cheap && PREFS.budget && w.price > PREFS.budget * 1.3) s -= 15
    return { w, s }
  }).sort((a, b) => b.s - a.s).reduce<Wine[]>((acc, x) => {
    // three different wineries, unless one was asked for
    if (acc.length < n && (f.winery || !acc.some(y => coreOf(y.winery) === coreOf(x.w.winery)))) acc.push(x.w)
    return acc
  }, [])
}
const sizeTag = (w: Wine) => SIZE_SHORT[sizeOf(w)] ? ` (${SIZE_SHORT[sizeOf(w)]})` : ''
const buyLine = (ws: Wine[]) => ws.map(w => `• ${w.winery && !w.name.includes(w.winery.replace(/^יקבי? /, '')) && !(/[א-ת]/.test(w.name) && !/[א-ת]/.test(w.winery)) ? w.winery + ', ' : ''}${w.name}${sizeTag(w)} · ${ils(w.price)}${w.market && !w.market.estimate ? ` ב${w.market.store}` : ''}`).join('\n')

const TYPE_NOUN: Record<WineType, string> = { red: 'יין אדום', white: 'יין לבן', rose: 'רוזה', sparkling: 'מבעבע', dessert: 'יין קינוח' }
const ADJ: Record<string, [string, string]> = { 'ישראל': ['ישראלי', 'ישראלי'], 'צרפת': ['צרפתי', 'צרפתי'], 'איטליה': ['איטלקי', 'איטלקי'], 'ספרד': ['ספרדי', 'ספרדי'], 'פורטוגל': ['פורטוגלי', 'פורטוגלי'], 'גרמניה': ['גרמני', 'גרמני'] }
/** "רוזה ישראלי, חצי יבש או מתוק, מרמת הגולן, עד ₪120, לדג" */
function describe(f: Filters, d?: Dish | null): string {
  const noun = f.sparkle ? SPARKLE_NAME[f.sparkle] : f.type ? TYPE_NOUN[f.type] : f.grape ? GRAPES.find(g => g.id === f.grape)!.he : 'יין'
  const style = [f.light ? 'קליל' : f.full ? 'מלא' : '', f.soft ? 'רך' : '', f.fresh ? 'רענן' : '', f.unoaked ? 'בלי עץ' : f.oaky ? 'עם עץ' : ''].filter(Boolean).join(' ')
  const head = [noun, style, f.country && !f.area ? ADJ[f.country]?.[0] ?? `מ${f.country}` : '', f.kosher ? KASHRUT_LABEL[f.kosher] : '', f.dry ? 'יבש' : '',
    f.winery ? `של ${f.winery.replace(/^(יקבי|יקב) /, '')}` : ''].filter(Boolean).join(' ')
  const sz = !f.size ? '' : f.size === 'big' ? 'בבקבוק גדול' : f.size === 'small' ? 'בבקבוק קטן' : f.size === 1500 ? 'במגנום' : f.size === 3000 ? 'בדאבל מגנום' : `בבקבוק ${f.size} מ״ל`
  const parts = [[head, sz].filter(Boolean).join(' ')]
  if (f.grape && f.type) parts.push(`מ${GRAPES.find(g => g.id === f.grape)!.he}`)
  if (f.sweet) parts.push(f.type === 'dessert' ? 'מתוק' : 'חצי יבש או מתוק')
  if (f.area) parts.push(`מ${f.area}`)
  const price = f.near ? `בסביבות ${ils(f.near)}` : f.min && f.max ? `בין ${ils(f.min)} ל־${ils(f.max)}` : f.max ? `עד ${ils(f.max)}` : f.min ? `מעל ${ils(f.min)}` : ''
  return parts.join(', ') + (price ? ' ' + price : '') + (d ? `, ל${d.label}` : '')
}
const DROP_LABEL: Partial<Record<keyof Filters, string>> = { sparkle: 'סוג הבועות המדויק', sweet: 'המתיקות', dry: 'היובש', light: 'הקלילות', full: 'הגוף המלא', unoaked: 'בלי העץ', oaky: 'העץ', soft: 'הרכות', fresh: 'הרעננות', area: 'האזור', winery: 'היקב', grape: 'הזן', size: 'גודל הבקבוק', kosher: 'הכשרות', country: 'המדינה', min: 'המחיר המינימלי', max: 'התקציב' }
const DROP_ORDER = Object.keys(DROP_LABEL) as (keyof Filters)[]

/** What to buy: everything asked for, or the nearest thing and the conditions that had to give. */
function relaxed(inp: Input, f: Filters, d: Dish | null, occ: string | null, skip: string[] = []) {
  let ff: Filters = { ...f }
  const dropped: string[] = []
  let buy = buyFor(inp.cellar, inp.journal, inp.wine, ff, d, occ, 3, skip)
  for (const k of DROP_ORDER) {
    if (buy.length) break
    if (ff[k] === undefined) continue
    dropped.push(DROP_LABEL[k]!)
    ff = { ...ff }; delete ff[k]
    buy = buyFor(inp.cellar, inp.journal, inp.wine, ff, d, occ, 3, skip)
  }
  return { buy, dropped }
}

const SPARKLE_NOTE: Record<Sparkle | 'any', string> = {
  champagne: 'שמפניה אמיתית מגיעה רק מחבל שמפאן בצרפת. ״NV״ על התווית הוא הסגנון הקבוע של הבית, ומוכן לשתייה; שמפניית בציר נעשית רק בשנים טובות ומתיישנת יפה. ברוט הוא היבש והנפוץ, דמי סק חצי מתוק.\nאותה שיטה בפחות מחצי מחיר: קאווה, קרמן או מבעבע ישראלי כמו ירדן בלאן דה בלאן.',
  cava: 'קאווה היא המבעבע של ספרד, בעיקר מפנדס שבקטלוניה, ונעשית באותה שיטה כמו שמפניה (תסיסה שנייה בבקבוק) בשליש מהמחיר. יבשה, לימונית, ומצוינת לטאפאס ולמטוגנים.',
  prosecco: 'פרוסקו מגיע מצפון־מזרח איטליה, מענבי גלרה, ותוסס בפעם השנייה במיכל: פירותי, קליל ונגיש. מושלם לאפריטיף, לבראנץ׳ ולשפריץ. ״Extra Dry״ על פרוסקו מתוק מעט יותר מברוט.',
  cremant: 'קרמן הוא מבעבע צרפתי מחוץ לשמפאן (אלזס, בורגונדי, לואר), באותה שיטה בדיוק ובשליש מהמחיר. אחת התמורות הטובות בעולם הבועות.',
  moscato: 'מוסקטו ד׳אסטי הוא מבעבע עדין, מתוק וארומטי, עם מעט אלכוהול (5–6%). מצוין לקינוח פירות ולמי שלא אוהב יין יבש.',
  any: 'לחגיגה ולארוחה: ברוט בשיטה המסורתית (שמפניה, קאווה, קרמן או מבעבע ישראלי). לאפריטיף קליל: פרוסקו. לקינוח: מוסקטו ד׳אסטי. מגישים ב־6–8°.',
}

/* ── presents ─────────────────────────────────────────────────────── */

const WHO = 'אבא|אמא|הורים|חותן|חותני|חמי|חמות|חמותי|חמתי|בוס|מנהל|מנהלת|חבר|חברה|דוד|דודה|סבא|סבתא|אח|אחות|גיס|גיסה|מורה|מורים|שכן|שכנים|שכנה|מארח|מארחים|מארחת|קולגה|קולגות|לקוח|לקוחה|לקוחות|שותף|שותפה|רופא|רופאה|זוג'
/** "לקנות לאבא של בת הזוג, הוא מבין": a present, for whom, and how much they know. */
function giftOf(t: string, shopping: boolean): Gift | null {
  const m = shopping || anyOf(t, ['להביא', 'מביא', 'מביאה', 'מביאים']) ? t.match(new RegExp(`(?:^| )ל(?:ה)?(${WHO})((?: של (?:ה)?[^ ]+(?: (?!שלי|שלנו|הוא|היא)[^ ]+)?)?)(?= |$)`)) : null
  const expert = anyOf(t, ['הוא מבין', 'היא מבינה', 'הם מבינים', 'מבין ביין', 'מבינה ביין', 'מבינים ביין', 'מבין בזה', 'מבינה בזה', 'מבין גדול', 'אספן', 'אספנית', 'חובב יין', 'חובבת יין', 'חובבי יין', 'אוהב יין טוב', 'אוהבת יין טוב', 'יודע יין', 'שותה הרבה יין', 'מבין עניין'])
  const novice = anyOf(t, ['לא מבין', 'לא מבינה', 'לא מבינים', 'לא שותה הרבה', 'לא כל כך שותה', 'לא מכיר', 'לא מכירה', 'מתחיל', 'מתחילה'])
  if (!m && !anyOf(t, W.gift) && !expert && !novice) return null
  const g: Gift = {}
  if (m) g.who = (m[1] + (m[2] ?? '')).replace(/ (שלי|שלנו)$/, '').replace(/^ה/, '').replace(/ה(בת|בן) זוג/, '$1 הזוג')
  if (novice) g.novice = true
  else if (expert) g.expert = true
  return g
}

/** he, she or they, by who the present is for: [masculine, feminine, plural] */
function gender(who?: string): (m: string, f: string, p: string) => string {
  const w = (who ?? '').split(' ')[0]
  const g = /^(הורים|מארחים|שכנים|לקוחות|קולגות|מורים|זוג)$/.test(w) ? 2 : /^(אמא|חמות|חמותי|חמתי|סבתא|דודה|אחות|גיסה|שכנה|מארחת|חברה|מנהלת|לקוחה|שותפה|רופאה)$/.test(w) ? 1 : 0
  return (m, f, p) => [m, f, p][g]
}
const ILAWS = /חותן|חותני|חמי|חמות|חמותי|חמתי|של (?:ה)?(?:בת|בן) (?:ה)?זוג|של (?:ה)?חבר(?:ה)?|של אשתי|של בעלי/
/** A present: the bottles, and why these, for this person. */
function giftAnswer(inp: Input, f0: Filters, g: Gift, d: Dish | null, prev?: Ctx): Answer {
  const f: Filters = { ...f0 }
  if (!f.max && !f.cheap && !f.min) { if (g.expert) { f.min = 200; f.max = 480 } else if (g.novice) { f.min = 90; f.max = 220 } else { f.min = 130; f.max = 320 } }
  // a present up to ₪439 is a bottle near ₪439, not a ₪65 one
  else if (f.max && !f.min && !f.cheap) f.min = Math.round(f.max * (g.expert || f.special ? 0.6 : 0.45))
  const anyType = !f.type && !f.grape
  const main = relaxed(inp, anyType ? { ...f, type: 'red' } : f, d, 'impress', prev?.buy?.map(mkey))
  const caps = new Map<string, number>()
  // for someone who knows wine, not three bottles from the same country
  const pool = g.expert ? buyFor(inp.cellar, inp.journal, inp.wine, anyType ? { ...f, type: 'red' } : f, d, 'impress', 8, prev?.buy?.map(mkey)) : main.buy
  let picks = (pool.length ? pool : main.buy).filter(w => { const n = caps.get(w.country) ?? 0; if (n >= 2) return false; caps.set(w.country, n + 1); return true }).slice(0, anyType ? 2 : 3)
  if (picks.length < 2) picks = main.buy.slice(0, 3)
  const bubbles = anyType ? buyFor(inp.cellar, inp.journal, inp.wine, { ...f, type: 'sparkling', ...(g.expert ? { sparkle: 'champagne' as const } : {}) }, null, 'celebrate', 1)[0] : undefined
  const buy = [...picks, ...(bubbles ? [bubbles] : [])]
  const who = g.who ? `ל${g.who}` : ''
  const G = gender(g.who)
  const range = f.min && f.max ? `${ils(f.min)}–${ils(f.max)}` : f.max ? `עד ${ils(f.max)}` : ''
  const ctx: Ctx = { intent: 'buy', filters: f0, dish: d?.id, occasion: 'impress', shown: [], buy, gift: g, focus: undefined }
  if (!buy.length) return out(`לא מצאתי במדפים מתנה שמתאימה בדיוק. אפשר לנסות טווח מחירים אחר?`, ctx, [], ['עד ₪200', 'משהו מיוחד יותר'])
  const again = !!prev?.gift
  const desc = describe(f0, d)
  // the second time round, no speech: what changed, and the bottles
  const intro = again
    ? `${pick(['הבנתי.', 'מעולה, זה עוזר.', 'סגור.'])} אז ${[Object.keys(f0).length ? desc : '', range && !f0.max ? `בטווח ${range}` : '', g.expert ? 'ועדיין ברמה של מי שמבין' : g.novice ? 'ועדיין נגיש' : ''].filter(Boolean).join(', ')}:`
    : g.expert
    ? `מתנה ${who || 'למי'} ש${G('מבין', 'מבינה', 'מבינים')} ביין: הייתי מוותר על הבקבוק שכולם מכירים מהסופר, והולך על יין עם סיפור, מיקב רציני, מסדרה עליונה או מאזור קלאסי.${range ? ` בטווח של ${range} זה נראה מכובד, בלי להגזים.` : ''}`
    : g.novice
      ? `מתנה ${who || 'למי'} שפחות ${G('שותה', 'שותה', 'שותים')} יין: עדיף משהו עגול ונגיש, לא טאני ולא חמוץ מדי, שאפשר לפתוח כבר הערב.${range ? ` ${range} זה טווח מצוין.` : ''}`
      : `מתנה${who ? ' ' + who : ''}: בקבוק טוב${range ? ` בטווח ${range}` : ''} תמיד עובד.`
  const lineup = again ? '' : `${Object.keys(f0).length ? `לפי מה שביקשת, ${desc}. ` : ''}${anyType && bubbles ? 'שני אדומים, ואחד חגיגי עם בועות:' : 'מהמדפים:'}\n`
  const inlaws = !again && g.who && ILAWS.test(g.who) && !f.kosher ? '\n\nכדאי לברר בעדינות אם שומרים כשרות. אם לא בטוחים, יין כשר הוא בחירה שמתאימה לכולם.' : ''
  const tip = again ? (anyType && bubbles ? '\n\nאחד מהם מבעבע, למקרה שרוצים משהו חגיגי.' : '')
    : g.expert
    ? `\n\nטיפ: למי שמבין, הסיפור שווה חצי מתנה. פתק קצר כמו ״בציר טוב, כדאי לפתוח בעוד שנתיים״ עושה את כל ההבדל. ואם ${Y('תספר', 'תספרי', 'תספרו')} לי מה ${G('הוא שותה', 'היא שותה', 'הם שותים')} בדרך כלל, אכוון בדיוק.`
    : g.novice ? '\n\nטיפ: לא לקנות יין ליישון. בקבוק שמוכן עכשיו, עם תווית יפה, ייפתח באותו ערב וייזכר.'
    : `\n\nאם ${Y('תספר', 'תספרי', 'תספרו')} לי קצת (${G('מבין', 'מבינה', 'מבינים')} ביין? ${G('שומר', 'שומרת', 'שומרים')} כשרות? ${G('אוהב', 'אוהבת', 'אוהבים')} אדום או לבן?), אכוון בדיוק.`
  const dropNote = main.dropped.length ? `\n\nלא מצאתי בדיוק את מה שביקשת, אז ויתרתי על ${list(main.dropped)}.` : ''
  const pr = G('הוא', 'היא', 'הם')
  const follow = [!f.kosher ? `${pr} ${G('שומר', 'שומרת', 'שומרים')} כשרות` : 'ומשהו לא כשר?', g.expert ? `${pr} ${G('אוהב', 'אוהבת', 'אוהבים')} יין צרפתי` : g.novice ? 'משהו מבעבע במקום' : `${pr} ${G('מבין', 'מבינה', 'מבינים')} ביין`, !f0.max ? 'עד ₪200' : 'משהו מיוחד יותר']
  return out(`${intro}\n\n${lineup}${buyLine(buy)}${dropNote}${inlaws}${tip}`, ctx, [], follow, buy)
}

/** What to buy, from the stores' shelves: everything asked for, or the nearest thing and what had to give. */
function buyAnswer(inp: Input, f: Filters, d: Dish | null, occ: string | null, opts: { gift?: boolean; intro?: string; prev?: Ctx; skip?: string[] } = {}): Answer {
  const { buy, dropped } = relaxed(inp, f, d, occ, opts.skip)
  const ctx: Ctx = { intent: 'buy', filters: f, dish: d?.id, occasion: occ ?? undefined, shown: [], buy, focus: buy.length === 1 ? buy[0] : undefined, guests: opts.prev?.guests }
  const what = describe(f, d)
  if (!buy.length) return out(`לא מצאתי ${what}, גם אחרי שהרחבתי את החיפוש. אפשר לנסות בלי אחד התנאים.`, ctx, [], ['מה לקנות עד 150 ₪?'])
  const ack = opts.prev && /^(התכוונתי|לא, |לא |רגע)/.test(norm(inp.q)) ? 'הבנתי. ' : ''
  const bare = !Object.keys(f).length && !d && !occ
  const head = ack + (opts.intro ?? (dropped.length
    ? `אין במדפים ${what}. הכי קרוב, בלי ${list(dropped)}:`
    : bare && prefsLine(PREFS) ? `לפי הטעם שלך (${prefsLine(PREFS)}), זה מה שהייתי קונה עכשיו:`
    : bare ? `בלי עוד פרטים, הנה שלושה בקבוקים טובים שקל לאהוב, מהמדפים. ${Y('ספר', 'ספרי', 'ספרו')} לי למה הוא מיועד (ארוחה, מתנה, ערב עם חברים) ואכוון בדיוק:`
    : f.type === 'sparkling' ? `${what}? ${pick(['הנה מה שהייתי לוקח מהמדפים', 'מהמדפים, הייתי הולך על אלה', 'יש כמה טובים במדפים'])}:`
    : `${opts.gift ? 'למתנה' : pick(['לקנייה', 'מהמדפים', 'הייתי קונה'])}: ${what}.`))
  const tip = !d ? '' : !f.type || f.type === d.types[0] ? `\n\n${d.tip}.`
    : d.types.includes(f.type) ? `\n\n${TYPE_NOUN[f.type]} ${f.type === 'sparkling' ? 'יבש' : 'יבש ורענן'} מסתדר יפה עם ${d.label}${f.sweet && d.p !== 'dessert' && !(d.spice ?? 0) ? ', ועדיף בלי מתיקות' : ''}.` : ''
  // the journal note once per conversation, and only where oak and tannin mean something
  const why = opts.prev?.intent === 'buy' || (f.type && !['red', 'white'].includes(f.type)) || (bare && prefsLine(PREFS)) ? '' : journalNote(inp)
  const follow = bare ? ['למתנה', 'לארוחה עם בשר', 'משהו עד 100 ₪'] : f.type === 'sparkling' ? [
    !f.max ? 'ומשהו עד 150 ₪?' : 'ומשהו מיוחד יותר?',
    f.sparkle === 'champagne' ? 'ומה עם קאווה?' : 'ושמפניה אמיתית?',
    !f.kosher ? 'ורק כשר?' : 'מה ההבדל בין ברוט לאקסטרה דריי?',
  ] : [
    !f.max ? 'ומשהו עד 100 ₪?' : 'ומשהו מיוחד יותר?',
    !f.kosher ? 'ורק כשר?' : !f.type || f.type === 'red' ? 'ומשהו לבן?' : 'ומשהו אדום?',
    !d ? 'ואם זה לדג?' : 'מה יש לי במקרר שמתאים?',
  ]
  const note = f.kosher === 'pesach' && !dropped.includes('הכשרות') ? '\n\nרוב היינות הכשרים בישראל כשרים גם לפסח, אבל כדאי לוודא שכתוב ״כשר לפסח״ על התווית.'
    : typeof f.size === 'number' && f.size > 750 && !dropped.includes('גודל הבקבוק') ? `\n\n${f.size === 1500 ? 'מגנום' : 'דאבל מגנום'} = ${f.size / 750} בקבוקים, כ־${glasses(f.size)} כוסות. היין מתיישן בו לאט יותר, וזה מושלם לשולחן גדול.`
    : f.size === 'small' && !dropped.includes('גודל הבקבוק') ? '\n\nבקבוק קטן מתיישן מהר יותר, אז עדיף לשתות אותו בשנה-שנתיים הקרובות.'
    : f.type === 'sparkling' && !d ? '\n\n' + SPARKLE_NOTE[dropped.length ? 'any' : f.sparkle ?? 'any'] : ''
  return out(`${head}\n${buyLine(buy)}${tip}${note}${why ? '\n\n' + why : ''}`, ctx, [], follow, buy)
}


/* ── the wineries' ladders, label words, vintages ─────────────────── */

// tier names that also mean something else: only with the winery named
const GENERIC_TIER = new Set(['רזרב', 'reserve', 'ספשל רזרב', 'special reserve', 'כרם בודד', 'single vineyard', 'לימיטד אדישן', 'limited edition', 'מהדורה מוגבלת', 'בלאן דה בלאן', 'blanc de blancs', 'הרי יהודה', 'judean hills', 'גראנד וין', 'grand vin', 'הסדרה', 'יתיר', 'yatir'].map(norm))
const tierHit = (t: string, x: Tier) => longest(t, x.names)
/** The wineries' ladders a question touches, with the tiers it names (most specific first). */
function seriesIn(t: string): { s: Series; tiers: Tier[]; words: Map<Tier, string> }[] {
  const outS: { s: Series; tiers: Tier[]; words: Map<Tier, string> }[] = []
  for (const sr of SERIES) {
    const named = anyOf(t, sr.words)
    const hits = sr.tiers.map(x => ({ x, w: tierHit(t, x) })).filter(h => h.w && (named || (norm(h.w).length >= 6 && !GENERIC_TIER.has(norm(h.w)))))
    if (!named && !hits.length) continue
    // "ירדן אלוני הבשן" is the single vineyard, not also plain "ירדן" (unless both are asked about)
    const both = anyOf(t, ['בין', 'לעומת', 'מול', 'או', 'vs', 'versus'])
    const brand = (x: Tier) => sr.words.map(norm).includes(norm(x.he))
    let tiers = hits.sort((a, b) => b.w.length - a.w.length).map(h => h.x)
    // the brand alone ("ספר לי על ירדן") is the whole ladder; with a tier, the tier
    if (!both) tiers = tiers.every(brand) ? [] : tiers.filter(x => !brand(x))
    outS.push({ s: sr, tiers: [...new Set(tiers)], words: new Map(hits.map(h => [h.x, h.w])) })
  }
  return outS
}
const ladder = (sr: Series) => [...sr.tiers].filter(x => !/הייטס|בלאן דה|c בלאן|וייט/.test(x.he)).sort((a, b) => a.rank - b.rank).map(x => x.he).join(' ← ')
/** A shelf wine of that tier, for a price. */
function shelfOf(sr: Series, x: Tier, word = ''): Wine | undefined {
  const core = coreOf(sr.winery)
  const best = (n: string) => { let b: Tier | null = null, l = 0; for (const y of sr.tiers) { const h = longest(n, y.names); if (h.length > l) { l = h.length; b = y } } return b }
  const xs = market().filter(w => coreOf(w.winery) === core && sizeOf(w) === 750 && best(norm(w.name + ' ' + w.nameEn)) === x)
  // the word asked for first, then a red (the ladders are about reds), then the cheapest
  const rank = (w: Wine) => (word && has(norm(w.name + ' ' + w.nameEn), word) ? 0 : 2) + (w.type === 'red' ? 0 : 1)
  return [...xs].sort((a, b) => rank(a) - rank(b) || a.price - b.price)[0]
}
function seriesAnswer(hits: ReturnType<typeof seriesIn>, prev: Ctx): Answer {
  const ctx: Ctx = { ...prev, intent: 'topic' }
  // "אלוני הבשן" stays "אלוני הבשן", not only "ירדן כרם בודד"
  const all = hits.flatMap(h => h.tiers.map(x0 => {
    const w = h.words.get(x0) ?? ''
    const said = w && !norm(w).includes(norm(x0.he)) && !norm(x0.he).includes(norm(w)) ? w.replace(/^./, c => c.toUpperCase()) : ''
    // across wineries, the winery's name goes with the tier ("פלם נובל")
    const core = h.s.winery.replace(/^(יקבי|יקב|דומיין דו) /, '')
    const he = said ? `${said} (${x0.he})` : hits.length > 1 && !norm(x0.he).includes(norm(core)) && !(w && norm(w).includes(norm(core))) ? `${core} ${x0.he}` : w && norm(w).includes(norm(x0.he)) && hits.length > 1 ? w : x0.he
    return { s: h.s, x: { ...x0, he }, word: said || (w !== x0.he ? w : ''), base: x0 }
  }))
  if (all.length >= 2) {
    const [a, b] = all.slice(0, 2).sort((p, q) => p.x.rank - q.x.rank)
    const same = a.s === b.s
    const lines = [
      `**${a.x.he}** מול **${b.x.he}**${same ? `: אותו יקב (${a.s.winery}), מדרגות שונות לגמרי.` : '.'}`,
      `• ${a.x.he}${same ? '' : ` (${a.s.winery})`}: ${a.x.about}`,
      `• ${b.x.he}${same ? '' : ` (${b.s.winery})`}: ${b.x.about}`,
      a.x.rank === b.x.rank ? 'שניהם באותה מדרגה, וההבדל הוא בעיקר בסגנון.'
        : `${b.x.he} במדרגה גבוהה יותר: יותר ריכוז, יותר שנים במרתף ומחיר גבוה יותר. ${a.x.he} נפתח מוקדם יותר, וטוב לשתייה עכשיו.`,
      same ? `המדרגות של ${a.s.winery}: ${ladder(a.s)}.` : '',
    ]
    const buy = [shelfOf(a.s, a.base, a.word), shelfOf(b.s, b.base, b.word)].filter(Boolean) as Wine[]
    return out(lines.filter(Boolean).join('\n'), { ...ctx, buy, focus: undefined }, [], [`מה לקנות מ${b.s.winery.replace(/^(יקבי|יקב) /, '')}?`, 'מה זה כרם בודד?', 'מה זה יין שני?'], buy)
  }
  const h = hits[0]
  if (all.length === 1) {
    const { x, base, word } = all[0]
    const w = shelfOf(h.s, base, word)
    const higher = h.s.tiers.filter(y => y.rank > x.rank && !/הייטס|בלאן/.test(y.he)).sort((a, b) => a.rank - b.rank)[0]
    return out(`**${x.he}** (${h.s.winery}): ${x.about}${w ? ` על המדף: ${w.name} ב־${ils(w.price)}.` : ''}\nהמדרגות של היקב: ${ladder(h.s)}.`, { ...ctx, buy: w ? [w] : [], focus: w },
      [], [higher ? `מה ההבדל בין ${x.he} ל${higher.he}?` : `מה לקנות מ${h.s.winery.replace(/^(יקבי|יקב) /, '')}?`, 'מה זה כרם בודד?', w ? 'מתי לשתות אותו?' : 'מה לפתוח הערב?'], w ? [w] : [])
  }
  const tiers = [...h.s.tiers].sort((a, b) => a.rank - b.rank)
  const main = tiers.filter(x => !/הייטס|בלאן/.test(x.he))
  return out(`**${h.s.winery}**. ${h.s.intro}\n${tiers.map(x => `• ${x.he}: ${x.about}`).join('\n')}`, ctx, [],
    [main.length >= 2 ? `מה ההבדל בין ${main[main.length - 2].he} ל${main[main.length - 1].he}?` : `מה לקנות מ${h.s.winery.replace(/^(יקבי|יקב) /, '')}?`, `מה לקנות מ${h.s.winery.replace(/^(יקבי|יקב) /, '')}?`, 'מה זה יין שני?'])
}
const termIn = (t: string) => { let best: typeof TERMS[number] | null = null, n = 0; for (const x of TERMS) { const w = longest(t, x.names); if (w.length > n) { n = w.length; best = x } } return best }

/** "Was 2016 a good year in Bordeaux?" — only the vintages everyone agrees on. */
function vintageAnswer(t: string, prev: Ctx, wine?: Wine): Answer | null {
  const year = +(t.match(/\b(19[5-9]\d|20[0-4]\d)\b/)?.[1] ?? 0) || (wine?.vintage ?? 0)
  const v = VINTAGES.find(x => anyOf(t, x.words)) ?? (wine ? VINTAGES.find(x => anyOf(norm(`${wine.region} ${wine.name} ${wine.nameEn}`), x.words)) : undefined)
  const israel = !v && (anyOf(t, ['ישראל', 'ישראלי', 'בארץ', 'israel']) || wine?.country === 'ישראל')
  const ctx: Ctx = { ...prev, intent: 'topic' }
  const used = wine && !VINTAGES.some(x => anyOf(t, x.words)) && !anyOf(t, ['ישראל', 'ישראלי', 'בארץ', 'israel']) ? wine : undefined
  const ids = used && !used.custom ? [used.id] : used ? [used.id] : []
  if (israel) return out(`${year ? `בציר ${year} בישראל: ` : ''}${ISRAEL_VINTAGE}${used ? `\n\nול${B(used)}: ${statusLine(used)}` : ''}`, ctx, ids, ['מה זה חלון שתייה?', 'מה כדאי לשתות השנה?'])
  if (!v) return null
  const recent = v.great.slice(-6).join(', ')
  if (!year) return out(`הבצירים הגדולים ב${v.region} בעשורים האחרונים: ${recent}. ${v.note}\nבשנה בינונית, יצרן טוב עדיין עושה יין טוב, ולרוב הוא נפתח מוקדם יותר.`, ctx, [], [`מה לקנות מ${v.region}?`, 'מה זה גראן קרו?'])
  const great = v.great.includes(year)
  return out(great
    ? `כן. ${year} נחשב לבציר מצוין ב${v.region}. ${v.note} יינות מהשנה הזו בונים לאט ומחזיקים שנים, אז לא למהר לפתוח את הטובים.`
    : `${year} לא נמנה עם הבצירים הגדולים ב${v.region} (הגדולים האחרונים: ${recent}). זה לא אומר שהוא חלש: אצל יצרן טוב גם שנה כזו נותנת יין טוב, ולרוב הוא מוכן לשתייה מוקדם יותר.`, ctx, ids, [`אילו בצירים טובים ב${v.region}?`, 'מה כדאי לשתות השנה?'])
}

/** How much wine for the guests, and in which bottles. */
function partyAnswer(inp: Input, n: number, f: Filters, d: Dish | null, prev: Ctx, long: boolean): Answer {
  const bottles = Math.max(1, Math.ceil(long ? n * 0.8 : n / 2))
  const mags = Math.ceil(bottles / 2)
  const sp = Math.max(1, Math.ceil(n / 7))
  const red = Math.round(bottles * (f.type === 'red' ? 1 : 0.55)), white = bottles - red
  const split = f.type ? '' : `\nחלוקה: כ־${red} אדום ו־${white} לבן או רוזה, ועוד ${sp} מבעבע להרמת כוסית.`
  const big = buyFor(inp.cellar, inp.journal, inp.wine, { ...f, size: 1500 }, d, 'friends', 3)
  const what = Object.keys(f).length ? ` (${describe(f, d)})` : ''
  const text = `ל־${n} אורחים ${long ? 'במסיבה ארוכה' : 'בארוחה'}${what}: בערך **${bottles} בקבוקים** (${bottles * 5}–${bottles * 6} כוסות), או ${mags} מגנומים.${split}\nמגנום מתאים במיוחד לשולחן גדול: הוא חגיגי, וכל מגנום מחליף שני בקבוקים.${big.length ? `\n\nמגנומים מהמדפים${what}:\n${buyLine(big)}` : `\n\nלא מצאתי במדפים מגנום${what}. אפשר בבקבוקים רגילים.`}`
  return out(text, { ...prev, intent: 'buy', filters: { ...f }, guests: n, buy: big, shown: [] }, [], ['ומה עם בקבוקים רגילים?', 'ורק כשר?', 'ומשהו מבעבע?'], big)
}

/** Wines from the stores the question names, best match first. */
function shelfNamed(t: string): Wine[] {
  const qt = tokens(t)
  const best: { w: Wine; s: number }[] = []
  for (const w of market()) {
    const s = nameScore(qt, w)
    if (s) best.push({ w, s: s - (sizeOf(w) === 750 ? 0 : 0.25) })
  }
  best.sort((a, b) => b.s - a.s)
  const top = best[0]?.s ?? 0
  return top >= 1.5 || (top >= 1 && best.filter(x => x.s === top).length <= 3) ? best.filter(x => x.s === top).map(x => x.w) : []
}
function seriesOf(w: Wine): { s: Series; x: Tier } | null {
  const sr = SERIES.find(x => coreOf(x.winery) === coreOf(w.winery))
  if (!sr) return null
  const n = norm(`${w.name} ${w.nameEn}`)
  const x = [...sr.tiers].sort((a, b) => b.rank - a.rank).find(y => y.names.some(m => has(n, m)))
  return x ? { s: sr, x } : null
}
/** A wine from the stores, not in the cellar: what it is and what it costs. */
function aboutShelf(inp: Input, w: Wine, t: string): Answer {
  const ctx: Ctx = { ...inp.ctx, intent: 'wine', focus: w, wineId: undefined, buy: [w], filters: {}, shown: [] }
  const gs = grapesOf(w)
  const follow = ['באיזו טמפרטורה להגיש?', 'עם מה הוא מתאים?', 'מתי לשתות אותו?']
  const store = w.market && !w.market.estimate ? ` ב${w.market.store}` : ''
  if (anyOf(t, W.temp)) return out(`${B(w)}: ${serve(w)}.`, ctx, [], follow.filter(x => !x.includes('טמפרטורה')), [w])
  if (anyOf(t, W.food)) return out(`${B(w)} מתאים ל${list(w.pairings.map(p => PAIR_HE[p]))}.${gs[0]?.food ? ` ${gs[0].he} אוהב במיוחד ${gs[0].food}.` : ''}`, ctx, [], follow.filter(x => !x.includes('עם מה')), [w])
  if (anyOf(t, W.price)) return out(`${B(w)}: ${ils(w.price)}${store}${w.market?.at ? ` (המחיר נבדק ב־${w.market.at.split('-').reverse().join('/')})` : ''}.`, ctx, [], follow, [w])
  if (anyOf(t, W.when) || anyOf(t, ['לשתות', 'ליישן', 'לשמור', 'שיא'])) return out(`${B(w)}: ${statusLine(w)}\nחלון השתייה המשוער: ${w.drinkFrom}–${w.drinkTo}, שיא ב־${w.peakFrom}–${w.peakTo}.${sizeOf(w) > 750 ? ' בגלל הבקבוק הגדול, החלון שלו ארוך יותר.' : sizeOf(w) < 750 ? ' בקבוק קטן מתפתח מהר יותר.' : ''}`, ctx, [], follow, [w])
  const sr = seriesOf(w)
  const k = kashrutOf(w)
  const lines = [
    `${B(w)}${sizeTag(w)} · ${[w.winery, w.region, w.country].filter(Boolean).join(', ')}`,
    `${TYPE_LABEL[w.type]}${gs.length ? ` מ${list(gs.map(g => g.he))}` : w.varietal ? ` (${w.varietal})` : ''}. גוף ${BODY[w.body]}, ${w.type === 'red' ? TANNIN[w.tannin] + ', ' : ''}${ACID[w.acidity]}${w.sweetness >= 3 ? ', מתוק' : w.sweetness === 2 ? ', חצי יבש' : ''}.`,
    sr ? `במדרגות של ${sr.s.winery}: ${sr.x.about}` : '',
    `${k ? KASHRUT_LABEL[k] + '. ' : ''}${ils(w.price)}${store}.`,
    `${serve(w)}. מתאים ל${list(w.pairings.map(p => PAIR_HE[p]))}.`,
  ]
  return out(lines.filter(Boolean).join('\n'), ctx, [], [sr ? `מה המדרגות של ${sr.s.winery.replace(/^(יקבי|יקב) /, '')}?` : 'מתי לשתות אותו?', 'עם מה הוא מתאים?', 'ומשהו דומה וזול יותר?'], [w])
}

const ORD: [string[], number][] = [[['הראשון', 'הראשונה', 'first'], 0], [['השני', 'השנייה', 'השניה', 'second'], 1], [['השלישי', 'השלישית', 'third'], 2], [['האחרון', 'האחרונה', 'last'], -1]]
/** "the second one": a wine from the last list Alex gave */
function refIn(t: string, prev: Ctx, all: Wine[]): Wine | undefined {
  const o = ORD.find(([ws]) => anyOf(t, ws))
  if (!o) return
  const xs = prev.buy?.length ? prev.buy : prev.shown.map(id => all.find(w => w.id === id)).filter(Boolean) as Wine[]
  return o[1] < 0 ? xs[xs.length - 1] : xs[o[1]]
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
    s += prefScore(w, f) * 0.6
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
    const { buy, dropped } = relaxed(inp, f, d, occ)
    const near = scored[0]
    const miss = !pool.length
      ? (exclude.length ? 'אלה כל האפשרויות שיש במקרר כרגע.' : `אין לך כרגע במקרר ${describe(f)}.`)
      : `במקרר אין כרגע יין שמתאים באמת${d ? ` ל${d.label}` : ''}. הכי קרוב: ${B(near.w)}.`
    const grapes = d && (!f.type || f.type === d.types[0]) ? ` (${list(d.grapes.slice(0, 3).map(id => GRAPES.find(g => g.id === id)!.he))} יעבדו הכי טוב)` : ''
    const want = buy.length ? `\n\n${dropped.length ? `גם במדפים אין בדיוק ${describe(f, d)}. הכי קרוב, בלי ${list(dropped)}` : `לקנייה: ${describe(f, d)}${grapes}. למשל`}:\n${buyLine(buy)}` : ''
    return out([head, miss].filter(Boolean).join('\n\n') + want, { ...ctx, shown: near ? [near.w.id] : [], buy }, near ? [near.w.id] : [], ['ומשהו אדום?', 'מה כדאי לשתות השנה?'], buy)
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
    if (Object.keys(f).length) {
      const ws = unique(wines)
      return out(wines.length ? `יש לך ${wines.length === 1 ? 'בקבוק אחד' : wines.length + ' בקבוקים'} של ${describe(f)}: ${list(ws.slice(0, 4).map(B))}${ws.length > 4 ? ' ועוד' : ''}.` : `אין לך במרתף ${describe(f)}.`,
        { ...ctx, shown: ws.map(w => w.id), wineId: ws[0]?.id }, ws.map(w => w.id), ws.length ? ['מה מהם לפתוח?', 'כמה שווה המרתף?'] : [`מה לקנות: ${describe(f)}?`])
    }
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
  const told = prefsLine(PREFS, true)
  if (p.count < 2) return told
    ? { ...out(`ממה שסיפרת לי: ${told}.\n\nככה אני בוחר בשבילך, גם בקנייה וגם מהמרתף. כל טעימה ש${Y('תדרג', 'תדרגי', 'תדרגו')} ביומן תחדד את זה, ואפשר לעדכן את שאלון הטעם מתי שרוצים.`, ctx, [], ['מה לקנות לי?', 'מה לפתוח הערב?']), quiz: true }
    : { ...out(`עוד לא מכיר את הטעם שלך. אפשר למלא שאלון טעם קצר (דקה), לדרג כמה טעימות ביומן, או פשוט לספר לי, למשל ״${I('אני אוהב', 'אני אוהבת')} יין אדום מלא מצרפת״.`, ctx, [], [`${I('אני אוהב', 'אני אוהבת')} יין אדום יבש`, 'איך טועמים?']), quiz: true }
  const [bo, ta, ac, sw, oa] = p.ideal
  const style = bo >= 3.6 ? 'יינות מלאים' : bo <= 2.4 ? 'יינות קלילים' : 'יינות'
  const feats = [ac >= 3.6 ? 'חמיצות רעננה' : ac <= 2.4 ? 'חמיצות עדינה' : '', ta >= 3.6 ? 'טאנינים מורגשים' : ta <= 2.4 ? 'טאנינים רכים' : '', oa <= 2.4 ? 'מעט עץ' : oa >= 3.6 ? 'הרבה עץ' : '', sw >= 2.5 ? 'נגיעת מתיקות' : ''].filter(Boolean)
  const like = [style + (feats.length ? ' עם ' + list(feats) : '')]
  const rated = inp.journal.map(t2 => ({ t: t2, w: inp.wine(t2.wineId) })).filter(x => x.w).sort((a, b) => b.t.score - a.t.score)
  return out(`${told ? `ממה שסיפרת לי: ${told}.\n` : ''}מתוך ${p.count} טעימות: החך שלך נוטה ל${like[0] === 'יינות' ? 'סגנון מאוזן' : like[0]}.\nהציונים הגבוהים: ${list(rated.slice(0, 2).map(x => `${B(x.w!)} (${x.t.score})`))}.${p.avoid.length ? `\nפחות אהבת: ${list(p.avoid.slice(0, 2).map(a => `${a.wine.name}${a.traits.length ? ` (${a.traits.slice(0, 2).join(', ')})` : ''}`))}.` : ''}`, ctx, [], ['מה לקנות בפעם הבאה?', 'מה לפתוח הערב?'])
}

const HELP = `אני יודע לענות על דברים כאלה:
• מה לפתוח לארוחה: ״מה מתאים לסטייק?״, ״ואם זה דג?״
• מה לשתות בקרוב ומה לשמור: ״מה כדאי לשתות השנה?״
• כל בקבוק במרתף: מתי לפתוח, באיזו טמפרטורה, עם מה
• זנים, אזורים ומונחים: ״מה ההבדל בין מרלו לקברנה?״, ״מה זה רזרב?״
• סדרות ובצירים: ״מה ההבדל בין ירדן לירדן אלוני הבשן?״, ״2016 הייתה שנה טובה בבורדו?״
• מה לקנות, מהמדפים של בנא משקאות, יין בעיר ומנדלסון: ״רוזה כשר עד 100 ₪״, ״מגנום לאירוע״, ״ספר לי על פלם נובל״
• אירוח: ״כמה בקבוקים ל־12 אורחים?״
• המרתף שלך: ״כמה שווה המרתף?״, ״מה חסר לי?״`

/* ── the conversation ─────────────────────────────────────────────── */

/* ── the owner's taste ─────────────────────────────────────────────── */

let PREFS: Prefs = {}
const BODY_HE = ['', 'קליל', 'בינוני', 'מלא']
const SWEET_HE = { dry: 'יבש', off: 'חצי יבש', sweet: 'מתוק' }
const OAK_HE = { none: 'בלי עץ', some: 'קצת עץ', lots: 'עם עץ' }
const grapeHe = (id: string) => GRAPES.find(g => g.id === id)?.he ?? id
/** "אדום ומבעבע, מלא, יבש, ישראל וצרפת, ירדן, בלי שרדונה, עד ₪150, כשר" */
export function prefsLine(p: Prefs, long = false): string {
  const xs = [
    p.types?.length ? list(p.types.map(x => TYPE_NOUN[x].replace(/^יין /, ''))) : '',
    p.body ? BODY_HE[p.body] : '', p.sweet ? SWEET_HE[p.sweet] : '', p.oak ? OAK_HE[p.oak] : '',
    p.grapes?.length ? list(p.grapes.slice(0, long ? 5 : 3).map(grapeHe)) : '',
    p.countries?.length ? list(p.countries.slice(0, long ? 5 : 3)) : '',
    long && p.wineries?.length ? 'יקבים: ' + list(p.wineries.slice(0, 4).map(x => x.replace(/^(יקבי|יקב) /, ''))) : '',
    long && p.loved?.length ? 'אהבת את ' + list(p.loved.slice(0, 3).map(l => l.name)) : '',
    p.avoidGrapes?.length ? 'בלי ' + list(p.avoidGrapes.slice(0, 2).map(grapeHe)) : '',
    p.budget ? `בדרך כלל עד ${ils(p.budget)}` : '', p.kosher && p.kosher !== 'no' ? KASHRUT_LABEL[p.kosher] : '',
  ].filter(Boolean)
  return xs.join(', ')
}
/** How well a wine fits what the owner told us they like. */
function prefScore(w: Wine, f: Filters): number {
  const p = PREFS
  let s = 0
  if (!f.type && p.types?.length) s += p.types.includes(w.type) ? 8 : -30
  if (!f.country && p.countries?.includes(w.country)) s += 8
  if (p.wineries?.some(x => coreOf(x) === coreOf(w.winery))) s += 12
  else if (p.loved?.some(l => l.winery && coreOf(l.winery) === coreOf(w.winery))) s += 6
  const gs = grapesOf(w)
  if (!f.grape && p.grapes?.length && gs.some(g => p.grapes!.includes(g.id))) s += gs[0] && p.grapes.includes(gs[0].id) ? 10 : 5
  if (p.avoidGrapes?.length) { if (gs[0] && p.avoidGrapes.includes(gs[0].id)) s -= 30; else if (gs.some(g => p.avoidGrapes!.includes(g.id))) s -= 18 }
  if (p.body && !f.light && !f.full && (w.type === 'red' || w.type === 'white')) s -= Math.abs(w.body - [0, 2, 3, 4.5][p.body]) * 6
  if (p.sweet === 'dry' && !f.sweet && w.sweetness >= 2 && w.type !== 'dessert') s -= 12
  if (p.sweet === 'sweet' && !f.dry && w.sweetness >= 2) s += 10
  if (p.oak === 'none' && w.oak >= 4) s -= 10
  if (p.oak === 'lots' && w.oak >= 4) s += 6
  return s
}

/** How well a wine fits the owner's taste, outside a conversation (the wine list at a restaurant). */
export function tasteFit(w: Wine, prefs: Prefs = {}): number {
  const keep = PREFS
  PREFS = prefs
  try { return prefScore(w, {}) } finally { PREFS = keep }
}

const LIKE = /(?:^| )ו?(?:אני|אנחנו)(?: ממש| מאוד| דווקא| בדרך כלל| הכי)* (לא |ממש לא |פחות )?(אוהב|אוהבת|אוהבים|מת על|מתה על|מתים על|מעדיף|מעדיפה|מעדיפים|שונא|שונאת|סובל|סובלת|נהנה מ|נהנית מ)/
/** "I love full reds from France", "I don't like Chardonnay", "I keep kosher": remembered. */
function learnFrom(t: string): { prefs: Prefs; note: string } | null {
  const p: Prefs = { ...PREFS }
  const liked: string[] = [], not: string[] = []
  const kos = t.match(/(?:^| )ו?(?:אני|אנחנו) (לא )?(?:שומר|שומרת|שומרים) כשרות/) ?? t.match(/(?:^| )ו?(?:אני|אנחנו) (לא )?(?:שותה|שותים|קונה|קונים) (?:רק )?כשר/)
  if (kos) { if (kos[1]) { delete p.kosher; not.push('כשרות') } else { p.kosher = 'kosher'; liked.push('רק כשר') } }
  const bud = t.match(/(?:התקציב שלי|אני (?:בדרך כלל )?(?:קונה|מוציא|מוציאה|קונים)) (?:בדרך כלל |הוא |זה )*(?:עד |בסביבות |בערך |סביב )?(\d{2,4})/)
  if (bud) { p.budget = +bud[1]; liked.push(`בדרך כלל עד ${ils(p.budget)}`) }
  const m = t.match(LIKE)
  if (m) {
    const neg = !!m[1] || /שונא|סובל/.test(m[2])
    const rest = t.slice((m.index ?? 0) + m[0].length)
    const add = <T,>(xs: T[] | undefined, x: T) => [...new Set([...(xs ?? []), x])]
    const del = <T,>(xs: T[] | undefined, x: T) => (xs ?? []).filter(y => y !== x)
    for (const g of grapesInQ(rest)) {
      if (neg) { p.avoidGrapes = add(p.avoidGrapes, g.id); p.grapes = del(p.grapes, g.id); not.push(g.he) }
      else { p.grapes = add(p.grapes, g.id); p.avoidGrapes = del(p.avoidGrapes, g.id); liked.push(g.he) }
    }
    for (const x of TYPE_WORDS) if (anyOf(rest, x.words)) {
      if (neg) { p.types = del(p.types, x.type); not.push(TYPE_NOUN[x.type]) } else { p.types = add(p.types, x.type); liked.push(TYPE_NOUN[x.type]) }
    }
    for (const c of COUNTRIES) if (anyOf(rest, [c.he, ...c.words])) {
      if (neg) { p.countries = del(p.countries, c.he); not.push(`יין מ${c.he}`) } else { p.countries = add(p.countries, c.he); liked.push(`יין מ${c.he}`) }
    }
    const wy = wineryIn(rest)
    if (wy) { if (neg) { p.wineries = del(p.wineries, wy); not.push(wy) } else { p.wineries = add(p.wineries, wy); liked.push(wy) } }
    const rs = rest.replace(/כבד (אווז|עוף)/g, ' ')
    if (anyOf(rs, ['יבש', 'יבשים', 'יבשה'])) { if (neg) { p.sweet = 'off'; not.push('יבש') } else { p.sweet = 'dry'; liked.push('יבש') } }
    else if (anyOf(rs, ['מתוק', 'מתוקים', 'מתוקה', 'חצי יבש', 'מתיקות'])) { if (neg) { p.sweet = 'dry'; not.push('מתיקות') } else { p.sweet = anyOf(rs, ['חצי יבש']) ? 'off' : 'sweet'; liked.push(SWEET_HE[p.sweet]) } }
    if (anyOf(rs, ['קליל', 'קלילים', 'קלים', 'קל'])) { p.body = neg ? 3 : 1; (neg ? not : liked).push('קליל') }
    else if (anyOf(rs, ['מלא', 'מלאים', 'כבד', 'כבדים', 'עשיר', 'עוצמתי', 'עוצמתיים'])) { p.body = neg ? 1 : 3; (neg ? not : liked).push('גוף מלא') }
    if (anyOf(rs, ['עץ', 'חבית', 'חביות', 'מעוץ', 'וניל'])) { p.oak = neg ? 'none' : 'lots'; (neg ? not : liked).push('עץ') }
  }
  if (!liked.length && !not.length) return null
  return { prefs: p, note: `רשמתי${liked.length ? `: ${list([...new Set(liked)])}` : ''}${not.length ? `${liked.length ? ', ו' : ': '}פחות ${list([...new Set(not)])}` : ''}. מעכשיו אתחשב בזה בכל המלצה.` }
}

export function ask(inp: Input): Answer {
  PREFS = inp.prefs ?? {}
  YOU = inp.you
  const t = spell(norm(inp.q))
  const L = learnFrom(t)
  if (!L) return askInner(inp)
  PREFS = L.prefs
  // only a statement: say what was learned. A question too: learn, then answer it
  const asks = /[?؟]/.test(inp.q) || anyOf(t, W.reco) || anyOf(t, W.buy) || anyOf(t, W.gift) || !!dishIn(t) || anyOf(t, ['מה', 'איזה', 'איזו', 'תמליץ', 'תציע'])
  if (!asks) return { ...out(L.note, inp.ctx, [], ['מה לקנות לי?', 'מה לפתוח הערב?', I('מה אני אוהב?', 'מה אני אוהבת?')]), learn: L.prefs }
  const a = askInner({ ...inp, prefs: L.prefs })
  return { ...a, text: `${L.note}\n\n${a.text}`, learn: L.prefs }
}

function askInner(inp: Input): Answer {
  const t = spell(norm(inp.q))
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
  if (words.length <= 4 && anyOf(t, W.thanks) && !reco && !d) return out(pick(['בשמחה. לחיים!', `תמיד. ${Y('ספר', 'ספרי', 'ספרו')} לי אחר כך איך היה, ואני ארשום ביומן.`, `לחיים${YOU?.name ? ', ' + YOU.name : ''}! אם ${Y('תרצה', 'תרצי', 'תרצו')}, אפשר לדרג אותו ביומן הטעימות.`]), prev, [], ['מה עוד כדאי לשתות השנה?'])
  if (words.length <= 4 && anyOf(t, W.greet) && !reco && !d) {
    const peak = all.filter(w => status(w) === 'peak').length
    const soon = all.filter(w => ['soon', 'past'].includes(status(w))).length
    return out(`${pick(['שלום!', 'ערב טוב!', 'היי!'])} ${inp.cellar.length ? `במרתף ${inp.cellar.length} בקבוקים, ${peak} בשיאם${soon ? ` ו־${soon} שכדאי לפתוח בקרוב` : ''}.` : 'המקרר עוד ריק, אבל אפשר כבר לשאול אותי הכל.'} במה אפשר לעזור?`, prev, [], ['מה לפתוח הערב?', 'מה כדאי לשתות השנה?', 'מה מתאים לסושי?'])
  }
  if (anyOf(t, W.help) && !d && !named.length) return out(HELP, prev, [], ['מה לפתוח הערב?', 'מה זה טאנינים?'])

  const shopping = anyOf(t, W.buy) || anyOf(t, W.gift)
  const lastW = prev.wineId ? all.find(w => w.id === prev.wineId) : undefined
  const focusW = !lastW ? prev.focus : undefined
  const mine = anyOf(t, ['במרתף', 'מהמרתף', 'במקרר', 'מהמקרר', 'שלי', 'יש לי', 'מהבקבוקים', 'מהם'])

  // the list Alex just gave: "remind me", "the second one"
  if (anyOf(t, ['מה המלצת', 'מה אמרת', 'תזכיר לי', 'תחזור על', 'מה היה ברשימה']) && words.length <= 6) {
    if (prev.buy?.length) return out(`אמרתי:\n${buyLine(prev.buy)}`, prev, [], ['ספר לי על הראשון', 'ומשהו זול יותר?'], prev.buy)
    const xs = prev.shown.map(id => all.find(w => w.id === id)).filter(Boolean) as Wine[]
    if (xs.length) return out(`אמרתי: ${list(xs.map(B))}.`, prev, xs.map(w => w.id), ['למה דווקא הוא?'])
  }
  const refW = refIn(t, prev, all)
  if (refW && !d && !gr.length && words.length <= 8) return all.some(w => w.id === refW.id) ? aboutWine({ ...inp, ctx: prev }, refW, t) : aboutShelf(inp, refW, t)

  // "something like it" (and cheaper)
  const like = lastW ?? focusW
  if (like && anyOf(t, ['דומה', 'כמוהו', 'כמותו', 'בסגנון שלו', 'באותו סגנון']) && !d) {
    const g = grapesOf(like)[0]
    const cheap = anyOf(t, W.cheap)
    const nf: Filters = { type: like.type, ...(g ? { grape: g.id } : {}), ...(like.country ? { country: like.country } : {}), ...(cheap ? { max: Math.max(50, Math.round(like.price * 0.8)) } : like.price ? { min: Math.round(like.price * 0.6), max: Math.round(like.price * 1.4) } : {}), ...f }
    return buyAnswer(inp, nf, null, null, { prev, skip: [mkey(like)], intro: `בסגנון של ${B(like)}${cheap ? ', וזול יותר' : ''}:` })
  }

  // guests: how much wine, in which bottles
  const gm = t.match(/(\d{1,3}) (?:אורחים|איש|אנשים|סועדים|מוזמנים|חברים|people|guests)/)
  if (gm && +gm[1] >= 2 && (anyOf(t, ['כמה', 'מגנום', 'מגנומים', 'אירוע', 'מסיבה', 'ארוחה', 'לקנות', 'בקבוקים']) || !d))
    return partyAnswer(inp, +gm[1], f, d, prev, anyOf(t, ['מסיבה', 'אירוע', 'חתונה', 'בר מצווה', 'בת מצווה', 'ערב שלם', 'party']))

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

  // vintages: "was 2016 good in Bordeaux?", "is my Barolo from a good year?"
  const yearQ = /\b(19[5-9]\d|20[0-4]\d)\b/.test(t) && words.length <= 4 && VINTAGES.some(x => anyOf(t, x.words))
  if ((yearQ || anyOf(t, ['בציר', 'בצירים', 'שנה טובה', 'שנים טובות', 'שנת בציר', 'וינטג', 'vintage'])) && !shopping && !d && !anyOf(t, ['מה זה', 'מהי', 'מהו'])) {
    const va = vintageAnswer(t, prev, named.length === 1 ? named[0] : lastW ?? focusW)
    if (va) return va
  }

  // the wineries' ladders: "Yarden or Yarden Allone Habashan?", "what are Castel's series?"
  const sh = seriesIn(t)
  const seriesQ = anyOf(t, ['סדרה', 'סדרות', 'הסדרות', 'קווים', 'מהדורה', 'מהדורות', 'דרגות', 'מדרגות', 'רמות', 'גרסה', 'גרסאות', 'מותגים', 'הקווים'])
  const tierN = sh.reduce((a, x) => a + x.tiers.length, 0)
  if (sh.length && !shopping && !d && (seriesQ || (tierN >= 2 && anyOf(t, W.compare)) || (tierN >= 1 && (info || words.length <= 4) && !named.length)))
    return seriesAnswer(sh, prev)
  // words of the label: "what is a Riserva?", "what's a second wine?"
  const term = termIn(t)
  if (term && !tierN && !shopping && !d && (info || words.length <= 3)) return out(`**${term.title}**\n${term.text}`, { ...prev, intent: 'topic' }, [], ['מה ההבדל בין ירדן לירדן אלוני הבשן?', 'מה זה יין שני?', 'מה לפתוח הערב?'])

  // a bottle of the cellar, by name (unless they want to buy from that winery)
  if (named.length > 1 && anyOf(t, W.where) && !shopping)
    return out(named.slice(0, 4).map(w => `${B(w)}: ${list(whereOf(inp.cellar, w.id))}`).join('\n'), { ...prev, intent: 'where', shown: named.map(w => w.id), wineId: named[0].id }, named.map(w => w.id), ['באיזו טמפרטורה להגיש?'])
  if (shopping) named.length = 0
  if (named.length && (info || anyOf(t, W.price)) && !d) {
    const sx = shelfNamed(t)
    const qt = tokens(t)
    if (sx.length && nameScore(qt, sx[0]) > nameScore(qt, named[0])) named.length = 0
  }
  if (named.length === 1 && !d) return aboutWine(inp, named[0], t)
  if (named.length > 1 && !d && !reco) return out(`יש לך כמה כאלה: ${list(named.slice(0, 4).map(B))}. על איזה מהם?`, { ...prev, shown: named.map(w => w.id) }, named.map(w => w.id), named.slice(0, 3).map(w => `ספר לי על ${w.name}${named.filter(x => x.name === w.name).length > 1 ? ' ' + w.vintage : ''}`))

  // a wine from the stores, by name: "tell me about Flam Noble", "how much is Castel Grand Vin?"
  if (!named.length && !tp && !d && !mine && (info || anyOf(t, W.price) || anyOf(t, W.compare)) && !(gr.length && !anyOf(t, W.price) && words.length <= 4)) {
    const xs = shelfNamed(t)
    if (xs.length === 1 || (xs.length > 1 && xs.every(w => w.name === xs[0].name))) return aboutShelf(inp, xs[0], t)
    if (xs.length > 1 && xs.length <= 4) return out(`על המדפים יש כמה כאלה: ${list(xs.map(w => `${w.name}${sizeTag(w)}`))}. על איזה מהם?`, { ...prev, buy: xs, intent: 'wine' }, [], xs.slice(0, 3).map((_, i) => `ספר לי על ${['הראשון', 'השני', 'השלישי'][i]}`), xs)
  }
  if (sh.length && info && !shopping && !d && !gr.length && !named.length) return seriesAnswer(sh, prev)

  // "where is it?", "what temperature?" about the bottle we were talking about
  const aboutIt = anyOf(t, ['עליו', 'עליה', 'אותו', 'ספר עוד', 'עוד עליו'])
  if (focusW && words.length <= 6 && !d && !gr.length && !rg && !mine && (aboutIt || anyOf(t, W.temp) || anyOf(t, W.food) || anyOf(t, W.price) || anyOf(t, W.decant) || (anyOf(t, W.when) && !anyOf(t, W.soon))))
    return aboutShelf(inp, focusW, t)
  if (lastW && aboutIt && words.length <= 5 && !d) return aboutWine(inp, lastW, t)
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
  const lead = /^(ו|אז |אם |אולי |דווקא |התכוונתי|אמרתי|רגע|לא |עדיף |יותר |פחות |בלי |רק |גם |עם |הוא |היא |הם |הן |אין לך|יש לך|יש משהו|תן לי|תני לי|תביא|תביאי|משהו )/.test(t)
  const gx = giftOf(t, shopping)
  // a whole new description ("קברנה קליל בלי עץ") starts over
  const fresh = !lead && Object.keys(f).length + (gr.length ? 1 : 0) >= 2 && (f.type !== prev.filters.type || (gr[0] && gr[0].id !== prev.filters.grape))
  const newPerson = !!gx?.who && gx.who !== prev.gift?.who
  // from the shop back to the cellar: "what should I open tonight?" is a new question
  const toCellar = prev.intent === 'buy' && !anyOf(t, W.buy) && !anyOf(t, W.gift) && anyOf(t, ['לפתוח', 'הערב', 'להגיש', 'מהמקרר', 'מהמרתף'])
  // after a shopping answer, a price alone carries on with it: "אין לך משהו לא יותר יקר מ־159?"
  const priceOnly = prev.intent === 'buy' && !!(f.max || f.min || f.near || f.cheap || anyOf(t, ['יותר יקר', 'יקר יותר'])) && !d && !named.length && !anyOf(t, ['לפתוח', 'מהמקרר', 'מהמרתף'])
  const follows = !!prev.intent && ['pair', 'pick', 'occasion', 'buy'].includes(prev.intent) && !explicit && !newPerson && !toCellar &&
    (lead || priceOnly || (words.length <= 5 && !fresh))
  const buyWords = anyOf(t, W.buy) || (anyOf(t, W.gift) && !reco)
  if (follows) {
    const nf: Filters = { ...prev.filters, ...f }
    if (f.type) { delete nf.grape; if (!f.sweet && f.type !== prev.filters.type) delete nf.sweet; if (!f.sparkle) delete nf.sparkle }
    if (gr[0]) { nf.grape = gr[0].id; if (nf.type && !f.type && (gr[0].color === 'red') !== (nf.type === 'red' || nf.type === 'rose')) delete nf.type }
    if (f.sweet) delete nf.dry
    if (f.dry) delete nf.sweet
    if (f.area || f.winery) { if (f.area) delete nf.winery; else delete nf.area }
    if (f.light) delete nf.full
    if (f.full) delete nf.light
    if (f.unoaked) delete nf.oaky
    if (f.oaky) delete nf.unoaked
    if (f.cheap && !f.max) {
      // "יותר זול", "גם יותר זול זה בסדר": below what was shown, and no floor
      const shownP = [...(prev.buy ?? []).map(w => w.price), ...prev.shown.map(id => all.find(w => w.id === id)?.price ?? 0)].filter(Boolean)
      if (shownP.length) nf.max = Math.max(60, Math.round(Math.min(...shownP) * 0.88))
      delete nf.min; delete nf.special; delete nf.cheap
    }
    if (f.max && !f.min && prev.filters.min && prev.filters.min >= f.max) delete nf.min
    if ((f.max || f.min || f.cheap) && !f.near) { if (prev.filters.near && !f.min) delete nf.min; delete nf.near }
    // "ומשהו קצת יותר יקר": above what was shown
    if (!f.min && !f.max && anyOf(t, ['יותר יקר', 'יקר יותר', 'קצת יותר יקר', 'pricier', 'more expensive'])) {
      const shownP = (prev.buy ?? []).map(w => w.price).filter(Boolean)
      if (shownP.length) { nf.min = Math.round(Math.max(...shownP) * 1.1); delete nf.max; delete nf.cheap }
    }
    if (f.special) { delete nf.cheap; if (!f.max) delete nf.max }
    const dish = d ?? (prev.dish ? DISHES.find(x => x.id === prev.dish) ?? null : null)
    const occ = oc?.id ?? prev.occasion ?? null
    const intent: Intent = buyWords ? 'buy' : mine ? 'pair' : prev.intent!
    if (prev.guests && intent === 'buy' && !anyOf(t, ['רגילים', 'רגיל', '750'])) return partyAnswer(inp, prev.guests, nf, dish, prev, false)
    if (anyOf(t, ['רגילים', 'רגיל', '750'])) delete nf.size
    const intro = prev.guests ? `ל־${prev.guests} אורחים, כ־${Math.ceil(prev.guests / 2)} בקבוקים רגילים${Object.keys(nf).length ? ` של ${describe(nf, dish)}` : ''}. למשל:` : undefined
    if (intent === 'buy' && (gx || prev.gift)) return giftAnswer(inp, nf, { ...prev.gift, ...gx }, dish, prev)
    if (intent === 'buy') return buyAnswer(inp, nf, dish, occ, { prev, intro })
    return recommend(inp, t, nf, dish, occ, dish ? 'pair' : intent, more ? prev.shown : [])
  }

  // buying
  if (buyWords || (gx?.who && anyOf(t, ['להביא', 'מביא', 'מביאה', 'מביאים']))) {
    const ff = { ...f, ...(gr[0] ? { grape: gr[0].id } : {}) }
    if (gx) return giftAnswer(inp, f.special && !f.max ? { ...ff, min: 300 } : ff, f.special ? { ...gx, expert: !gx.novice } : gx, d)
    return buyAnswer(inp, ff, d, oc?.id ?? null)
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
  if (gr.length && !(reco && !info) && !(Object.keys(f).length && !info)) return aboutGrape(inp, gr[0])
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
  if (Object.keys(f).length) return anyOf(t, ['כמה', 'יש לי', 'מה יש']) ? stats(inp, 'count', f) : recommend(inp, t, f, null, null, 'pick', [])

  return out(`לא בטוח שהבנתי. ${HELP}`, prev, [], ['מה לפתוח הערב?', 'מה כדאי לשתות השנה?', 'מה זה טאנינים?'], [], false)
}

function journalNote(inp: Input): string {
  const told = prefsLine(PREFS)
  if (inp.journal.length < 2) return told ? `בחרתי לפי הטעם שסיפרת לי: ${told}.` : ''
  const p = palate(inp.journal, inp.wine)
  const j = p.avoid.length ? `לפי מה שדירגת גבוה ביומן, ובלי ${p.avoid[0].traits[0] ?? 'הסגנון שפחות אהבת'}` : 'לפי מה שדירגת גבוה ביומן הטעימות'
  return told ? `בחרתי ${j}, ולפי הטעם שסיפרת לי: ${told}.` : `בחרתי ${j}.`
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
