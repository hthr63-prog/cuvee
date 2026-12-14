// Daily price refresh: reads the public product lists of the stores the catalogue is built from
// (WooCommerce Store API) and updates the shelf prices in src/data/shops.json.
// Only prices change: names, wineries and the rest stay as the catalogue script made them.
// A store that can't be read, or that returns far fewer products than we know, is skipped,
// so a bad night never wipes prices.
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = new URL('../src/data/shops.json', import.meta.url)
const SHOPS = [
  { key: 'b', name: 'בנא משקאות', host: 'www.banamashkaot.co.il', cat: 2295, col: 9 },
  { key: 'w', name: 'יין בעיר', host: 'wine-direct.co.il', cat: 771, col: 11 },
  { key: 'm', name: 'מנדלסון', host: 'mendelson-heshin.com', cat: 2160, col: 13 },
]
const only = process.argv.slice(2)
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function page(host, cat, n) {
  const url = `https://${host}/wp-json/wc/store/v1/products?category=${cat}&per_page=100&page=${n}`
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'TheCellarPrices/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(60000) })
      if (r.status === 400 && n > 1) return []           // past the last page
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return await r.json()
    } catch (e) { console.error(`  ${host} עמוד ${n}: ${e.message}, ניסיון ${t + 1}`); await sleep(3000 * (t + 1)) }
  }
  throw new Error(`${host}: לא נקרא`)
}

async function prices(shop) {
  const out = new Map()
  for (let n = 1; n <= 60; n++) {
    const list = await page(shop.host, shop.cat, n)
    for (const p of list) {
      const minor = p.prices?.currency_minor_unit ?? 2
      const v = +(p.prices?.regular_price || p.prices?.price || 0) / 10 ** minor
      if (v > 0) out.set(p.id, Math.round(v * 100) / 100)
    }
    if (list.length < 100) break
    await sleep(800)
  }
  return out
}

const data = JSON.parse(readFileSync(FILE, 'utf8'))
let changed = 0, checked = 0
// a store that was skipped shows as a yellow warning on the run in GitHub, so it isn't missed
const warn = m => { console.error(m); if (process.env.GITHUB_ACTIONS) console.log(`::warning title=עדכון מחירים::${m}`) }
for (const shop of SHOPS) {
  if (only.length && !only.includes(shop.key)) continue
  const known = data.w.filter(r => r[shop.col]).length
  let now
  try { now = await prices(shop) } catch (e) { warn(`${shop.name}: ${e.message}, מדלגים`); continue }
  const found = data.w.filter(r => r[shop.col] && now.has(r[shop.col])).length
  if (found < known * 0.5) { warn(`${shop.name}: נמצאו רק ${found} מתוך ${known} מוצרים, מדלגים. ייתכן שהחנות שינתה את האתר`); continue }
  let n = 0
  for (const r of data.w) {
    const p = r[shop.col] && now.get(r[shop.col])
    if (p && p !== r[shop.col + 1]) { r[shop.col + 1] = p; n++ }
  }
  checked++; changed += n
  console.log(`${shop.name}: ${now.size} מוצרים, ${found}/${known} מוכרים, ${n} מחירים השתנו`)
}
if (!checked) { console.error('אף חנות לא נקראה'); process.exit(1) }
if (changed) {
  data.at = new Date().toISOString().slice(0, 10)
  writeFileSync(FILE, JSON.stringify({ at: data.at, wy: data.wy, w: data.w }))
}
console.log(changed ? `עודכנו ${changed} מחירים (${data.at})` : 'אין שינוי במחירים')
