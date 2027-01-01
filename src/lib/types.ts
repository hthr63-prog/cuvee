import type { LabelSpec } from './labelSpec'

export type WineType = 'red' | 'white' | 'rose' | 'sparkling' | 'dessert'
export type BottleShape = 'bordeaux' | 'burgundy' | 'champagne' | 'flute'
export type Pairing =
  | 'beef' | 'lamb' | 'poultry' | 'fish' | 'seafood' | 'pasta'
  | 'cheese' | 'spicy' | 'veg' | 'dessert' | 'aperitif'

/** kashrut: kosher, kosher and mevushal, kosher for Passover, or not kosher */
export type Kashrut = 'kosher' | 'mevushal' | 'pesach' | 'no'
/** bottle volume, ml */
export type BottleSize = 250 | 375 | 500 | 750 | 1000 | 1500 | 3000

export interface Wine {
  id: string
  name: string          // Hebrew display name
  nameEn: string
  winery: string
  country: string
  region: string
  varietal: string
  vintage: number
  type: WineType
  abv: number
  price: number         // ₪, approximate
  /** where the price was last checked against the Israeli market */
  market?: { price: number; store: string; url: string; at: string; estimate?: boolean; newVintage?: number; newPrice?: number }
  drinkFrom: number
  peakFrom: number
  peakTo: number
  drinkTo: number
  serveTemp: number     // °C
  decant: number        // minutes
  body: number          // 1–5
  tannin: number        // 1–5
  acidity: number       // 1–5
  sweetness: number     // 1–5
  /** kosher, as the stores list it */
  kosher?: boolean
  /** set by the owner (or the store): overrides `kosher` */
  kashrut?: Kashrut
  /** ml; 750 when unset */
  size?: BottleSize
  oak: number           // 1–5
  notes: string
  pairings: Pairing[]
  capsule: string       // foil colour
  label: string         // label colour
  glass: string         // glass colour
  shape: BottleShape
  custom?: boolean
  photo?: string        // label photo (data URL) uploaded by the user
  cutout?: string       // the whole bottle cut out of the user's photo (transparent PNG/WebP data URL)
  wineryEn?: string
  /** the front label's design (sample wines: data/labels.ts; others: from Claude) */
  labelSpec?: LabelSpec
}

export interface Slot { shelf: number; idx: number }

export interface Bottle {
  uid: string
  wineId: string
  slot: Slot | null
  addedAt: number
  /** the owner's own note on this bottle ("a present from dad"), and a day to open it on */
  note?: string
  on?: string
  /** saved for an occasion: nobody should open it without asking (in a shared fridge, everyone sees who) */
  hold?: { why: string; by?: string }
}

export interface Shelf {
  slots: number
  material: 'oak' | 'beech' | 'steel'
  zone: number          // index into zones
  display?: boolean     // presentation shelf (bottles shown upright)
}

export interface Zone {
  name: string
  min: number
  max: number
  temp: number
  types: WineType[]
  hue: 'cool' | 'warm' | 'neutral'
}

export interface CoolerModel {
  id: string
  brand: string
  model: string
  family: string
  capacity: number
  install: string
  heightCm: number
  aspect: number        // width / height of the cabinet
  door: 'glass' | 'glass-black' | 'steel-glass'
  zones: Zone[]
  shelves: Shelf[]
}

export interface Tasting {
  id: string
  wineId: string
  date: string          // YYYY-MM-DD
  aroma: number         // 1–10
  body: number
  acidity: number
  finish: number
  score: number         // 50–100
  pairing: string
  notes: string
  /** where it was drunk (a restaurant, a friend's house) and with whom */
  place?: string
  with?: string
  /** the colour seen in the glass, 0–1 along the style's scale (see wineColor) */
  hue?: number
}

export interface Fridge {
  id: string
  name: string
  modelId: string
  temps: number[]
  bottles: Bottle[]
  /** the shelves as they really are at home (taken out, moved or added); none = as the model ships */
  shelves?: Shelf[]
  /** shared with other accounts (public site): the shared copy's id, and where this copy stands */
  share?: FridgeShare
  /** shared fridges: who put in, took out or opened what, newest last */
  log?: Activity[]
}

