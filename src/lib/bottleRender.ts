/**
 * Photoreal bottles with Three.js.
 *
 * Every wine becomes a lathed glass bottle with a metallic foil capsule and a
 * printed paper label (drawn on a canvas, or the user's own photo). The same
 * builder feeds two outputs:
 *   - bottleSprite(wine): a transparent PNG rendered once offscreen and cached,
 *     used everywhere a bottle appears in the UI (fridge, lists, cards);
 *   - createLiveBottle(canvas, wine): a live, rotatable bottle for the story view.
 */
import type * as THREE_NS from 'three'
import type { BottleShape, Wine } from './types'
import { LABEL_FONTS, drawSpec, labelBand } from './labelSpec'
import { drawHouse } from './house'

/** The label design for a wine: its own (from Claude), or the sample wine's. */
export const specOf = (w: Wine) => w.labelSpec

export type T = typeof THREE_NS
let threeP: Promise<{ T: T }> | null = null
export function three() {
  threeP ??= import('three').then(T => ({ T }))
  return threeP
}

/* ── Geometry ──────────────────────────────────────────────────────────── */

interface Spec { r: number; label: [number, number]; capFrom: number; top: number }
const SPEC: Record<BottleShape, Spec> = {
  bordeaux: { r: 0.37, label: [0.42, 1.42], capFrom: 2.56, top: 3.0 },
  burgundy: { r: 0.4, label: [0.36, 1.22], capFrom: 2.52, top: 2.96 },
  champagne: { r: 0.42, label: [0.42, 1.18], capFrom: 2.12, top: 2.98 },
  flute: { r: 0.33, label: [0.36, 1.22], capFrom: 2.6, top: 3.04 },
}

/** Cubic bezier sampled into points: radius on x, height on y. */
function bez(a: [number, number], c1: [number, number], c2: [number, number], b: [number, number], n = 18) {
  const out: [number, number][] = []
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t
    out.push([
      u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0],
      u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1],
    ])
  }
  return out
}

function profile(shape: BottleShape): [number, number][] {
  const { r } = SPEC[shape]
  const base: [number, number][] = [[0, 0.02], [r - 0.05, 0], [r - 0.012, 0.012], [r, 0.05]]
  switch (shape) {
    case 'bordeaux': return [...base, [r, 1.92], ...bez([r, 1.92], [r, 2.2], [0.16, 2.2], [0.142, 2.42]), [0.138, 2.86], [0.158, 2.875], [0.162, 2.98], [0.13, 3.0]]
    case 'burgundy': return [...base, [r, 1.5], ...bez([r, 1.5], [r, 2.05], [0.15, 2.12], [0.142, 2.44]), [0.138, 2.83], [0.16, 2.85], [0.162, 2.94], [0.13, 2.96]]
    case 'champagne': return [...base, [r, 1.45], ...bez([r, 1.45], [r, 1.98], [0.17, 2.08], [0.158, 2.42]), [0.155, 2.78], [0.185, 2.8], [0.185, 2.88], [0.16, 2.9], [0.16, 2.98], [0.0, 2.99]]
    case 'flute': return [...base, [r, 1.58], ...bez([r, 1.58], [r, 2.25], [0.135, 2.34], [0.128, 2.6]), [0.126, 2.92], [0.145, 2.94], [0.147, 3.02], [0.12, 3.04]]
  }
}

/* ── Labels ────────────────────────────────────────────────────────────── */

type LabelStyle = 'chateau' | 'modern' | 'noir' | 'riviera' | 'heritage'
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
export function labelStyle(w: Wine): LabelStyle {
  if (w.type === 'sparkling') return 'noir'
  if (w.type === 'rose') return 'riviera'
  const pool: LabelStyle[] = w.country === 'ישראל' ? ['modern', 'chateau', 'noir', 'modern'] : w.country === 'איטליה' ? ['heritage', 'chateau'] : ['chateau', 'heritage', 'chateau', 'modern']
  return pool[hash(w.id) % pool.length]
}

