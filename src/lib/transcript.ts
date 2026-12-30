import { YoutubeTranscript } from 'youtube-transcript'
import { spokenTrackFirst } from '@/lib/spoken-track'

export const VIDEO_ID = /^[\w-]{11}$/

// La libreria usa sempre la prima traccia dell'elenco, che può essere una
// traduzione qualsiasi: riordiniamo l'elenco prima che lo legga.
const fetchSpokenFirst: typeof fetch = async (input, init) => {
  const resp = await fetch(input, init)
  if (!resp.ok || !String(input).includes('/youtubei/v1/player')) return resp
  const data = await resp.json()
  const list = data?.captions?.playerCaptionsTracklistRenderer
  if (Array.isArray(list?.captionTracks)) {
    list.captionTracks = spokenTrackFirst(list.captionTracks)
  }
  return Response.json(data)
}

/** Sottotitoli del video da YouTube. Elenco vuoto se il video non ne ha. */
export async function fetchTranscript(videoId: string) {
  let items
  try {
    items = await YoutubeTranscript.fetchTranscript(videoId, { fetch: fetchSpokenFirst })
  } catch (error) {
    // Errori noti della libreria: il video non ha una trascrizione leggibile
    if (/unavailable|disabled|not available|no transcript|not found/i.test((error as Error).message || '')) {
      console.error('Transcript not available:', error)
      return []
    }
    throw error
  }
  return items
    .map((item) => {
      const start = (item.offset || 0) / 1000
      const duration = (item.duration || 0) / 1000
      return {
        start,
        end: start + (duration > 0 ? duration : 3),
        text: item.text.replace(/\s+/g, ' ').trim(),
      }
    })
    .filter((c) => c.text)
}
