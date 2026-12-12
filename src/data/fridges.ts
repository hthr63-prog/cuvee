import type { CoolerModel, Shelf, Zone } from '../lib/types'

/**
 * Wine coolers sold by retailers and manufacturers. Each line is
 * [brand, model, series, bottles, temperature zones, install, height cm, width cm].
 * The shelf layout on screen is generated from these figures, so it is close
 * to the real cabinet but not a copy of it: check the maker's spec sheet for
 * exact numbers. A model that isn't listed can be added from the settings.
 */
type Install = 'fs' | 'bi' | 'uc' | 'tc'
type Spec = [string, string, string, number, 1 | 2 | 3, Install, number, number]

const SPECS: Spec[] = [
  // Liebherr
  ['Liebherr', 'WKt 4552 GrandCru', 'GrandCru', 201, 1, 'fs', 165, 75],
  ['Liebherr', 'WKt 5552 GrandCru', 'GrandCru', 253, 1, 'fs', 192, 75],
  ['Liebherr', 'WKt 6451 GrandCru', 'GrandCru', 312, 1, 'fs', 192, 75],
  ['Liebherr', 'WKes 653 GrandCru', 'GrandCru', 12, 1, 'tc', 61, 43],
  ['Liebherr', 'WKb 4612 Barrique', 'Barrique', 196, 1, 'fs', 165, 70],
  ['Liebherr', 'WTes 5872 Vinidor', 'Vinidor', 178, 2, 'fs', 192, 70],
  ['Liebherr', 'WTpes 5972 Vinidor', 'Vinidor', 211, 3, 'fs', 192, 70],
  ['Liebherr', 'WTes 1672 Vinidor', 'Vinidor', 34, 2, 'fs', 89, 43],
  ['Liebherr', 'UWTes 1672 Vinidor', 'Vinidor', 34, 2, 'uc', 82, 60],
  ['Liebherr', 'UWKes 1752 GrandCru', 'GrandCru', 46, 1, 'uc', 82, 60],
  ['Liebherr', 'EWTdf 3553 Vinidor', 'Vinidor', 80, 2, 'bi', 178, 56],
  ['Liebherr', 'EWTgb 2383 Vinidor', 'Vinidor', 51, 2, 'bi', 122, 56],
  ['Liebherr', 'WKEgb 582 GrandCru', 'GrandCru', 18, 1, 'bi', 45, 56],
  ['Liebherr', 'WPbli 5031 GrandCru', 'GrandCru Selection', 200, 1, 'fs', 185, 60],
  // EuroCave
  ['EuroCave', 'Pure S', 'Pure', 99, 1, 'fs', 135, 60],
  ['EuroCave', 'Pure M', 'Pure', 141, 1, 'fs', 162, 68],
  ['EuroCave', 'Revelation S', 'Revelation', 98, 1, 'fs', 135, 60],
  ['EuroCave', 'Revelation M', 'Revelation', 141, 1, 'fs', 162, 68],
  ['EuroCave', 'Revelation L', 'Revelation', 182, 1, 'fs', 182, 68],
  ['EuroCave', 'Premiere L', 'Premiere', 182, 1, 'fs', 182, 68],
  ['EuroCave', 'Royale L', 'Royale', 182, 1, 'fs', 182, 68],
  ['EuroCave', 'Inoa 169', 'Inoa', 169, 2, 'fs', 180, 60],
  ['EuroCave', 'Inoa 59', 'Inoa', 59, 2, 'fs', 140, 60],
  ['EuroCave', 'Compact 59', 'Compact', 38, 2, 'uc', 82, 60],
  ['EuroCave', 'La Petite', 'Compact', 36, 1, 'uc', 82, 60],
  // Vintec
  ['Vintec', 'V20SGES3-BK', 'Classic', 20, 1, 'fs', 85, 30],
  ['Vintec', 'V30SG2E-BK', 'Classic', 30, 2, 'uc', 82, 60],
  ['Vintec', 'V40DG2E-BK', 'Classic', 40, 2, 'uc', 82, 60],
  ['Vintec', 'V110SG2E-BK', 'Classic', 110, 2, 'fs', 152, 60],
  ['Vintec', 'V155SGME-BK', 'Classic', 155, 3, 'fs', 182, 60],
  ['Vintec', 'V190SG2E-BK', 'Classic', 190, 2, 'fs', 182, 70],
  ['Vintec', 'VWD050SBA-X', 'Noble', 50, 2, 'uc', 82, 60],
  ['Vintec', 'VWS121SSA-X', 'Noble', 121, 1, 'fs', 182, 60],
  ['Vintec', 'VWM122SSA-X', 'Noble', 122, 3, 'fs', 182, 60],
  ['Vintec', 'VWD198SBA-X', 'Noble', 198, 2, 'fs', 182, 70],
  // Haier
  ['Haier', 'HWS42GDAU1', 'Wine Bank', 42, 2, 'fs', 104, 50],
  ['Haier', 'HWS49GA', 'Wine Bank', 49, 1, 'fs', 104, 50],
  ['Haier', 'HWS77GDAU1', 'Wine Bank 50', 77, 2, 'fs', 127, 50],
  ['Haier', 'HWS84GA', 'Wine Bank 50', 84, 1, 'fs', 127, 50],
  ['Haier', 'HWS236GDGU1', 'Wine Bank 50', 236, 2, 'fs', 190, 60],
  ['Haier', 'HWS247GDBI', 'Wine Bank 60', 247, 2, 'fs', 190, 60],
  ['Haier', 'HWS38GDAU1', 'Wine Bank 50', 38, 2, 'uc', 82, 60],
  ['Haier', 'HWS58GDGU1', 'Wine Bank 50', 58, 2, 'uc', 82, 60],
  ['Haier', 'WS25GA', 'Wine Bank', 25, 1, 'fs', 86, 50],
  ['Haier', 'WS53GDBI', 'Wine Bank 60', 53, 2, 'bi', 122, 56],
  // Samsung
  ['Samsung', 'RW52DASS1', 'Wine Cellar', 51, 2, 'uc', 85, 60],
  ['Samsung', 'RW33EBSS', 'Wine Cellar', 33, 1, 'fs', 85, 45],
  // LG
  ['LG', 'Signature LSR200W', 'Signature', 65, 3, 'fs', 180, 60],
  ['LG', 'UBWC1521BB', 'Under-counter', 46, 2, 'uc', 87, 60],
  // Bosch / Siemens / Gaggenau / Neff
  ['Bosch', 'KUW20VHF0', 'Serie 6', 21, 1, 'uc', 82, 30],
  ['Bosch', 'KUW21AHG0', 'Serie 6', 44, 2, 'uc', 82, 60],
  ['Bosch', 'KWK16ABGA', 'Serie 8', 199, 2, 'fs', 186, 60],
  ['Bosch', 'KWK36ABGA', 'Serie 8', 44, 2, 'bi', 88, 56],
  ['Siemens', 'KU21WAHG0', 'iQ500', 44, 2, 'uc', 82, 60],
  ['Siemens', 'KW18KATGA', 'iQ700', 199, 2, 'fs', 186, 60],
  ['Siemens', 'KI21WAHG0', 'iQ500', 44, 2, 'bi', 88, 56],
  ['Gaggenau', 'RW 466 364', 'Vario 400', 98, 3, 'bi', 213, 61],
  ['Gaggenau', 'RW 414 364', 'Vario 400', 75, 2, 'bi', 213, 46],
  ['Gaggenau', 'RW 222 262', 'Vario 200', 34, 2, 'bi', 88, 56],
  ['Neff', 'KU9213HG0G', 'N 70', 34, 2, 'uc', 82, 60],
  // Miele
  ['Miele', 'KWT 6834 SGS', 'Freestanding', 178, 3, 'fs', 192, 70],
  ['Miele', 'KWT 6722 iGS', 'Built-in', 83, 3, 'bi', 177, 56],
  ['Miele', 'KWT 6422 iG', 'Built-in', 46, 2, 'bi', 122, 56],
  ['Miele', 'KWT 6112 iG', 'Built-in', 18, 1, 'bi', 45, 56],
  ['Miele', 'KWT 6321 UG', 'Built-under', 34, 2, 'uc', 82, 60],
  ['Miele', 'KWT 2602 Vi', 'MasterCool', 70, 3, 'bi', 213, 61],
  // Electrolux / AEG
  ['Electrolux', 'EWUS052B5B', '500', 52, 2, 'uc', 82, 60],
  ['Electrolux', 'KBW5X', '700', 52, 2, 'uc', 82, 60],
  ['Electrolux', 'EWS1061XSB', 'Freestanding', 18, 1, 'fs', 84, 30],
  ['AEG', 'AWUS052B5B', '7000', 52, 2, 'uc', 82, 60],
  ['AEG', 'AWUD040B8B', '8000', 40, 2, 'uc', 82, 60],
  ['AEG', 'KWE884520M', '8000', 18, 1, 'bi', 45, 56],
  // Smeg / Fisher & Paykel / Sub-Zero / Viking / premium
  ['Smeg', 'CVF338XS', 'Classic', 38, 2, 'uc', 82, 60],
  ['Smeg', 'CVI338RX3', 'Linea', 38, 2, 'bi', 88, 56],
  ['Smeg', 'WF366LDX', 'Freestanding', 36, 2, 'fs', 88, 60],
  ['Fisher & Paykel', 'RS6121WRUK1', 'Series 9', 46, 2, 'bi', 122, 56],
  ['Fisher & Paykel', 'RF306RDWX1', 'Series 7', 32, 2, 'uc', 82, 60],
  ['Fisher & Paykel', 'RS2484VR2K1', 'Series 11', 91, 2, 'bi', 213, 61],
  ['Sub-Zero', 'DEU2450W', 'Designer', 46, 2, 'uc', 87, 61],
  ['Sub-Zero', 'DEC2450W', 'Designer', 86, 2, 'bi', 213, 61],
  ['Sub-Zero', 'DET3050W', 'Designer', 142, 2, 'bi', 213, 76],
  ['Sub-Zero', 'CL2450W', 'Classic', 146, 2, 'bi', 213, 61],
  ['Viking', 'VWUI5240G', '5 Series', 41, 2, 'uc', 87, 61],
  ['Viking', 'VWCI5240G', '5 Series', 119, 2, 'bi', 213, 61],
  ['Thermador', 'T24IW905SP', 'Freedom', 98, 2, 'bi', 213, 61],
  ['Monogram', 'ZIW240NPNII', 'Panel ready', 49, 2, 'bi', 213, 61],
  ['Perlick', 'HP24WS', 'Signature', 32, 1, 'uc', 87, 61],
  ['Perlick', 'HP24DS', 'Signature', 32, 2, 'uc', 87, 61],
  ['U-Line', 'UHWC124', '1 Class', 31, 1, 'uc', 87, 61],
  ['U-Line', 'UHWD124', '1 Class', 31, 2, 'uc', 87, 61],
  ['Marvel', 'MLWC224', 'Professional', 41, 1, 'uc', 87, 61],
  ['Zephyr', 'PRW24C02BG', 'Presrv', 45, 2, 'uc', 87, 60],
  ['Zephyr', 'PRW24F02BG', 'Presrv Full', 151, 2, 'fs', 213, 60],
  ['True Residential', 'TWC-24-L', 'Wine Cabinet', 46, 2, 'uc', 87, 61],
  // La Sommelière / Climadiff / Avintage / Dometic (European specialists)
  ['La Sommelière', 'CTV178', 'Prestige', 178, 1, 'fs', 179, 60],
  ['La Sommelière', 'ECS50.2Z', 'Service', 50, 2, 'fs', 117, 60],
  ['La Sommelière', 'APOGEE 300', 'Apogée', 291, 1, 'fs', 190, 70],
  ['La Sommelière', 'LS38DZ', 'Service', 38, 2, 'fs', 103, 50],
  ['La Sommelière', 'LSBI40', 'Encastrable', 40, 2, 'uc', 82, 60],
  ['Climadiff', 'CLS168', 'Vieillissement', 168, 1, 'fs', 176, 60],
  ['Climadiff', 'CBU51D2B', 'Encastrable', 51, 2, 'uc', 82, 60],
  ['Climadiff', 'CLE18', 'Service', 18, 1, 'fs', 84, 30],
  ['Climadiff', 'CPW204B1', 'Polyvalente', 204, 3, 'fs', 180, 68],
  ['Avintage', 'AVU41TXDPA', 'Encastrable', 41, 2, 'uc', 82, 60],
  ['Avintage', 'AV265VBFA', 'Vieillissement', 265, 1, 'fs', 183, 70],
  ['Dometic', 'E46FG', 'MaCave', 46, 2, 'uc', 82, 60],
  ['Dometic', 'S46G', 'MaCave', 46, 1, 'uc', 82, 60],
  ['Dometic', 'D15', 'MaCave', 15, 1, 'tc', 50, 34],
  ['Dometic', 'S118G', 'MaCave', 118, 1, 'fs', 158, 60],
  // Caso / Klarstein / Hisense / Beko / Candy / Hoover / Teka (value & compact)
  ['Caso', 'WineComfort 24', 'WineComfort', 24, 2, 'fs', 83, 43],
  ['Caso', 'WineComfort 38', 'WineComfort', 38, 2, 'fs', 87, 49],
  ['Caso', 'WineComfort 66', 'WineComfort', 66, 2, 'fs', 107, 54],
  ['Caso', 'WineDuett 21', 'WineDuett', 21, 2, 'fs', 83, 40],
  ['Caso', 'WineChef Pro 126', 'WineChef', 126, 2, 'fs', 153, 60],
  ['Caso', 'WineMaster 24', 'WineMaster', 24, 1, 'fs', 83, 43],
  ['Klarstein', 'Shiraz 42 Duo', 'Shiraz', 42, 2, 'fs', 100, 49],
  ['Klarstein', 'Vinovilla Grande Duo', 'Vinovilla', 107, 2, 'fs', 160, 60],
  ['Klarstein', 'Barossa 40 Duo', 'Barossa', 40, 2, 'uc', 82, 60],
  ['Klarstein', 'Reserva Saloon 18', 'Reserva', 18, 1, 'fs', 64, 35],
  ['Hisense', 'RW17W4NWLG0', 'Freestanding', 17, 1, 'fs', 64, 35],
  ['Hisense', 'RW30D4AJ0', 'Freestanding', 30, 2, 'fs', 85, 49],
  ['Hisense', 'RW12D4NBG0', 'Freestanding', 12, 1, 'tc', 50, 35],
  ['Beko', 'WC2900S', 'Freestanding', 29, 1, 'fs', 85, 49],
  ['Beko', 'BWSD50S', 'Built-under', 41, 2, 'uc', 82, 60],
  ['Candy', 'CWCEL 210/NF', 'Divino', 21, 1, 'fs', 86, 40],
  ['Hoover', 'HWC 150 UKW/N', 'H-Wine 300', 41, 2, 'uc', 82, 60],
  ['Teka', 'RVI 35', 'Built-in', 35, 2, 'bi', 88, 56],
  ['Gorenje', 'XWC660E', 'Built-in', 40, 2, 'bi', 88, 56],
  ['Blomberg', 'WSN 1112', 'Freestanding', 24, 1, 'fs', 85, 45],
  ['Sharp', 'SJ-WS360B', 'Freestanding', 36, 1, 'fs', 86, 49],
  // North-America mass market
  ['Whynter', 'BWR-0922DZ', 'Elite', 92, 2, 'fs', 147, 50],
  ['Whynter', 'BWR-1662DZ', 'Elite', 164, 2, 'fs', 175, 60],
  ['Whynter', 'BWR-461DZ', 'Elite', 46, 2, 'uc', 85, 60],
  ['NewAir', 'AWR-460DB', 'Dual zone', 46, 2, 'fs', 85, 60],
  ['NewAir', 'NWC029SS00', 'Shadow', 29, 2, 'uc', 85, 38],
  ['NewAir', 'AWB-400DB', 'Wine & beverage', 18, 2, 'uc', 85, 60],
  ['Kalamera', 'KRC-46DZB', '24 inch', 46, 2, 'uc', 85, 60],
  ['Kalamera', 'KRC-30DZB', '15 inch', 30, 2, 'uc', 85, 38],
  ['Kalamera', 'KRC-12SS', 'Countertop', 12, 1, 'tc', 50, 30],
  ['Wine Enthusiast', 'VinoView 155', 'VinoView', 155, 1, 'fs', 158, 60],
  ['Wine Enthusiast', 'VinoView 28', 'VinoView', 28, 1, 'fs', 85, 48],
  ['Wine Enthusiast', 'Classic 2.0 46', 'Classic', 46, 2, 'uc', 85, 60],
  ['Ivation', 'IVFWCT181B', 'Countertop', 18, 1, 'fs', 64, 35],
  ['Ivation', 'IVFWCT242DB', 'Dual zone', 24, 2, 'fs', 84, 44],
  ['Allavino', 'VSWR56-2SSRN', 'FlexCount II', 56, 2, 'uc', 87, 60],
  ['Allavino', 'YHWR305-2BWRN', 'Reserva', 305, 2, 'fs', 183, 75],
  ['Vinotemp', 'VT-46TS', 'Connoisseur', 46, 2, 'uc', 87, 60],
  ['Danby', 'DWC040A3BSS', 'Contemporary', 38, 1, 'fs', 86, 54],
  ['Avanti', 'WCF43S3SD', 'Designer', 43, 2, 'fs', 86, 53],
  ['Frigidaire', 'FGWC3833YP', 'Gallery', 38, 1, 'fs', 86, 60],
  ['GE Profile', 'PVD28BYNFS', 'Profile', 46, 2, 'uc', 87, 60],
  ['KitchenAid', 'KUWR314KSS', 'Under-counter', 46, 2, 'uc', 87, 60],
  ['Café', 'CCP06DP3PS1', 'Under-counter', 46, 2, 'uc', 87, 61],
]