const fontsReady = (async () => {
  if (typeof document === 'undefined') return
  await Promise.all([
    '700 40px "Playfair Display"', 'italic 500 40px "Playfair Display"', '700 40px Cinzel', '500 40px Cinzel',
    'italic 500 40px "Cormorant Garamond"', '800 40px Heebo', '500 40px Heebo', '700 40px "Frank Ruhl Libre"', ...LABEL_FONTS,
  ].map(f => document.fonts.load(f).catch(() => null)))
})()

function fit(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, max: number, start: number) {
  let px = start
  ctx.font = font(px)
  while (px > 12 && ctx.measureText(text).width > max) { px -= 2; ctx.font = font(px) }
  return px
}

function paper(ctx: CanvasRenderingContext2D, W: number, H: number, color: string, seed: number) {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, W, H)
  // fibres and speckle
  let s = seed || 1
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)'
    ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2)
  }
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.75)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,20,0.16)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
}

function gold(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, '#f3dc94'); g.addColorStop(0.45, '#c79a3c'); g.addColorStop(0.55, '#a87a24'); g.addColorStop(1, '#e8c874')
  return g
}

function crest(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, ink: string) {
  ctx.save()
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2); ctx.stroke()
  // a château silhouette engraved inside
  ctx.lineWidth = 1.6
  const b = cy + r * 0.45
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.6, b); ctx.lineTo(cx - r * 0.6, cy - r * 0.05); ctx.lineTo(cx - r * 0.45, cy - r * 0.3); ctx.lineTo(cx - r * 0.3, cy - r * 0.05)
  ctx.lineTo(cx - r * 0.3, cy - r * 0.15); ctx.lineTo(cx + r * 0.3, cy - r * 0.15); ctx.lineTo(cx + r * 0.3, cy - r * 0.05)
  ctx.lineTo(cx + r * 0.45, cy - r * 0.3); ctx.lineTo(cx + r * 0.6, cy - r * 0.05); ctx.lineTo(cx + r * 0.6, b); ctx.closePath(); ctx.stroke()
  for (let i = -2; i <= 2; i++) { ctx.strokeRect(cx + i * r * 0.2 - r * 0.05, cy + r * 0.05, r * 0.1, r * 0.16) }
  // hatching for the ground
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(cx - r * 0.7 + i * r * 0.17, b + 4); ctx.lineTo(cx - r * 0.62 + i * r * 0.17, b + 12); ctx.stroke() }
  ctx.restore()
}

