/**
 * A wine label described as data, so each bottle can carry its own design
 * instead of one of a few templates: the label's outline on the glass, the
 * paper, the emblem, and the lines of text top to bottom with their typeface.
 * Specs come from data/labels.ts for the sample wines, and from Claude for any
 * other wine (read off the photo, or from what Claude knows about the label).
 */

export type LabelFont = 'roman' | 'serif' | 'didone' | 'script' | 'garamond' | 'sans' | 'condensed' | 'blackletter' | 'hebrew'
export type Emblem = 'none' | 'chateau' | 'crest' | 'crown' | 'star' | 'sun' | 'mountains' | 'vine' | 'grapes' | 'wings' | 'tulip' | 'tower' | 'monogram' | 'tree' | 'wave' | 'medal' | 'flourish'
export type Ink = 'ink' | 'accent' | 'gold'

export interface LabelLine {
  t: string                 // text as printed; {vintage} is replaced by the bottle's vintage
  size: number              // 1 (tiny legal text) … 6 (dominant name)
  font: LabelFont
  color?: Ink
  caps?: boolean
  italic?: boolean
  bold?: boolean
  track?: number            // letter spacing, 0 … 3
}

export interface LabelSpec {
  shape: 'rect' | 'tall' | 'short' | 'wide' | 'shield' | 'oval' | 'arch'
  paper: string
  ink: string
  accent: string
  texture?: 'paper' | 'smooth' | 'kraft' | 'linen' | 'black' | 'foil'
  border?: 'none' | 'thin' | 'double' | 'ornate' | 'gold'
  band?: { pos: 'top' | 'bottom' | 'left' | 'right' | 'middle'; color: string } | null
  emblem?: Emblem
  /** where the emblem sits: index among the lines (0 = above the first), or behind everything */
  emblemAt?: number | 'background'
  emblemSize?: 1 | 2 | 3
  emblemColor?: Ink
  align?: 'center' | 'left' | 'right'
  lines: LabelLine[]
  neck?: 'none' | 'vintage' | 'name'
  /** drawn by the house-label designer instead of this layout */
  house?: import('./house').House
}

const FONTS: LabelFont[] = ['roman', 'serif', 'didone', 'script', 'garamond', 'sans', 'condensed', 'blackletter', 'hebrew']
const EMBLEMS: Emblem[] = ['none', 'chateau', 'crest', 'crown', 'star', 'sun', 'mountains', 'vine', 'grapes', 'wings', 'tulip', 'tower', 'monogram', 'tree', 'wave', 'medal', 'flourish']
const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d)
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

/** Make a spec that came from outside (Claude, the account copy) safe to draw. */
export function cleanSpec(v: unknown): LabelSpec | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const lines = Array.isArray(o.lines) ? o.lines : []
  const out: LabelSpec = {
    shape: pick(o.shape, ['rect', 'tall', 'short', 'wide', 'shield', 'oval', 'arch'] as const, 'rect'),
    paper: hex(o.paper, '#f2ead8'), ink: hex(o.ink, '#231b17'), accent: hex(o.accent, '#8c1c1f'),
    texture: pick(o.texture, ['paper', 'smooth', 'kraft', 'linen', 'black', 'foil'] as const, 'paper'),
    border: pick(o.border, ['none', 'thin', 'double', 'ornate', 'gold'] as const, 'none'),
    band: o.band && typeof o.band === 'object' ? { pos: pick((o.band as Record<string, unknown>).pos, ['top', 'bottom', 'left', 'middle'] as const, 'bottom'), color: hex((o.band as Record<string, unknown>).color, '#8c1c1f') } : null,
    emblem: pick(o.emblem, EMBLEMS, 'none'),
    emblemAt: o.emblemAt === 'background' ? 'background' : Math.max(0, Math.min(12, Math.round(Number(o.emblemAt) || 0))),
    emblemSize: ([1, 2, 3] as const).includes(Number(o.emblemSize) as 1) ? (Number(o.emblemSize) as 1 | 2 | 3) : 2,
    emblemColor: pick(o.emblemColor, ['ink', 'accent', 'gold'] as const, 'ink'),
    align: o.align === 'left' ? 'left' : 'center',
    neck: pick(o.neck, ['none', 'vintage', 'name'] as const, 'vintage'),
    lines: lines.slice(0, 9).filter(l => l && typeof l === 'object' && typeof (l as LabelLine).t === 'string' && (l as LabelLine).t.trim()).map(l => {
      const x = l as Record<string, unknown>
      return {
        t: String(x.t).slice(0, 60), size: Math.max(1, Math.min(6, Math.round(Number(x.size) || 2))),
        font: pick(x.font, FONTS, 'serif'), color: pick(x.color, ['ink', 'accent', 'gold'] as const, 'ink'),
        caps: !!x.caps, italic: !!x.italic, bold: !!x.bold, track: Math.max(0, Math.min(3, Number(x.track) || 0)),
      }
    }),
  }
  return out.lines.length ? out : undefined
}

