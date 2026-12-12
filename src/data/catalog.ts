import type { WineType } from '../lib/types'
import SHOPS from './shops.json'
import { WINERY_AREA } from '../lib/sommelier/kb'

/*
 * Wineries and their wines, for picking instead of typing.
 * Each wine carries what's needed to build a full card; drinking windows are
 * estimated from the type and the vintage you choose.
 */
/** A store's listing: product id and shelf price (₪). */
export type Listing = [id: number, price: number]
export type Shop = 'b' | 'w' | 'm'
export type Shops = Partial<Record<Shop, Listing>>
export interface CatalogWine {
  name: string; en: string; varietal: string; type: WineType; price?: number
  /** where it differs from its winery's */
  region?: string; country?: string
  kosher?: boolean; mevushal?: boolean; sweetness?: number; vintage?: number
  /** ml, when not 750 */
  size?: number
  /** on the shelves of Bana Mashkaot (b), Yayin BaIr (w) and Mendelson (m) */
  shops?: Shops
}
export interface Winery { name: string; en: string; region: string; country: string; wines: CatalogWine[] }

const r = (name: string, en: string, varietal: string, price?: number): CatalogWine => ({ name, en, varietal, type: 'red', price })
const wt = (name: string, en: string, varietal: string, price?: number): CatalogWine => ({ name, en, varietal, type: 'white', price })
const ro = (name: string, en: string, varietal: string, price?: number): CatalogWine => ({ name, en, varietal, type: 'rose', price })
const sp = (name: string, en: string, varietal: string, price?: number): CatalogWine => ({ name, en, varietal, type: 'sparkling', price })
const de = (name: string, en: string, varietal: string, price?: number): CatalogWine => ({ name, en, varietal, type: 'dessert', price })

