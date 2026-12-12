/**
 * The house label: one label design the whole cellar shares, filled in with
 * each wine's own details. Bottles you scanned keep the label you photographed.
 *
 * Three quiet, elegant designs, drawn on a canvas:
 *   atelier – cotton paper with torn edges, a blind-embossed monogram, gold-foil vintage
 *   linea   – an asymmetric column in a deep muted tone, one gold hairline along the reading edge
 *   deco    – matte black, a fine gold frame with cut corners, engraved capitals
 */
import type { LabelSpec } from './labelSpec'
import type { Wine, WineType } from './types'

export type HouseStyle = 'atelier' | 'linea' | 'deco'
export interface House { style: HouseStyle; lang: 'he' | 'en' }
export const DEFAULT_HOUSE: House = { style: 'atelier', lang: 'he' }
const STYLES: HouseStyle[] = ['atelier', 'linea', 'deco']
export const normHouse = (h?: Partial<House> | null): House => ({
  style: STYLES.includes(h?.style as HouseStyle) ? (h!.style as HouseStyle) : DEFAULT_HOUSE.style,
  lang: h?.lang === 'en' ? 'en' : 'he',
})

export const HOUSE_STYLES: { id: HouseStyle; name: string; hint: string }[] = [
  { id: 'atelier', name: 'אטלייה', hint: 'נייר כותנה, מונוגרמה מוטבעת, בציר בהטבעת זהב' },
  { id: 'linea', name: 'לינאה', hint: 'טור א־סימטרי בגוון עמוק, קו זהב דק לאורך התווית' },
  { id: 'deco', name: 'דקו', hint: 'שחור מט, מסגרת זהב דקה, אותיות חקוקות' },
]

interface Pal { deep: string; ink: string }
/** a muted, deep tone per wine type (used sparingly) */
const PAL: Record<WineType, Pal> = {
  red: { deep: '#3b1119', ink: '#f2e9dc' },
  white: { deep: '#e9e3d3', ink: '#25211b' },
  rose: { deep: '#e7d5cd', ink: '#3a2125' },
  sparkling: { deep: '#161b27', ink: '#efe7d6' },
  dessert: { deep: '#3a2416', ink: '#f2e6d0' },
}

const latin = (s?: string) => !!s && /[a-z]/i.test(s) && !/[֐-׿]/.test(s)
const heb = (s: string) => /[֐-׿]/.test(s)

export interface HouseText { winery: string; name: string[]; varietal: string; place: string; initial: string }

/** Split a long name into two balanced lines. */
function split(name: string, max: number): string[] {
  const w = name.split(' ')
  if (name.length <= max || w.length < 2) return [name]
  let best = 1, diff = Infinity
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length)
    if (d < diff) { diff = d; best = i }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')]
}

export function houseText(w: Wine, lang: House['lang']): HouseText {
  if (lang === 'en') {
    const winery = latin(w.wineryEn) ? w.wineryEn! : latin(w.winery) ? w.winery : ''
    let name = latin(w.nameEn) ? w.nameEn! : w.name
    if (winery && name.toLowerCase().startsWith(winery.toLowerCase() + ' ')) name = name.slice(winery.length + 1)
    return { winery, name: split(name, 16), varietal: latin(w.varietal) ? w.varietal : '', place: '', initial: (winery || name).replace(/^(the|dr\.?|château|domaine)\s+/i, '')[0]?.toUpperCase() ?? 'C' }
  }
  const grapes = w.varietal.split(/\s*,\s*/)
  const varietal = w.varietal.length > 24 ? grapes.slice(0, 2).join(', ') + (grapes.length > 2 ? ' ועוד' : '') : w.varietal
  const winery = w.winery
  const initial = (heb(winery) ? winery.replace(/^(יקבי|יקב|כרמי|דומיין|שאטו)\s+/, '') : winery)[0] ?? 'C'
  return { winery, name: split(w.name, 13), varietal, place: [w.region, w.country].filter(Boolean).join(' · '), initial }
}