/** How Claude is asked to describe a label (shared by the photo and the knowledge prompts). */
export const SPEC_SCHEMA = `"labelSpec": the FRONT LABEL's real design, as faithfully as you can, {
  "shape": "rect|tall|short|wide|shield|oval|arch" (outline of the label on the glass; tall = covers most of the body, short = small strip),
  "paper": "#hex", "ink": "#hex main text colour", "accent": "#hex second colour",
  "texture": "paper|smooth|kraft|linen|black|foil", "border": "none|thin|double|ornate|gold",
  "band": null or {"pos":"top|bottom|left|middle","color":"#hex"} (a coloured stripe),
  "emblem": "none|chateau|crest|crown|star|sun|mountains|vine|grapes|wings|tulip|tower|monogram|tree|wave|medal" (closest to the label's picture or logo),
  "emblemAt": index among the lines where the emblem sits (0 = above the first line) or "background", "emblemSize": 1|2|3, "emblemColor": "ink|accent|gold",
  "align": "center|left",
  "lines": [ the text printed on the front label, top to bottom, in its original language and spelling, max 8 lines:
    {"t": "text (write the year as {vintage})", "size": 1-6 (6 = the dominant word), "font": "roman (Trajan-like capitals)|serif|didone (Bodoni)|script|garamond|sans|condensed|blackletter|hebrew", "color": "ink|accent|gold", "caps": bool, "italic": bool, "bold": bool, "track": 0-3 letter spacing} ],
  "neck": "none|vintage|name" }`

/* ── drawing ──────────────────────────────────────────────────────────── */

const FAMILY: Record<LabelFont, (px: number, l: LabelLine) => string> = {
  roman: (p, l) => `${l.bold ? 700 : 500} ${p}px Cinzel`,
  serif: (p, l) => `${l.italic ? 'italic ' : ''}${l.bold ? 900 : 500} ${p}px "Playfair Display"`,
  didone: (p, l) => `${l.italic ? 'italic ' : ''}${l.bold ? 700 : 500} ${p}px "Bodoni Moda"`,
  script: p => `400 ${p}px "Pinyon Script"`,
  garamond: (p, l) => `${l.italic ? 'italic ' : ''}${l.bold ? 600 : 500} ${p}px "Cormorant Garamond"`,
  sans: (p, l) => `${l.bold ? 800 : 500} ${p}px Heebo`,
  condensed: (p, l) => `${l.bold ? 700 : 500} ${p}px Oswald`,
  blackletter: p => `400 ${p}px UnifrakturMaguntia`,
  hebrew: (p, l) => `${l.bold ? 700 : 500} ${p}px "Frank Ruhl Libre"`,
}
export const LABEL_FONTS = [
  '500 40px Cinzel', '700 40px Cinzel', '500 40px "Playfair Display"', '900 40px "Playfair Display"', 'italic 500 40px "Playfair Display"',
  '500 40px "Bodoni Moda"', '700 40px "Bodoni Moda"', 'italic 500 40px "Bodoni Moda"', '400 40px "Pinyon Script"',
  '500 40px "Cormorant Garamond"', '600 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"',
  '500 40px Heebo', '800 40px Heebo', '500 40px Oswald', '700 40px Oswald', '400 40px UnifrakturMaguntia', '500 40px "Frank Ruhl Libre"', '700 40px "Frank Ruhl Libre"',
]
const SIZE = [0, 0.5, 0.72, 1, 1.45, 2.1, 3]
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255 }
const hashS = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

function goldGrad(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, '#f3dc94'); g.addColorStop(0.45, '#c79a3c'); g.addColorStop(0.55, '#a87a24'); g.addColorStop(1, '#e8c874')
  return g
}