export const WINERIES: Winery[] = [
  { name: 'יקבי רמת הגולן', en: 'Golan Heights Winery', region: 'רמת הגולן', country: 'ישראל', wines: [
    r('ירדן קברנה סוביניון', 'Yarden Cabernet Sauvignon', 'קברנה סוביניון', 149), r('ירדן מרלו', 'Yarden Merlot', 'מרלו', 140), r('ירדן הר חרמון', 'Yarden Mount Hermon Red', 'בלנד בורדו', 60),
    wt('ירדן שרדונה', 'Yarden Chardonnay', 'שרדונה', 110), sp('ירדן בלאן דה בלאן', 'Yarden Blanc de Blancs', 'שרדונה', 152), de('ירדן הייטס', 'Yarden HeightsWine', 'גוורצטרמינר', 130),
    r('גמלא קברנה סוביניון', 'Gamla Cabernet Sauvignon', 'קברנה סוביניון', 85), wt('גמלא סוביניון בלאן', 'Gamla Sauvignon Blanc', 'סוביניון בלאן', 70) ] },
  { name: 'דומיין דו קסטל', en: 'Domaine du Castel', region: 'הרי יהודה', country: 'ישראל', wines: [
    r('קסטל גראנד וין', 'Castel Grand Vin', 'קברנה, מרלו, פטי ורדו', 265), r('פטי קסטל', 'Petit Castel', 'בלנד בורדו', 160), wt('C בלאן דו קסטל', 'C Blanc du Castel', 'שרדונה', 190), ro('קסטל רוזה', 'Castel Rosé', 'מרלו, מלבק', 110) ] },
  { name: 'קלו דה גת', en: 'Clos de Gat', region: 'הרי יהודה', country: 'ישראל', wines: [
    r('סיקרה סירה', 'Sycra Syrah', 'סירה', 259), r('הראל סירה', 'Har\'el Syrah', 'סירה', 140), wt('קלו דה גת שרדונה', 'Clos de Gat Chardonnay', 'שרדונה', 170) ] },
  { name: 'יקב מרגלית', en: 'Margalit Winery', region: 'גליל עליון', country: 'ישראל', wines: [
    r('מרגלית קברנה פרנק', 'Margalit Cabernet Franc', 'קברנה פרנק', 220), r('מרגלית אניגמה', 'Margalit Enigma', 'בלנד בורדו', 260), r('מרגלית קברנה סוביניון', 'Margalit Cabernet Sauvignon', 'קברנה סוביניון', 250) ] },
  { name: 'כרמי צרעה', en: 'Tzora Vineyards', region: 'הרי יהודה', country: 'ישראל', wines: [
    r('מיסטי הילס', 'Misty Hills', 'קברנה, סירה', 429), r('שורש אדום', 'Shoresh Red', 'בלנד', 160), wt('שורש לבן', 'Shoresh Blanc', 'סוביניון בלאן', 140), r('הרי יהודה אדום', 'Judean Hills Red', 'בלנד', 110) ] },
  { name: 'יקב רקנאטי', en: 'Recanati Winery', region: 'גליל עליון', country: 'ישראל', wines: [
    r('ויילד קריניאן', 'Wild Carignan', 'קריניאן', 170), r('מרסלאן רזרב', 'Marselan Reserve', 'מרסלאן', 110), r('ספשל רזרב אדום', 'Special Reserve Red', 'בלנד', 220), wt('רקנאטי לבן רזרב', 'Recanati Reserve White', 'רוסאן, מרסאן', 100) ] },
  { name: 'יקב פלם', en: 'Flam Winery', region: 'הרי יהודה', country: 'ישראל', wines: [
    r('פלם נובל', 'Flam Noble', 'קברנה סוביניון', 280), r('פלם קלאסיקו', 'Flam Classico', 'בלנד', 120), wt('פלם שרדונה', 'Flam Chardonnay', 'שרדונה', 120), ro('פלם רוזה', 'Flam Rosé', 'סירה, קברנה פרנק', 95) ] },
  { name: 'יקב ויתקין', en: 'Vitkin Winery', region: 'עמק חפר', country: 'ישראל', wines: [
    r('ויתקין קריניאן', 'Vitkin Carignan', 'קריניאן', 129), r('ויתקין פטיט סירה', 'Vitkin Petite Sirah', 'פטיט סירה', 130), wt('ויתקין גוורצטרמינר', 'Vitkin Gewürztraminer', 'גוורצטרמינר', 100) ] },
  { name: 'יקב טוליפ', en: 'Tulip Winery', region: 'גליל תחתון', country: 'ישראל', wines: [
    r('בלאק טוליפ', 'Black Tulip', 'בלנד בורדו', 239), wt('וייט טוליפ', 'White Tulip', 'גוורצטרמינר, סוביניון בלאן', 80) ] },
  { name: 'יקב טפרברג', en: 'Teperberg Winery', region: 'הרי יהודה', country: 'ישראל', wines: [
    r('טפרברג לגסי', 'Teperberg Legacy', 'קברנה סוביניון', 190), r('טפרברג אסנס', 'Teperberg Essence', 'בלנד', 130), r('טפרברג אימפרשן', 'Teperberg Impression', 'קברנה סוביניון', 70) ] },
  { name: 'יקב ברקן', en: 'Barkan Winery', region: 'שפלה', country: 'ישראל', wines: [
    r('ברקן אלטיטוד', 'Barkan Altitude', 'קברנה סוביניון', 140), r('ברקן רזרב', 'Barkan Reserve', 'קברנה סוביניון', 70) ] },
  { name: 'יקב כרמל', en: 'Carmel Winery', region: 'גליל עליון', country: 'ישראל', wines: [
    r('כרמל לימיטד אדישן', 'Carmel Limited Edition', 'בלנד בורדו', 280), r('כרמל כרם קיומי', 'Carmel Kayoumi Vineyard', 'קברנה סוביניון', 160) ] },
  { name: 'יקב יתיר', en: 'Yatir Winery', region: 'יער יתיר', country: 'ישראל', wines: [
    r('יער יתיר', 'Yatir Forest', 'בלנד', 290), r('יתיר פטי ורדו', 'Yatir Petit Verdot', 'פטי ורדו', 180) ] },
  { name: 'יקב דלתון', en: 'Dalton Winery', region: 'גליל עליון', country: 'ישראל', wines: [
    r('דלתון אסטייט', 'Dalton Estate', 'קברנה סוביניון', 90), r('דלתון אלמה', 'Dalton Alma', 'בלנד', 110) ] },
  { name: 'יקב הרי גליל', en: 'Galil Mountain Winery', region: 'גליל עליון', country: 'ישראל', wines: [
    r('יראון', 'Yiron', 'בלנד בורדו', 110), r('אלון', 'Alon', 'בלנד', 80) ] },
  { name: 'יקב פסגות', en: 'Psagot Winery', region: 'בנימין', country: 'ישראל', wines: [
    r('פסגות אדום', 'Psagot Edom', 'בלנד בורדו', 140) ] },
  { name: 'Château Margaux', en: 'Château Margaux', region: 'מרגו, בורדו', country: 'צרפת', wines: [
    r('שאטו מרגו', 'Château Margaux', 'קברנה סוביניון, מרלו', 5300), r('פאביון רוז׳', 'Pavillon Rouge', 'קברנה סוביניון, מרלו', 1100) ] },
  { name: 'Marchesi Antinori', en: 'Marchesi Antinori', region: 'טוסקנה', country: 'איטליה', wines: [
    r('טיניאנלו', 'Tignanello', 'סנג׳ובזה, קברנה', 760), r('גוודו אל טאסו', 'Guado al Tasso', 'קברנה, מרלו', 650), r('פפולי קיאנטי קלאסיקו', 'Pèppoli Chianti Classico', 'סנג׳ובזה', 110) ] },
  { name: 'Penfolds', en: 'Penfolds', region: 'דרום אוסטרליה', country: 'אוסטרליה', wines: [
    r('Bin 389', 'Bin 389', 'קברנה, שיראז', 385), r('Bin 407', 'Bin 407', 'קברנה סוביניון', 480), r('גראנג׳', 'Grange', 'שיראז', 4200) ] },
  { name: 'Cloudy Bay', en: 'Cloudy Bay', region: 'מרלבורו', country: 'ניו זילנד', wines: [
    wt('סוביניון בלאן', 'Sauvignon Blanc', 'סוביניון בלאן', 144), r('פינו נואר', 'Pinot Noir', 'פינו נואר', 315) ] },
  { name: 'Moët & Chandon', en: 'Moët & Chandon', region: 'שמפאן', country: 'צרפת', wines: [
    sp('דום פריניון', 'Dom Pérignon', 'שרדונה, פינו נואר', 1099), sp('מואט אימפריאל ברוט', 'Moët Impérial Brut', 'בלנד', 260) ] },
  { name: 'Château d\'Esclans', en: 'Château d\'Esclans', region: 'פרובאנס', country: 'צרפת', wines: [
    ro('ויספרינג אנג׳ל', 'Whispering Angel', 'גרנאש, סנסו', 129), ro('רוק אנג׳ל', 'Rock Angel', 'גרנאש, רול', 190) ] },
  { name: 'Dr. Loosen', en: 'Dr. Loosen', region: 'מוזל', country: 'גרמניה', wines: [
    wt('ריסלינג יבש', 'Dr. L Riesling', 'ריסלינג', 90), wt('ולנר זונאנור שפטלזה', 'Wehlener Sonnenuhr Spätlese', 'ריסלינג', 170) ] },
  { name: 'Château d\'Yquem', en: 'Château d\'Yquem', region: 'סוטרן, בורדו', country: 'צרפת', wines: [
    de('שאטו ד׳איקם', 'Château d\'Yquem', 'סמיון, סוביניון בלאן', 1999) ] },
  { name: 'La Rioja Alta', en: 'La Rioja Alta', region: 'ריוחה', country: 'ספרד', wines: [
    r('גראן רסרבה 904', 'Gran Reserva 904', 'טמפרניו', 340), r('ויניה ארדנסה רסרבה', 'Viña Ardanza Reserva', 'טמפרניו, גרנאש', 180) ] },
  { name: 'Catena Zapata', en: 'Catena Zapata', region: 'מנדוסה', country: 'ארגנטינה', wines: [
    r('קטנה מלבק', 'Catena Malbec', 'מלבק', 120), r('קטנה אלטה מלבק', 'Catena Alta Malbec', 'מלבק', 260) ] },
  { name: 'Opus One', en: 'Opus One', region: 'נאפה', country: 'ארה״ב', wines: [
    r('אופוס וואן', 'Opus One', 'בלנד בורדו', 1900) ] },
  { name: 'Vietti', en: 'Vietti', region: 'פיימונטה', country: 'איטליה', wines: [
    r('בארולו קסטיליונה', 'Barolo Castiglione', 'נביולו', 320), r('ברברה ד׳אסטי', 'Barbera d\'Asti Tre Vigne', 'ברברה', 120) ] },
]