/** Draw the front label; W×H matches the label's unrolled proportions. */
export async function drawLabel(w: Wine, W: number, H: number): Promise<HTMLCanvasElement> {
  await fontsReady
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  const seed = hash(w.id)

  if (w.photo) {
    const img = new Image()
    img.src = w.photo
    await img.decode().catch(() => null)
    const k = Math.max(W / img.width, H / img.height)
    ctx.fillStyle = '#efe8da'; ctx.fillRect(0, 0, W, H)
    if (img.width) ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k)
    return c
  }

  const spec = specOf(w)
  if (spec?.house) { drawHouse(ctx, w, spec.house, W, H); return c }
  if (spec) { drawSpec(ctx, spec, W, H, w.vintage, w.id, { abv: w.abv }); return c }

  const style = labelStyle(w)
  const title = w.nameEn || w.name
  const maker = (w.wineryEn || (/[a-z]/i.test(w.winery) ? w.winery : '')).toUpperCase()
  const cx = W / 2
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'

  if (style === 'chateau') {
    paper(ctx, W, H, w.label, seed)
    const ink = '#2b221b'
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(W * 0.1, H * 0.06, W * 0.8, H * 0.88)
    ctx.lineWidth = 1.2; ctx.strokeRect(W * 0.115, H * 0.075, W * 0.77, H * 0.85)
    crest(ctx, cx, H * 0.26, H * 0.12, ink)
    ctx.fillStyle = ink
    if (maker) { fit(ctx, maker, p => `500 ${p}px Cinzel`, W * 0.72, 54); ctx.fillText(maker, cx, H * 0.47) }
    fit(ctx, title, p => `italic 500 ${p}px "Playfair Display"`, W * 0.76, 140); ctx.fillText(title, cx, H * 0.61)
    ctx.fillStyle = w.capsule === '#1a1a1a' || w.capsule === '#0d0d0d' ? '#7a1424' : w.capsule
    ctx.font = '700 84px Cinzel'; ctx.fillText(String(w.vintage), cx, H * 0.75)
    ctx.fillStyle = ink; fit(ctx, w.region, p => `500 ${p}px Heebo`, W * 0.72, 43); ctx.direction = 'rtl'; ctx.fillText(w.region, cx, H * 0.84); ctx.direction = 'ltr'
    ctx.font = '500 24px Cinzel'; ctx.fillText(`MIS EN BOUTEILLE · ${w.abv}% VOL · 750 ML`, cx, H * 0.9)
  } else if (style === 'modern') {
    paper(ctx, W, H, '#f7f5f0', seed)
    ctx.fillStyle = w.capsule; ctx.fillRect(W * 0.1, 0, W * 0.03, H)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#151313'
    const words = title.split(' ')
    const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [title]
    const px = Math.min(...lines.map(l => fit(ctx, l.toUpperCase(), p => `800 ${p}px Heebo`, W * 0.74, 151)))
    ctx.font = `800 ${px}px Heebo`
    let y = H * 0.18 + px
    for (const l of lines) { ctx.fillText(l.toUpperCase(), W * 0.15, y); y += px * 1.05 }
    ctx.direction = 'rtl'; ctx.textAlign = 'right'
    fit(ctx, w.name, p => `700 ${p}px "Frank Ruhl Libre"`, W * 0.74, 70); ctx.fillStyle = '#3a3330'; ctx.fillText(w.name, W * 0.88, y + 30)
    ctx.direction = 'ltr'; ctx.textAlign = 'left'
    ctx.fillStyle = w.capsule; ctx.font = '800 108px Heebo'; ctx.fillText(String(w.vintage), W * 0.15, H * 0.86)
    ctx.fillStyle = '#4a4440'; ctx.font = '500 27px Heebo'; ctx.textAlign = 'right'; ctx.fillText(`${w.abv}% · 750ML`, W * 0.88, H * 0.86)
    ctx.fillRect(W * 0.15, H * 0.9, W * 0.74, 3)
  } else if (style === 'noir') {
    paper(ctx, W, H, '#121112', seed)
    const g = gold(ctx, 0, H)
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.strokeRect(W * 0.11, H * 0.08, W * 0.78, H * 0.84)
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(cx, H * 0.13); ctx.lineTo(cx + 16, H * 0.17); ctx.lineTo(cx, H * 0.21); ctx.lineTo(cx - 16, H * 0.17); ctx.closePath(); ctx.fill()
    if (maker) { fit(ctx, maker, p => `500 ${p}px Cinzel`, W * 0.72, 51); ctx.fillText(maker, cx, H * 0.3) }
    const px = fit(ctx, title.toUpperCase(), p => `700 ${p}px Cinzel`, W * 0.76, 130)
    ctx.fillText(title.toUpperCase(), cx, H * 0.32 + px + 30)
    ctx.fillRect(cx - 70, H * 0.62, 140, 2)
    ctx.font = '500 70px Cinzel'; ctx.fillText(w.type === 'sparkling' && !/\d/.test(title) ? `MILLÉSIME ${w.vintage}` : String(w.vintage), cx, H * 0.72)
    ctx.font = '500 27px Cinzel'; ctx.fillText(`${w.abv}% VOL · 750 ML`, cx, H * 0.84)
  } else if (style === 'riviera') {
    paper(ctx, W, H, '#fbf8f4', seed)
    ctx.fillStyle = '#3d2a2a'
    ctx.font = 'italic 500 57px "Cormorant Garamond"'; ctx.fillText(maker ? maker.toLowerCase() : 'Côtes de Provence', cx, H * 0.24)
    fit(ctx, title, p => `500 ${p}px "Playfair Display"`, W * 0.76, 140); ctx.fillText(title, cx, H * 0.49)
    ctx.fillStyle = '#d9a19a'; ctx.fillRect(cx - 90, H * 0.56, 180, 3)
    ctx.fillStyle = '#3d2a2a'; ctx.font = '500 65px Cinzel'; ctx.fillText(String(w.vintage), cx, H * 0.7)
    ctx.font = '500 24px Cinzel'; ctx.fillText(`ROSÉ · ${w.abv}% VOL`, cx, H * 0.82)
  } else {
    // heritage
    paper(ctx, W, H, '#f2ead6', seed)
    const red = '#8c1c1f'
    ctx.fillStyle = red
    ctx.font = '900 300px "Playfair Display"'; ctx.globalAlpha = 0.14; ctx.fillText(title[0].toUpperCase(), cx, H * 0.48); ctx.globalAlpha = 1
    ctx.fillStyle = '#231b17'
    const tw = title.toUpperCase().split(' ')
    const tl = tw.length > 2 ? [tw.slice(0, Math.ceil(tw.length / 2)).join(' '), tw.slice(Math.ceil(tw.length / 2)).join(' ')] : [tw.join(' ')]
    const tp = Math.min(...tl.map(l => fit(ctx, l, p => `700 ${p}px Cinzel`, W * 0.74, 96)))
    ctx.font = `700 ${tp}px Cinzel`
    tl.forEach((l, i) => ctx.fillText(l, cx, H * 0.56 + i * tp * 1.1))
    if (maker) { ctx.fillStyle = red; fit(ctx, maker, p => `500 ${p}px Cinzel`, W * 0.72, 32); ctx.fillText(maker, cx, H * 0.73) }
    ctx.fillStyle = '#231b17'; ctx.font = 'italic 500 76px "Cormorant Garamond"'; ctx.fillText(String(w.vintage), cx, H * 0.85)
    ctx.strokeStyle = red; ctx.lineWidth = 2; ctx.strokeRect(W * 0.11, H * 0.05, W * 0.78, H * 0.9)
  }
  return c
}

