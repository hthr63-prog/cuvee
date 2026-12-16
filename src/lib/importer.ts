/**
 * A cellar kept in a spreadsheet, brought in: an Excel file (.xlsx) or a CSV, from Excel,
 * Numbers or Google Sheets. The columns are found by their titles (wine, winery, vintage,
 * quantity, price, type, grape), in Hebrew or English; each row is looked up in the catalogue,
 * and a wine that isn't there is made from what the row says.
 */
import type { Wine, WineType } from './types'
import { ALL_WINES, WINERIES } from '../data/catalog'
import { composeWine, listWine } from './compose'
import { findInCatalog, searchCatalog } from './catalogSearch'
import { norm } from './sommelier/text'
import { TYPE_WORDS } from './sommelier/kb'
import { YEAR } from './logic'

export type Table = string[][]

/* ── reading the file ─────────────────────────────────────────────── */

/** CSV with commas, semicolons or tabs, quotes and all. */
export function parseCsv(text: string): Table {
  text = text.replace(/^\uFEFF/, '')
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const sep = [',', ';', '\t'].map(c => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const rows: Table = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false }
      else cell += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean))
}

/** The files inside a zip (an .xlsx is one): name → bytes, stored or deflated. */
async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const v = new DataView(buf), u8 = new Uint8Array(buf)
  let end = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break }
  if (end < 0) throw new Error('not a zip')
  const n = v.getUint16(end + 10, true)
  let p = v.getUint32(end + 16, true)
  const out = new Map<string, Uint8Array>()
  const dec = new TextDecoder()
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true)
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl))
    p += 46 + nl + xl + cl
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|worksheets\/sheet\d+\.xml|_rels\/workbook\.xml\.rels)$/.test(name)) continue
    const at = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
    const raw = u8.subarray(at, at + size)
    if (method === 0) out.set(name, raw)
    else if (method === 8) out.set(name, new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()))
  }
  return out
}

const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 }

/** The first sheet of an Excel workbook (or the one called "בקבוקים"), as rows of text. */
export async function parseXlsx(buf: ArrayBuffer): Promise<Table> {
  const files = await unzip(buf)
  const dec = new TextDecoder()
  const xml = (name: string) => { const b = files.get(name); return b ? new DOMParser().parseFromString(dec.decode(b), 'application/xml') : null }
  const strings = [...(xml('xl/sharedStrings.xml')?.getElementsByTagName('si') ?? [])].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent ?? '').join(''))
  // which sheet: "בקבוקים" when there is one, else the first
  let sheet = 'xl/worksheets/sheet1.xml'
  const wb = xml('xl/workbook.xml'), rels = xml('xl/_rels/workbook.xml.rels')
  const sheets = [...(wb?.getElementsByTagName('sheet') ?? [])]
  const want = sheets.find(s => /בקבוקים|bottles|cellar|מרתף/i.test(s.getAttribute('name') ?? '')) ?? sheets[0]
  const rid = want?.getAttribute('r:id') ?? want?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
  const target = rid && [...(rels?.getElementsByTagName('Relationship') ?? [])].find(r => r.getAttribute('Id') === rid)?.getAttribute('Target')
  if (target) sheet = 'xl/' + target.replace(/^\/?xl\//, '').replace(/^\//, '')
  if (!files.has(sheet)) sheet = [...files.keys()].find(k => k.startsWith('xl/worksheets/')) ?? sheet
  const doc = xml(sheet)
  if (!doc) throw new Error('no sheet')
  const rows: Table = []
  for (const r of doc.getElementsByTagName('row')) {
    const row: string[] = []
    for (const c of r.getElementsByTagName('c')) {
      const t = c.getAttribute('t'), ref = c.getAttribute('r')
      const val = c.getElementsByTagName('v')[0]?.textContent ?? ''
      const text = t === 's' ? strings[+val] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent ?? '').join('') : val
      row[ref ? colIndex(ref) : row.length] = text.trim()
    }
    rows.push(Array.from(row, x => x ?? ''))
  }
  return rows.filter(r => r.some(Boolean))
}

export async function readTable(file: File): Promise<Table> {
  if (/\.(xlsx|xlsm)$/i.test(file.name) || file.type.includes('spreadsheetml')) return parseXlsx(await file.arrayBuffer())
  return parseCsv(await file.text())
}

/* ── understanding the rows ───────────────────────────────────────── */

type Col = 'name' | 'winery' | 'vintage' | 'qty' | 'price' | 'type' | 'varietal'
const TITLES: Record<Col, RegExp> = {
  name: /^(יין|שם|שם היין|שם יין|היין|wine|name|wine name|label)$/i,
  winery: /^(יקב|היקב|יצרן|winery|producer|domaine|chateau)$/i,
  vintage: /^(בציר|שנה|שנת בציר|vintage|year)$/i,
  qty: /^(כמות|בקבוקים|מספר בקבוקים|כמה|qty|quantity|count|bottles)$/i,
  price: /^(מחיר|מחיר \(₪\)|מחיר ₪|₪|עלות|price|cost)$/i,
  type: /^(סוג|צבע|type|color|colour|style)$/i,
  varietal: /^(זן|זנים|ענבים|varietal|grape|grapes|variety)$/i,
}
const TYPE_OF: [RegExp, WineType][] = [[/אדום|red|rouge|rosso|tinto/i, 'red'], [/רוזה|rose|rosé|rosado/i, 'rose'], [/מבעבע|שמפני|קאווה|פרוסקו|sparkling|champagne|cava|prosecco|crémant/i, 'sparkling'], [/קינוח|מתוק|dessert|sweet|port|פורט/i, 'dessert'], [/לבן|white|blanc|bianco/i, 'white']]

