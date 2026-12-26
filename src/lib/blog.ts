// Blog posts live as Markdown files in src/content/blog/<slug>.md (the file name is the URL slug).
// Each file starts with a small front-matter block:
//   ---
//   title: Page title (also the <title> and H1)
//   description: Meta description, 140-160 characters
//   date: 2026-11-26
//   keywords: live singer Shimla, singer live show
//   updated: 2026-12-26   (only when an older post gets a real update; shown to readers and moves the post up the list)
//   ---
// A post about a video adds these (files go in public/videos/<video>.mp4 + <video>.jpg for the cover picture):
//   video: file name without extension
//   videoSize: 576x1024
//   videoSeconds: 18
//   videoTitle: What the video shows (caption, and the name Google shows)
//   whatsapp: Message that is typed in when a reader taps the WhatsApp button (| starts a new line)
// More videos can go between the paragraphs, each on its own line: !video[Caption](file-name 464x832 24)  (size, then seconds)
// Someone else's YouTube video goes on its own line too: !youtube[Caption with credit](video-id)
// Add a file, run the build, and the post gets its own pre-rendered page, a card on /blog and a sitemap entry.
import { toHref } from './router'

export interface PostVideo { src: string; poster: string; width: number; height: number; seconds: number; title: string; whatsapp: string }
export interface Clip { src: string; poster: string; width: number; height: number; seconds: number; title: string }
export interface Post { slug: string; title: string; description: string; date: string; updated?: string; keywords: string[]; body: string; readMins: number; video?: PostVideo; clips: Clip[] }

const files = import.meta.glob('../content/blog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const CLIP = /^!video\[([^\]]+)\]\(([\w-]+) (\d+)x(\d+) (\d+)\)$/
function parseClip(line: string): Clip | undefined {
  const m = line.trim().match(CLIP)
  return m ? { title: m[1], src: `/videos/${m[2]}.mp4`, poster: `/videos/${m[2]}.jpg`, width: Number(m[3]), height: Number(m[4]), seconds: Number(m[5]) } : undefined
}

function parse(file: string, raw: string): Post {
  const slug = file.split('/').pop()!.replace(/\.md$/, '')
  const m = raw.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  const meta: Record<string, string> = {}
  for (const line of (m?.[1] ?? '').split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  const body = (m?.[2] ?? raw).trim()
  const [width, height] = (meta.videoSize || '16x9').split('x').map(Number)
  return {
    slug, body,
    clips: body.split('\n').map(parseClip).filter((c): c is Clip => !!c),
    title: meta.title || slug, description: meta.description || '', date: meta.date || '', updated: meta.updated || undefined,
    keywords: (meta.keywords || '').split(',').map((k) => k.trim()).filter(Boolean),
    readMins: Math.max(1, Math.round(body.split(/\s+/).length / 200)),
    video: meta.video ? { src: `/videos/${meta.video}.mp4`, poster: `/videos/${meta.video}.jpg`, width, height, seconds: Number(meta.videoSeconds) || 0, title: meta.videoTitle || meta.title, whatsapp: (meta.whatsapp || 'Hi, I want to book a live singer in Shimla.').replace(/\s*\|/g, '\n') } : undefined,
  }
}

export const POSTS: Post[] = Object.entries(files).map(([f, raw]) => parse(f, raw)).sort((a, b) => (b.updated ?? b.date).localeCompare(a.updated ?? a.date))

// Formatted by hand so the pre-rendered HTML and the browser always match (no locale differences).
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const formatDate = (d: string) => { const [y, m, day] = d.split('-').map(Number); return y && m && day ? `${day} ${MONTHS[m - 1]} ${y}` : d }

// Small Markdown renderer for our own posts: ## / ### headings, paragraphs, - and 1. lists, > quotes, **bold**, *italic*, [links](/path).
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, url: string) =>
      url.startsWith('/') ? `<a href="${toHref(url)}" data-internal="${url}">${text}</a>` : `<a href="${url}" rel="noopener" target="_blank">${text}</a>`)
}

// Same look as the main video: only the cover picture loads until the reader taps play.
const clipHtml = (c: Clip) =>
  `<figure class="my-6"><video src="${c.src}" poster="${c.poster}" width="${c.width}" height="${c.height}" controls playsinline preload="none" aria-label="${esc(c.title).replace(/"/g, '&quot;')}" class="mx-auto block h-auto max-h-[70svh] w-auto max-w-full rounded-2xl bg-ink" style="aspect-ratio:${c.width} / ${c.height}"></video><figcaption class="mt-3 text-center text-sm muted">${esc(c.title)}</figcaption></figure>`

// YouTube's own player, so the views and credit stay with the channel. It loads only when the reader scrolls near it.
const YOUTUBE = /^!youtube\[([^\]]+)\]\(([\w-]{11})\)$/
const youtubeHtml = (title: string, id: string) =>
  `<figure class="my-6"><iframe src="https://www.youtube.com/embed/${id}?playsinline=1&amp;rel=0" title="${esc(title).replace(/"/g, '&quot;')}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" class="block aspect-video w-full rounded-2xl border-0 bg-ink"></iframe><figcaption class="mt-3 text-center text-sm muted">${esc(title)}</figcaption></figure>`

export function markdownToHtml(md: string) {
  const out: string[] = []
  // A heading line is always its own block, even without a blank line after it.
  const blocks = md.replace(/^(#{2,3}\s.*)$/gm, '\n$1\n').split(/\n\s*\n/)
  for (const block of blocks) {
    const lines = block.trim().split('\n')
    if (!lines[0]) continue
    const clip = lines.length === 1 && parseClip(lines[0])
    if (clip) { out.push(clipHtml(clip)); continue }
    const yt = lines.length === 1 && lines[0].trim().match(YOUTUBE)
    if (yt) { out.push(youtubeHtml(yt[1], yt[2])); continue }
    const h = lines[0].match(/^(#{2,3})\s+(.*)$/)
    if (h && lines.length === 1) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue }
    if (lines.every((l) => /^[-*]\s+/.test(l))) { out.push(`<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('')}</ul>`); continue }
    if (lines.every((l) => /^\d+\.\s+/.test(l))) { out.push(`<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\.\s+/, ''))}</li>`).join('')}</ol>`); continue }
    if (lines.every((l) => l.startsWith('>'))) { out.push(`<blockquote>${inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '))}</blockquote>`); continue }
    out.push(`<p>${inline(lines.join(' '))}</p>`)
  }
  return out.join('\n')
}