/* ── Scene assembly ────────────────────────────────────────────────────── */

const pale = (w: Wine) => w.type === 'white' || w.type === 'rose' || (w.type === 'dessert' && w.glass !== '#4a2a12')

export async function buildBottle(T: T, w: Wine) {
  const sp = SPEC[w.shape]
  const g = new T.Group()
  const pts = profile(w.shape).map(([x, y]) => new T.Vector2(x, y))

  if (pale(w)) {
    // clear flint glass: the lower part reads as the wine's colour, the empty neck as clear glass
    const fill = w.shape === 'champagne' ? 2.05 : w.shape === 'flute' ? 2.2 : 2.1
    const all = profile(w.shape)
    const lower = all.filter(([, y]) => y <= fill).map(([x, y]) => new T.Vector2(Math.max(0, x - 0.012), y))
    const r0 = all.find(([, y]) => y >= fill)!
    lower.push(new T.Vector2(r0[0] - 0.012, fill), new T.Vector2(0, fill))
    const upper = all.map(([x, y]) => new T.Vector2(x, y))
    const col = w.type === 'rose' ? '#e0806c' : w.type === 'dessert' ? '#a5620f' : '#dcc77c'
    const liquid = new T.MeshPhysicalMaterial({ color: col, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.7 })
    // light passes through the middle of the bottle and is absorbed toward the edges
    liquid.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float lf = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.4);
        diffuseColor.rgb = mix(diffuseColor.rgb * 1.12, diffuseColor.rgb * diffuseColor.rgb * 0.75, lf);`)
    }
    g.add(new T.Mesh(new T.LatheGeometry(lower, 96), liquid))
    const shell = new T.MeshPhysicalMaterial({ color: w.type === 'rose' ? '#7a3a34' : '#5f5a2c', roughness: 0.02, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.01, transparent: true, envMapIntensity: 2.4, depthWrite: false })
    // Fresnel: clear when seen face-on, darker and glossier toward the edges, like real glass
    shell.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
        diffuseColor.a = mix(0.06, 0.82, fr);
        #include <opaque_fragment>`)
    }
    g.add(new T.Mesh(new T.LatheGeometry(upper, 96), shell))
    // meniscus line
    const men = new T.Mesh(new T.TorusGeometry(r0[0] - 0.004, 0.004, 6, 64), new T.MeshStandardMaterial({ color: '#fff6d8', roughness: 0.2, transparent: true, opacity: 0.7 }))
    men.rotation.x = Math.PI / 2; men.position.y = fill
    g.add(men)
  } else {
    const glassGeo = new T.LatheGeometry(pts, 96)
    g.add(new T.Mesh(glassGeo, new T.MeshPhysicalMaterial({ color: w.glass, roughness: 0.035, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.015, envMapIntensity: 1.5, ior: 1.52, specularIntensity: 1 })))
  }

  // foil capsule: neck profile from capFrom up, plus a top disc
  const cap = profile(w.shape).filter(([, y]) => y >= sp.capFrom - 0.001).map(([x, y]) => new T.Vector2(x + 0.008, y))
  cap.unshift(new T.Vector2(cap[0].x - 0.002, sp.capFrom))
  cap.push(new T.Vector2(0, cap[cap.length - 1].y + 0.004))
  const foil = new T.MeshPhysicalMaterial({ color: w.capsule, metalness: 0.75, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.4 })
  g.add(new T.Mesh(new T.LatheGeometry(cap, 64), foil))
  // foil seam ring
  const ring = new T.Mesh(new T.TorusGeometry(cap[0].x + 0.002, 0.006, 8, 64), foil)
  ring.rotation.x = Math.PI / 2; ring.position.y = sp.capFrom
  g.add(ring)

  // front label wrapped on the body
  const spec = w.photo ? undefined : specOf(w)
  let band = labelBand(spec)
  if (w.photo) {
    // a scanned label keeps its own proportions on the glass
    const im = new Image(); im.src = w.photo
    await im.decode().catch(() => null)
    if (im.width && im.height) {
      const arc = Math.min(2.6, Math.max(1.6, 2.2 * (im.width / im.height) / 0.9))
      const want = (sp.r + 0.004) * arc * (im.height / im.width)
      band = { grow: Math.min(1.6, Math.max(0.55, want / (sp.label[1] - sp.label[0]))), lift: 0, arc }
    }
  }
  const mid = (sp.label[0] + sp.label[1]) / 2, half = ((sp.label[1] - sp.label[0]) / 2) * band.grow
  const y0 = Math.max(0.2, mid - half + band.lift), y1 = Math.min(sp.capFrom - 0.5, mid + half + band.lift)
  const arc = band.arc
  const lr = sp.r + 0.004
  const LW = 1024, LH = Math.round((LW * (y1 - y0)) / (lr * arc))
  const lc = await drawLabel(w, LW, LH)
  const tex = new T.CanvasTexture(lc)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  const label = new T.Mesh(
    new T.CylinderGeometry(lr, lr, y1 - y0, 96, 1, true, -arc / 2, arc),
    new T.MeshPhysicalMaterial({ map: tex, roughness: w.photo ? 0.55 : spec?.texture === 'foil' ? 0.3 : 0.72, metalness: spec?.texture === 'foil' ? 0.4 : 0, clearcoat: spec ? (spec.texture === 'black' || spec.texture === 'foil' ? 0.5 : 0.05) : labelStyle(w) === 'noir' ? 0.5 : 0.05, envMapIntensity: 0.7, transparent: !!spec && ['shield', 'oval', 'arch'].includes(spec.shape), alphaTest: 0.5, ...(spec ? { bumpMap: tex, bumpScale: 0.8 } : {}) }),
  )
  label.position.y = (y0 + y1) / 2
  g.add(label)

  // small back/neck collar for some styles
  if (!w.photo && w.shape !== 'champagne' && spec?.neck !== 'none') {
    const ny = sp.capFrom - 0.14, nr = 0.152
    const nc = document.createElement('canvas'); nc.width = 512; nc.height = 64
    const x = nc.getContext('2d')!
    x.fillStyle = spec ? spec.paper : labelStyle(w) === 'noir' ? '#121112' : w.label; x.fillRect(0, 0, 512, 64)
    x.fillStyle = spec ? spec.ink : labelStyle(w) === 'noir' ? '#c79a3c' : '#2b221b'; x.font = '700 30px Cinzel'; x.textAlign = 'center'
    const nt0 = spec?.neck === 'name' ? (spec.lines.find(l => l.size >= 5)?.t ?? String(w.vintage)).replace(/\{vintage\}/gi, String(w.vintage)).toUpperCase() : String(w.vintage)
    x.fillText(nt0, 256, 44)
    const nt = new T.CanvasTexture(nc); nt.colorSpace = T.SRGBColorSpace
    const collar = new T.Mesh(new T.CylinderGeometry(nr, nr + 0.004, 0.09, 64, 1, true, -1.4, 2.8), new T.MeshStandardMaterial({ map: nt, roughness: 0.7 }))
    collar.position.y = ny
    g.add(collar)
  }

  g.userData.dispose = () => g.traverse(o => {
    const m = o as THREE_NS.Mesh
    if (m.geometry) m.geometry.dispose()
    const mat = m.material as THREE_NS.MeshStandardMaterial | undefined
    if (mat) { mat.map?.dispose(); mat.dispose() }
  })
  return g
}

