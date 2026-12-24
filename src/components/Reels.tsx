import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Media } from '../data/types'

/** The singer's own videos in upright frames: four across on wide screens, slide for more. A tap plays the video right in its frame. */
export function Reels({ items, name }: { items: Media[]; name: string }) {
  const [active, setActive] = useState<string | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  const measure = () => { const r = row.current; if (r) setEdge({ start: r.scrollLeft < 8, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 8 }) }
  useEffect(() => { measure(); addEventListener('resize', measure); return () => removeEventListener('resize', measure) }, [items.length])
  const slide = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth, behavior: 'smooth' })
  if (!items.length) return null
  return (
    <section className="mt-10" id="reels">
      <div className="flex min-h-11 items-center justify-between"><h2 className="text-xl font-bold">Reels</h2>
        {!(edge.start && edge.end) && <div className="flex gap-2 max-sm:hidden">
          <button onClick={() => slide(-1)} disabled={edge.start} className="grid size-11 place-items-center rounded-full border border-line disabled:opacity-35" aria-label="Previous videos"><ChevronLeft size={20} /></button>
          <button onClick={() => slide(1)} disabled={edge.end} className="grid size-11 place-items-center rounded-full border border-line disabled:opacity-35" aria-label="More videos"><ChevronRight size={20} /></button>
        </div>}
      </div>
      <div ref={row} onScroll={measure} className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {items.map((m, i) => (
          <div key={m.id} className="group relative aspect-[9/16] w-[64%] shrink-0 snap-start overflow-hidden rounded-2xl bg-ink sm:w-[calc((100%-36px)/4)]">
            {active === m.id ? <Playing m={m} label={`video ${i + 1} by ${name}`} /> : (
              <button onClick={() => setActive(m.id)} className="absolute inset-0" aria-label={`Play video ${i + 1} of ${items.length} by ${name}`}>
                {m.poster ? <img src={m.poster} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <video src={`${m.url}#t=0.5`} preload="metadata" muted playsInline className="size-full object-cover" />}
                <PlayIcon />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

const PlayIcon = () => <span className="absolute inset-0 grid place-items-center"><span className="grid size-14 place-items-center rounded-full bg-black/50 text-white"><Play size={24} fill="currentColor" className="ml-0.5" /></span></span>

/** Only one of these exists at a time, so starting a video always stops the one before it. */
function Playing({ m, label }: { m: Media; label: string }) {
  const v = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(0)
  const play = () => { v.current?.play().catch(() => setPaused(true)) }
  // inside the tap itself: iPhones only allow sound when play() is part of a tap
  useLayoutEffect(play, [])
  // slid or scrolled away: stop the sound
  useEffect(() => {
    const el = v.current!
    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio < 0.4) el.pause() }, { threshold: [0, 0.4] })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <button autoFocus onClick={() => (v.current!.paused ? play() : v.current!.pause())} className="absolute inset-0" aria-label={`${paused ? 'Play' : 'Pause'} ${label}`}>
      <video ref={v} src={m.url} poster={m.poster} playsInline onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
        onTimeUpdate={(e) => setDone(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} className="size-full object-cover" />
      {paused && <PlayIcon />}
      <span className="absolute inset-x-0 bottom-0 h-1 bg-white/30"><span className="block h-full bg-white" style={{ width: `${done * 100}%` }} /></span>
    </button>
  )
}
