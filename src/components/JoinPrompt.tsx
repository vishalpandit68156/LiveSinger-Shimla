import { Mic, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { Link, paths, usePath } from '../lib/router'

const SEEN = 'lss_join_prompt'
/** How far a visitor scrolls before the popup shows: about 2–3 page sections. */
const SCROLL_SCREENS = 1.6
const SKIP = ['/join', '/login', '/reset-password', '/dashboard', '/admin', '/book/']

const seen = () => { try { return localStorage.getItem(SEEN) === '1' } catch { return true } }
const markSeen = () => { try { localStorage.setItem(SEEN, '1') } catch { /* ignore */ } }

/** "Are you a singer?" popup for new visitors. Shows once, after some scrolling, never to logged-in users. */
export function JoinPrompt() {
  const { ready, email } = useAuth()
  const path = usePath()
  const [open, setOpen] = useState(false)
  // Not on signup/login, inside the dashboard, or while a client is booking.
  const skip = !ready || !!email || SKIP.some((p) => path.startsWith(p))

  useEffect(() => {
    if (skip || seen()) return
    const check = () => {
      if (window.scrollY < window.innerHeight * SCROLL_SCREENS) return
      markSeen(); setOpen(true)
      removeEventListener('scroll', check)
    }
    addEventListener('scroll', check, { passive: true })
    return () => removeEventListener('scroll', check)
  }, [skip])

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [open])

  if (!open || skip) return null
  const close = () => setOpen(false)
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:items-center sm:p-4" onClick={close}>
      <div role="dialog" aria-modal="true" aria-labelledby="join-prompt-title" className="sheet-in card relative w-full max-w-sm overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} className="absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-full hover:bg-white/70" aria-label="Close"><X size={20} /></button>
        <div className="bg-gradient-to-b from-mint to-white px-6 pb-2 pt-6">
          <span className="grid size-12 place-items-center rounded-2xl bg-ink text-white"><Mic size={22} /></span>
        </div>
        <div className="px-6 pb-6">
          <h2 id="join-prompt-title" className="mt-2 text-xl font-bold">Are you a singer?</h2>
          <p className="mt-1.5 text-sm muted">Register free on LiveSinger Shimla. Get booked by hotels, weddings and events across Shimla.</p>
          <ul className="mt-3 space-y-1 text-sm">
            <li>✓ Free profile with photos and videos</li>
            <li>✓ Set your own price per night</li>
            <li>✓ Gig requests from hotels and families</li>
          </ul>
          <Link to={paths.join} onClick={close} className="btn btn-primary mt-5 w-full"><Mic size={18} /> Register as singer</Link>
          <button onClick={close} className="btn btn-ghost mt-1 w-full text-muted">Not now</button>
        </div>
      </div>
    </div>
  )
}