/** The metadata the 3D bottle needs (outline on the glass, collar colours); the drawing itself is drawHouse. */
export function houseSpec(w: Wine, h: House): LabelSpec {
  const base = { lines: [{ t: w.name, size: 3, font: 'serif' as const }], house: h, accent: '#b8954a' }
  if (h.style === 'atelier') return { ...base, shape: 'rect', paper: '#f3eee4', ink: '#2a241e', texture: 'paper', neck: 'vintage' }
  if (h.style === 'linea') return { ...base, shape: 'tall', paper: PAL[w.type].deep, ink: PAL[w.type].ink, texture: 'smooth', neck: 'none' }
  return { ...base, shape: 'rect', paper: '#111013', ink: '#d9bd7c', texture: 'black', neck: 'vintage' }
}

/* ── drawing ─────────────────────────────────────────────────────────── */

type Ctx = CanvasRenderingContext2D
type Font = (px: number) => string
const hashS = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
function spacing(ctx: Ctx, px: number) { try { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px` } catch { /* older canvas */ } }

/** Set one line that fits maxW (shrinking from px); returns the size used. */
function line(ctx: Ctx, t: string, x: number, y: number, maxW: number, px: number, font: Font, color: string | CanvasGradient, o: { track?: number; lift?: 'press' | 'foil' | 'none' } = {}) {
  if (!t) return 0
  let p = px
  const tr = o.track ?? 0
  const measure = () => { ctx.font = font(p); spacing(ctx, p * tr); return ctx.measureText(t).width }
  while (p > 8 && measure() > maxW) p -= 1
  ctx.save()
  ctx.direction = heb(t) ? 'rtl' : 'ltr'
  if (o.lift === 'foil') { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = Math.max(1, p / 40); ctx.shadowOffsetY = Math.max(0.6, p / 80) }
  else if (o.lift !== 'none') { ctx.shadowColor = 'rgba(60,40,20,0.18)'; ctx.shadowBlur = Math.max(0.5, p / 60); ctx.shadowOffsetY = Math.max(0.5, p / 90) }
  ctx.fillStyle = color
  ctx.fillText(t, x, y)
  ctx.restore()
  spacing(ctx, 0)
  return p
}

/** The largest size (up to px) at which every line fits maxW, so a two-line name sets in one size. */
function fitAll(ctx: Ctx, lines: string[], maxW: number, px: number, font: Font, track = 0) {
  let p = px
  const wide = () => Math.max(...lines.map(l => { ctx.font = font(p); spacing(ctx, p * track); return ctx.measureText(l).width }))
  while (p > 8 && wide() > maxW) p -= 1
  spacing(ctx, 0)
  return p
}

/** Champagne-gold foil, with a soft light streak. */
function foil(ctx: Ctx, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, '#f4e3b0'); g.addColorStop(0.35, '#cfae62'); g.addColorStop(0.55, '#9f7d38'); g.addColorStop(0.8, '#d9bd7c'); g.addColorStop(1, '#f1dfa8')
  return g
}
function grain(ctx: Ctx, W: number, H: number, seed: number, dark: boolean, n = 2600) {
  let r = seed || 7
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(0,0,0,${dark ? 0.07 : 0.03})` : `rgba(255,255,255,${dark ? 0.025 : 0.06})`
    ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.4, 1 + rnd() * (dark ? 1.4 : 3))
  }
}
function smallPrint(ctx: Ctx, w: Wine, x0: number, x1: number, y: number, color: string, px: number) {
  ctx.save(); ctx.fillStyle = color; ctx.font = `400 ${px}px Heebo`; spacing(ctx, px * 0.12)
  ctx.textAlign = 'left'; ctx.fillText('750 ml', x0, y)
  ctx.textAlign = 'right'; ctx.fillText(`${w.abv}% vol`, x1, y)
  ctx.restore(); spacing(ctx, 0)
}

/** Lay blocks out between top and bottom: free space is shared out by each block's `gap` weight (space above it). */
type Block = { h: number; gap: number; draw: (top: number) => void }
function stack(blocks: Block[], top: number, bottom: number, tail = 1) {
  const used = blocks.reduce((a, b) => a + b.h, 0)
  const weights = blocks.reduce((a, b) => a + b.gap, 0) + tail
  const unit = Math.max(0, bottom - top - used) / weights
  let y = top
  for (const b of blocks) { y += b.gap * unit; b.draw(y); y += b.h }
}

