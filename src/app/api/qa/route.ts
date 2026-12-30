import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/get-user'
import { AiError, callAI } from '@/lib/ai-provider'
import { languageName } from '@/lib/languages'
import { isPaidUser } from '@/lib/usage-limit'

interface CaptionSegment {
  start: number
  end: number
  text: string
}

// ── RAG leggero (spec §8): chunking + retrieval per similarità testuale ──────

// Sotto questa lunghezza (circa un'ora di parlato) il transcript va intero al modello.
// shortcut: oltre, i passaggi si scelgono per parole in comune, che funziona solo se domanda e video sono nella stessa lingua; se servono video più lunghi usare gli embedding
const FULL_TRANSCRIPT_CHAR_LIMIT = 100_000
const CHUNK_SIZE = 12 // segmenti per chunk
const TOP_K_CHUNKS = 4

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
  )
}

function scoreChunk(questionTokens: Set<string>, chunkText: string): number {
  const tokens = tokenize(chunkText)
  if (tokens.size === 0 || questionTokens.size === 0) return 0
  let overlap = 0
  for (const t of questionTokens) {
    if (tokens.has(t)) overlap++
  }
  // normalizzazione tipo cosine: penalizza i chunk molto lunghi
  return overlap / Math.sqrt(questionTokens.size * tokens.size)
}

function chunkCaptions(captions: CaptionSegment[]): { start: number; end: number; text: string }[] {
  const chunks: { start: number; end: number; text: string }[] = []
  for (let i = 0; i < captions.length; i += CHUNK_SIZE) {
    const slice = captions.slice(i, i + CHUNK_SIZE)
    chunks.push({
      start: slice[0].start,
      end: slice[slice.length - 1].end,
      text: slice.map((c) => c.text).join(' '),
    })
  }
  return chunks
}

function buildContext(question: string, captions: CaptionSegment[]): {
  context: string
  partial: boolean
} {
  const full = captions.map((c) => c.text).join(' ')

  if (full.length <= FULL_TRANSCRIPT_CHAR_LIMIT) {
    return { context: full, partial: false }
  }

  const questionTokens = tokenize(question)
  const chunks = chunkCaptions(captions)
  const scored = chunks.map((chunk) => ({ chunk, score: scoreChunk(questionTokens, chunk.text) }))
  scored.sort((a, b) => b.score - a.score)

  // Se nessun chunk ha sovrapposizione, ripiega sui primi chunk (intro del video)
  const relevant = scored
    .slice(0, TOP_K_CHUNKS)
    .sort((a, b) => a.chunk.start - b.chunk.start)
  const context = relevant
    .map((r) => `[${formatTime(r.chunk.start)} → ${formatTime(r.chunk.end)}] ${r.chunk.text}`)
    .join('\n')

  return { context, partial: true }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// ── Route ─────────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ error: 'Non autenticato.' }, { status: 401 })
    }

    // Q&A è una feature Premium: il piano si verifica qui a ogni richiesta (spec §7).
    if (!isPaidUser(user)) {
      return NextResponse.json(
        {
          error:
            'La funzione Q&A è disponibile solo per gli abbonati Premium. Passa a un piano a pagamento per usarla.',
        },
        { status: 403 }
      )
    }

    const body = (await request.json().catch(() => ({}))) as {
      captions?: CaptionSegment[]
      question?: string
      targetLanguage?: string
    }

    const question = String(body.question || '').trim().slice(0, 1000)
    const captions = (Array.isArray(body.captions) ? body.captions : [])
      .map((c) => ({
        start: Number(c?.start) || 0,
        end: Number(c?.end) || 0,
        text: String(c?.text || '').replace(/\s+/g, ' ').trim(),
      }))
      .filter((c) => c.text)
    const targetLanguage = body.targetLanguage || 'it'

    if (!question) {
      return NextResponse.json(
        { error: 'La domanda è obbligatoria.' },
        { status: 400 }
      )
    }

    if (captions.length === 0) {
      return NextResponse.json(
        { error: 'Nessuna trascrizione disponibile.' },
        { status: 400 }
      )
    }

    const { context, partial } = buildContext(question, captions)
    const langName = languageName(targetLanguage)

    const prompt = `Sei un assistente esperto che risponde a domande sul contenuto di un video basandosi sui suoi sottotitoli.
${partial ? 'Il video è lungo: ti vengono forniti solo i passaggi più rilevanti per la domanda. Se la risposta non è tra questi, dì che non hai abbastanza informazioni.' : ''}

SOTTOTITOLI DEL VIDEO:
"${context}"

DOMANDA: "${question}"

Rispondi in ${langName} in modo chiaro e conciso, basandoti SOLO sulle informazioni presenti nei sottotitoli. Se la risposta non è nei sottotitoli, dì che non hai abbastanza informazioni per rispondere.

RISPOSTA:`

    const answer = await callAI({ prompt, signal: request.signal })
    if (!answer.trim()) {
      throw new AiError("L'AI ha restituito una risposta vuota. Riprova.")
    }

    return NextResponse.json({ success: true, answer })
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message }, { status: 502 })
    }
    console.error('QA API Route Error:', error)
    return NextResponse.json(
      {
        error: "Errore durante l'elaborazione della domanda",
      },
      { status: 500 }
    )
  }
}
