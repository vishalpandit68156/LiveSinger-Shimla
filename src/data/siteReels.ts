import type { Media } from './types'

// Clips that are part of the website (public/videos), shown until the singer has saved videos in the database.
const clips = (files: string[]): Media[] => files.map((f) => ({ id: f, kind: 'video', url: `/videos/${f}.mp4`, poster: `/videos/${f}.jpg` }))

/** By singer slug. Database videos win, so nothing shows twice after supabase/data/tushar-reels.sql has run. */
export const SITE_REELS: Record<string, Media[]> = {
  'tushar-live': clips(['live-singer-in-shimla-hotel-night', 'garden-party-live-singer-shimla', 'live-show-in-shimla-band', 'club-night-live-singer-shimla', 'best-singer-in-shimla', 'hotel-lawn-live-music-shimla']),
}
