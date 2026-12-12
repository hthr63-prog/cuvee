import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' so the build can be served from any sub-path (and as an artifact)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