const COOL: Zone['types'] = ['white', 'sparkling', 'rose', 'dessert']
const ALL: Zone['types'] = ['red', 'white', 'rose', 'sparkling', 'dessert']

const INSTALL: Record<Install, string> = { fs: 'עומד חופשי', bi: 'אינטגרלי', uc: 'מתחת לשיש', tc: 'שולחני' }
const zonesLabel = (n: number) => (n === 1 ? 'אזור אחד' : `${n} אזורים`)

function zonesFor(n: 1 | 2 | 3): Zone[] {
  if (n === 1) return [{ name: 'אזור התיישנות', min: 5, max: 20, temp: 12, types: ALL, hue: 'neutral' }]
  if (n === 2) return [
    { name: 'אזור עליון', min: 5, max: 20, temp: 8, types: COOL, hue: 'cool' },
    { name: 'אזור תחתון', min: 5, max: 20, temp: 16, types: ['red'], hue: 'warm' },
  ]
  return [
    { name: 'אזור עליון', min: 5, max: 20, temp: 6, types: ['sparkling', 'white'], hue: 'cool' },
    { name: 'אזור אמצעי', min: 5, max: 20, temp: 12, types: ['white', 'rose', 'dessert', 'red'], hue: 'neutral' },
    { name: 'אזור תחתון', min: 5, max: 20, temp: 17, types: ['red'], hue: 'warm' },
  ]
}

