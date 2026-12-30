// Sotto questa lunghezza un video si traduce già in pochi secondi.
const MIN_LINES = 30

/** Divide le righe "[n] testo" in fondo al prompt, ripetendo le istruzioni in ogni parte. */
export function splitPrompt(prompt: string, parts: number): string[] {
  const at = prompt.search(/^\[1\] /m)
  const lines = at < 0 ? [] : prompt.slice(at).trimEnd().split('\n')
  if (lines.length < MIN_LINES || !lines.every((l) => /^\[\d+\] /.test(l))) return [prompt]
  const size = Math.ceil(lines.length / parts)
  return Array.from(
    { length: parts },
    (_, i) => prompt.slice(0, at) + lines.slice(i * size, (i + 1) * size).join('\n')
  )
}

/** Unisce più flussi di testo senza mescolare le righe tra loro. */
export async function* mergeLines(streams: AsyncIterable<string>[]): AsyncGenerator<string> {
  const iterators = streams.map((s) => s[Symbol.asyncIterator]())
  const buffers = streams.map(() => '')
  const next = (i: number) => iterators[i].next().then((result) => ({ i, result }))
  const pending = new Map(iterators.map((_, i) => [i, next(i)]))
  try {
    while (pending.size > 0) {
      const { i, result } = await Promise.race(pending.values())
      if (result.done) {
        pending.delete(i)
        if (buffers[i]) yield buffers[i] + '\n'
        continue
      }
      pending.set(i, next(i))
      const text = buffers[i] + result.value
      const end = text.lastIndexOf('\n') + 1
      buffers[i] = text.slice(end)
      if (end > 0) yield text.slice(0, end)
    }
  } finally {
    // Gli altri flussi vengono annullati: il loro errore è atteso
    for (const p of pending.values()) p.catch(() => {})
  }
}