/**
 * A photo studio for reflections: a dark room with two tall softboxes either side
 * of the camera, a strip light above and a faint warm backdrop. This is what gives
 * real product shots their long vertical highlights on the glass.
 */
export function studio(T: T, r: THREE_NS.WebGLRenderer) {
  const room = new T.Scene()
  room.add(new T.Mesh(new T.BoxGeometry(30, 20, 30), new T.MeshBasicMaterial({ color: '#0b0a0a', side: T.BackSide })))
  const panel = (w: number, h: number, x: number, y: number, z: number, ry: number, k: number, col = '#ffffff') => {
    const m = new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide })
    const p = new T.Mesh(new T.PlaneGeometry(w, h), m)
    p.position.set(x, y, z); p.rotation.y = ry; p.lookAt(0, y, 0)
    room.add(p)
  }
  panel(2.2, 12, -6.5, 2, 6, 0, 6)          // key softbox, front left
  panel(1.4, 12, 6.8, 2, 5, 0, 4, '#fff6ea') // fill softbox, front right
  panel(1.0, 12, -7, 2, -6, 0, 3)           // rim strips behind
  panel(1.0, 12, 7, 2, -6, 0, 3)
  const top = new T.Mesh(new T.PlaneGeometry(10, 3), new T.MeshBasicMaterial({ color: new T.Color('#ffffff').multiplyScalar(2.2), side: T.DoubleSide }))
  top.position.set(0, 9.5, 2); top.rotation.x = Math.PI / 2
  room.add(top)
  panel(18, 8, 0, 0, -12, 0, 0.35, '#5a4636') // warm backdrop
  const pm = new T.PMREMGenerator(r)
  const env = pm.fromScene(room, 0.015).texture
  room.traverse(o => { const m = o as THREE_NS.Mesh; m.geometry?.dispose(); (m.material as THREE_NS.Material | undefined)?.dispose() })
  return { env, dispose: () => { env.dispose(); pm.dispose() } }
}

