import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { Wine } from '../lib/types'
import { lookFor, mountPour, type Pour as P } from '../lib/pour3d'

/** The moment a bottle is opened: its wine poured into a glass, swirled once. A finger swirls it again. */
export function Pour({ wine }: { wine: Wine }) {
  const box = useRef<HTMLDivElement>(null)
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
    mountPour(c, lookFor(wine), { reduce }).then(x => { if (off) x.dispose(); else p = x }).catch(() => setFailed(true))
    return () => { off = true; c.removeEventListener('webglcontextlost', lost); p?.dispose(); c.remove() }
    // only a different wine pours again; a new object for the same wine must not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wine.id, wine.type, wine.varietal, wine.vintage, reduce])
  if (failed) return null
  return (
    <figure className="mb-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0b0e]">
      <div ref={box} role="img" aria-label={`כוס של ${wine.name}`} className="h-[230px] sm:h-[270px]" />
      {!reduce && <figcaption className="px-4 pb-3 pt-1 text-center text-xs text-mist">גוררים את הכוס כדי לסובב את היין</figcaption>}
    </figure>
  )
}
