/**
 * The pour: a real glass, lit as in a room, the wine poured into it.
 *
 * Nothing here is drawn by hand. The glass shows itself only by what it
 * reflects; the wine's colour comes from how much light it lets through, so
 * it is deep in the middle of the bowl and light at its rim. After the pour
 * the wine swirls once, wets the glass, and tears run down from the crown.
 * A finger (or a tilt of the phone) swirls it again.
 */
import type { Wine } from './types'
import { three, type T as TT } from './bottleRender'
import { guessHue, hueColor, PALE } from './wineColor'
export { guessHue, hueColor }
type RGB = [number, number, number]

/** How a wine looks in the glass: what it lets through, and how readily it forms tears. */
export interface PourLook { att: [number, number, number]; dist: number; legs: number; bubbles?: boolean }

const LIGHT = /pinot|גרנאש|grenache|gamay|נביולו|nebbiolo|פינו נואר/i

/** The look in the glass, at a chosen colour. */
export function lookAt(w: Pick<Wine, 'type' | 'varietal' | 'vintage'>, hue = guessHue(w)): PourLook {
  return { ...lookFor(w), att: hueColor(w.type, hue) }
}

export function lookFor(w: Pick<Wine, 'type' | 'varietal' | 'vintage'>): PourLook {
  const age = Math.max(0, new Date().getFullYear() - (w.vintage || new Date().getFullYear()))
  const old = Math.min(1, Math.max(0, (age - 3) / 10))
  const v = w.varietal || ''
  const mix3 = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t) as [number, number, number]
  switch (w.type) {
    case 'white': {
      const pale = PALE.test(v)
      return { att: mix3(pale ? [0.97, 0.93, 0.62] : [0.97, 0.82, 0.42], [0.96, 0.72, 0.3], old * 0.7), dist: pale ? 0.11 : 0.055, legs: 0.75 }
    }
    case 'rose': return { att: [0.97, 0.52, 0.47], dist: 0.04, legs: 0.55 }
    case 'sparkling': return { att: [0.97, 0.91, 0.62], dist: 0.11, legs: 0.45, bubbles: true }
    case 'dessert': return { att: [0.95, 0.62, 0.22], dist: 0.03, legs: 1.2 }
    default: {
      const light = LIGHT.test(v)
      // young reds are purple at the rim; with years they turn brick
      return { att: mix3([0.66, 0.07, 0.2], [0.8, 0.3, 0.12], old), dist: (light ? 0.026 : 0.017) + old * 0.004, legs: light ? 0.8 : 1 }
    }
  }
}

/* the bowl (inside), in metres */
const YB = 0.106, YR = 0.228, H = YR - YB, RMAX = 0.0475, RRIM = 0.0335, TM = 0.36, WALL = 0.0011, INSET = 0.00035
function rin(y: number) {
  const t = Math.min(1, Math.max(0, (y - YB) / H))
  if (t < TM) { const q = (TM - t) / TM; return RMAX * Math.sqrt(Math.max(0, 1 - q * q)) }
  return RMAX - (RMAX - RRIM) * Math.pow((t - TM) / (1 - TM), 1.7)
}
const NR = 48, RAD = Array.from({ length: NR }, (_, i) => rin(YB + (H * i) / (NR - 1)))
const NC = 64, NL = 32, NB = 70, A = 96, M = 30
const RADAT = `uniform float uRad[${NR}];
float radAt(float y) { float t = clamp((y - ${YB.toFixed(4)}) / ${H.toFixed(4)}, 0.0, 1.0) * ${(NR - 1).toFixed(1)}; int i = int(floor(t)); return mix(uRad[i], uRad[min(i + 1, ${NR - 1})], fract(t)); }
`

export interface Pour { dispose(): void; paint(att: [number, number, number]): void }

export async function mountPour(canvas: HTMLCanvasElement, look: PourLook, opts: { reduce?: boolean; level?: number } = {}): Promise<Pour> {
  const { T } = await three()
  return build(T, canvas, look, !!opts.reduce, opts.level ?? 0.36)
}