export function lights(T: T, scene: THREE_NS.Scene) {
  const key = new T.DirectionalLight('#fff4e6', 1.6); key.position.set(-3, 4, 6)
  const rim = new T.DirectionalLight('#ffffff', 2.2); rim.position.set(4, 3, -5)
  const rim2 = new T.DirectionalLight('#ffe9c9', 1.2); rim2.position.set(-5, 2, -3)
  scene.add(key, rim, rim2, new T.AmbientLight('#ffffff', 0.08))
}

/* ── Sprite renderer (offscreen, cached) ───────────────────────────────── */

const SPR_W = 200, SPR_H = 600
let sprite: { T: T; r: THREE_NS.WebGLRenderer; scene: THREE_NS.Scene; cam: THREE_NS.PerspectiveCamera } | null = null
const cache = new Map<string, Promise<string>>()
let chain: Promise<unknown> = Promise.resolve()

const cacheKey = (w: Wine) => `${w.id}|${w.shape}|${w.capsule}|${w.label}|${w.vintage}|${w.photo ? w.photo.length + w.photo.slice(-24) : ''}|${hash(JSON.stringify(specOf(w) ?? ''))}`

async function spriteCtx() {
  if (sprite) return sprite
  const { T } = await three()
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.setPixelRatio(2)
  r.setSize(SPR_W, SPR_H, false)
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  scene.environment = studio(T, r).env
  lights(T, scene)
  const cam = new T.PerspectiveCamera(14, SPR_W / SPR_H, 1, 50)
  cam.position.set(0, 1.55, 13.2)
  cam.lookAt(0, 1.52, 0)
  sprite = { T, r, scene, cam }
  return sprite
}

