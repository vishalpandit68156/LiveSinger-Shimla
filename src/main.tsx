import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import Root from './Root'

const el = document.getElementById('root')!
const app = <StrictMode><Root /></StrictMode>
// Pages are pre-rendered to HTML for SEO; hydrate when that HTML is present.
if (el.firstElementChild && import.meta.env.VITE_HASH !== '1') hydrateRoot(el, app)
else createRoot(el).render(app)

// A new deploy installs a new service worker; reload once so visitors see the latest version right away.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload() } })
}