export interface Row { name: string; winery: string; vintage: number | null; qty: number; price: number; type?: WineType; varietal: string }

/** The rows of the table, by its titles (or by guessing, when there are none). */
export function rowsOf(t: Table): Row[] {
  let head = -1
  const cols: Partial<Record<Col, number>> = {}
  for (let i = 0; i < Math.min(6, t.length) && head < 0; i++) {
    const found: Partial<Record<Col, number>> = {}
    t[i].forEach((c, j) => { for (const k of Object.keys(TITLES) as Col[]) if (found[k] === undefined && TITLES[k].test(c.replace(/\s+/g, ' ').trim())) found[k] = j })
    if (found.name !== undefined) { head = i; Object.assign(cols, found) }
  }
  if (head < 0) {
    // no titles: the longest text column is the wine, a four-digit year the vintage
    const sample = t.slice(0, 20)
    const width = Math.max(...sample.map(r => r.length))
    let best = 0, bestLen = -1
    for (let j = 0; j < width; j++) { const len = sample.reduce((n, r) => n + (/[A-Za-zא-ת]/.test(r[j] ?? '') ? (r[j] ?? '').length : 0), 0); if (len > bestLen) { best = j; bestLen = len } }
    cols.name = best
    for (let j = 0; j < width; j++) if (j !== best && sample.filter(r => /^(19|20)\d\d$/.test(r[j] ?? '')).length >= sample.length / 2) cols.vintage = j
  }
  const get = (r: string[], k: Col) => (cols[k] === undefined ? '' : (r[cols[k]!] ?? '').trim())
  const out: Row[] = []
  for (const r of t.slice(head + 1)) {
    const name = get(r, 'name')
    if (!name || !/[A-Za-zא-ת]/.test(name)) continue
    let v = parseInt(get(r, 'vintage'), 10)
    const inName = name.match(/\b(19[5-9]\d|20[0-4]\d)\b/)
    if (!(v >= 1950 && v <= YEAR + 1)) v = inName ? +inName[1] : NaN
    const q = parseInt(get(r, 'qty'), 10)
    const price = parseFloat(get(r, 'price').replace(/[^\d.]/g, ''))
    const tt = get(r, 'type') || name
    const type = TYPE_OF.find(([re]) => re.test(tt))?.[1] ?? TYPE_WORDS.find(x => x.words.some(w => norm(tt).includes(norm(w))))?.type
    out.push({ name: inName ? name.replace(inName[0], '').replace(/\s{2,}/g, ' ').trim() : name, winery: get(r, 'winery'), vintage: Number.isFinite(v) ? v : null, qty: q > 0 && q < 100 ? q : 1, price: price > 0 && price < 100000 ? price : 0, type, varietal: get(r, 'varietal') })
  }
  return out
}

export interface Planned { row: Row; wine: Wine; found: boolean }

/** Each row as a wine: the catalogue's when it is there, else one made from the row. */
export function plan(rows: Row[]): Planned[] {
  const seen = new Map<string, Planned>()
  const out: Planned[] = []
  for (const row of rows) {
    const key = norm(row.name + ' ' + row.winery) + '|' + (row.vintage ?? '')
    const same = seen.get(key)
    if (same) { same.row = { ...same.row, qty: same.row.qty + row.qty }; continue }
    let hit = row.winery ? findInCatalog({ name: row.name, winery: row.winery, type: row.type ?? 'red' }) : null
    if (!hit) {
      // "Rosé", "אדום" in a name say the kind of wine, not which wine
      const bare = norm(row.name).split(' ').filter(x => x.length > 1 && !/^(rose|rosé|red|white|אדום|לבן|רוזה|יין)$/.test(x)).join(' ')
      const r = searchCatalog(bare)[0] ?? (row.winery ? searchCatalog(row.winery + ' ' + bare)[0] : undefined)
      // only a close match: every word of the row in the catalogue name
      const words = bare.split(' ').filter(Boolean)
      if (r && words.length && words.every(wd => norm(r.x.name + ' ' + r.x.en + ' ' + r.w.name + ' ' + r.w.en).includes(wd)) && (!row.type || r.x.type === row.type)) hit = { winery: r.w, wine: r.x }
    }
    const vintage = row.vintage ?? (hit?.wine.vintage ?? (YEAR - ((row.type ?? hit?.wine.type) === 'red' ? 3 : 1)))
    let wine: Wine
    if (hit) wine = listWine(hit.winery, hit.wine, vintage)
    else {
      const wy = row.winery ? WINERIES.find(w => norm(w.name) === norm(row.winery) || norm(w.en) === norm(row.winery)) : undefined
      wine = composeWine({ name: row.name.slice(0, 80), nameEn: /[א-ת]/.test(row.name) ? '' : row.name.slice(0, 80), wineryEn: wy?.en ?? '', winery: (wy?.name ?? row.winery).slice(0, 60), region: wy?.region ?? '', country: wy?.country ?? '', varietal: row.varietal.slice(0, 60), type: row.type ?? 'red', price: row.price }, vintage)
    }
    if (row.price && !hit) wine = { ...wine, price: row.price }
    const p = { row, wine, found: !!hit }
    seen.set(key, p); out.push(p)
  }
  return out
}

export const catalogSize = () => ALL_WINES.length
