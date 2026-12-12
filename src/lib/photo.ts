/** Read an image file (gallery, downloads, camera) and shrink it to a JPEG data URL for storage. */
export async function photoToDataUrl(file: File, max = 720): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k)
    c.height = Math.round(img.height * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function dataUrlToBlob(d: string): Blob {
  const [head, body] = d.split(',')
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg'
  const bin = atob(body)
  const a = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i)
  return new Blob([a], { type: mime })
}

export interface Box { x0: number; y0: number; x1: number; y1: number }

/**
 * Cut the bottle out of a product-style photo: crop to the bottle (box from the
 * recogniser when we have one), then flood-fill the background from the edges and
 * make it transparent. Returns null when the photo has a busy background and the
 * cut-out would look wrong — the caller then keeps the 3D bottle with the photo label.
 */
export async function cutoutBottle(src: string, box?: Box | null): Promise<string | null> {
  const img = new Image()
  img.src = src
  await img.decode()
  const W0 = img.naturalWidth, H0 = img.naturalHeight
  let sx = 0, sy = 0, sw = W0, sh = H0
  if (box && box.x1 > box.x0 && box.y1 > box.y0) {
    const px = (box.x1 - box.x0) * 0.06, py = (box.y1 - box.y0) * 0.03
    sx = Math.max(0, (box.x0 - px) * W0); sy = Math.max(0, (box.y0 - py) * H0)
    sw = Math.min(W0 - sx, (box.x1 - box.x0 + 2 * px) * W0); sh = Math.min(H0 - sy, (box.y1 - box.y0 + 2 * py) * H0)
  }
  const k = Math.min(1, 900 / sh)
  const W = Math.max(8, Math.round(sw * k)), H = Math.max(8, Math.round(sh * k))
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
  const im = x.getImageData(0, 0, W, H), d = im.data

  // background colour = median of the border pixels
  const border: number[][] = []
  for (let i = 0; i < W; i += 2) { border.push(px(i, 0), px(i, H - 1)) }
  for (let j = 0; j < H; j += 2) { border.push(px(0, j), px(W - 1, j)) }
  function px(i: number, j: number) { const o = (j * W + i) * 4; return [d[o], d[o + 1], d[o + 2]] }
  const med = [0, 1, 2].map(ch => border.map(p => p[ch]).sort((a, b) => a - b)[border.length >> 1])
  const dist = (o: number, r: number[]) => Math.abs(d[o] - r[0]) + Math.abs(d[o + 1] - r[1]) + Math.abs(d[o + 2] - r[2])
  // the border must be fairly uniform, otherwise this isn't a product shot
  const uniform = border.filter(p => Math.abs(p[0] - med[0]) + Math.abs(p[1] - med[1]) + Math.abs(p[2] - med[2]) < 60).length / border.length
  if (uniform < 0.7) return null

  const bg = new Uint8Array(W * H)
  const stack: number[] = []
  const seed = (i: number) => { if (!bg[i] && dist(i * 4, med) < 70) { bg[i] = 1; stack.push(i) } }
  for (let i = 0; i < W; i++) { seed(i); seed((H - 1) * W + i) }
  for (let j = 0; j < H; j++) { seed(j * W); seed(j * W + W - 1) }
  while (stack.length) {
    const i = stack.pop()!, cx = i % W, cy = (i / W) | 0, o = i * 4
    const nb = [cx > 0 ? i - 1 : -1, cx < W - 1 ? i + 1 : -1, cy > 0 ? i - W : -1, cy < H - 1 ? i + W : -1]
    for (const n of nb) {
      if (n < 0 || bg[n]) continue
      const no = n * 4
      // grow through pixels close to the background, or very close to the neighbour (soft gradients, shadows)
      if (dist(no, med) < 46 || (dist(no, [d[o], d[o + 1], d[o + 2]]) < 10 && dist(no, med) < 110)) { bg[n] = 1; stack.push(n) }
    }
  }
  let fg = 0, minX = W, minY = H, maxX = 0, maxY = 0
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (bg[j * W + i]) continue
    fg++; if (i < minX) minX = i; if (i > maxX) maxX = i; if (j < minY) minY = j; if (j > maxY) maxY = j
  }
  const bw = maxX - minX + 1, bh = maxY - minY + 1
  if (fg < W * H * 0.08 || fg > W * H * 0.85 || bh / bw < 1.8) return null

  // alpha: background clear, a one-pixel soft edge
  for (let i = 0; i < W * H; i++) {
    if (bg[i]) { d[i * 4 + 3] = 0; continue }
    const cx = i % W, cy = (i / W) | 0
    const edge = (cx > 0 && bg[i - 1]) || (cx < W - 1 && bg[i + 1]) || (cy > 0 && bg[i - W]) || (cy < H - 1 && bg[i + W])
    if (edge) d[i * 4 + 3] = 150
  }
  x.putImageData(im, 0, 0)
  const outH = Math.min(720, bh), s = outH / bh
  const o = document.createElement('canvas'); o.width = Math.round(bw * s); o.height = outH
  o.getContext('2d')!.drawImage(c, minX, minY, bw, bh, 0, 0, o.width, o.height)
  const webp = o.toDataURL('image/webp', 0.86)
  return webp.startsWith('data:image/webp') ? webp : o.toDataURL('image/png')
}

/** Crop the front label out of the photo (box from the recogniser), for the 3D bottle to wear. */
export async function cropLabel(src: string, box: Box): Promise<string | null> {
  const img = new Image()
  img.src = src
  await img.decode()
  const W0 = img.naturalWidth, H0 = img.naturalHeight
  const sx = Math.max(0, box.x0 * W0), sy = Math.max(0, box.y0 * H0)
  const sw = Math.min(W0 - sx, (box.x1 - box.x0) * W0), sh = Math.min(H0 - sy, (box.y1 - box.y0) * H0)
  if (sw < 40 || sh < 40) return null
  const k = Math.min(1, 1000 / Math.max(sw, sh))
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k)
  c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.86)
}
