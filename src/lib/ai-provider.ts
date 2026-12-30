import OpenAI from 'openai'

const PROVIDERS = ['xkiro', 'gemini', 'openai', 'groq', 'anthropic', 'deepl'] as const
export type AiProvider = (typeof PROVIDERS)[number]

export interface AiOptions {
  prompt: string
  provider?: AiProvider
  apiKey?: string
  model?: string
  /** Codice lingua di destinazione: serve solo a DeepL, che non legge il prompt. */
  targetLanguage?: string
  signal?: AbortSignal
}

/** Errore con un messaggio già adatto a essere mostrato all'utente. */
export class AiError extends Error {}

// Modello predefinito per ogni provider, usato se non ne viene indicato uno valido.
export const DEFAULT_MODELS: Record<AiProvider, string> = {
  // shortcut: modello gratuito, 2 richieste insieme e un tetto di token al giorno; con utenti veri impostare un modello a pagamento in DEFAULT_AI_MODEL
  xkiro: 'qwen/qwen3.7-plus:free',
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-6-luna',
  groq: 'openai/gpt-oss-120b',
  anthropic: 'claude-haiku-5-5',
  deepl: 'deepl-v2',
}

// Modelli spenti dai provider: possono essere ancora salvati nelle impostazioni
// dell'estensione o in DEFAULT_AI_MODEL, quindi vanno sostituiti col predefinito.
const RETIRED_MODELS = /^(gemini-[12]\.|gpt-4o-mini|gpt-3|llama-3|claude-3)/

const SYSTEM_PROMPT =
  'Sei un traduttore ed editor professionista di sottotitoli. Traduci basandoti sul contesto, senza alterare la struttura e la numerazione delle righe.'

function defaultProvider(): AiProvider {
  return toProvider(process.env.DEFAULT_AI_PROVIDER) || 'xkiro'
}

function toProvider(value: unknown): AiProvider | undefined {
  return PROVIDERS.find((p) => p === value)
}

export function resolveModel(provider: AiProvider, requested?: string): string {
  const candidate =
    requested ||
    (provider === defaultProvider() ? process.env.DEFAULT_AI_MODEL : undefined)
  // Gli id di xKiro sono "produttore/modello": un nome senza "/" è di un altro provider
  const valid = provider !== 'xkiro' || candidate?.includes('/')
  return candidate && valid && !RETIRED_MODELS.test(candidate)
    ? candidate
    : DEFAULT_MODELS[provider]
}

/**
 * Legge provider, chiave e modello scelti dal client. Il modello vale solo con
 * una chiave propria: altrimenti chiunque potrebbe far pagare al server un
 * modello più costoso di quello previsto.
 */
export function readAiChoice(
  request: Request,
  body: { provider?: unknown; apiKey?: unknown; model?: unknown }
): Pick<AiOptions, 'provider' | 'apiKey' | 'model'> {
  const text = (value: unknown, header: string) =>
    (typeof value === 'string' && value.trim()) ||
    request.headers.get(header)?.trim() ||
    undefined
  const apiKey = text(body.apiKey, 'x-ai-api-key')
  return {
    provider: toProvider(text(body.provider, 'x-ai-provider')),
    apiKey,
    model: apiKey ? text(body.model, 'x-ai-model') : undefined,
  }
}

function serverApiKey(provider: AiProvider): string | undefined {
  switch (provider) {
    case 'xkiro':
      return process.env.XKIRO_API_KEY
    case 'openai':
      return process.env.OPENAI_API_KEY || process.env.AI_API_KEY
    case 'gemini':
      return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
    case 'groq':
      return process.env.GROQ_API_KEY
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY
    case 'deepl':
      return process.env.DEEPL_API_KEY
  }
}

/** Il dettaglio resta nei log del server: al client va solo una causa leggibile. */
function upstreamError(provider: AiProvider, status: number, detail: string) {
  console.error(`AI ${provider} error (${status}):`, detail.slice(0, 1000))
  if (status === 402) {
    return new AiError(`Credito di ${provider} esaurito. Riprova più tardi.`)
  }
  if (status === 401 || status === 403 || /api.?key/i.test(detail)) {
    return new AiError(`Chiave API di ${provider} non valida o senza permessi.`)
  }
  if (status === 429) {
    return new AiError(`Limite di richieste di ${provider} raggiunto. Riprova tra poco.`)
  }
  if (status === 404) {
    return new AiError(`Modello non disponibile su ${provider}. Controlla le impostazioni.`)
  }
  return new AiError(`Il servizio AI (${provider}) non ha risposto correttamente. Riprova.`)
}

async function post(
  provider: AiProvider,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal
): Promise<Response> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  })
  if (!resp.ok) throw upstreamError(provider, resp.status, await resp.text())
  return resp
}

