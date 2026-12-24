import { Loader2, Trash2, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Media } from '../data/types'
import { repo } from '../lib/repo'
import { MAX_SECONDS, prepareVideo } from '../lib/video'

export const MAX_REELS = 8
/** A saved video (`media`) or a newly picked one, which is shrunk right away and uploaded on save. */
export type ReelDraft = { id: string; name: string; media?: Media; video?: File; poster?: File; still?: string; progress: number; error?: string }
export const toDrafts = (list: Media[]): ReelDraft[] => list.map((m) => ({ id: m.id, name: m.caption ?? 'Video', media: m, still: m.poster, progress: 1 }))
export const reelsPending = (list: ReelDraft[]) => list.some((d) => !d.media && !d.video && !d.error)

/** Uploads the new videos and returns the full list to save. */
export async function uploadReels(list: ReelDraft[], onStep: (label: string) => void): Promise<Media[]> {
  const total = list.filter((d) => d.video).length
  const out: Media[] = []
  let n = 0
  for (const d of list) {
    if (d.media) { out.push(d.media); continue }
    if (!d.video) continue
    onStep(`Uploading video ${++n} of ${total}…`)
    const poster = d.poster ? await repo.upload(d.poster, 'reel') : undefined
    out.push({ id: d.id, kind: 'video', url: await repo.upload(d.video, 'reel'), poster })
  }
  return out
}

export function ReelsInput({ value, onChange }: { value: ReelDraft[]; onChange: (fn: (list: ReelDraft[]) => ReelDraft[]) => void }) {
  const [note, setNote] = useState('')
  const queue = useRef(Promise.resolve())
  const removed = useRef(new Set<string>())
  const stills = useRef<string[]>([])
  useEffect(() => { const list = stills.current; return () => list.forEach((u) => URL.revokeObjectURL(u)) }, [])

  const add = (files: File[]) => {
    const room = MAX_REELS - value.length
    setNote(files.length > room ? `You can add up to ${MAX_REELS} videos, so only the first ${room} were added.` : '')
    for (const file of files.slice(0, room)) {
      const id = Math.random().toString(36).slice(2, 10)
      const patch = (p: Partial<ReelDraft>) => onChange((l) => l.map((d) => (d.id === id ? { ...d, ...p } : d)))
      onChange((l) => [...l, { id, name: file.name, progress: 0 }])
      // one at a time: phones cannot convert several videos together
      queue.current = queue.current.then(async () => {
        if (removed.current.has(id)) return
        try {
          const r = await prepareVideo(file, (progress) => patch({ progress }))
          const still = r.poster && URL.createObjectURL(r.poster)
          if (still) stills.current.push(still)
          patch({ ...r, still, progress: 1 })
        } catch (e) { patch({ error: (e as Error).message }) }
      })
    }
  }
  const remove = (id: string) => { removed.current.add(id); setNote(''); onChange((l) => l.filter((d) => d.id !== id)) }

  return (
    <div>
      <div className="grid grid-cols-4 gap-2">
        {value.map((d, i) => (
          <div key={d.id} className="relative aspect-[9/16] overflow-hidden rounded-xl bg-ink/85 text-white">
            {d.still ? <img src={d.still} alt="" className="size-full object-cover" /> : d.media && <video src={`${d.media.url}#t=0.5`} preload="metadata" muted playsInline className="size-full object-cover" />}
            {!d.media && !d.video && !d.error && <span className="absolute inset-0 grid place-content-center justify-items-center gap-1 text-xs font-semibold" role="status"><Loader2 size={20} className="animate-spin" />{Math.round(d.progress * 100)}%</span>}
            {d.error && <span className="absolute inset-0 grid place-items-center bg-red-600 p-1 text-center text-[11px] font-semibold">Not added</span>}
            <button type="button" onClick={() => remove(d.id)} className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-white/95 text-ink shadow" aria-label={`Remove video ${i + 1}`}><Trash2 size={15} /></button>
          </div>
        ))}
        {value.length < MAX_REELS && Array.from({ length: Math.max(1, 4 - value.length) }, (_, i) => (
          <label key={i} className="grid aspect-[9/16] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-xs text-muted focus-within:border-green hover:border-green">
            <span><Video size={20} className="mx-auto mb-1 text-green" />Add video</span>
            <input type="file" multiple accept="video/*" className="sr-only" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = '' }} />
          </label>
        ))}
      </div>
      {[...new Set(value.map((d) => d.error).filter(Boolean))].map((e) => <p key={e} className="err mt-2" role="alert">{e}</p>)}
      <p className="mt-2 text-sm muted">{note || `Add 4 or more (up to ${MAX_REELS}). Upright videos look best. The first ${MAX_SECONDS} seconds of each video are used.`}</p>
    </div>
  )
}
