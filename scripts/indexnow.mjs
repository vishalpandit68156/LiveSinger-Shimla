// Tells Bing (and through it ChatGPT search, Copilot, DuckDuckGo, Yandex) that pages changed, using IndexNow.
// Run AFTER a deploy is live:  npm run indexnow            -> sends every URL in the live sitemap
//                              npm run indexnow -- /blog/x -> sends only the given paths
// The key file public/<key>.txt must be live at the site root (it is part of every build).
const KEY = '7e36066f093e06a42d250ea58ed533b9'
const SITE = (process.env.VITE_SITE_URL || 'https://livesingershimla.com').replace(/\/$/, '')
const host = new URL(SITE).host

let urls = process.argv.slice(2).map((p) => (p.startsWith('http') ? p : SITE + (p.startsWith('/') ? p : '/' + p)))
if (!urls.length) {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text()
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
}
if (!urls.length) { console.error('No URLs to submit'); process.exit(1) }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
})
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs`)
if (res.status >= 400) { console.error(await res.text()); process.exit(1) }