/** One thing somebody did in a shared fridge. */
export interface Activity {
  id: string
  at: number
  /** the person's name */
  by: string
  what: 'add' | 'out' | 'drink' | 'moved'
  wineId: string
  /** the wine's name and vintage when it happened */
  wine: string
  n?: number
}

export interface FridgeShare {
  id: string
  /** I made it (and may take people out, change the code or stop sharing) */
  owner: boolean
  /** everyone in it, by name, me included */
  people: string[]
  /** the shared copy's stamp and content when this copy last matched it */
  t: number
  base: string
}

export type Lang = 'he' | 'en' | 'fr' | 'es' | 'it' | 'de' | 'ru' | 'ar'

/** What is saved (in this browser and, when signed in, in the account). */
export interface Saved {
  v: 2
  fridges: Fridge[]
  active: string
  customWines: Wine[]
  customModels: CoolerModel[]
  journal: Tasting[]
  lang?: Lang
  /** Alex's latest market prices, by wine id */
  prices?: Record<string, NonNullable<Wine['market']>>
  /** the label every bottle without a scanned label wears */
  house?: import('./house').House
  /** what the owner set on a wine: kashrut and bottle size, by wine id */
  meta?: Record<string, Pick<Wine, 'kashrut' | 'size'>>
  /** bottles opened and not finished: how long each stays good */
  opened?: OpenBottle[]
  /** when bottles left the fridges (opened or taken out), for the owner's pace */
  drunk?: { at: number; type: WineType }[]
  /** wine-school lessons done (and answered right) */
  school?: Record<string, boolean>
  /** what to call the owner, and whether to speak to them in the masculine or feminine */
  you?: You
  /** the owner's taste, from the questionnaire and from what they told Alex */
  prefs?: Prefs
  /** wines to buy: put on by hand, or from Alex's "buy again" */
  wish?: Wish[]
  /** price-drop and window alerts already seen (key → when) */
  seen?: Record<string, number>
  updatedAt: number
}

/** A bottle opened and not finished, and how it was closed. */
export type Seal = 'cork' | 'vacuum' | 'coravin'
export interface OpenBottle { id: string; wineId: string; wine: string; at: number; seal: Seal; until: number }

/** What the owner asked to be called (not their user name), and how to speak to them. */
export interface You {
  name?: string
  /** m: in the masculine, f: in the feminine; unset: the plural, as for everyone */
  g?: 'm' | 'f'
  at: number
}

/** A wine on the shopping list, and its price when it went on (to tell when it drops). */
export interface Wish {
  id: string
  /** the wine card itself, so the list keeps it even when no bottle of it is left */
  wine: Wine
  at: number
  price: number
  /** how it got on the list */
  from: 'me' | 'again'
}

/** A wine the owner remembers loving (from the catalogue, or typed in). */
export interface LovedWine { name: string; winery?: string; varietal?: string; type?: WineType; country?: string }

/** What the owner likes: everything optional, everything editable. */
export interface Prefs {
  types?: WineType[]
  /** 1 light · 2 medium · 3 full */
  body?: 1 | 2 | 3
  sweet?: 'dry' | 'off' | 'sweet'
  oak?: 'none' | 'some' | 'lots'
  /** grape ids (kb GRAPES) loved and avoided */
  grapes?: string[]
  avoidGrapes?: string[]
  countries?: string[]
  wineries?: string[]
  loved?: LovedWine[]
  /** a usual bottle, up to ₪ */
  budget?: number
  kosher?: Kashrut
  /** the questionnaire was offered and put off */
  later?: boolean
  at?: number
}

/** The saved state plus a view of the fridge on screen. */
export interface CellarState extends Saved {
  modelId: string
  /** the active fridge's model, with its own shelves */
  model: CoolerModel
  bottles: Bottle[]
  zoneTemps: Record<string, number[]>
}
