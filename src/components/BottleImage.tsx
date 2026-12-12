import { useEffect, useRef, useState } from 'react'
import type { Wine } from '../lib/types'
import { bottleSprite } from '../lib/bottleRender'

export function useBottleSprite(w: Wine | undefined, visible = true) {
  const [url, setUrl] = useState<string>('')
  useEffect(() => {
    if (!w || w.cutout || !visible) return
    let on = true
    bottleSprite(w).then(u => on && setUrl(u)).catch(() => null)
    return () => { on = false }
  }, [w, visible])
  return w?.cutout ?? url
}

/** True once the element has come near the viewport (renders are lazy). */
function useNear<T extends Element>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setNear(true); io.disconnect() } }, { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [near])
  return [ref, near] as const
}

/**
 * The bottle in a 1:3 box: the user's own photo cut out when there is one,
 * otherwise the Three.js render. Size the box with the className (e.g. "h-24").
 */
export function BottleImage({ wine, className = '', title }: { wine: Wine; className?: string; title?: boolean }) {
  const [ref, near] = useNear<HTMLSpanElement>()
  const url = useBottleSprite(wine, near)
  return (
    <span ref={ref} className={`relative inline-block aspect-[1/3] ${className}`} role={title ? 'img' : undefined} aria-label={title ? wine.name : undefined}>
      {url ? (
        <img src={url} alt="" draggable={false} className={`absolute inset-0 h-full w-full select-none object-contain ${wine.cutout ? 'object-bottom drop-shadow-[0_6px_8px_rgb(0_0_0/.35)]' : ''}`} />
      ) : (
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-[34%] -translate-x-1/2 animate-pulse rounded-t-[45%] rounded-b-md bg-white/[0.06]" />
      )}
    </span>
  )
}
