/** Procedural material textures, generated once as data URLs. */

let s = 12345
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)

function make(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return ''
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  return c.toDataURL('image/jpeg', 0.86)
}

/** Oak/beech plank, grain running along the length. */
function wood(light: [number, number, number], dark: [number, number, number]) {
  return make(1024, 96, x => {
    const g = x.createLinearGradient(0, 0, 0, 96)
    g.addColorStop(0, `rgb(${light.join(',')})`); g.addColorStop(1, `rgb(${dark.join(',')})`)
    x.fillStyle = g; x.fillRect(0, 0, 1024, 96)
    // long wavy grain lines
    for (let i = 0; i < 140; i++) {
      const y0 = rnd() * 96, amp = 1 + rnd() * 4, f = 0.004 + rnd() * 0.01, ph = rnd() * 6
      const a = 0.04 + rnd() * 0.12
      x.strokeStyle = rnd() > 0.35 ? `rgba(60,30,10,${a})` : `rgba(255,230,190,${a * 0.6})`
      x.lineWidth = 0.6 + rnd() * 1.6
      x.beginPath()
      for (let px = 0; px <= 1024; px += 8) {
        const y = y0 + Math.sin(px * f + ph) * amp + Math.sin(px * f * 3.1 + ph) * amp * 0.3
        px ? x.lineTo(px, y) : x.moveTo(px, y)
      }
      x.stroke()
    }
    // a couple of knots
    for (let k = 0; k < 2; k++) {
      const cx = 150 + rnd() * 700, cy = 20 + rnd() * 56
      for (let r = 14; r > 1; r -= 2) {
        x.strokeStyle = `rgba(70,35,12,${0.08 + (14 - r) * 0.012})`; x.lineWidth = 1.2
        x.beginPath(); x.ellipse(cx, cy, r * 2.2, r * 0.7, 0, 0, Math.PI * 2); x.stroke()
      }
    }
    // pores
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(40,20,8,${rnd() * 0.12})`; x.fillRect(rnd() * 1024, rnd() * 96, 1 + rnd() * 3, 1) }
  })
}

let cache: Record<string, string> | null = null
export function textures() {
  if (cache) return cache
  cache = {
    oak: wood([176, 122, 72], [112, 70, 36]),
    beech: wood([214, 172, 122], [160, 116, 72]),
    walnut: wood([120, 78, 48], [62, 38, 22]),
    // brushed stainless steel
    steel: make(512, 512, x => {
      x.fillStyle = '#9a9894'; x.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 4200; i++) {
        const y = rnd() * 512, l = 40 + rnd() * 300, a = rnd() * 0.12
        x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`
        x.fillRect(rnd() * 512 - 40, y, l, 1)
      }
      const g = x.createLinearGradient(0, 0, 512, 0)
      g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.5, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(255,255,255,.14)')
      x.fillStyle = g; x.fillRect(0, 0, 512, 512)
    }),
    // dark interior back panel: brushed black with faint vertical ribs
    back: make(256, 512, x => {
      x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, 256, 512)
      for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.025})`; x.fillRect(rnd() * 256, rnd() * 512, 1, 20 + rnd() * 120) }
      for (let i = 0; i < 256; i += 16) { x.fillStyle = 'rgba(255,255,255,0.025)'; x.fillRect(i, 0, 1, 512); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(i + 1, 0, 1, 512) }
    }),
  }
  return cache
}
