import type { CoolerModel, Shelf } from '../lib/types'
import { CATALOG } from './fridges'

/**
 * Cooler catalogue. Shelf layouts and capacities are modelled to be close to
 * each unit's published figures, but they are illustrative: check the
 * manufacturer's spec sheet for exact dimensions.
 */
const rows = (n: number, slots: number, material: Shelf['material'], zone: number): Shelf[] =>
  Array.from({ length: n }, () => ({ slots, material, zone }))

const FEATURED: CoolerModel[] = [
  {
    id: 'haier-hws79gdg',
    brand: 'Haier',
    model: 'HWS79GDG',
    heightCm: 127,
    family: 'Wine Bank 50 Series 7',
    capacity: 79,
    install: 'עומד חופשי · 2 אזורים',
    aspect: 0.42,
    door: 'glass-black',
    zones: [
      { name: 'אזור עליון', min: 5, max: 20, temp: 8, types: ['white', 'sparkling', 'rose', 'dessert'], hue: 'cool' },
      { name: 'אזור תחתון', min: 5, max: 20, temp: 16, types: ['red'], hue: 'warm' },
    ],
    shelves: [
      ...rows(4, 7, 'beech', 0),
      ...rows(6, 7, 'beech', 1),
      { slots: 9, material: 'beech', zone: 1, display: true },
    ],
  },
  {
    id: 'liebherr-uwtes1672',
    brand: 'Liebherr',
    model: 'UWTes 1672',
    heightCm: 82,
    family: 'Vinidor',
    capacity: 34,
    install: 'מתחת לשיש · 2 אזורים',
    aspect: 0.74,
    door: 'steel-glass',
    zones: [
      { name: 'אזור עליון', min: 5, max: 20, temp: 9, types: ['white', 'sparkling', 'rose', 'dessert'], hue: 'cool' },
      { name: 'אזור תחתון', min: 5, max: 20, temp: 15, types: ['red'], hue: 'warm' },
    ],
    shelves: [
      ...rows(2, 6, 'oak', 0),
      ...rows(3, 6, 'oak', 1),
      { slots: 4, material: 'oak', zone: 1, display: true },
    ],
  },
  {
    id: 'eurocave-pure-l',
    brand: 'EuroCave',
    model: 'Pure L',
    heightCm: 182,
    family: 'Pure',
    capacity: 62,
    install: 'עומד חופשי · אזור התיישנות אחד',
    aspect: 0.46,
    door: 'glass',
    zones: [
      { name: 'מרתף התיישנות', min: 9, max: 18, temp: 12, types: ['red', 'white', 'rose', 'sparkling', 'dessert'], hue: 'neutral' },
    ],
    shelves: [
      ...rows(7, 8, 'steel', 0),
      { slots: 6, material: 'oak', zone: 0, display: true },
    ],
  },
  {
    id: 'miele-kwt6322ug',
    brand: 'Miele',
    model: 'KWT 6322 UG',
    heightCm: 82,
    family: 'Built-under',
    capacity: 34,
    install: 'מתחת לשיש · 2 אזורים',
    aspect: 0.74,
    door: 'glass-black',
    zones: [
      { name: 'אזור עליון', min: 5, max: 20, temp: 7, types: ['white', 'sparkling', 'rose', 'dessert'], hue: 'cool' },
      { name: 'אזור תחתון', min: 5, max: 20, temp: 16, types: ['red'], hue: 'warm' },
    ],
    shelves: [
      ...rows(2, 7, 'oak', 0),
      ...rows(4, 5, 'oak', 1),
    ],
  },
]

const same = (a: CoolerModel, b: CoolerModel) => a.brand === b.brand && b.model.replace(/\s+/g, '').startsWith(a.model.replace(/\s+/g, ''))
export const COOLERS: CoolerModel[] = [...FEATURED, ...CATALOG.filter(c => !FEATURED.some(f => same(f, c)))]

/** Models the person added themselves (looked up by Claude or typed in). */
let added: CoolerModel[] = []
export const registerModels = (list: CoolerModel[]) => { added = list }
export const allCoolers = () => [...COOLERS, ...added]
export const coolerById = (id: string) => COOLERS.find(c => c.id === id) ?? added.find(c => c.id === id) ?? COOLERS[0]

// the same object back for the same layout, so the fridge doesn't redraw for nothing
const shaped = new Map<string, CoolerModel>()
/** A fridge's model with the shelves it has at home. */
export function fridgeModel(f: { modelId: string; shelves?: Shelf[] }): CoolerModel {
  const m = coolerById(f.modelId)
  if (!f.shelves?.length) return m
  const k = m.id + '|' + JSON.stringify(f.shelves)
  let hit = shaped.get(k)
  if (!hit) { hit = { ...m, shelves: f.shelves }; if (shaped.size > 40) shaped.clear(); shaped.set(k, hit) }
  return hit
}
