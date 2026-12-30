export const EXPORT_FORMATS = ['SRT', 'VTT', 'ASS', 'SBV', 'JSON'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

interface Line {
  start?: number
  end?: number
  text: string
}

/** Secondi in "HH:MM:SS<sep>mmm". */
function time(seconds = 0, separator = '.', hourDigits = 2): string {
  const ms = Math.max(0, Math.round(seconds * 1000))
  const pad = (n: number, digits = 2) => String(Math.floor(n)).padStart(digits, '0')
  return `${pad(ms / 3_600_000, hourDigits)}:${pad((ms / 60_000) % 60)}:${pad((ms / 1000) % 60)}${separator}${pad(ms % 1000, 3)}`
}

// ASS usa i centesimi di secondo e una sola cifra per le ore
const assTime = (seconds?: number) => time(seconds, '.', 1).slice(0, -1)

const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
WrapStyle: 0
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`

const RENDER: Record<ExportFormat, (lines: Line[]) => string> = {
  SRT: (lines) =>
    lines
      .map((l, i) => `${i + 1}\n${time(l.start, ',')} --> ${time(l.end, ',')}\n${l.text}\n`)
      .join('\n'),
  VTT: (lines) => {
    const escape = (text: string) =>
      text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    return 'WEBVTT\n\n' + lines.map((l) => `${time(l.start)} --> ${time(l.end)}\n${escape(l.text)}\n`).join('\n')
  },
  ASS: (lines) => {
    // Le graffe in ASS aprono un comando di stile
    const escape = (text: string) =>
      text.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\n/g, '\\N')
    return ASS_HEADER + lines.map((l) => `Dialogue: 0,${assTime(l.start)},${assTime(l.end)},Default,,0,0,0,,${escape(l.text)}\n`).join('')
  },
  SBV: (lines) =>
    lines.map((l) => `${time(l.start, '.', 1)},${time(l.end, '.', 1)}\n${l.text}\n`).join('\n'),
  JSON: (lines) =>
    JSON.stringify(lines.map(({ start = 0, end = 0, text }) => ({ start, end, text })), null, 2),
}

export function exportSubtitles(format: ExportFormat, lines: Line[]): string {
  // Una riga vuota dentro un testo chiuderebbe il blocco in SRT, VTT e SBV
  return RENDER[format](
    lines.map((l) => ({ ...l, text: l.text.replace(/\r/g, '').replace(/\n{2,}/g, '\n') }))
  )
}

/** Scarica il file dal browser. */
export function downloadSubtitle(
  sub: { videoTitle?: string; language: string; lines: Line[] },
  format: ExportFormat
): void {
  const blob = new Blob([exportSubtitles(format, sub.lines)], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(sub.videoTitle || 'sottotitoli').replace(/[\\/:*?"<>|]/g, '_')}-${sub.language}.${format.toLowerCase()}`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
