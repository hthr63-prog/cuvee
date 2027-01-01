/* A wine's colour in the glass: a scale per style, from young to old. Light, so the journal can show a swatch without three.js. */
import type { Wine } from './types'

export const PALE = /sauvignon|סוביניון בלאן|riesling|ריזלינג|פינו גרי|pinot gri|אלבריניו|albari|vermentino|ורמנטינו|קולומבר|colombard|emerald/i
export type RGB = [number, number, number]
const mixRGB = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t) as RGB
/** The colour a wine can take in the glass, from youngest to oldest, with a word for each end and the middle. */
export function hueScale(type: Wine['type']): { stops: [RGB, RGB, RGB]; words: [string, string, string] } {
  switch (type) {
    case 'white': case 'sparkling': return { stops: [[0.97, 0.96, 0.7], [0.97, 0.82, 0.42], [0.93, 0.6, 0.2]], words: ['ירקרק חיוור', 'זהוב', 'ענבר'] }
    case 'rose': return { stops: [[0.98, 0.72, 0.7], [0.97, 0.52, 0.47], [0.96, 0.5, 0.3]], words: ['ורוד חיוור', 'ורוד', 'סלמון'] }
    case 'dessert': return { stops: [[0.97, 0.8, 0.38], [0.95, 0.62, 0.22], [0.78, 0.36, 0.13]], words: ['זהב', 'ענבר', 'חום'] }
    default: return { stops: [[0.58, 0.03, 0.3], [0.68, 0.06, 0.16], [0.82, 0.36, 0.13]], words: ['סגול', 'אדום רובי', 'לבנה'] }
  }
}
/** Where on its scale a wine most likely sits, before anyone has looked. */
export function guessHue(w: Pick<Wine, 'type' | 'varietal' | 'vintage'>): number {
  const age = Math.max(0, new Date().getFullYear() - (w.vintage || new Date().getFullYear()))
  const old = Math.min(1, Math.max(0, (age - 3) / 10))
  if (w.type === 'white') return Math.min(1, (PALE.test(w.varietal || '') ? 0.15 : 0.45) + old * 0.35)
  if (w.type === 'sparkling') return 0.25
  if (w.type === 'rose' || w.type === 'dessert') return 0.5
  return Math.min(1, 0.25 + old * 0.65)
}
export function hueColor(type: Wine['type'], hue: number): RGB {
  const [a, b, c] = hueScale(type).stops
  const h = Math.min(1, Math.max(0, hue))
  return h < 0.5 ? mixRGB(a, b, h * 2) : mixRGB(b, c, h * 2 - 1)
}
/** A flat swatch of that colour, as it reads in a glass of ordinary depth. */
export function swatch(type: Wine['type'], hue: number): string {
  const dist = type === 'red' ? 0.017 : type === 'rose' ? 0.04 : type === 'dessert' ? 0.03 : 0.055
  const k = Math.max(1, 0.025 / dist)
  const [r, g, b] = hueColor(type, hue).map(v => Math.round(Math.pow(v, k) * 255))
  return `rgb(${r} ${g} ${b})`
}

