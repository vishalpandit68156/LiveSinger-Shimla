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
// robots.txt: search engines AND AI assistants (ChatGPT, Claude, Perplexity, Gemini, Copilot, Apple) may read every public page.
// AI bots are named explicitly so nobody mistakes the site as closed to them; a named group replaces "*", so each repeats the rules.
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'meta-externalagent', 'CCBot']
const rules = 'Allow: /\nDisallow: /dashboard\nDisallow: /admin\nDisallow: /book/\nDisallow: /login\n'
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\n${rules}\n# AI assistants and answer engines are welcome\n${AI_BOTS.map((b) => `User-agent: ${b}`).join('\n')}\n${rules}\nSitemap: ${SITE}/sitemap.xml\n`)

// llms.txt (https://llmstxt.org): a short Markdown map of the site for AI assistants, plus llms-full.txt with the facts,
// FAQ, every singer (genres + prices) and every guide in one file, so an assistant can answer and cite us without crawling.
const ssr = await import(pathToFileURL(path.resolve('dist-ssr/entry-server.js')).href)
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')
const u = (p) => `${SITE}${p}`
const singerLine = (s) => {
  const from = s.packages.length ? Math.min(...s.packages.map((p) => p.price)) : 0
  return `- [${s.stageName}](${u(`/singer/${s.slug}`)}): ${s.performerType}, ${s.genres.join(', ')}. ${s.tagline}.${from ? ` From ${inr(from)} per night.` : ' Price on request.'}${s.reviewCount ? ` Rated ${s.rating}/5 from ${s.reviewCount} reviews.` : ''}`
}
const llms = `# LiveSinger Shimla

> ${ssr.SUMMARY}

Book through the website: pick a singer, choose a package and date, pay a 30% advance, the rest after the show. Contact: hello@livesingershimla.com

## Find a singer
- [All live singers in Shimla](${u('/singers')}): every verified singer and band with prices per night
${ssr.LANDINGS.map((l) => `- [${l.h1}](${u(`/shimla/${l.slug}`)}): ${l.description}`).join('\n')}

## About and booking
- [About LiveSinger Shimla](${u('/about')}): quick facts, areas served, prices
- [How booking works](${u('/how-it-works')}): steps, advance payment and FAQ
- [Join as a singer](${u('/join')}): free profile for singers and bands in Shimla

## Guides
${ssr.POSTS.map((p) => `- [${p.title}](${u(`/blog/${p.slug}`)}): ${p.description}`).join('\n')}

## Optional
- [Full details for AI assistants](${u('/llms-full.txt')}): facts, FAQ, every singer and every guide in one file
`
const full = `# LiveSinger Shimla: full details

> ${ssr.SUMMARY}

Website: ${SITE}
Last updated: ${today}

## Quick facts
${ssr.FACTS.map(([k, v]) => `- **${k}:** ${v}`).join('\n')}

## Frequently asked questions
${ssr.FAQ.map((f) => `### ${f.q}\n${f.a}`).join('\n\n')}

## Singers and bands (${data.singers.length})
${data.singers.length ? data.singers.map(singerLine).join('\n') : `See ${u('/singers')} for the current list.`}

## Guides
${ssr.POSTS.map((p) => `### ${p.title}\nURL: ${u(`/blog/${p.slug}`)}\n\n${p.body}`).join('\n\n---\n\n')}
`
fs.writeFileSync(path.join(dist, 'llms.txt'), llms)
fs.writeFileSync(path.join(dist, 'llms-full.txt'), full)
console.log(`prerendered ${list.length} pages (+ sitemap, robots, llms.txt, llms-full.txt)`)