/** Outline of the label (non-rectangular labels leave the glass bare around them). */
function outline(ctx: CanvasRenderingContext2D, s: LabelSpec, W: number, H: number, deckle = false) {
  ctx.beginPath()
  if (s.shape === 'shield') {
    // Dom Pérignon-style escutcheon: flat top with notched corners, curved point at the bottom
    const x0 = W * 0.16, x1 = W * 0.84, n = W * 0.04
    ctx.moveTo(x0 + n, H * 0.03); ctx.lineTo(x1 - n, H * 0.03); ctx.lineTo(x1, H * 0.03 + n)
    ctx.lineTo(x1, H * 0.62)
    ctx.bezierCurveTo(x1, H * 0.8, W * 0.62, H * 0.88, W / 2, H * 0.97)
    ctx.bezierCurveTo(W * 0.38, H * 0.88, x0, H * 0.8, x0, H * 0.62)
    ctx.lineTo(x0, H * 0.03 + n); ctx.closePath()
  } else if (s.shape === 'oval') {
    ctx.ellipse(W / 2, H / 2, W * 0.36, H * 0.47, 0, 0, Math.PI * 2)
  } else if (s.shape === 'arch') {
    const x0 = W * 0.12, x1 = W * 0.88, r = (x1 - x0) / 2
    ctx.moveTo(x0, H * 0.98); ctx.lineTo(x0, H * 0.02 + r * 0.55)
    ctx.ellipse(W / 2, H * 0.02 + r * 0.55, r, r * 0.55, 0, Math.PI, 0)
    ctx.lineTo(x1, H * 0.98); ctx.closePath()
  } else if (deckle && (s.texture ?? 'paper') !== 'smooth' && s.texture !== 'foil' && s.texture !== 'black') {
    // hand-made paper: the top and bottom edges are torn, not cut
    const x0 = W * 0.06, x1 = W * 0.94
    let r = 97
    const j = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    const amp = H * 0.006
    ctx.moveTo(x0, amp)
    for (let x = x0; x <= x1; x += W / 160) ctx.lineTo(x, amp * (0.3 + j() * j()))
    ctx.lineTo(x1, H - amp)
    for (let x = x1; x >= x0; x -= W / 160) ctx.lineTo(x, H - amp * (0.3 + j() * j()))
    ctx.closePath()
  } else {
    ctx.rect(W * 0.06, 0, W * 0.88, H)
  }
}

function surface(ctx: CanvasRenderingContext2D, s: LabelSpec, W: number, H: number, seed: number) {
  const t = s.texture ?? 'paper'
  if (t === 'foil') {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, s.paper); g.addColorStop(0.45, '#ffffff'); g.addColorStop(0.55, s.paper); g.addColorStop(1, s.paper)
    ctx.fillStyle = s.paper; ctx.fill(); ctx.globalAlpha = 0.35; ctx.fillStyle = g; ctx.fill(); ctx.globalAlpha = 1
    return
  }
  ctx.fillStyle = s.paper; ctx.fill()
  let r = seed || 1
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647)
  if (t === 'linen') {
    ctx.globalAlpha = 0.06; ctx.strokeStyle = '#000'
    for (let x = 0; x < W; x += 4) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
    for (let y = 0; y < H; y += 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
    ctx.globalAlpha = 1
  }
  if (t !== 'smooth') {
    const n = t === 'kraft' ? 5000 : t === 'black' ? 1500 : 2600
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = rnd() > 0.5 ? `rgba(0,0,0,${t === 'kraft' ? 0.07 : 0.035})` : `rgba(255,255,255,${t === 'black' ? 0.025 : 0.05})`
      ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * (t === 'kraft' ? 5 : 2))
    }
  }
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.75)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, t === 'black' ? 'rgba(0,0,0,0.3)' : 'rgba(60,40,20,0.14)')
  ctx.fillStyle = g; ctx.fill()
}

