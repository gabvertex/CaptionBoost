interface CaptionTrack {
  languageCode?: string
  kind?: string
}

const base = (track?: CaptionTrack) => track?.languageCode?.split('-')[0]

/**
 * Mette per prima la traccia nella lingua parlata (YouTube la rivela con quella
 * automatica "asr"), meglio se scritta a mano. Stessa regola di
 * pickCaptionTrack nell'estensione.
 */
export function spokenTrackFirst<T extends CaptionTrack>(tracks: T[]): T[] {
  const auto = tracks.find((t) => t.kind === 'asr')
  if (!auto) return tracks
  const best =
    tracks.find((t) => t.kind !== 'asr' && base(t) === base(auto)) || auto
  return [best, ...tracks.filter((t) => t !== best)]
}
