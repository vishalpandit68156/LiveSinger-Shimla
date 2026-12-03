import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export type TourStep = { target: string; title: string; text: string }

const PAD = 8
const GAP = 14
const MARGIN = 12

/** The first element with data-tour=target that is actually on screen (sidebar on desktop, bottom tabs on phones). */
function findTarget(target: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)
  for (const el of all) if (el.getClientRects().length && el.offsetWidth > 0) return el
  return null
}

type Box = { top: number; left: number; width: number; height: number }

/** Step-by-step tooltip guide. Dims the page, highlights one element and shows a card with Back / Next / Close. */
export function Tour({ steps, onClose }: { steps: TourStep[]; onClose: (finished: boolean) => void }) {
  const live = steps.filter((s) => findTarget(s.target))
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [tip, setTip] = useState({ w: 320, h: 180 })
  const tipRef = useRef<HTMLDivElement>(null)
  const step = live[i]
  const last = i === live.length - 1

  // Bring the highlighted element into view when the step changes.
  useEffect(() => {
    if (!step) return
    const el = findTarget(step.target)
    if (!el) return
    const r = el.getBoundingClientRect()
    const fits = r.top >= 72 && r.bottom <= window.innerHeight - 220
    if (!fits) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [step])

  // Follow the element while the page scrolls or resizes.
  useEffect(() => {
    if (!step) return
    let raf = 0
    const tick = () => {
      const el = findTarget(step.target)
      if (el) {
        const r = el.getBoundingClientRect()
        setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b : { top: r.top, left: r.left, width: r.width, height: r.height }))
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [step])

  useLayoutEffect(() => {
    const el = tipRef.current
    if (el) setTip((t) => (t.w === el.offsetWidth && t.h === el.offsetHeight ? t : { w: el.offsetWidth, h: el.offsetHeight }))
  })

  const close = useCallback((finished: boolean) => onClose(finished), [onClose])
  const next = useCallback(() => (last ? close(true) : setI((n) => n + 1)), [last, close])
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false)
      else if (e.key === 'ArrowRight' || e.key === 'Enter') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, next, back])

  useEffect(() => { tipRef.current?.focus() }, [i])
  useEffect(() => { if (!live.length) close(false) }, [live.length, close])
  if (!step) return null

  const vw = typeof window === 'undefined' ? 400 : window.innerWidth
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight
  const hole = box && { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }

  // Card goes below the element when there is room, otherwise above; on wide screens beside a tall/narrow element (sidebar).
  let pos = { top: vh / 2 - tip.h / 2, left: vw / 2 - tip.w / 2 }
  let arrow: 'up' | 'down' | 'left' | null = null
  if (hole) {
    const below = hole.top + hole.height + GAP
    const above = hole.top - GAP - tip.h
    const right = hole.left + hole.width + GAP
    const centerX = hole.left + hole.width / 2 - tip.w / 2
    if (vw >= 768 && hole.left < 260 && right + tip.w <= vw - MARGIN) {
      pos = { top: hole.top + hole.height / 2 - tip.h / 2, left: right }; arrow = 'left'
    } else if (below + tip.h <= vh - MARGIN) {
      pos = { top: below, left: centerX }; arrow = 'up'
    } else if (above >= MARGIN) {
      pos = { top: above, left: centerX }; arrow = 'down'
    } else {
      pos = { top: vh - tip.h - MARGIN, left: centerX }
    }
    pos.left = Math.min(Math.max(MARGIN, pos.left), vw - tip.w - MARGIN)
    pos.top = Math.min(Math.max(MARGIN, pos.top), vh - tip.h - MARGIN)
  }
  const arrowX = hole ? Math.min(Math.max(20, hole.left + hole.width / 2 - pos.left), tip.w - 20) : 0
  const arrowY = hole ? Math.min(Math.max(20, hole.top + hole.height / 2 - pos.top), tip.h - 20) : 0

  return (
    <div className="fixed inset-0 z-[70]" role="presentation">
      {/* Click shield; the dim layer is the spotlight's shadow. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole
        ? <div aria-hidden className="pointer-events-none absolute rounded-2xl ring-2 ring-green transition-all duration-300 ease-out" style={{ ...hole, boxShadow: '0 0 0 9999px rgba(16,26,21,.58)' }} />
        : <div aria-hidden className="absolute inset-0 bg-ink/60" />}

      <div ref={tipRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text"
        className="sheet-in absolute w-[min(340px,calc(100vw-24px))] rounded-2xl bg-white p-4 shadow-2xl outline-none transition-[top,left] duration-300 ease-out"
        style={{ top: pos.top, left: pos.left }} key={i}>
        {arrow === 'up' && <span aria-hidden className="absolute -top-1.5 size-3 rotate-45 bg-white" style={{ left: arrowX - 6 }} />}
        {arrow === 'down' && <span aria-hidden className="absolute -bottom-1.5 size-3 rotate-45 bg-white" style={{ left: arrowX - 6 }} />}
        {arrow === 'left' && <span aria-hidden className="absolute -left-1.5 size-3 rotate-45 bg-white" style={{ top: arrowY - 6 }} />}

        <div className="flex items-start gap-3">
          <span className="badge badge-green mt-0.5">{i + 1} / {live.length}</span>
          <span className="flex-1" />
          <button onClick={() => close(false)} className="-mr-1.5 -mt-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-soft" aria-label="Close guide"><X size={18} /></button>
        </div>
        <h2 id="tour-title" className="mt-1 text-[17px] font-bold">{step.title}</h2>
        <p id="tour-text" className="mt-1 text-[15px] leading-snug text-ink/75">{step.text}</p>

        <div className="mt-4 flex items-center gap-2">
          <div className="flex flex-1 gap-1" aria-hidden>
            {live.map((s, n) => <span key={s.target} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-green' : 'w-1.5 bg-line'}`} />)}
          </div>
          {i > 0 && <button onClick={back} className="btn btn-ghost btn-sm px-3" aria-label="Back"><ArrowLeft size={16} /></button>}
          <button onClick={next} className="btn btn-primary btn-sm">{last ? <>Done <Check size={16} /></> : <>Next <ArrowRight size={16} /></>}</button>
        </div>
      </div>
    </div>
  )
}