/* ── the stores' shelves ─────────────────────────────────────────────
 * Every wine on Bana Mashkaot and Yayin BaIr (wine-direct.co.il), read from their
 * public product lists: names, wineries, grapes, type, origin, kosher and price.
 * Built by the catalogue script; see SHOPS.at for when.
 */
export const SHOP_NAMES = { b: 'בנא משקאות', w: 'יין בעיר', m: 'מנדלסון' } as const
export const SHOP_HOSTS = { b: 'https://www.banamashkaot.co.il', w: 'https://wine-direct.co.il', m: 'https://mendelson-heshin.com' } as const
export const SHOP_KEYS: Shop[] = ['b', 'w', 'm']
export const SHOPS_AT: string = SHOPS.at
export const shopUrl = (s: Shop, id: number) => `${SHOP_HOSTS[s]}/?p=${id}`
let LISTED: Map<string, number> | null = null
/** Today's shelf price of a store listing, by its link, so bottles added earlier follow the store. */
export function listedPrice(url: string): number | undefined {
  if (!LISTED) {
    LISTED = new Map()
    for (const r of SHOPS.w as (string | number)[][]) {
      ;(['b', 'w', 'm'] as Shop[]).forEach((sh, k) => { const id = r[9 + k * 2] as number, p = r[10 + k * 2] as number; if (id && p) LISTED!.set(shopUrl(sh, id), p) })
    }
  }
  return LISTED.get(url)
}

