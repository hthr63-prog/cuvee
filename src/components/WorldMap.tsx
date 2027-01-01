import { useMemo, useState } from 'react'
import type { Bottle, Wine } from '../lib/types'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { Sheet } from './Sheet'
import { GRID, LAND, WINE_COUNTRIES } from '../data/worldDots'

const cells = (d: string) => Array.from({ length: d.length / 4 }, (_, i) => [parseInt(d.slice(i * 4, i * 4 + 2), 36), parseInt(d.slice(i * 4 + 2, i * 4 + 4), 36)] as [number, number])
const LAND_CELLS = cells(LAND)
// the names people write, to the one the map knows
const ALIAS: Record<string, string> = { 'ארצות הברית': 'ארה״ב', 'ארה"ב': 'ארה״ב', 'ארהב': 'ארה״ב', 'קליפורניה': 'ארה״ב', "צ'ילה": 'צ׳ילה', 'צילה': 'צ׳ילה', 'אנגליה': 'בריטניה', 'סקוטלנד': 'בריטניה', 'ניו-זילנד': 'ניו זילנד', 'ניוזילנד': 'ניו זילנד', 'יוון ': 'יוון' }
const countryOf = (w: Wine) => { const c = (w.country || '').trim(); return ALIAS[c] ?? c }

