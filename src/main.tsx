import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts'
import './index.css'
import App from './App.tsx'
import { UpdateNote } from './components/UpdateNote'
import { startUpdates } from './lib/update'
import { applyTextSize } from './lib/textsize'

applyTextSize()

startUpdates()

// the public site keeps working with no signal (not inside Claude, and not in development)
const inFrame = (() => { try { return window.top !== window } catch { return true } })()
if (import.meta.env.PROD && 'serviceWorker' in navigator && !inFrame && (window as Window & { CUVEE_CONFIG?: { firebase?: unknown } }).CUVEE_CONFIG?.firebase) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* not allowed here: online only */ }) })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UpdateNote />
  </StrictMode>,
)
