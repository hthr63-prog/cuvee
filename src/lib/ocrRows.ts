/**
 * A wine list as the camera reads it is words scattered on a page: the name on one side, the
 * glass and bottle prices in columns far away on the other, dotted leaders between, and the
 * page a little tilted. This puts each word back on its row, straightens the tilt, drops the
 * leaders and the noise, and writes the rows as lines of text ("name 2019 68 380").
 */
export interface Word { text: string; conf: number; x0: number; y0: number; x1: number; y1: number }
export interface Line { words: Word[]; baseline?: { x0: number; y0: number; x1: number; y1: number } }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0 }

/** Leaders, rules and smudges: dots, dashes, lone marks, and short low-confidence scraps. */
function noise(w: Word): boolean {
  const t = w.text.replace(/[\u200e\u200f]/g, '').trim()
  if (!t) return true
  if (/^[.\-_–—…·•:;,'"`~=+*^|\\/<>()[\]{}§»«@#!?%&]+$/.test(t)) return true
  if (/^\d+$/.test(t)) return w.conf < 30
  if (/[א-ת]/.test(t)) return w.conf < 25 && t.length < 3
  // Latin: real words in a list are confident; leader dots read as "ee", "nnn", "iii"
  if (/^[A-Za-z.]+$/.test(t)) return w.conf < 55 || /^(.)\1+\.?$/i.test(t.replace(/\./g, '')) || (t.length <= 3 && w.conf < 75)
  return w.conf < 40
}

const clean = (t: string) => t.replace(/[\u200e\u200f]/g, '').replace(/^[.\-_–—…·•:;,|]+|[.\-_–—…·•:;,|]+$/g, '').trim()

const overlap = (a: Word, b: Word) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
const area = (w: Word) => (w.x1 - w.x0) * (w.y1 - w.y0)

/**
 * The page's words, and (from a second, digits-only reading) its numbers: a price standing alone
 * in a column is read more surely that way. A number from the second reading counts only where
 * the first saw no letters, and it replaces the first reading's number in the same place.
 */
export function rows(lines: Line[], digits: Word[] = []): string[] {
  let words = lines.flatMap(l => l.words).filter(w => !noise(w))
  const isNum = (w: Word) => /^\d+$/.test(clean(w.text))
  const extra = digits.filter(d => isNum(d) && d.conf >= 45 && !words.some(w => !isNum(w) && overlap(w, d) > area(d) * 0.3))
  words = [...words.filter(w => !isNum(w) || !extra.some(d => overlap(w, d) > Math.min(area(w), area(d)) * 0.3)), ...extra]
  if (!words.length) return []
  // the tilt, from the longer lines' baselines
  const slopes = lines.map(l => l.baseline).filter((b): b is NonNullable<Line['baseline']> => !!b && b.x1 - b.x0 > 120).map(b => (b.y1 - b.y0) / (b.x1 - b.x0)).filter(s => Math.abs(s) < 0.2)
  const tilt = slopes.length ? median(slopes) : 0
  const h = median(words.map(w => w.y1 - w.y0)) || 20
  const at = (w: Word) => ({ w, y: (w.y0 + w.y1) / 2 - tilt * ((w.x0 + w.x1) / 2), x: (w.x0 + w.x1) / 2 })
  const placed = words.map(at).sort((a, b) => a.y - b.y)
  // words whose straightened middles are within about half a line of each other share a row
  const groups: { y: number; ws: ReturnType<typeof at>[] }[] = []
  for (const p of placed) {
    const g = groups[groups.length - 1]
    if (g && Math.abs(p.y - g.y) < h * 0.6) { g.ws.push(p); g.y = median(g.ws.map(x => x.y)) } else groups.push({ y: p.y, ws: [p] })
  }
  return groups.map(g => {
    const ws = g.ws.sort((a, b) => b.x - a.x) // right to left: the Hebrew reading order
    const text = ws.filter(p => !/^\d+([.,]\d+)?$/.test(clean(p.w.text))).map(p => clean(p.w.text)).filter(Boolean)
    // a Latin name reads left to right inside the row
    const latin = text.length && text.every(t => !/[א-ת]/.test(t))
    const name = (latin ? [...text].reverse() : text).join(' ')
    // numbers: a year belongs to the name; the rest are prices, the glass before the bottle (left side = smaller x)
    const nums = ws.map(p => clean(p.w.text)).filter(t => /^\d+([.,]\d+)?$/.test(t))
    return [name, ...nums].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  }).filter(r => /[A-Za-zא-ת]{2}|\d{2,}/.test(r))
}
