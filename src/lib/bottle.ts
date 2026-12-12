import type { BottleSize, Kashrut, Wine } from './types'

/** Kashrut and bottle size: labels, and what they mean for a wine. */
export const KASHRUT_LABEL: Record<Kashrut, string> = { kosher: 'כשר', mevushal: 'כשר מבושל', pesach: 'כשר לפסח', no: 'לא כשר' }
export const KASHRUT_ORDER: Kashrut[] = ['kosher', 'mevushal', 'pesach', 'no']

/** What we know of a wine's kashrut: the owner's setting first, then the store's. */
export const kashrutOf = (w: Pick<Wine, 'kashrut' | 'kosher'>): Kashrut | undefined => w.kashrut ?? (w.kosher ? 'kosher' : undefined)
export const isKosher = (w: Pick<Wine, 'kashrut' | 'kosher'>) => { const k = kashrutOf(w); return !!k && k !== 'no' }

export const SIZES: BottleSize[] = [250, 375, 500, 750, 1000, 1500, 3000]
export const SIZE_LABEL: Record<BottleSize, string> = {
  250: 'קטן 250 מ״ל', 375: 'חצי בקבוק 375 מ״ל', 500: '500 מ״ל', 750: 'רגיל 750 מ״ל', 1000: 'ליטר', 1500: 'מגנום 1.5 ל׳', 3000: 'דאבל מגנום 3 ל׳',
}
export const SIZE_SHORT: Record<BottleSize, string> = { 250: '250 מ״ל', 375: '375 מ״ל', 500: '500 מ״ל', 750: '', 1000: 'ליטר', 1500: 'מגנום', 3000: 'דאבל מגנום' }
export const sizeOf = (w: Pick<Wine, 'size'>): BottleSize => w.size ?? 750
/** glasses of 125–150 ml */
export const glasses = (size: number) => Math.round(size / 135)

/**
 * Bigger bottles age slower: less air per ml of wine under the cork, more mass
 * against temperature swings. Small ones move faster. Scales the window's
 * later points from the vintage.
 */
const PACE: Record<number, number> = { 250: 0.6, 375: 0.75, 500: 0.85, 750: 1, 1000: 1.1, 1500: 1.25, 3000: 1.4 }
export function resize<T extends Pick<Wine, 'vintage' | 'peakFrom' | 'peakTo' | 'drinkTo' | 'size'>>(w: T, size: number): T {
  const f = (PACE[size] ?? 1) / (PACE[w.size ?? 750] ?? 1)
  if (f === 1) return { ...w, size: size as BottleSize }
  const at = (x: number) => w.vintage + Math.max(0, Math.round((x - w.vintage) * f))
  return { ...w, size: size as BottleSize, peakFrom: at(w.peakFrom), peakTo: Math.max(at(w.peakTo), at(w.peakFrom)), drinkTo: Math.max(at(w.drinkTo), at(w.peakTo)) }
}
