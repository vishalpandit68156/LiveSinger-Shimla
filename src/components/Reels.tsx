import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Media } from '../data/types'

/** The singer's own videos in upright frames: four across on wide screens, slide for more. Nothing downloads until play. */
export function Reels({ items, name }: { items: Media[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null)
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
      <div ref={row} onScroll={measure} className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto">
        {items.map((m, i) => (
          <button key={m.id} onClick={() => setOpen(i)} className="group relative aspect-[9/16] w-[42%] shrink-0 snap-start overflow-hidden rounded-2xl bg-ink sm:w-[calc((100%-36px)/4)]" aria-label={`Play video ${i + 1} of ${items.length} by ${name}`}>
            {m.poster ? <img src={m.poster} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <video src={`${m.url}#t=0.5`} preload="metadata" muted playsInline className="size-full object-cover" />}
            <span className="absolute inset-0 grid place-items-center"><span className="grid size-12 place-items-center rounded-full bg-black/50 text-white"><Play size={20} fill="currentColor" className="ml-0.5" /></span></span>
          </button>
        ))}
      </div>
      {open !== null && <ReelPlayer items={items} i={open} go={setOpen} name={name} onClose={() => setOpen(null)} />}
    </section>
  )
}

function ReelPlayer({ items, i, go, name, onClose }: { items: Media[]; i: number; go: (i: number) => void; name: string; onClose: () => void }) {
  const last = items.length - 1
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight' && i < last) go(i + 1); if (e.key === 'ArrowLeft' && i > 0) go(i - 1) }
    addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [i, last, go, onClose])
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black sm:bg-black/90 sm:p-3" role="dialog" aria-modal="true" aria-label={`Videos by ${name}`} onClick={onClose}>
      <div className="sheet-in flex h-[100dvh] w-full max-w-[420px] flex-col sm:h-[min(94dvh,860px)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-3 text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <b className="flex-1 truncate">{name}</b>
          <button autoFocus onClick={onClose} className="grid size-12 place-items-center" aria-label="Close"><X /></button>
        </div>
        <video key={items[i].id} src={items[i].url} poster={items[i].poster} controls autoPlay playsInline onEnded={() => { if (i < last) go(i + 1) }} className="min-h-0 w-full flex-1 bg-black object-contain sm:rounded-2xl" />
        <div className="flex items-center justify-between px-1 text-white" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <button disabled={i === 0} onClick={() => go(i - 1)} className="grid size-12 place-items-center disabled:opacity-30" aria-label="Previous video"><ChevronLeft /></button>
          <span className="text-sm font-semibold">{i + 1} / {items.length}</span>
          <button disabled={i === last} onClick={() => go(i + 1)} className="grid size-12 place-items-center disabled:opacity-30" aria-label="Next video"><ChevronRight /></button>
        </div>
      </div>
    </div>
  )
}