/** Draw the house label for a wine onto a W×H canvas (the label unrolled). */
export function drawHouse(ctx: Ctx, w: Wine, hs: House, W: number, H: number) {
  const h = normHouse(hs)
  const t = houseText(w, h.lang)
  const he = h.lang === 'he'
  const seed = hashS(w.id)
  ctx.clearRect(0, 0, W, H)
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  if (h.style === 'atelier') atelier(ctx, w, t, he, W, H, seed)
  else if (h.style === 'linea') linea(ctx, w, t, he, W, H, seed)
  else deco(ctx, w, t, he, W, H, seed)
}

const F = {
  serif: (he: boolean, wt = 500): Font => px => (he ? `${wt >= 600 ? 700 : wt} ${px}px "Frank Ruhl Libre"` : `${wt >= 600 ? 600 : 500} ${px}px "Cormorant Garamond"`),
  italic: (he: boolean): Font => px => (he ? `400 ${px}px "Frank Ruhl Libre"` : `italic 500 ${px}px "Cormorant Garamond"`),
  caps: (he: boolean): Font => px => (he ? `400 ${px}px Heebo` : `600 ${px}px "Cormorant Garamond"`),
  light: (): Font => px => `300 ${px}px Heebo`,
  bodoni: (italic = false): Font => px => `${italic ? 'italic ' : ''}500 ${px}px "Bodoni Moda"`,
  roman: (wt = 500): Font => px => `${wt} ${px}px Cinzel`,
}

/* atelier: cotton paper, torn edges, a blind-embossed monogram, gold-foil vintage */
function atelier(ctx: Ctx, w: Wine, t: HouseText, he: boolean, W: number, H: number, seed: number) {
  const x0 = W * 0.06, x1 = W * 0.94
  let r = seed
  const j = () => ((r = (r * 16807) % 2147483647) / 2147483647)
  const amp = H * 0.007
  ctx.beginPath(); ctx.moveTo(x0, amp)
  for (let x = x0; x <= x1; x += W / 180) ctx.lineTo(x, amp * (0.2 + j() * j()))
  ctx.lineTo(x1, H - amp)
  for (let x = x1; x >= x0; x -= W / 180) ctx.lineTo(x, H - amp * (0.2 + j() * j()))
  ctx.closePath()
  ctx.fillStyle = '#f3eee4'; ctx.fill()
  ctx.save(); ctx.clip()
  grain(ctx, W, H, seed, false, 4200)
  const shade = ctx.createLinearGradient(0, 0, 0, H); shade.addColorStop(0, 'rgba(255,255,255,0.25)'); shade.addColorStop(1, 'rgba(120,95,60,0.06)')
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H)

  const u = Math.min(H * 0.068, W * 0.085), cx = W / 2, inner = (x1 - x0) * 0.8
  const R = Math.min(W * 0.072, H * 0.06)
  const np = fitAll(ctx, t.name, inner, u * (t.name.length > 1 ? 1.2 : 1.38), F.serif(he))
  const blocks: Block[] = [
    { h: R * 2, gap: 1.1, draw: y => {
      // blind emboss: the paper itself raised, seen only by its light and shadow
      const cy = y + R
      const ring = (dx: number, dy: number, col: string) => {
        ctx.save(); ctx.translate(dx, dy); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.4, R / 18)
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke()
        ctx.lineWidth = Math.max(0.8, R / 40); ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, 0, Math.PI * 2); ctx.stroke()
        ctx.font = heb(t.initial) ? `500 ${R * 1.05}px "Frank Ruhl Libre"` : `italic 500 ${R * 1.15}px "Cormorant Garamond"`
        ctx.textBaseline = 'middle'; ctx.fillText(t.initial, cx, cy + R * 0.04); ctx.textBaseline = 'alphabetic'
        ctx.restore()
      }
      ring(-1.2, -1.2, 'rgba(255,255,255,0.95)')
      ring(1.2, 1.4, 'rgba(90,70,45,0.28)')
      ring(0, 0, '#efe9dd')
    } },
    { h: u * 0.42, gap: 0.9, draw: y => line(ctx, t.winery, cx, y + u * 0.42, inner, u * 0.42, F.caps(he), '#857563', { track: he ? 0.08 : 0.32 }) },
    ...t.name.map((n, i) => ({ h: np * 1.02, gap: i ? 0.05 : 0.35, draw: (y: number) => line(ctx, n, cx, y + np * 0.82, inner, np, F.serif(he), '#211c17') })),
    { h: 2, gap: 0.45, draw: y => { ctx.fillStyle = '#b9a88f'; ctx.fillRect(cx - W * 0.06, y, W * 0.12, 1.2) } },
    ...(t.varietal ? [{ h: u * 0.55, gap: 0.4, draw: (y: number) => line(ctx, t.varietal, cx, y + u * 0.5, inner, u * 0.55, F.italic(he), '#6a5c4e') }] : []),
    { h: u * 0.66, gap: 0.6, draw: y => line(ctx, String(w.vintage), cx, y + u * 0.62, inner, u * 0.66, F.bodoni(), foil(ctx, y, y + u * 0.7), { track: 0.28, lift: 'foil' }) },
    ...(t.place ? [{ h: u * 0.32, gap: 0.35, draw: (y: number) => line(ctx, t.place, cx, y + u * 0.3, inner, u * 0.32, F.light(), '#9a8a77', { track: 0.1, lift: 'none' }) }] : []),
  ]
  stack(blocks, H * 0.05, H * 0.9, 0.9)
  ctx.restore()
  smallPrint(ctx, w, W * 0.13, W * 0.87, H * 0.955, '#a39482', Math.max(10, H * 0.019))
}