/** Shelves that fit the cabinet: one row per ~11 cm of interior, as many bottles across as the width allows. */
export function layoutFor(capacity: number, zones: 1 | 2 | 3, heightCm: number, widthCm: number, premium: boolean): Shelf[] {
  const rows = Math.max(1, Math.min(16, Math.round((heightCm - 22) / 11)))
  const across = Math.max(3, Math.min(9, Math.floor((widthCm - 6) / 7.4)))
  const display = rows >= 6
  const body = display ? rows - 1 : rows
  const per = Math.max(2, Math.min(across, Math.ceil((capacity - (display ? across : 0)) / body)))
  const material: Shelf['material'] = premium ? 'oak' : widthCm >= 60 ? 'beech' : 'steel'
  const split = zones === 1 ? [body] : zones === 2 ? [Math.ceil(body * 0.4), body - Math.ceil(body * 0.4)] : [Math.ceil(body / 3), Math.ceil(body / 3), body - 2 * Math.ceil(body / 3)]
  const out: Shelf[] = []
  split.forEach((n, z) => { for (let i = 0; i < Math.max(1, n); i++) out.push({ slots: per, material, zone: z }) })
  if (display) out.push({ slots: Math.min(9, across + 1), material: 'oak', zone: zones - 1, display: true })
  return out
}

