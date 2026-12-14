/** The cellar as a file: a full backup to restore from, and an Excel workbook to read. */
import type { Saved, Wine } from './types'
import { STATUS, TYPE_LABEL, status } from './logic'
import { KASHRUT_LABEL, kashrutOf, sizeOf } from './bottle'
import { offers } from './shop'
import { sane } from './sane'
import { xlsx, type Cell } from './xlsx'

const day = (t: number) => new Date(t).toISOString().slice(0, 10)
export const stamp = () => day(Date.now())

/** Everything saved, photos too: restoring it brings the cellar back as it was. */
export function backupText(s: Saved): string {
  return JSON.stringify({ app: 'cuvee', kind: 'backup', at: new Date().toISOString(), saved: s })
}

/** A backup file's cellar, or null when the file is something else. */
export function readBackup(text: string): Saved | null {
  try {
    const o = JSON.parse(text) as { app?: string; saved?: Saved } | Saved
    const s = (o as { saved?: Saved }).saved ?? (o as Saved)
    if (!s || s.v !== 2 || !Array.isArray(s.fridges) || !Array.isArray(s.journal)) return null
    for (const f of s.fridges) if (!f || typeof f.id !== 'string' || !Array.isArray(f.bottles) || typeof f.modelId !== 'string') return null
    return { ...s, customWines: Array.isArray(s.customWines) ? s.customWines.map(sane) : [], customModels: Array.isArray(s.customModels) ? s.customModels : [] }
  } catch { return null }
}

/** The cellar as an Excel workbook: bottles, tasting journal, shopping list. */
export function workbook(s: Saved, wine: (id: string) => Wine | undefined): Blob {
  const bottles: Cell[][] = [['מקרר', 'מדף', 'תא', 'יין', 'יקב', 'בציר', 'סוג', 'זן', 'ארץ', 'אזור', 'כשרות', 'גודל (מ״ל)', 'מחיר (₪)', 'חנות', 'לשתות מ־', 'שיא', 'לשתות עד', 'מצב', 'נכנס למקרר']]
  let worth = 0, count = 0
  for (const f of s.fridges) {
    const list = [...f.bottles].sort((a, b) => (a.slot?.shelf ?? 99) - (b.slot?.shelf ?? 99) || (a.slot?.idx ?? 0) - (b.slot?.idx ?? 0))
    for (const b of list) {
      const w = wine(b.wineId)
      if (!w) continue
      worth += w.price || 0; count++
      const k = kashrutOf(w)
      bottles.push([
        f.name, b.slot ? b.slot.shelf + 1 : 'במגש', b.slot ? b.slot.idx + 1 : null, w.name, w.winery, w.vintage, TYPE_LABEL[w.type], w.varietal, w.country, w.region,
        k ? KASHRUT_LABEL[k] : '', sizeOf(w), w.price || null, w.market?.store ?? '', w.drinkFrom, `${w.peakFrom}–${w.peakTo}`, w.drinkTo, STATUS[status(w)].label, day(b.addedAt),
      ])
    }
  }
  const journal: Cell[][] = [['תאריך', 'יין', 'יקב', 'בציר', 'ציון', 'ארומה', 'גוף', 'חמיצות', 'סיומת', 'התאמה לאוכל', 'הערות']]
  for (const t of [...s.journal].sort((a, b) => (a.date < b.date ? 1 : -1))) {
    const w = wine(t.wineId)
    journal.push([t.date, w?.name ?? '', w?.winery ?? '', w?.vintage ?? null, t.score, t.aroma, t.body, t.acidity, t.finish, t.pairing, t.notes])
  }
  const shop: Cell[][] = [['יין', 'יקב', 'בציר', 'מחיר כשנוסף (₪)', 'הכי זול היום (₪)', 'חנות', 'קישור', 'נוסף']]
  for (const x of s.wish ?? []) {
    const w = wine(x.id) ?? x.wine
    const o = offers(w)[0]
    shop.push([w.name, w.winery, w.vintage, x.price || null, o?.price ?? null, o?.store ?? '', o?.url ?? '', day(x.at)])
  }
  const sum: Cell[][] = [['המרתף', ''], ['תאריך', stamp()], ['מקררים', s.fridges.length], ['בקבוקים', count], ['שווי משוער (₪)', Math.round(worth)], ['טעימות ביומן', s.journal.length], ['ברשימת הקניות', s.wish?.length ?? 0]]
  return xlsx([
    { name: 'בקבוקים', rows: bottles, widths: [14, 7, 5, 28, 20, 7, 8, 18, 10, 14, 11, 10, 10, 13, 9, 11, 9, 14, 12] },
    { name: 'יומן טעימות', rows: journal, widths: [12, 28, 20, 7, 7, 7, 7, 8, 7, 18, 40] },
    { name: 'רשימת קניות', rows: shop, widths: [28, 20, 7, 14, 14, 13, 36, 12] },
    { name: 'סיכום', rows: sum, widths: [18, 14] },
  ])
}

/** Hand a file to the person: the share sheet where there is one (iPhone: save to Files), else a download. */
export async function saveFile(blob: Blob, name: string): Promise<'shared' | 'saved' | 'cancel'> {
  const file = new File([blob], name, { type: blob.type })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && /iPhone|iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
    try { await nav.share({ files: [file], title: name }); return 'shared' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancel' /* else fall through to download */ }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.rel = 'noopener'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  return 'saved'
}
