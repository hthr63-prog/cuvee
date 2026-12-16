import { defineConfig, type Plugin } from 'vite'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// every build has its own id; the app compares it with version.json to know a newer one is out
const BUILD = `${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)}`
const version = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD }) }) },
})

/*
 * Works without internet (the public site): a service worker keeps every file of this build,
 * so the app opens with no signal and the cellar is read from the device; changes wait and
 * go up when the signal is back. Each build has its own list and drops the old one.
 */
const PUBLIC = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']
const offline = (): Plugin => ({
  name: 'offline-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = [...PUBLIC, ...Object.keys(bundle).filter(f => f.startsWith('assets/') && !f.endsWith('.map') && !f.endsWith('.woff'))]
    const source = SW.replace('__CACHE__', JSON.stringify('cellar-' + BUILD)).replace('__FILES__', JSON.stringify(files))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})
const SW = `const CACHE = __CACHE__
const FILES = __FILES__
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cellar-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
// the page and its settings: the network first (a new version shows at once), the kept copy when there is no signal
const fresh = (req, key) => new Promise(resolve => {
  let done = false
  const kept = () => caches.match(key, { ignoreSearch: true }).then(r => r || caches.match('./'))
  const t = setTimeout(() => { if (!done) kept().then(r => { if (r && !done) { done = true; resolve(r) } }) }, 4000)
  fetch(req).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)) }
    if (!done) { done = true; clearTimeout(t); resolve(r) }
  }).catch(() => kept().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()) } }))
})
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length)
  if (path === 'version.json' || path === 'sw.js') return
  if (req.mode === 'navigate' || path === '' || path === 'index.html') return e.respondWith(fresh(req, 'index.html'))
  if (path === 'config.js' || path === 'manifest.webmanifest') return e.respondWith(fresh(req, path))
  // files of a build never change: the kept copy, or the network (kept for next time)
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(n => {
    if (n.ok && path.startsWith('assets/')) { const c = n.clone(); caches.open(CACHE).then(x => x.put(req, c)) }
    return n
  })))
})
`

/*
 * Reading a photographed wine list on the phone itself (no server, no outside service):
 * Tesseract's engine and its Hebrew and English data, served from the site's own /ocr/.
 * Only fetched the first time someone photographs a list; not kept for offline.
 */
const need = createRequire(import.meta.url)
const OCR: Record<string, () => string> = {
  'worker.min.js': () => need.resolve('tesseract.js/dist/worker.min.js'),
  'tesseract-core-lstm.wasm.js': () => need.resolve('tesseract.js-core/tesseract-core-lstm.wasm.js'),
  'tesseract-core-simd-lstm.wasm.js': () => need.resolve('tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
  'tesseract-core-relaxedsimd-lstm.wasm.js': () => need.resolve('tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js'),
  'heb.traineddata.gz': () => need.resolve('@tesseract.js-data/heb/4.0.0_best_int/heb.traineddata.gz'),
  'eng.traineddata.gz': () => need.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),
  // Tesseract and tesseract.js: Apache License 2.0
  'LICENSE.txt': () => need.resolve('tesseract.js/package.json').replace(/package\.json$/, 'LICENSE.md'),
}
const ocr = (): Plugin => ({
  name: 'ocr-files',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const m = req.url?.match(/\/ocr\/([\w.-]+)$/)
      const f = m && OCR[m[1]]
      if (!f) return next()
      res.setHeader('Content-Type', m[1].endsWith('.js') ? 'text/javascript' : m[1].endsWith('.txt') ? 'text/plain' : 'application/octet-stream')
      res.end(readFileSync(f()))
    })
  },
  generateBundle() {
    for (const [name, f] of Object.entries(OCR)) this.emitFile({ type: 'asset', fileName: 'ocr/' + name, source: readFileSync(f()) })
  },
})

// base './' so the build can be served from any sub-path (and as an artifact)
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  // data files load as JSON.parse('…'), which a phone reads much faster than the same object as code
  json: { stringify: true },
  plugins: [react(), tailwindcss(), version(), offline(), ocr()],
})