function build(T: TT, canvas: HTMLCanvasElement, L: PourLook, reduce: boolean, fill: number): Pour {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  scene.background = new T.Color('#0d0b0e')
  const camera = new T.PerspectiveCamera(27, 1, 0.01, 10)
  const LOOK = new T.Vector3(0, 0.112, 0)
  const disposables: { dispose(): void }[] = []
  const keep = <X extends { dispose(): void }>(x: X) => (disposables.push(x), x)

  // the room the glass reflects: dark, a tall window to the left, a thin strip to the right
  {
    const room = new T.Scene()
    room.add(new T.Mesh(keep(new T.BoxGeometry(8, 5, 8)), keep(new T.MeshBasicMaterial({ color: 0x050405, side: T.BackSide }))))
    const panel = (w: number, h: number, pos: [number, number, number], k: number, tint: [number, number, number] = [1, 0.95, 0.88]) => {
      const m = new T.Mesh(keep(new T.PlaneGeometry(w, h)), keep(new T.MeshBasicMaterial({ color: new T.Color(...tint).multiplyScalar(k), side: T.DoubleSide })))
      m.position.set(...pos); m.lookAt(0, pos[1] > 2 ? 0 : 0.6, 0); room.add(m)
    }
    panel(0.9, 2.6, [-3.6, 0.9, -1.2], 2.6)
    panel(0.12, 2.2, [3.6, 0.8, -0.6], 1.6)
    panel(3, 1.2, [0, 2.4, 0.6], 1.3, [1, 0.9, 0.8])
    const pm = new T.PMREMGenerator(renderer)
    const env = pm.fromScene(room, 0.015).texture
    scene.environment = env; disposables.push(env, pm)
  }

  const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = false) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d')!)
    const t = keep(new T.CanvasTexture(c)); if (srgb) t.colorSpace = T.SRGBColorSpace
    return t
  }
  // the wall behind: dark, lit softly behind the glass, so the wine has light to glow by
  const wallTex = canvasTex(512, 512, x => {
    x.fillStyle = '#0d0b0e'; x.fillRect(0, 0, 512, 512)
    const g = x.createRadialGradient(244, 300, 4, 252, 300, 165)
    g.addColorStop(0, 'rgba(160,132,102,0.78)'); g.addColorStop(0.3, 'rgba(110,88,68,0.5)'); g.addColorStop(0.7, 'rgba(40,32,28,0.15)'); g.addColorStop(1, 'rgba(13,11,14,0)')
    x.fillStyle = g; x.fillRect(0, 0, 512, 512)
    const d = x.getImageData(0, 0, 512, 512)
    for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 6; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n }
    x.putImageData(d, 0, 0)
  }, true)
  const wall = new T.Mesh(keep(new T.PlaneGeometry(1.6, 1.6)), keep(new T.MeshBasicMaterial({ map: wallTex })))
  wall.position.set(0, 0.25, -0.62); scene.add(wall)
  // beyond the lit wall, just the page's own dark, so a wide card has no edge
  const far = new T.Mesh(keep(new T.PlaneGeometry(8, 4)), keep(new T.MeshBasicMaterial({ color: 0x0d0b0e })))
  far.position.set(0, 0.25, -0.63); scene.add(far)
  const table = new T.Mesh(keep(new T.PlaneGeometry(4, 1.0)), keep(new T.MeshStandardMaterial({ color: 0x120e0d, roughness: 0.42, metalness: 0, envMapIntensity: 0.5 })))
  table.rotation.x = -Math.PI / 2; table.position.set(0, 0, 0.27); scene.add(table)
  const key = new T.DirectionalLight(0xfff1e0, 1.4); key.position.set(-1, 1.3, -0.9); scene.add(key)
  scene.add(new T.AmbientLight(0xffffff, 0.08))

  const radial = (stops: [number, string][]) => canvasTex(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  })
  // the foot's contact shadow, and the coloured light the wine throws on the table
  const shadow = new T.Mesh(keep(new T.PlaneGeometry(0.1, 0.1)), keep(new T.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.75)'], [0.6, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false })))
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0.006, 0.0004, 0.008); scene.add(shadow)
  const causticMat = keep(new T.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }))
  const caustic = new T.Mesh(keep(new T.PlaneGeometry(0.13, 0.085)), causticMat)
  caustic.rotation.x = -Math.PI / 2; caustic.rotation.z = -0.5; caustic.position.set(0.04, 0.0006, 0.06); scene.add(caustic)
  causticMat.color.setRGB(...(L.att.map(v => Math.pow(v, 2.2)) as [number, number, number]))

  /* the glass: thin bowl seen by its reflections, solid stem and foot that bend what is behind them */
  const bowlPts: InstanceType<TT['Vector2']>[] = []
  {
    const N = 90
    for (let i = 0; i <= N; i++) { const u = i / N, y = YB - 0.004 + (H + 0.004) * Math.pow(u, 1.25); bowlPts.push(new T.Vector2(Math.max(0.0055, rin(Math.max(YB, y)) + WALL), y)) }
    for (let a = 1; a < 6; a++) { const th = (a / 6) * Math.PI; bowlPts.push(new T.Vector2(RRIM + WALL / 2 + (WALL / 2) * Math.cos(th), YR + (WALL / 2) * Math.sin(th))) }
    for (let i = N; i >= 0; i--) { const u = i / N, y = YB + H * Math.pow(u, 1.25); bowlPts.push(new T.Vector2(rin(y), y)) }
  }
  const bowlGeo = keep(new T.LatheGeometry(bowlPts, 128))
  const bowl = new T.Mesh(bowlGeo, keep(new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.25, side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false })))
  bowl.renderOrder = 3; scene.add(bowl)
  const tint = new T.Mesh(bowlGeo, keep(new T.MeshBasicMaterial({ color: 0x9a948c, transparent: true, opacity: 0.035, side: T.DoubleSide, depthWrite: false })))
  tint.renderOrder = 2; scene.add(tint)
  const stemPts = [[0, 0], [0.0375, 0], [0.0385, 0.0008], [0.0378, 0.0024], [0.03, 0.0034], [0.018, 0.0045], [0.009, 0.0068], [0.0048, 0.011], [0.0036, 0.022], [0.0033, 0.06], [0.0036, 0.09], [0.0052, 0.099], [0.0085, 0.1035], [0, YB - 0.002]].map(([r, y]) => new T.Vector2(r, y))
  scene.add(new T.Mesh(keep(new T.LatheGeometry(stemPts, 96)), keep(new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.03, ior: 1.5, thickness: 0.012, specularIntensity: 1, envMapIntensity: 1.6, attenuationColor: new T.Color(0.93, 0.95, 0.94), attenuationDistance: 0.25 }))))

  /* the wine: its depth worked out per pixel, so light crossing the middle goes through more wine than at the edge */
  const wineMat = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, ior: 1.345, thickness: 1, specularIntensity: 1, envMapIntensity: 1.3, attenuationColor: new T.Color(...L.att), attenuationDistance: L.dist }))
  wineMat.onBeforeCompile = sh => {
    sh.uniforms.uRad = { value: RAD }
    sh.fragmentShader = RADAT + `float wineChord(vec3 p) {
  float r = radAt(p.y); vec3 v = normalize(cameraPosition - p); vec2 vh = normalize(v.xz + 1e-5);
  float d = abs(p.x * vh.y - p.z * vh.x);
  return max(2.0 * sqrt(max(r * r - d * d, 0.0)), 0.003);
}
` + sh.fragmentShader.replace('#include <transmission_fragment>', T.ShaderChunk.transmission_fragment.replace('material.thickness = thickness;', 'material.thickness = thickness * wineChord(vWorldPosition);'))
  }
  // the surface: mostly reflection over the wine's own colour, lighter at its thin rim, with a faint live ripple
  const red = L.dist < 0.03
  const capMat = keep(new T.MeshPhysicalMaterial({ roughness: 0.05, metalness: 0, ior: 1.345, specularIntensity: 1, envMapIntensity: 2.4 }))
  capMat.color.setRGB(...(L.att.map(v => Math.pow(v, red ? 2.4 : 1.3) * (red ? 0.34 : 0.6)) as [number, number, number]))
  const capU = { uRad: { value: RAD }, uRimC: { value: new T.Color(...(L.att.map(v => Math.pow(v, red ? 1.25 : 0.9) * (red ? 0.5 : 0.7)) as [number, number, number])) }, uTime: { value: 0 } }
  capMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, capU)
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = 'varying vec3 vWP; uniform vec3 uRimC; uniform float uTime;\n' + RADAT + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float q = length(vWP.xz) / max(radAt(vWP.y), 1e-4);
  diffuseColor.rgb = mix(diffuseColor.rgb, uRimC, smoothstep(0.55, 1.0, q) * 0.85);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + 0.035 * vec3(sin(vWP.x * 760.0 + uTime * 1.9) + 0.6 * sin(vWP.z * 1130.0 - uTime * 1.3), 0.0, sin(vWP.z * 820.0 + uTime * 1.6) + 0.5 * sin(vWP.x * 1270.0 + uTime * 2.3)));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uRimC * smoothstep(0.95, 0.995, q) * 0.1;`)
  }
  const wallGeo = keep(new T.BufferGeometry()), capGeo = keep(new T.BufferGeometry())
  wallGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((A + 1) * (M + 1) * 3), 3))
  wallGeo.setAttribute('normal', new T.BufferAttribute(new Float32Array((A + 1) * (M + 1) * 3), 3))
  {
    const idx: number[] = []
    for (let j = 0; j < M; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
    wallGeo.setIndex(idx)
  }
  capGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((A + 2) * 3), 3))
  capGeo.setAttribute('normal', new T.BufferAttribute(new Float32Array((A + 2) * 3), 3))
  { const idx: number[] = []; for (let i = 0; i < A; i++) idx.push(0, i + 2, i + 1); capGeo.setIndex(idx) }
  const wine = new T.Group()
  const wineWall = new T.Mesh(wallGeo, wineMat), wineCap = new T.Mesh(capGeo, capMat)
  wineWall.frustumCulled = wineCap.frustumCulled = false
  wine.add(wineWall, wineCap); scene.add(wine)

  function buildWine(y0: number, kx: number, kz: number) {
    const P = wallGeo.attributes.position.array as Float32Array, Nn = wallGeo.attributes.normal.array as Float32Array
    const C = capGeo.attributes.position.array as Float32Array, CN = capGeo.attributes.normal.array as Float32Array
    const nl = Math.hypot(kx, 1, kz)
    C[0] = 0; C[1] = y0; C[2] = 0
    for (let i = 0; i <= A; i++) {
      const th = (i / A) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), k = kx * c + kz * s
      let lo = YB, hi = YR
      for (let it = 0; it < 22; it++) { const m = (lo + hi) / 2; if (m - y0 - (rin(m) - INSET) * k < 0) lo = m; else hi = m }
      const yt = (lo + hi) / 2
      for (let j = 0; j <= M; j++) {
        const y = YB + 0.0004 + (yt - YB - 0.0004) * Math.pow(j / M, 1.5), r = Math.max(0, rin(y) - INSET)
        const o = (j * (A + 1) + i) * 3
        P[o] = r * c; P[o + 1] = y; P[o + 2] = r * s
        const dr = (rin(y + 0.0005) - rin(y - 0.0005)) / 0.001, l = Math.hypot(1, dr)
        Nn[o] = c / l; Nn[o + 1] = -dr / l; Nn[o + 2] = s / l
      }
      const o = (M * (A + 1) + i) * 3, q = (i + 1) * 3
      C[q] = P[o]; C[q + 1] = P[o + 1]; C[q + 2] = P[o + 2]
    }
    for (let i = 0; i < A + 2; i++) { CN[i * 3] = -kx / nl; CN[i * 3 + 1] = 1 / nl; CN[i * 3 + 2] = -kz / nl }
    wallGeo.attributes.position.needsUpdate = wallGeo.attributes.normal.needsUpdate = true
    capGeo.attributes.position.needsUpdate = capGeo.attributes.normal.needsUpdate = true
  }

  /* the film and the legs: a thin coat left on the glass, and tears running down from its crown */
  const coat = new Float32Array(NC).fill(YB)
  const rough = Float32Array.from({ length: NC }, (_, i) => 0.0009 * Math.sin(i * 0.9) * Math.sin(i * 0.37 + 1) + 0.0006 * (Math.random() - 0.5))
  interface Leg { th: number; top: number; y: number; v: number; w: number; grow: number; pause: number }
  const legs: Leg[] = []
  const filmU = {
    uCoat: { value: coat }, uLegs: { value: Array.from({ length: NL }, () => new T.Vector4()) }, uNL: { value: 0 },
    uLevel: { value: YB }, uTrue: { value: YB },
    uCol: { value: new T.Color(...(L.att.map(v => Math.pow(v, red ? 1.45 : 0.9) * (red ? 0.72 : 0.8)) as [number, number, number])) },
  }
  const filmMat = keep(new T.ShaderMaterial({
    uniforms: filmU, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `varying vec3 vP; varying vec3 vN;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uCoat[${NC}]; uniform vec4 uLegs[${NL}]; uniform int uNL; uniform float uLevel; uniform float uTrue; uniform vec3 uCol;