/** Where the fridge's wines come from: the world in dots, their countries lit. */
export function WorldMap() {
  const { s, wine } = useCellar()
  const { setTool, select } = useUi()
  const [pick, setPick] = useState<string | null>(null)
  const close = () => setTool(null)

  const { byCountry, total, unknown } = useMemo(() => {
    const m = new Map<string, { b: Bottle; w: Wine }[]>()
    let unknown = 0
    for (const b of s.bottles) {
      const w = wine(b.wineId); if (!w) continue
      const c = countryOf(w)
      if (!WINE_COUNTRIES[c]) { unknown++; continue }
      m.set(c, [...(m.get(c) ?? []), { b, w }])
    }
    return { byCountry: [...m.entries()].sort((a, b) => b[1].length - a[1].length), total: s.bottles.length, unknown }
  }, [s.bottles, wine])
  const max = Math.max(1, ...byCountry.map(([, l]) => l.length))
  const sel = pick && byCountry.some(([c]) => c === pick) ? pick : null

  // frame the countries that have bottles, with room around them; never tighter than a region
  const view = useMemo(() => {
    const pts = byCountry.flatMap(([c]) => [WINE_COUNTRIES[c].c, ...cells(WINE_COUNTRIES[c].d)])
    if (!pts.length) return { x: 0, y: 4, w: GRID.w, h: 48 }
    let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]))
    const pad = 4; x0 -= pad; x1 += pad + 1; y0 -= pad; y1 += pad + 1
    let w = Math.max(x1 - x0, 44), h = Math.max(y1 - y0, 22)
    if (w / h > 2.4) h = w / 2.4; else if (w / h < 1.6) w = h * 1.6
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    return { x: Math.max(0, Math.min(GRID.w - w, cx - w / 2)), y: Math.max(0, Math.min(GRID.h - h, cy - h / 2)), w: Math.min(w, GRID.w), h: Math.min(h, GRID.h) }
  }, [byCountry])

  const lit = useMemo(() => byCountry.map(([c, l]) => ({ c, n: l.length, at: WINE_COUNTRIES[c].c, cells: cells(WINE_COUNTRIES[c].d) })), [byCountry])
  const litSet = useMemo(() => new Set(lit.flatMap(x => x.cells.map(([a, b]) => `${a}:${b}`))), [lit])
  const r = 0.36
  // markers keep their size on screen however far the map is drawn out
  const k = Math.max(1, view.w / 70)

  const wines = sel ? Object.values((byCountry.find(([c]) => c === sel)?.[1] ?? []).reduce<Record<string, { w: Wine; bs: Bottle[] }>>((acc, x) => { (acc[x.w.id] ??= { w: x.w, bs: [] }).bs.push(x.b); return acc }, {})) : []

  return (
    <Sheet open onClose={close} label="מאיפה היינות" wide>
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">מאיפה היינות</h2>
        <p className="mt-1 text-sm text-mist">{total ? `${total} בקבוקים במקרר, מ־${byCountry.length} ${byCountry.length === 1 ? 'מדינה' : 'מדינות'}` : 'המקרר ריק. כשיהיו בו בקבוקים, המדינות שלהם יידלקו כאן.'}</p>

        <figure className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0b0e]">
          <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} className="block h-auto w-full" role="img"
            aria-label={byCountry.length ? `מפת עולם. מדינות עם בקבוקים: ${byCountry.map(([c, l]) => `${c} ${l.length}`).join(', ')}` : 'מפת עולם'}>
            {LAND_CELLS.map(([x, y]) => litSet.has(`${x}:${y}`) ? null : <circle key={`${x}:${y}`} cx={x + 0.5} cy={y + 0.5} r={r * 0.82} fill="rgb(255 255 255 / .11)" />)}
            {lit.map(({ c, n, at, cells: cs }) => {
              const on = sel === c, o = 0.42 + 0.58 * (n / max)
              return (
                <g key={c} onClick={() => setPick(on ? null : c)} className="cursor-pointer">
                  {cs.map(([x, y]) => <circle key={`${x}:${y}`} cx={x + 0.5} cy={y + 0.5} r={r} fill={on ? '#f3d27a' : '#d4af37'} opacity={on ? 1 : o} />)}
                  {/* small countries are a dot or less: a ring marks them all the same */}
                  <circle cx={at[0] + 0.5} cy={at[1] + 0.5} r={(on ? 1.6 : 1.15) * k} fill="rgb(13 11 14 / .35)" stroke={on ? '#f3d27a' : '#d4af37'} strokeWidth={0.22 * k} opacity={on ? 1 : 0.85} />
                  <circle cx={at[0] + 0.5} cy={at[1] + 0.5} r={0.42 * k} fill={on ? '#f3d27a' : '#d4af37'} />
                  {on && <text x={at[0] + 0.5} y={at[1] + 0.5 - 2.3 * k} textAnchor="middle" fontSize={2 * k} fill="#f3d27a" style={{ paintOrder: 'stroke' }} stroke="#0d0b0e" strokeWidth={0.5 * k}>{c}</text>}
                </g>
              )
            })}
          </svg>
        </figure>

        {byCountry.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="מדינות">
            {byCountry.map(([c, l]) => (
              <li key={c}>
                <button type="button" aria-pressed={sel === c} onClick={() => setPick(sel === c ? null : c)}
                  className={`min-h-11 rounded-full border px-4 text-sm ${sel === c ? 'border-gold bg-gold/15 text-gold-2' : 'border-white/15 text-alabaster/85'}`}>
                  {c} <span className="num opacity-70">· {l.length}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {unknown > 0 && <p className="mt-3 text-xs text-mist">{unknown === 1 ? 'בקבוק אחד בלי מדינה שהמפה מכירה' : `${unknown} בקבוקים בלי מדינה שהמפה מכירה`}</p>}

        {sel && (
          <div className="mt-6" aria-live="polite">
            <h3 className="mb-2 text-sm font-semibold text-gold-2">{sel}</h3>
            <ul className="grid gap-1.5">
              {wines.map(({ w, bs }) => (
                <li key={w.id}>
                  <button type="button" onClick={() => { close(); select(bs[0].uid) }} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-2 text-start hover:bg-white/[0.03]">
                    <span className="min-w-0"><span className="block truncate">{w.name} <span className="num text-mist">{w.vintage || ''}</span></span><span className="block text-xs text-mist">{w.region}</span></span>
                    <span className="num shrink-0 text-sm text-mist">{bs.length > 1 ? `${bs.length} בקבוקים` : 'בקבוק אחד'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!sel && byCountry.length > 0 && <p className="mt-4 text-sm text-mist">בוחרים מדינה כדי לראות את הבקבוקים ממנה.</p>}
        <p className="mt-6 text-[11px] text-mist/70">נתוני המפה: Natural Earth</p>
      </div>
    </Sheet>
  )
}