/* emblems: engraved line art, drawn into a box centred on (cx, cy) of height h */
type Pen = { ctx: CanvasRenderingContext2D; cx: number; cy: number; h: number; w: number; col: string | CanvasGradient; seed: number; text: string }
const E: Record<Exclude<Emblem, 'none'>, (p: Pen) => void> = {
  chateau({ ctx, cx, cy, h, w: room }) {
    const r = Math.min(h / 2, room / 4), b = cy + r * 0.55
    ctx.lineWidth = Math.max(1.2, h / 70)
    ctx.beginPath()
    ctx.moveTo(cx - r * 1.5, b); ctx.lineTo(cx + r * 1.5, b)
    // wings
    ctx.moveTo(cx - r * 1.4, b); ctx.lineTo(cx - r * 1.4, cy - r * 0.05); ctx.lineTo(cx - r * 0.45, cy - r * 0.05); ctx.lineTo(cx - r * 0.45, b)
    ctx.moveTo(cx + r * 1.4, b); ctx.lineTo(cx + r * 1.4, cy - r * 0.05); ctx.lineTo(cx + r * 0.45, cy - r * 0.05); ctx.lineTo(cx + r * 0.45, b)
    // roofs
    ctx.moveTo(cx - r * 1.45, cy - r * 0.05); ctx.lineTo(cx - r * 0.95, cy - r * 0.35); ctx.lineTo(cx - r * 0.42, cy - r * 0.05)
    ctx.moveTo(cx + r * 1.45, cy - r * 0.05); ctx.lineTo(cx + r * 0.95, cy - r * 0.35); ctx.lineTo(cx + r * 0.42, cy - r * 0.05)
    // central pavilion with pediment and columns
    ctx.moveTo(cx - r * 0.45, b); ctx.lineTo(cx - r * 0.45, cy - r * 0.2); ctx.lineTo(cx + r * 0.45, cy - r * 0.2); ctx.lineTo(cx + r * 0.45, b)
    ctx.moveTo(cx - r * 0.52, cy - r * 0.2); ctx.lineTo(cx, cy - r * 0.55); ctx.lineTo(cx + r * 0.52, cy - r * 0.2)
    for (let i = -2; i <= 2; i++) { ctx.moveTo(cx + i * r * 0.18, cy - r * 0.15); ctx.lineTo(cx + i * r * 0.18, b - r * 0.12) }
    ctx.moveTo(cx - r * 0.6, b - r * 0.06); ctx.lineTo(cx + r * 0.6, b - r * 0.06)
    ctx.stroke()
    // windows
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) ctx.strokeRect(cx + s * r * (0.62 + i * 0.27) - r * 0.06, cy + r * 0.12, r * 0.12, r * 0.2)
    // trees and ground hatching
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * r * 1.75, b - r * 0.3, r * 0.18, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke() }
    ctx.lineWidth = Math.max(0.8, h / 120)
    for (let i = 0; i < 22; i++) { ctx.beginPath(); ctx.moveTo(cx - r * 1.6 + i * r * 0.15, b + r * 0.08); ctx.lineTo(cx - r * 1.52 + i * r * 0.15, b + r * 0.22); ctx.stroke() }
  },
  crest({ ctx, cx, cy, h }) {
    const w = h * 0.42
    ctx.lineWidth = Math.max(1.4, h / 60)
    ctx.beginPath(); ctx.moveTo(cx - w, cy - h * 0.42); ctx.lineTo(cx + w, cy - h * 0.42); ctx.lineTo(cx + w, cy + h * 0.02)
    ctx.quadraticCurveTo(cx + w, cy + h * 0.36, cx, cy + h * 0.48); ctx.quadraticCurveTo(cx - w, cy + h * 0.36, cx - w, cy + h * 0.02); ctx.closePath(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx - w, cy + h * 0.05); ctx.lineTo(cx, cy - h * 0.2); ctx.lineTo(cx + w, cy + h * 0.05); ctx.stroke()
    for (const [x, y] of [[-0.5, -0.3], [0.5, -0.3], [0, 0.2]]) { ctx.beginPath(); ctx.arc(cx + x * w, cy + y * h, h * 0.05, 0, Math.PI * 2); ctx.fill() }
  },
  crown({ ctx, cx, cy, h }) {
    const w = h * 0.7
    ctx.beginPath(); ctx.moveTo(cx - w / 2, cy + h * 0.3); ctx.lineTo(cx - w / 2, cy - h * 0.1)
    ctx.lineTo(cx - w / 4, cy + h * 0.08); ctx.lineTo(cx, cy - h * 0.32); ctx.lineTo(cx + w / 4, cy + h * 0.08); ctx.lineTo(cx + w / 2, cy - h * 0.1); ctx.lineTo(cx + w / 2, cy + h * 0.3); ctx.closePath(); ctx.fill()
    for (const x of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.arc(cx + x * w, cy + (x ? -h * 0.13 : -h * 0.36), h * 0.06, 0, Math.PI * 2); ctx.fill() }
    ctx.fillRect(cx - w / 2, cy + h * 0.34, w, h * 0.06)
  },
  star({ ctx, cx, cy, h }) {
    const R = h * 0.48, r = R * 0.32
    ctx.beginPath()
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 2, d = i % 2 ? r : R; ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d) }
    ctx.closePath(); ctx.fill()
  },
  sun({ ctx, cx, cy, h }) {
    const r = h * 0.18
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = Math.max(1.2, h / 70)
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, l = i % 2 ? 0.36 : 0.48; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 1.3); ctx.lineTo(cx + Math.cos(a) * h * l, cy + Math.sin(a) * h * l); ctx.stroke() }
  },
  mountains({ ctx, cx, cy, h, w: room }) {
    // a ridge line: a main range in front, a fainter one behind
    const w = Math.min(h * 2.6, room)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    const ridge = (pts: number[][], y0: number, k: number, alpha: number, lw: number) => {
      ctx.globalAlpha = alpha; ctx.lineWidth = lw
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * w, y0 - y * h * k) : ctx.moveTo(cx + x * w, y0 - y * h * k)))
      ctx.stroke()
    }
    const back = [[-0.5, 0.05], [-0.36, 0.3], [-0.26, 0.2], [-0.1, 0.5], [0.04, 0.34], [0.2, 0.46], [0.36, 0.22], [0.5, 0.08]]
    const front = [[-0.5, 0], [-0.38, 0.18], [-0.3, 0.12], [-0.16, 0.42], [-0.06, 0.28], [0.08, 0.6], [0.2, 0.34], [0.3, 0.4], [0.42, 0.14], [0.5, 0.04]]
    ridge(back, cy + h * 0.14, 0.9, 0.45, Math.max(1, h / 90))
    ridge(front, cy + h * 0.3, 1, 1, Math.max(1.3, h / 55))
    ctx.globalAlpha = 1
  },
  vine({ ctx, cx, cy, h }) {
    ctx.lineWidth = Math.max(1.2, h / 60)
    ctx.beginPath(); ctx.moveTo(cx - h * 0.9, cy + h * 0.1)
    ctx.bezierCurveTo(cx - h * 0.4, cy - h * 0.3, cx + h * 0.3, cy + h * 0.4, cx + h * 0.9, cy - h * 0.1); ctx.stroke()
    for (const [x, y, a] of [[-0.5, -0.05, -0.6], [0.05, 0.1, 0.4], [0.55, 0.02, -0.3]]) {
      ctx.save(); ctx.translate(cx + x * h, cy + y * h); ctx.rotate(a)
      ctx.beginPath(); ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-h * 0.22, -h * 0.05, -h * 0.2, -h * 0.35, 0, -h * 0.38); ctx.bezierCurveTo(h * 0.2, -h * 0.35, h * 0.22, -h * 0.05, 0, 0); ctx.fill(); ctx.restore()
    }
  },
  grapes({ ctx, cx, cy, h }) {
    const r = h * 0.085
    const rows = [4, 4, 3, 3, 2, 1]
    rows.forEach((n, i) => { for (let j = 0; j < n; j++) { ctx.beginPath(); ctx.arc(cx + (j - (n - 1) / 2) * r * 1.9, cy - h * 0.25 + i * r * 1.65, r, 0, Math.PI * 2); ctx.fill() } })
    ctx.lineWidth = Math.max(1.2, h / 60); ctx.beginPath(); ctx.moveTo(cx, cy - h * 0.34); ctx.quadraticCurveTo(cx + h * 0.05, cy - h * 0.46, cx + h * 0.16, cy - h * 0.5); ctx.stroke()
  },
  wings({ ctx, cx, cy, h }) {
    // a small figure between two swept wings
    ctx.lineWidth = Math.max(1, h / 80)
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(cx + s * h * 0.06, cy - h * 0.05 + i * h * 0.05)
      ctx.quadraticCurveTo(cx + s * h * (0.3 + i * 0.03), cy - h * (0.45 - i * 0.03), cx + s * h * (0.62 - i * 0.07), cy - h * (0.32 - i * 0.1)); ctx.stroke()
    }
    ctx.beginPath(); ctx.arc(cx, cy - h * 0.28, h * 0.07, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(cx - h * 0.07, cy - h * 0.18); ctx.lineTo(cx + h * 0.07, cy - h * 0.18); ctx.lineTo(cx + h * 0.14, cy + h * 0.42); ctx.lineTo(cx - h * 0.14, cy + h * 0.42); ctx.closePath(); ctx.fill()
  },
  tulip({ ctx, cx, cy, h }) {
    ctx.lineWidth = Math.max(1.4, h / 50)
    ctx.beginPath(); ctx.moveTo(cx, cy + h * 0.48); ctx.quadraticCurveTo(cx + h * 0.04, cy + h * 0.1, cx, cy - h * 0.02); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy + h * 0.3); ctx.quadraticCurveTo(cx - h * 0.3, cy + h * 0.2, cx - h * 0.28, cy - h * 0.05); ctx.quadraticCurveTo(cx - h * 0.12, cy + h * 0.15, cx, cy + h * 0.3); ctx.fill()
    ctx.beginPath(); ctx.moveTo(cx - h * 0.2, cy - h * 0.1); ctx.lineTo(cx - h * 0.22, cy - h * 0.42); ctx.lineTo(cx - h * 0.08, cy - h * 0.28); ctx.lineTo(cx, cy - h * 0.48)
    ctx.lineTo(cx + h * 0.08, cy - h * 0.28); ctx.lineTo(cx + h * 0.22, cy - h * 0.42); ctx.lineTo(cx + h * 0.2, cy - h * 0.1); ctx.quadraticCurveTo(cx, cy + h * 0.06, cx - h * 0.2, cy - h * 0.1); ctx.fill()
  },
  tower({ ctx, cx, cy, h }) {
    const w = h * 0.3
    ctx.lineWidth = Math.max(1.2, h / 60)
    ctx.strokeRect(cx - w / 2, cy - h * 0.25, w, h * 0.72)
    for (let i = 0; i < 4; i++) ctx.fillRect(cx - w / 2 - w * 0.08 + i * w * 0.36, cy - h * 0.36, w * 0.18, h * 0.11)
    ctx.beginPath(); ctx.arc(cx, cy + h * 0.47, w * 0.28, Math.PI, 0); ctx.fill()
    ctx.fillRect(cx - w * 0.06, cy - h * 0.12, w * 0.12, h * 0.16)
  },
  monogram({ ctx, cx, cy, h, text }) {
    ctx.lineWidth = Math.max(1.4, h / 60)
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.46, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.4, 0, Math.PI * 2); ctx.stroke()
    const ini = text.replace(/[^A-Za-zÀ-ÿ ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || 'W'
    ctx.font = `500 ${Math.round(h * (ini.length > 1 ? 0.38 : 0.5))}px "Playfair Display"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(ini, cx, cy + h * 0.02); ctx.textBaseline = 'alphabetic'
  },
  tree({ ctx, cx, cy, h }) {
    ctx.lineWidth = Math.max(1.6, h / 45)
    ctx.beginPath(); ctx.moveTo(cx, cy + h * 0.48); ctx.lineTo(cx, cy - h * 0.05); ctx.stroke()
    for (const [x, y, r] of [[0, -0.22, 0.24], [-0.22, -0.05, 0.18], [0.22, -0.05, 0.18], [-0.12, -0.36, 0.14], [0.13, -0.34, 0.14]]) { ctx.beginPath(); ctx.arc(cx + x * h, cy + y * h, r * h, 0, Math.PI * 2); ctx.fill() }
  },
  wave({ ctx, cx, cy, h }) {
    ctx.lineWidth = Math.max(1.2, h / 60)
    for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const x = cx - h + (2 * h * i) / 40; ctx.lineTo(x, cy + (k - 1) * h * 0.2 + Math.sin(i * 0.5 + k) * h * 0.06) } ctx.stroke() }
  },
  flourish({ ctx, cx, cy, h, w }) {
    // a hairline rule with a small diamond at its centre
    const half = Math.min(w * 0.32, h * 2.2)
    ctx.lineWidth = Math.max(1, h / 34)
    ctx.beginPath(); ctx.moveTo(cx - half, cy); ctx.lineTo(cx - h * 0.3, cy); ctx.moveTo(cx + h * 0.3, cy); ctx.lineTo(cx + half, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - h * 0.2); ctx.lineTo(cx + h * 0.2, cy); ctx.lineTo(cx, cy + h * 0.2); ctx.lineTo(cx - h * 0.2, cy); ctx.closePath(); ctx.fill()
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + d * half, cy, h * 0.06, 0, Math.PI * 2); ctx.fill() }
  },
  medal({ ctx, cx, cy, h }) {
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.42, 0, Math.PI * 2); ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = Math.max(1, h / 50)
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.34, 0, Math.PI * 2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'
  },
}

/** Draw a spec onto a W×H canvas (the label unrolled). */
export function drawSpec(ctx: CanvasRenderingContext2D, s: LabelSpec, W: number, H: number, vintage: number, seedKey: string, small?: { abv?: number; ml?: number }) {
  const seed = hashS(seedKey)
  const colour = (c: Ink | undefined, y0: number, y1: number) => (c === 'gold' ? goldGrad(ctx, y0, y1) : c === 'accent' ? s.accent : s.ink)
  ctx.clearRect(0, 0, W, H)
  ctx.save()
  const deckle = s.texture === 'paper' || s.texture === 'kraft' || s.texture === 'linen' || s.texture === undefined
  outline(ctx, s, W, H, deckle)
  surface(ctx, s, W, H, seed)
  ctx.clip()
  const dark = s.texture === 'black' || lum(s.paper) < 0.35

  // inner area
  const narrow = s.shape === 'shield' || s.shape === 'oval' || s.shape === 'arch'
  const left = W * (narrow ? 0.22 : 0.13), right = W * (narrow ? 0.78 : 0.87)
  let top = H * (s.shape === 'arch' ? 0.2 : narrow ? 0.09 : 0.08), bottom = H * (s.shape === 'shield' ? 0.74 : narrow ? 0.88 : 0.92)

  // bands
  let bandLeft = 0, bandRight = 0
  if (s.band) {
    ctx.fillStyle = s.band.color
    if (s.band.pos === 'top') { ctx.fillRect(0, 0, W, H * 0.12); top += H * 0.1 }
    else if (s.band.pos === 'bottom') { ctx.fillRect(0, H * 0.88, W, H * 0.12); bottom -= H * 0.08 }
    else if (s.band.pos === 'left') { ctx.fillRect(W * 0.1, 0, W * 0.035, H); bandLeft = W * 0.07 }
    else if (s.band.pos === 'right') { ctx.fillRect(W * 0.865, 0, W * 0.035, H); bandRight = W * 0.07 }
    else ctx.fillRect(0, H * 0.5 - H * 0.025, W, H * 0.05)
  }

  // border
  const bcol = s.border === 'gold' ? goldGrad(ctx, 0, H) : s.ink
  if (s.border && s.border !== 'none') {
    ctx.strokeStyle = bcol
    const inset = (k: number) => {
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 - k / W * 2, 1 - k / H * 2); ctx.translate(-W / 2, -H / 2); outline(ctx, s, W, H); ctx.restore()
    }
    if (narrow) {
      ctx.lineWidth = 3; inset(16); ctx.stroke()
      if (s.border !== 'thin') { ctx.lineWidth = 1.2; inset(26); ctx.stroke() }
    } else {
      const x0 = W * 0.1, y0 = H * 0.045, w = W * 0.8, h = H * 0.91
      ctx.lineWidth = s.border === 'thin' ? 2 : 3; ctx.strokeRect(x0, y0, w, h)
      if (s.border === 'double' || s.border === 'ornate' || s.border === 'gold') { ctx.lineWidth = 1.2; ctx.strokeRect(x0 + 10, y0 + 10, w - 20, h - 20) }
      if (s.border === 'ornate') {
        ctx.fillStyle = bcol
        for (const [x, y] of [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]]) { ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill() }
      }
    }
  }

  const text = (t: string) => t.replace(/\{vintage\}/gi, String(vintage))
  const lines = s.lines.map(l => ({ ...l, t: text(l.caps ? l.t.toUpperCase() : l.t) }))
  const emblem = s.emblem && s.emblem !== 'none' ? s.emblem : null
  const at = s.emblemAt === 'background' ? -1 : Math.min(lines.length, s.emblemAt ?? 0)

  // background emblem
  if (emblem && at === -1) {
    ctx.save(); ctx.globalAlpha = 0.13
    const col = colour(s.emblemColor, 0, H); ctx.fillStyle = col; ctx.strokeStyle = col
    E[emblem]({ ctx, cx: W / 2, cy: H * 0.48, h: H * 0.62, w: W * 0.8, col, seed, text: lines.map(l => l.t).join(' ') })
    ctx.restore()
  }

  // vertical rhythm: each line's height from its size; the emblem takes a block
  const emH = emblem && at >= 0 ? [0, 2.4, 3.4, 4.6][s.emblemSize ?? 2] : 0
  const units = lines.reduce((a, l) => a + SIZE[l.size] * (l.font === 'script' ? 1.25 : 1), 0) + emH
  const gaps = lines.length + (emH ? 1 : 0) + 1
  const avail = bottom - top
  const base = Math.min((avail * 0.78) / Math.max(units, 1), H * 0.11)
  const gap = (avail - base * units) / gaps
  let y = top + gap
  const maxW = right - left - bandLeft - bandRight
  const cx = s.align === 'left' ? left + bandLeft : s.align === 'right' ? right - bandRight : (left + bandLeft + right - bandRight) / 2
  const talign: CanvasTextAlign = s.align === 'left' ? 'left' : s.align === 'right' ? 'right' : 'center'
  ctx.textAlign = talign
  ctx.textBaseline = 'alphabetic'

  const drawEmblem = () => {
    const h = base * emH
    const col = colour(s.emblemColor, y, y + h)
    ctx.fillStyle = col; ctx.strokeStyle = col
    E[emblem!]({ ctx, cx: s.align === 'left' ? left + bandLeft + h * 0.5 : s.align === 'right' ? right - bandRight - h * 0.5 : W / 2, cy: y + h / 2, h, w: maxW, col, seed, text: lines.map(l => l.t).join(' ') })
    ctx.textAlign = talign
    y += h + gap
  }

  lines.forEach((l, i) => {
    if (emblem && i === at) drawEmblem()
    const k = SIZE[l.size] * (l.font === 'script' ? 1.25 : 1)
    let px = Math.round(base * k * (l.font === 'script' ? 0.95 : 0.86))
    const track = (l.track ?? 0) * px * 0.08
    const font = FAMILY[l.font]
    const measure = () => { ctx.font = font(px, l); return ctx.measureText(l.t).width + track * Math.max(0, l.t.length - 1) }
    while (px > 10 && measure() > maxW) px -= 2
    ctx.font = font(px, l)
    try { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${track}px` } catch { /* older canvas */ }
    const lineH = base * k
    const by = y + lineH * (l.font === 'script' ? 0.78 : 0.86)
    const heb = /[֐-׿]/.test(l.t)
    ctx.direction = heb ? 'rtl' : 'ltr'
    // letterpress: the type bites into the paper, so a soft lip of shadow sits under it
    ctx.save()
    ctx.shadowColor = l.color === 'gold' ? 'rgba(60,35,0,0.55)' : dark ? 'rgba(0,0,0,0.6)' : 'rgba(70,45,20,0.28)'
    ctx.shadowBlur = Math.max(1, px / 40); ctx.shadowOffsetY = Math.max(0.8, px / 60)
    ctx.fillStyle = colour(l.color, y, y + lineH)
    ctx.fillText(l.t, cx, by)
    ctx.restore()
    ctx.direction = 'ltr'
    try { (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px' } catch { /* older canvas */ }
    y += lineH + gap
  })
  if (emblem && at >= lines.length && at !== -1) drawEmblem()

  // the legal small print every real front label carries
  if (small) {
    const fs = Math.max(11, Math.round(H * 0.026))
    ctx.font = `500 ${fs}px Heebo`
    ctx.fillStyle = s.ink; ctx.globalAlpha = 0.72
    try { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${fs * 0.08}px` } catch { /* older canvas */ }
    const ml = `${small.ml ?? 750} ml`, vol = small.abv ? `${small.abv}% vol` : ''
    const yb = H * (s.shape === 'shield' ? 0.8 : narrow ? 0.9 : s.border && s.border !== 'none' ? 0.925 : 0.955) - (s.band?.pos === 'bottom' ? H * 0.1 : 0)
    if (narrow || s.align === 'left' || s.align === 'right') { ctx.textAlign = 'center'; ctx.fillText(vol ? `${ml}  ·  ${vol}` : ml, W / 2, yb) }
    else {
      ctx.textAlign = 'left'; ctx.fillText(ml, W * 0.16, yb)
      if (vol) { ctx.textAlign = 'right'; ctx.fillText(vol, W * 0.84, yb) }
    }
    try { (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px' } catch { /* older canvas */ }
    ctx.globalAlpha = 1
  }

  // worn ink: tiny flecks of paper showing through the print
  {
    let r = seed + 11
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = s.paper; ctx.globalAlpha = 0.22
    for (let i = 0; i < 1400; i++) ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.5, 1 + rnd() * 1.5)
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    // light falls off toward the edges of the curved label
    const g = ctx.createLinearGradient(0, 0, W, 0)
    g.addColorStop(0, 'rgba(0,0,0,0.10)'); g.addColorStop(0.18, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.10)')
    ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
  return s
}

/** Where the label sits on the glass, relative to the bottle's standard label band. */
export function labelBand(s: LabelSpec | undefined): { grow: number; lift: number; arc: number } {
  if (!s) return { grow: 1, lift: 0, arc: 2.2 }
  switch (s.shape) {
    case 'tall': return { grow: 1.3, lift: 0.05, arc: 2.2 }
    case 'short': return { grow: 0.68, lift: -0.05, arc: 2.2 }
    case 'wide': return { grow: 0.9, lift: 0, arc: 3.1 }
    case 'shield': return { grow: 1.12, lift: 0.04, arc: 1.9 }
    case 'oval': return { grow: 0.95, lift: 0.02, arc: 1.8 }
    case 'arch': return { grow: 1.1, lift: 0.03, arc: 2 }
    default: return { grow: 1, lift: 0, arc: 2.2 }
  }
}
