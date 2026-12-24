import type { InputAudioTrack } from 'mediabunny'

/** Phone videos are huge (about 1 GB for 10 minutes). Shrink them on the phone, like photos, before upload. */
export const MAX_SECONDS = 60
const LONG_EDGE = 1280
const VIDEO_BITRATE = 1_500_000
const MAX_UPLOAD = 25e6

class NotAVideo extends Error {}
export type PreparedVideo = { video: File; poster?: File }

export async function prepareVideo(file: File, onProgress: (p: number) => void): Promise<PreparedVideo> {
  let poster: File | undefined
  try {
    const r = await shrink(file, onProgress, (p) => { poster = p })
    if (r.size <= MAX_UPLOAD) return { video: r, poster }
  } catch (e) {
    if (e instanceof NotAVideo) throw e
    console.warn('Could not shrink the video, using the original', e)
  }
  // old browsers: upload the original if it is small enough
  if (file.size <= MAX_UPLOAD && /^video\/(mp4|quicktime|webm)$/.test(file.type)) return { video: file, poster }
  throw new Error(file.size > MAX_UPLOAD ? 'This phone could not make the video smaller. Choose a video under 25 MB.' : 'This video could not be read. Please choose an MP4 video.')
}

async function shrink(file: File, onProgress: (p: number) => void, onPoster: (f: File) => void) {
  // loaded only when a singer picks a video, so visitors never download it
  const { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output } = await import('mediabunny')
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null)
    if (!track) throw new NotAVideo('This file is not a video we can read. Please choose an MP4 or MOV video.')
    const seconds = await input.computeDuration()
    const [width, height, codec] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.getCodec()])

    const still = await new CanvasSink(track, { width: Math.min(480, width) }).getCanvas(await track.getFirstTimestamp() + Math.min(1, seconds / 3))
    const jpg = still && await toBlob(still.canvas)
    if (jpg) onPoster(new File([jpg], 'poster.jpg', { type: 'image/jpeg' }))

    const scale = Math.min(1, LONG_EDGE / Math.max(width, height))
    const small = scale === 1 && seconds <= MAX_SECONDS && file.type === 'video/mp4' && codec === 'avc' && (file.size * 8) / seconds < VIDEO_BITRATE * 1.3
    if (small) return file

    const target = new BufferTarget()
    const job = await Conversion.init({
      input, output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), tracks: 'primary',
      trim: seconds > MAX_SECONDS ? { start: 0, end: MAX_SECONDS } : undefined,
      video: { width: even(width * scale), height: even(height * scale), fit: 'fill', codec: 'avc', bitrate: VIDEO_BITRATE, frameRate: 30, forceTranscode: true, allowRotationMetadata: false },
    })
    const sound: InputAudioTrack | null = await input.getPrimaryAudioTrack()
    if (!job.isValid || (sound && !job.utilizedTracks.includes(sound))) throw new Error('This browser cannot convert the video with its sound')
    job.onProgress = onProgress
    await job.execute()
    return new File([target.buffer!], 'reel.mp4', { type: 'video/mp4' })
  } finally { input.dispose() }
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
const toBlob = (c: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> =>
  'convertToBlob' in c ? c.convertToBlob({ type: 'image/jpeg', quality: 0.8 }) : new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8))
