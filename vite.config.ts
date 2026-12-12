import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// every build has its own id; the app compares it with version.json to know a newer one is out
const BUILD = `${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)}`
const version = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD }) }) },
})

// base './' so the build can be served from any sub-path (and as an artifact)
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [react(), tailwindcss(), version()],
})
