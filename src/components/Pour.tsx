import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { Wine } from '../lib/types'
import { hueColor, lookAt, mountPour, type Pour as P } from '../lib/pour3d'

/** The moment a bottle is opened: its wine poured into a glass, swirled once. A finger swirls it again. */
export function Pour({ wine, hue }: { wine: Wine; hue?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const live = useRef<P | null>(null)
  const hueNow = useRef(hue)
  hueNow.current = hue
  const reduce = !!useReducedMotion()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    // a fresh canvas for every mount: a WebGL context, once let go, cannot be taken up again
    const c = document.createElement('canvas')
    c.className = 'block h-full w-full touch-none'
    el.appendChild(c)
    let p: P | null = null, off = false
    const lost = () => setFailed(true)
    c.addEventListener('webglcontextlost', lost)
    mountPour(c, lookAt(wine, hueNow.current), { reduce }).then(x => { if (off) x.dispose(); else live.current = p = x }).catch(() => setFailed(true))
    return () => { off = true; c.removeEventListener('webglcontextlost', lost); p?.dispose(); live.current = null; c.remove() }
    // only a different wine pours again; a new object for the same wine must not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wine.id, wine.type, wine.varietal, wine.vintage, reduce])
  // a colour picked on the card: the wine in the glass takes it at once
  useEffect(() => { if (hue !== undefined) live.current?.paint(hueColor(wine.type, hue)) }, [hue, wine.type])
  if (failed) return null
  return (
    <figure className="mb-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0b0e]">
      <div ref={box} role="img" aria-label={`כוס של ${wine.name}`} className="h-[230px] sm:h-[270px]" />
      {!reduce && <figcaption className="px-4 pb-3 pt-1 text-center text-xs text-mist">גוררים את הכוס כדי לסובב את היין</figcaption>}
    </figure>
  )
}
