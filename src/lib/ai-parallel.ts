import { streamAI, type AiOptions } from './ai-provider'
import { mergeLines, splitPrompt } from './split-prompt'

// shortcut: 2 è il massimo di richieste insieme del modello gratuito di xKiro; con un modello a pagamento si può alzare
const PARTS = 2

/** Come streamAI, ma traduce due metà del video insieme: circa il doppio più veloce. */
export async function* streamParallel(options: AiOptions): AsyncGenerator<string> {
  const prompts = splitPrompt(options.prompt, PARTS)
  if (prompts.length === 1) return yield* streamAI(options)

  // Se una metà fallisce o il client se ne va, si ferma anche l'altra
  const abort = new AbortController()
  const signal = AbortSignal.any([abort.signal, ...(options.signal ? [options.signal] : [])])
  try {
    yield* mergeLines(prompts.map((prompt) => streamAI({ ...options, prompt, signal })))
  } finally {
    abort.abort()
  }
}