/* linea: a deep muted tone, an asymmetric column, one gold hairline along the reading edge */
function linea(ctx: Ctx, w: Wine, t: HouseText, he: boolean, W: number, H: number, seed: number) {
  const P = PAL[w.type]
  const light = w.type === 'white' || w.type === 'rose'
  const x0 = W * 0.06, x1 = W * 0.94
  ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.fillStyle = P.deep; ctx.fill()
  ctx.save(); ctx.clip()
  grain(ctx, W, H, seed, !light, 3000)
  const vg = ctx.createLinearGradient(0, 0, W, 0)
  vg.addColorStop(0, light ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.05)'); vg.addColorStop(1, 'rgba(0,0,0,0.08)')
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)

  const u = Math.min(H * 0.066, W * 0.085)
  const edge = he ? x1 - W * 0.13 : x0 + W * 0.13
  const rule = he ? x1 - W * 0.085 : x0 + W * 0.085
  const colW = (x1 - x0) * 0.7
  const sub = light ? 'rgba(37,33,27,0.62)' : 'rgba(239,231,214,0.62)'
  ctx.fillStyle = foil(ctx, 0, H); ctx.fillRect(rule - 0.75, H * 0.07, 1.5, H * 0.86)
  ctx.textAlign = he ? 'right' : 'left'
  // top: vintage and winery
  line(ctx, String(w.vintage), edge, H * 0.07 + u * 0.95, colW, u * 0.95, F.bodoni(true), light ? '#7a6230' : foil(ctx, H * 0.07, H * 0.07 + u), { lift: light ? 'press' : 'foil', track: 0.04 })
  line(ctx, t.winery, edge, H * 0.07 + u * 1.75, colW, u * 0.36, F.light(), sub, { track: he ? 0.06 : 0.28, lift: 'none' })
  // bottom: the name, grapes and place
  const lines = [...t.name]
  let y = H * 0.9
  const after: [string, number, Font, string][] = []
  if (t.place) after.push([t.place, u * 0.3, F.light(), sub])
  if (t.varietal) after.push([t.varietal, u * 0.5, F.italic(he), sub])
  for (const [s, px, f, c] of after) { line(ctx, s, edge, y, colW, px, f, c, { lift: 'none', track: f === F.light() ? 0.08 : 0 }); y -= px * 1.6 }
  y -= u * 0.35
  const np = fitAll(ctx, lines, colW, u * (lines.length > 1 ? 1.25 : 1.45), he ? F.serif(true) : F.bodoni())
  for (let i = lines.length - 1; i >= 0; i--) {
    line(ctx, lines[i], edge, y, colW, np, he ? F.serif(true) : F.bodoni(), P.ink, { lift: light ? 'press' : 'foil' })
    y -= np * 1.08
  }
  ctx.restore()
  ctx.textAlign = 'center'
  smallPrint(ctx, w, he ? x0 + W * 0.07 : W * 0.2, he ? W * 0.8 : x1 - W * 0.07, H * 0.965, sub, Math.max(10, H * 0.018))
}

