import { useEffect, useState } from 'react'
import { repo } from './repo'

let known = false // asked once per visit

/** Video upload stays hidden until the database update (supabase/migrations/008_singer_reels.sql) has run, then appears by itself. */
export function useVideoUploads() {
  const [on, setOn] = useState(known)
  useEffect(() => { if (!known) repo.canUploadVideos().then((ok) => { known = ok; setOn(ok) }).catch(() => {}) }, [])
  return on
}