/** Transparent PNG of the bottle (object URL). Rendered once per wine look. */
export function bottleSprite(w: Wine): Promise<string> {
  const k = cacheKey(w)
  const hit = cache.get(k)
  if (hit) return hit
  const job = chain.then(async () => {
    const { T, r, scene, cam } = await spriteCtx()
    const g = await buildBottle(T, w)
    g.rotation.y = -0.12
    scene.add(g)
    r.render(scene, cam)
    scene.remove(g)
    g.userData.dispose()
    const blob: Blob | null = await new Promise(res => r.domElement.toBlob(res, 'image/png'))
    return blob ? URL.createObjectURL(blob) : ''
  })
  chain = job.catch(() => null)
  cache.set(k, job)
  return job
}

/* ── Live bottle (story view) ──────────────────────────────────────────── */

export interface LiveBottle { setRotation: (y: number) => void; setTilt: (x: number) => void; dispose: () => void }

export async function createLiveBottle(canvas: HTMLCanvasElement, w: Wine): Promise<LiveBottle> {
  const { T } = await three()
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  const st = studio(T, r)
  scene.environment = st.env
  lights(T, scene)
  const cam = new T.PerspectiveCamera(16, 1, 1, 50)
  const g = await buildBottle(T, w)
  scene.add(g)

  // soft contact shadow
  const sc = document.createElement('canvas'); sc.width = sc.height = 128
  const sx = sc.getContext('2d')!; const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 64)
  gr.addColorStop(0, 'rgba(40,20,10,0.45)'); gr.addColorStop(1, 'rgba(40,20,10,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(new T.PlaneGeometry(1.6, 0.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.001
  scene.add(shadow)

  let ry = 0, rx = 0, raf = 0, alive = true
  const size = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight
    if (!W || !H) return
    r.setSize(W, H, false)
    cam.aspect = W / H
    // keep the full bottle in frame for any aspect
    const vfov = (cam.fov * Math.PI) / 180
    const need = Math.max(3.5, 1.2 / cam.aspect)
    const d = need / 2 / Math.tan(vfov / 2)
    cam.position.set(0, 1.6, d)
    cam.lookAt(0, 1.5, 0)
    cam.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(size); ro.observe(canvas); size()
  let dirty = 3
  const ro2 = new ResizeObserver(() => { dirty = 3 }); ro2.observe(canvas)
  const loop = () => {
    if (!alive) return
    const dy = ry - g.rotation.y, dx = rx - g.rotation.x
    if (Math.abs(dy) > 1e-4 || Math.abs(dx) > 1e-4) { g.rotation.y += dy * 0.12; g.rotation.x += dx * 0.1; dirty = 1 }
    if (dirty > 0) { r.render(scene, cam); dirty-- }
    raf = requestAnimationFrame(loop)
  }
  loop()
  return {
    setRotation: y => { ry = y },
    setTilt: x => { rx = x },
    dispose: () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); ro2.disconnect(); g.userData.dispose(); st.dispose(); r.dispose() },
  }
}