/* deco: matte black, a fine gold frame with cut corners, engraved capitals */
function deco(ctx: Ctx, w: Wine, t: HouseText, he: boolean, W: number, H: number, seed: number) {
  const x0 = W * 0.06, x1 = W * 0.94
  ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.fillStyle = '#121014'; ctx.fill()
  ctx.save(); ctx.clip()
  grain(ctx, W, H, seed, true, 3200)
  const g = foil(ctx, 0, H)
  const frame = (ix: number, iy: number, cut: number, lw: number) => {
    const a = x0 + ix, b = x1 - ix, c = iy, d = H - iy
    ctx.beginPath(); ctx.moveTo(a + cut, c); ctx.lineTo(b - cut, c); ctx.lineTo(b, c + cut); ctx.lineTo(b, d - cut); ctx.lineTo(b - cut, d); ctx.lineTo(a + cut, d); ctx.lineTo(a, d - cut); ctx.lineTo(a, c + cut); ctx.closePath()
    ctx.strokeStyle = g; ctx.lineWidth = lw; ctx.stroke()
  }
  const cut = W * 0.06
  frame(W * 0.04, H * 0.035, cut, 1.6)
  frame(W * 0.055, H * 0.035 + W * 0.015, cut * 0.75, 0.8)

  const u = Math.min(H * 0.066, W * 0.082), cx = W / 2, inner = (x1 - x0) * 0.72
  const names = t.name.map(n => (he ? n : n.toUpperCase()))
  const np = fitAll(ctx, names, inner, u * (t.name.length > 1 ? 1.0 : 1.15), he ? F.serif(true) : F.roman(500), he ? 0 : 0.08)
  const ornament = (y: number, half: number) => {
    ctx.fillStyle = g
    ctx.fillRect(cx - half, y - 0.5, half - u * 0.32, 1); ctx.fillRect(cx + u * 0.32, y - 0.5, half - u * 0.32, 1)
    ctx.beginPath(); ctx.moveTo(cx, y - u * 0.17); ctx.lineTo(cx + u * 0.17, y); ctx.lineTo(cx, y + u * 0.17); ctx.lineTo(cx - u * 0.17, y); ctx.closePath(); ctx.fill()
  }
  const blocks: Block[] = [
    { h: u * 0.34, gap: 1, draw: y => ornament(y + u * 0.17, W * 0.14) },
    { h: u * 0.4, gap: 0.7, draw: y => line(ctx, t.winery, cx, y + u * 0.4, inner, u * 0.4, he ? F.caps(true) : F.roman(500), g, { track: he ? 0.12 : 0.34, lift: 'foil' }) },
    ...names.map((n, i) => ({ h: np * 1.1, gap: i ? 0.05 : 0.45, draw: (y: number) => line(ctx, n, cx, y + np * 0.92, inner, np, he ? F.serif(true) : F.roman(500), '#ece2cf', { track: he ? 0 : 0.08, lift: 'foil' }) })),
    ...(t.varietal ? [{ h: u * 0.5, gap: 0.45, draw: (y: number) => line(ctx, t.varietal, cx, y + u * 0.46, inner, u * 0.5, F.italic(he), '#b7aa93', { lift: 'none' }) }] : []),
    { h: 1, gap: 0.45, draw: y => { ctx.fillStyle = g; ctx.fillRect(cx - W * 0.05, y, W * 0.1, 1) } },
    { h: u * 0.6, gap: 0.45, draw: y => line(ctx, String(w.vintage), cx, y + u * 0.58, inner, u * 0.6, F.roman(700), foil(ctx, y, y + u * 0.6), { track: 0.3, lift: 'foil' }) },
  ]
  stack(blocks, H * 0.06, H * 0.88, 1)
  ctx.restore()
  smallPrint(ctx, w, W * 0.17, W * 0.83, H * 0.93, '#8b806d', Math.max(10, H * 0.018))
}