const TYPES: Record<string, WineType> = { r: 'red', w: 'white', o: 'rose', s: 'sparkling', d: 'dessert' }
const key = (s: string) => s.toLowerCase().replace(/[׳״'"`.,()\-–]/g, ' ').replace(/(^|\s)יקבי?(?=\s|$)/g, ' ').replace(/וו/g, 'ו').replace(/יי/g, 'י').split(/\s+/).filter(Boolean)
const core = (s: string) => key(s).join(' ')
const ALIAS: Record<string, string> = { 'דומיין דו קסטל': 'קסטל', 'כרמי צרעה': 'צרעה', 'קלו דה גת': 'קלו דה גת' }

function mergeShops() {
  // only the hand-written wines take store listings; the stores' own wines are added once each
  const curated = new Set(WINERIES.flatMap(w => w.wines))
  const byCore = new Map<string, Winery>()
  for (const w of WINERIES) byCore.set(ALIAS[w.name] ?? core(w.name), w)
  const wys = (SHOPS.wy as [string, string, string][]).map(([name, country, region]) => {
    const c = ALIAS[name] ?? core(name)
    let w = byCore.get(c)
    if (!w) { w = { name, en: /[a-z]/i.test(name) ? name : '', region, country, wines: [] }; WINERIES.push(w); byCore.set(c, w) }
    if (!w.region && w.country === 'ישראל') w.region = WINERY_AREA[name.replace(/^(יקבי|יקב) /, '')] ?? ''
    return w
  })
  for (const r of SHOPS.w as (string | number)[][]) {
    const [name, wi, varietal, t, country, region, kosher, sweet, vintage, bId, bP, wId, wP, mId, mP, size, en] = r as [string, number, string, string, string | 0, string | 0, number, number, number, number, number, number, number, number, number, number, string | 0]
    const wy = wys[wi]
    const shops: Shops = { ...(bId ? { b: [bId, bP] } : {}), ...(wId ? { w: [wId, wP] } : {}), ...(mId ? { m: [mId, mP] } : {}) }
    const prices = [bP, wP, mP].filter(Boolean)
    // a curated wine with the same name gets the store listings
    const k = key(name).sort().join(' ')
    const known = wy.wines.find(x => curated.has(x) && (key(x.name).sort().join(' ') === k || key(wy.name).concat(key(x.name)).sort().join(' ') === k))
    if (!size && known) { known.shops = shops; known.kosher = !!kosher; if (kosher === 2) known.mevushal = true; continue }
    wy.wines.push({
      name, en: en || '', varietal, ...(size ? { size } : {}), ...(kosher === 2 ? { mevushal: true } : {}), type: TYPES[t], price: prices.length ? Math.min(...prices) : undefined,
      ...(country && country !== wy.country ? { country } : {}), ...(region && region !== wy.region ? { region } : {}),
      ...(kosher ? { kosher: true } : {}), ...(sweet ? { sweetness: sweet } : {}), ...(vintage ? { vintage } : {}), shops,
    })
  }
}
mergeShops()

/** All catalogue wines, flat. */
export const ALL_WINES: { w: Winery; x: CatalogWine }[] = WINERIES.flatMap(w => w.wines.map(x => ({ w, x })))

/** Drinking window estimated from type and vintage. */
export function windowFor(type: WineType, vintage: number, price = 0) {
  const big = price >= 250 ? 1.5 : 1
  const w: Record<WineType, [number, number, number, number]> = {
    red: [2, 4, 10, 14], white: [1, 1, 4, 6], rose: [0, 0, 2, 3], sparkling: [2, 3, 10, 15], dessert: [3, 5, 25, 40],
  }
  const [a, b, c, d] = w[type]
  return { drinkFrom: vintage + a, peakFrom: vintage + Math.round(b * big), peakTo: vintage + Math.round(c * big), drinkTo: vintage + Math.round(d * big) }
}
