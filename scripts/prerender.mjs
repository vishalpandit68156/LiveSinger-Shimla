// Pre-renders every public page to static HTML (fast first paint + full SEO), and writes sitemap.xml + robots.txt.
// Run after: vite build && vite build --ssr src/entry-server.tsx --outDir dist-ssr
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = path.resolve('dist')
const { render, routes, seedData } = await import(pathToFileURL(path.resolve('dist-ssr/entry-server.js')).href)
// Same env as the Vite build: .env files + real environment variables (Vercel etc.)
const { loadEnv } = await import('vite')
const env = { ...loadEnv('production', process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) }
const SITE = (env.VITE_SITE_URL || 'https://livesingershimla.com').replace(/\/$/, '')

async function loadData() {
  const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    if (env.VITE_DEMO === '1') return seedData()
    throw new Error('Supabase env vars missing: refusing to pre-render demo singers into a production build')
  }
  const { createClient } = await import('@supabase/supabase-js')
  const sb = createClient(url, key)
  const { data: rows, error } = await sb.from('singers').select('*, packages(*), media(*)').eq('status', 'approved')
  if (error) {
    // Don't fail the whole deploy if the database is unreachable or not set up yet:
    // build the site without singer pages; the browser still loads live data at runtime.
    console.warn(`[prerender] Supabase fetch failed (${error.code ?? ''} ${error.message}). Building without singer pages.`)
    return { singers: [], reviews: [] }
  }
  const { toSinger } = await import(pathToFileURL(path.resolve('dist-ssr/entry-server.js')).href)
  const { data: rv } = await sb.from('reviews').select('*').eq('approved', true)
  return { singers: rows.map(toSinger), reviews: (rv ?? []).map((r) => ({ id: r.id, singerId: r.singer_id, author: r.author, org: r.org, rating: r.rating, text: r.text, date: r.created_at })) }
}

const data = await loadData()
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const dataTag = `<script>window.__LSS_DATA__=${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

// SPA shell for private pages (dashboard, admin, booking): no content, noindex
fs.writeFileSync(path.join(dist, '200.html'), template.replace('<!--seo-->', '<title>LiveSinger Shimla</title><meta name="robots" content="noindex">').replace('<!--app-->', '').replace('<!--data-->', dataTag))

const list = routes(data)
for (const r of list) {
  const { html, head } = render(r, data)
  const out = template.replace('<!--seo-->', head).replace('<!--app-->', html).replace('<!--data-->', dataTag)
  const file = r === '/' ? path.join(dist, 'index.html') : path.join(dist, r, 'index.html')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, out)
}
const indexable = list.filter((r) => !['/login'].includes(r))
const today = new Date().toISOString().slice(0, 10)
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map((r) => `  <url><loc>${SITE}${r === '/' ? '/' : r}</loc><lastmod>${today}</lastmod><priority>${r === '/' ? '1.0' : r.startsWith('/shimla') ? '0.9' : r.startsWith('/blog') ? '0.8' : '0.7'}</priority></url>`).join('\n')}\n</urlset>\n`)
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /admin\nDisallow: /book/\nDisallow: /login\n\nSitemap: ${SITE}/sitemap.xml\n`)
console.log(`prerendered ${list.length} pages`)