varying vec3 vP; varying vec3 vN;
const float PI = 3.14159265;
void main() {
  if (vP.y < uLevel + 0.0002) discard;
  float th = atan(vP.z, vP.x), r = length(vP.xz);
  float u = (th + PI) / (2.0 * PI) * ${NC}.0; int i0 = int(floor(u)) % ${NC}; int i1 = (i0 + 1) % ${NC};
  float c = mix(uCoat[i0], uCoat[i1], fract(u));
  vec3 v = normalize(cameraPosition - vP); float ndv = abs(dot(normalize(vN), v));
  float graze = 1.0 + 0.7 * pow(1.0 - ndv, 2.0);
  float film = smoothstep(c + 0.0015, c - 0.0015, vP.y) * 0.035;
  float crown = exp(-pow((vP.y - c + 0.0007) / 0.0009, 2.0)) * smoothstep(0.004, 0.009, c - uTrue) * 0.07;
  float a = film + crown; vec3 col = uCol;
  float hi = 0.0;
  for (int k = 0; k < ${NL}; k++) {
    if (k >= uNL) break;
    vec4 L = uLegs[k];
    float d = th - L.x; d = mod(d + PI, 2.0 * PI) - PI;
    float s = d * r, w = L.w;
    if (abs(s) > w * 2.5) continue;
    float span = max(L.y - L.z, 1e-4), tt = clamp((L.y - vP.y) / span, 0.0, 1.0);
    float wid = w * mix(0.3, 0.75, tt);
    bool on = vP.y < L.y && vP.y > L.z;
    float trail = on ? smoothstep(wid, wid * 0.25, abs(s)) * (0.14 + 0.2 * tt) : 0.0;
    float tedge = on ? exp(-pow((abs(s) - wid * 0.75) / (wid * 0.2), 2.0)) * (0.18 + 0.2 * tt) : 0.0;
    float dy = vP.y - L.z; vec2 q = vec2(s / w, dy / (w * (dy < 0.0 ? 0.85 : 2.2)));
    float dd = length(q);
    float drop = smoothstep(1.0, 0.78, dd);
    float edge = smoothstep(0.55, 0.95, dd) * drop;
    vec2 hq = q - vec2(-0.38, -0.05);
    hi += exp(-dot(hq, hq) * 70.0) * drop * 0.7;
    a = max(a, max(trail + tedge, drop * mix(0.42, 0.9, edge)));
    col = mix(col, uCol * 0.4, min(1.0, tedge * 3.0));
    col = mix(col, mix(uCol * 1.25 + 0.04, uCol * 0.28, edge), drop);
  }
  a *= graze;
  gl_FragColor = vec4(col + vec3(1.0, 0.97, 0.92) * hi * 1.1, clamp(a + hi * 0.8, 0.0, 0.92));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }))
  {
    const pts: InstanceType<TT['Vector2']>[] = []
    for (let i = 0; i <= 120; i++) { const y = YB + 0.0006 + (H - 0.0012) * Math.pow(i / 120, 1.1); pts.push(new T.Vector2(Math.max(0.0004, rin(y) - 0.00022), y)) }
    const film = new T.Mesh(keep(new T.LatheGeometry(pts, 160)), filmMat); film.renderOrder = 2; film.frustumCulled = false; scene.add(film)
  }

  // the pour: a thin stream from above
  const streamMat = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, ior: 1.345, thickness: 0.004, attenuationColor: new T.Color(...L.att), attenuationDistance: L.dist * 0.5 }))
  const stream = new T.Mesh(keep(new T.CylinderGeometry(0.0019, 0.0024, 1, 16, 1, true)), streamMat)
  stream.visible = false; scene.add(stream)

  // bubbles: fine, rising from two points at the bottom
  const bubbles = new T.InstancedMesh(keep(new T.SphereGeometry(1, 8, 6)), keep(new T.MeshPhysicalMaterial({ color: 0x1c1a16, roughness: 0, envMapIntensity: 4, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false })), NB)
  bubbles.visible = !!L.bubbles; bubbles.renderOrder = 4; scene.add(bubbles)
  const bub = Array.from({ length: NB }, (_, i) => ({ col: i % 2, y: Math.random(), sp: 0.7 + Math.random() * 0.5, ph: Math.random() * 6 }))
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3()

  /* motion */
  const end = YB + H * fill
  const st = { level: reduce ? end : YB + 0.0005, kx: 0, kz: 0, vx: 0, vz: 0, tx: 0, tz: 0, kxs: 0, kzs: 0, cam: 0, zoom: 0, zoomv: 0 }
  let pour: { t0: number; dur: number } | null = null
  let swirl: { t0: number; dur: number } | null = null
  let now0 = performance.now()
  if (!reduce) pour = { t0: now0 + 350, dur: 2600 }

  const wallHeight = (th: number) => st.level + (rin(st.level) - INSET) * (-st.kxs * Math.cos(th) - st.kzs * Math.sin(th))
  function updateFilm(dt: number) {
    for (let i = 0; i < NC; i++) {
      const h = wallHeight((i / NC) * Math.PI * 2 - Math.PI)
      if (h + rough[i] > coat[i]) coat[i] = Math.min(YR - 0.003, h + 0.0006 + rough[i])
      coat[i] = Math.max(st.level, coat[i] - dt * 0.00045)
    }
    if (legs.length < NL && Math.random() < 9 * L.legs * dt) {
      const i = Math.floor(Math.random() * NC), top = coat[i] - 0.0006
      if (top - st.level > 0.0045) {
        const th = ((i + Math.random()) / NC) * Math.PI * 2 - Math.PI
        if (!legs.some(l => Math.abs(((th - l.th + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.11))
          legs.push({ th, top, y: top - 0.0005, v: 0, w: 0.0011 + Math.random() * 0.0008, grow: 0, pause: 0.4 + Math.random() * 1.2 })
      }
    }
    for (let k = legs.length - 1; k >= 0; k--) {
      const l = legs[k]
      l.grow = Math.min(1, l.grow + dt * 0.8)
      // stick and slip: a drop gathers, lets go, slides, catches again
      if (l.pause > 0) l.pause -= dt
      else { l.v = Math.min(0.012, l.v + dt * 0.006 * (0.5 + l.grow)); l.y -= l.v * dt; if (Math.random() < dt * 0.7) { l.pause = 0.2 + Math.random() * 0.9; l.v = 0 } }
      l.top = Math.min(l.top, coat[Math.floor(((l.th + Math.PI) / (Math.PI * 2)) * NC) % NC] - 0.0003)
      if (l.y <= wallHeight(l.th) + 0.0004 || l.top < l.y) legs.splice(k, 1)
    }
    filmU.uNL.value = legs.length; filmU.uLevel.value = st.level - 0.004; filmU.uTrue.value = st.level
    legs.forEach((l, k) => filmU.uLegs.value[k].set(l.th, l.top, l.y, l.w * (0.6 + 0.4 * l.grow)))
  }

  // a finger swirls it; so does the phone, where it may
  let drag: { x: number; y: number } | null = null, touched = now0
  const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); wake() }
  const move = (e: PointerEvent) => { if (!drag) return; st.tx = Math.max(-0.5, Math.min(0.5, (e.clientX - drag.x) / 220)); st.tz = Math.max(-0.35, Math.min(0.35, (e.clientY - drag.y) / 280)); wake() }
  const up = () => { drag = null; st.tx = 0; st.tz = 0; wake() }
  const orient = (e: DeviceOrientationEvent) => {
    if (e.gamma == null) return
    const tx = Math.max(-0.55, Math.min(0.55, Math.tan(((e.gamma || 0) * Math.PI) / 180) * 0.9))
    const tz = Math.max(-0.35, Math.min(0.35, Math.tan((((e.beta || 0) - 45) * Math.PI) / 180) * 0.5))
    if (Math.abs(tx - st.tx) + Math.abs(tz - st.tz) > 0.02) { st.tx = tx; st.tz = tz; wake() }
  }
  if (!reduce) {
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
    addEventListener('deviceorientation', orient)
  }

  const resize = () => {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    renderer.setSize(r.width, r.height, false)
    camera.aspect = r.width / r.height
    camera.fov = camera.aspect < 0.75 ? 27 / Math.max(0.6, camera.aspect / 0.75) : 27
    camera.updateProjectionMatrix()
    if (!raf) frame()
  }
  const ro = new ResizeObserver(resize)

  let raf = 0, last = now0, gone = false
  function wake() { touched = performance.now(); if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  function frame() {
    // one clock for everything: the time a frame is handed may count from elsewhere
    const now = performance.now()
    raf = 0
    if (gone) return
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now
    if (pour && now >= pour.t0) {
      const u = Math.min(1, (now - pour.t0) / pour.dur), e = 1 - Math.pow(1 - u, 2.2)
      st.level = YB + 0.0005 + (end - YB - 0.0005) * e
      const top = 0.42, wob = Math.sin(now / 60) * 0.0003
      stream.visible = u < 0.97
      stream.scale.set(1 - u * 0.5, top - st.level, 1 - u * 0.5); stream.position.set(0.004 + wob, (top + st.level) / 2, 0)
      st.vx += (Math.random() - 0.5) * 0.5 * dt * 60 * (1 - u); st.vz += (Math.random() - 0.5) * 0.5 * dt * 60 * (1 - u)
      for (let i = 0; i < NC; i++) coat[i] = Math.max(coat[i], st.level + 0.0035 * (1 - u) + 0.0015)
      if (u >= 1) { pour = null; stream.visible = false; swirl = { t0: now + 500, dur: 2400 } }
    }
    // once poured, one slow swirl round the glass, as anyone would
    if (swirl && now >= swirl.t0 && !drag) {
      const u = (now - swirl.t0) / swirl.dur, a = Math.min(1, u * 3) * Math.min(1, (1 - u) * 4)
      st.tx = Math.tan(Math.sin(u * Math.PI * 4) * 0.36) * a; st.tz = Math.tan(Math.cos(u * Math.PI * 4) * 0.3) * a
      if (u >= 1) { swirl = null; st.tx = st.tz = 0 }
      // and then a slow look closer, to the tears on the glass
      if (u > 0.7) st.zoom = 1
    }
    const w0 = 6.2, z = 0.16
    for (const [k, v, t] of [['kx', 'vx', 'tx'], ['kz', 'vz', 'tz']] as const) {
      const acc = -w0 * w0 * (st[k] - st[t]) - 2 * z * w0 * st[v]
      st[v] += acc * dt; st[k] += st[v] * dt
    }
    const full = (st.level - YB) / H, lim = 0.15 + full * 1.2
    st.kxs = Math.max(-lim, Math.min(lim, -st.kx)); st.kzs = Math.max(-lim, Math.min(lim, -st.kz * 0.8))
    buildWine(st.level, st.kxs, st.kzs)
    if (!reduce) updateFilm(dt)
    capU.uTime.value = now / 1000
    wine.visible = st.level > YB + 0.0012
    causticMat.opacity = Math.min(1, full * 2.2) * (red ? 0.55 : 0.35)
    if (bubbles.visible) {
      bub.forEach((b, i) => {
        if (!reduce) { b.y += dt * 0.022 * b.sp / H; if (b.y > 1) b.y -= 1 }
        const y = YB + 0.003 + (st.level - YB - 0.004) * b.y, x = (b.col ? 0.0042 : -0.0036) + Math.sin(now / 400 + b.ph) * 0.0003 * b.y
        const r = 0.0004 + 0.0005 * b.y
        _m.compose(_p.set(x, y, b.col ? 0.003 : -0.002), _q, _s.set(r, r, r)); bubbles.setMatrixAt(i, _m)
      })
      bubbles.instanceMatrix.needsUpdate = true
    }
    st.cam += (st.tx - st.cam) * Math.min(1, dt * 3)
    st.zoomv += (st.zoom - st.zoomv) * Math.min(1, dt * 0.9)
    const zz = st.zoomv * st.zoomv * (3 - 2 * st.zoomv)
    camera.position.set(st.cam * 0.08 * (1 - zz * 0.5), 0.235 - zz * 0.04, 0.6 - zz * 0.27)
    LOOK.set(0, 0.118 + zz * 0.052, 0); camera.lookAt(LOOK)
    renderer.render(scene, camera)
    // keep going only while something moves: the pour, the swirl, a finger, the slosh, the tears, the bubbles
    const busy = pour || swirl || Math.abs(st.zoom - st.zoomv) > 0.002 || drag || legs.length || (bubbles.visible && now - touched < 20000) || Math.abs(st.vx) + Math.abs(st.vz) + Math.abs(st.kx - st.tx) + Math.abs(st.kz - st.tz) > 2e-4 || now - touched < 1500
    if (!reduce && busy && !document.hidden) raf = requestAnimationFrame(frame)
  }
  // for the simulation: what the pour is doing now
  if (import.meta.env.DEV) (window as unknown as { __pour?: () => object }).__pour = () => ({ ...st, pour: !!pour, swirl: !!swirl, legs: legs.length, raf: !!raf, coat: Math.max(...coat) - st.level })
  const vis = () => { if (!document.hidden) wake() }
  document.addEventListener('visibilitychange', vis)
  ro.observe(canvas)
  resize()
  wake()

  /** a new colour, live, without pouring again */
  const paint = (att: RGB) => {
    const pw = (e: number, m: number) => att.map(v => Math.pow(v, e) * m) as RGB
    wineMat.attenuationColor.setRGB(...att); streamMat.attenuationColor.setRGB(...att)
    causticMat.color.setRGB(...pw(2.2, 1))
    capMat.color.setRGB(...pw(red ? 2.4 : 1.3, red ? 0.34 : 0.6))
    capU.uRimC.value.setRGB(...pw(red ? 1.25 : 0.9, red ? 0.5 : 0.7))
    filmU.uCol.value.setRGB(...pw(red ? 1.45 : 0.9, red ? 0.72 : 0.8))
    wake()
  }

  return {
    paint,
    dispose() {
      gone = true
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('visibilitychange', vis)
      removeEventListener('deviceorientation', orient)
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up)
      bubbles.dispose()
      disposables.forEach(d => d.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
