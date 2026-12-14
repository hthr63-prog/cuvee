/** Text size, per device (a phone and an iPad can differ): 0 normal, 1 large, 2 larger. */
const K = 'cuvee-text'
export function textSize(): 0 | 1 | 2 {
  try { const v = Number(localStorage.getItem(K)); return v === 1 || v === 2 ? v : 0 } catch { return 0 }
}
export function setTextSize(v: 0 | 1 | 2) {
  try { localStorage.setItem(K, String(v)) } catch { /* private mode */ }
  applyTextSize(v)
}
export function applyTextSize(v = textSize()) {
  const h = document.documentElement
  h.classList.remove('text-lg-1', 'text-lg-2')
  if (v) h.classList.add(`text-lg-${v}`)
}