// Servizi che parlano il protocollo di OpenAI: cambia l'indirizzo e, per il
// modello predefinito, il livello di ragionamento (xKiro lo tiene già spento).
const OPENAI_COMPATIBLE: Partial<
  Record<AiProvider, { baseURL?: string; effort?: 'none' | 'low' }>
> = {
  openai: { effort: 'none' },
  groq: { baseURL: 'https://api.groq.com/openai/v1', effort: 'low' },
  xkiro: { baseURL: 'https://api.xkiro.com/v1' },
}

/** Genera la risposta AI un pezzo alla volta. */
export async function* streamAI(options: AiOptions): AsyncGenerator<string> {
  const { prompt, signal } = options
  const provider = options.provider || defaultProvider()
  const model = resolveModel(provider, options.model)
  // I parametri di ragionamento cambiano da modello a modello: li mandiamo solo
  // al modello predefinito, dove sappiamo che sono validi.
  const isDefaultModel = model === DEFAULT_MODELS[provider]
  const apiKey = options.apiKey || serverApiKey(provider)

  if (!apiKey) {
    throw new AiError(
      `Chiave API mancante per "${provider}". Aggiungila nelle impostazioni dell'estensione o nel server (${provider.toUpperCase()}_API_KEY).`
    )
  }

  const compatible = OPENAI_COMPATIBLE[provider]
  if (compatible) {
    const client = new OpenAI({ apiKey, baseURL: compatible.baseURL })
    try {
      const stream = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
          stream: true,
          ...(isDefaultModel && compatible.effort
            ? { reasoning_effort: compatible.effort }
            : {}),
        },
        { signal }
      )
      for await (const part of stream) {
        const delta = part.choices?.[0]?.delta?.content
        if (delta) yield delta
      }
    } catch (error) {
      // Gli errori arrivati a flusso già iniziato non hanno uno status.
      if (error instanceof OpenAI.APIError && !signal?.aborted) {
        throw upstreamError(provider, error.status || 500, error.message)
      }
      throw error
    }
    return
  }

  if (provider === 'gemini') {
    const resp = await post(
      provider,
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      { 'x-goog-api-key': apiKey },
      {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      },
      signal
    )
    for await (const data of readSse(resp.body!)) {
      const parts = data.candidates?.[0]?.content?.parts || []
      for (const part of parts) if (part.text && !part.thought) yield part.text
    }
    return
  }

  if (provider === 'anthropic') {
    const resp = await post(
      provider,
      'https://api.anthropic.com/v1/messages',
      { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      {
        model,
        max_tokens: 32000,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
        stream: true,
        ...(isDefaultModel ? { output_config: { effort: 'low' } } : {}),
      },
      signal
    )
    for await (const data of readSse(resp.body!)) {
      if (data.type === 'error') {
        throw upstreamError(provider, 500, JSON.stringify(data.error))
      }
      if (data.delta?.type === 'text_delta' && data.delta.text) yield data.delta.text
    }
    return
  }

  yield* translateWithDeepL(prompt, apiKey, options.targetLanguage, signal)
}

export async function callAI(options: AiOptions): Promise<string> {
  let text = ''
  for await (const chunk of streamAI(options)) text += chunk
  return text
}

// DeepL traduce e basta, non segue istruzioni: gli passiamo solo le righe
// "[n] testo" del prompt e rimettiamo la numerazione alle traduzioni.
async function* translateWithDeepL(
  prompt: string,
  apiKey: string,
  targetLanguage = 'it',
  signal?: AbortSignal
): AsyncGenerator<string> {
  const lines = [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)]
  if (lines.length === 0) {
    throw new AiError('DeepL può solo tradurre sottotitoli: scegli un altro provider.')
  }
  const variants: Record<string, string> = { en: 'EN-US', pt: 'PT-PT' }
  const target = variants[targetLanguage] || targetLanguage.toUpperCase()
  const host = apiKey.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com'

  // 50 è il massimo di testi accettati da DeepL in una richiesta
  for (let i = 0; i < lines.length; i += 50) {
    const batch = lines.slice(i, i + 50)
    const resp = await post(
      'deepl',
      `https://${host}/v2/translate`,
      { Authorization: `DeepL-Auth-Key ${apiKey}` },
      { text: batch.map((m) => m[2]), target_lang: target },
      signal
    )
    const data = (await resp.json()) as { translations?: { text: string }[] }
    yield batch
      .map((m, j) => `[${m[1]}] ${data.translations?.[j]?.text || m[2]}\n`)
      .join('')
  }
}

/** Legge un flusso SSE e restituisce i payload JSON degli eventi `data:`. */
export async function* readSse(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<any> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += done ? decoder.decode() + '\n' : decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (!payload || payload === '[DONE]') continue
        let data
        try {
          data = JSON.parse(payload)
        } catch {
          continue
        }
        yield data
      }
      if (done) return
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