const PREMIUM = new Set(['Liebherr', 'EuroCave', 'Miele', 'Gaggenau', 'Sub-Zero', 'La Sommelière', 'Vintec', 'Fisher & Paykel', 'Thermador', 'Monogram', 'Perlick'])
const STEEL = new Set(['Liebherr', 'Miele', 'Gaggenau', 'Sub-Zero', 'Viking', 'Thermador', 'Perlick', 'Fisher & Paykel', 'True Residential', 'Zephyr'])

export const slugOf = (brand: string, model: string) => `${brand}-${model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function buildModel(brand: string, model: string, family: string, capacity: number, zones: 1 | 2 | 3, install: Install, heightCm: number, widthCm: number, id = slugOf(brand, model)): CoolerModel {
  return {
    id, brand, model, family, capacity, heightCm,
    install: `${INSTALL[install]} · ${zonesLabel(zones)}`,
    aspect: Math.max(0.28, Math.min(1.1, widthCm / heightCm)),
    door: STEEL.has(brand) ? 'steel-glass' : PREMIUM.has(brand) ? 'glass' : 'glass-black',
    zones: zonesFor(zones),
    shelves: layoutFor(capacity, zones, heightCm, widthCm, PREMIUM.has(brand)),
  }
}

export const CATALOG: CoolerModel[] = SPECS.map(([b, m, f, c, z, i, h, w]) => buildModel(b, m, f, c, z, i, h, w))
export type { Install }
