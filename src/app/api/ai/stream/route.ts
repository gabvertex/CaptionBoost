import { NextResponse } from 'next/server'
import { streamParallel } from '@/lib/ai-parallel'
import { AiError, readAiChoice, streamAI } from '@/lib/ai-provider'
import {
  authorizeTranslation,
  incrementTranslationUsage,
  isPaidUser,
} from '@/lib/usage-limit'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Endpoint SSE: come /api/ai ma in streaming, token per token (spec §4).
// Il client legge gli eventi `data: { "token": "..." }` fino a `data: [DONE]`.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))

  let auth
  try {
    auth = await authorizeTranslation(request, body.prompt)
  } catch (error) {
    console.error('AI Stream auth error:', error)
    return NextResponse.json(
      { error: 'Servizio temporaneamente non disponibile. Riprova.' },
      { status: 500 }
    )
  }
  if ('error' in auth) {
    return NextResponse.json(auth, { status: auth.status })
  }
  const { prompt, user } = auth
  // Priorità dei piani a pagamento: due metà del video tradotte insieme
  const translate = isPaidUser(user) ? streamParallel : streamAI

  const encoder = new TextEncoder()
  const abort = new AbortController()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: string) =>
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
      let counted = false
      try {
        for await (const token of translate({
          prompt,
          targetLanguage: body.targetLanguage,
          signal: abort.signal,
          ...readAiChoice(request, body),
        })) {
          // Conta solo se l'AI risponde davvero, ma prima di inviare: chi
          // interrompe a metà ha comunque usato una traduzione.
          if (!counted) {
            counted = true
            await incrementTranslationUsage(user.id)
          }
          send(JSON.stringify({ token }))
        }
        send(
          counted
            ? '[DONE]'
            : JSON.stringify({ error: "L'AI ha restituito una risposta vuota. Riprova." })
        )
        controller.close()
      } catch (error) {
        if (abort.signal.aborted) return
        if (!(error instanceof AiError)) console.error('AI Stream Route Error:', error)
        send(
          JSON.stringify({
            error:
              error instanceof AiError
                ? error.message
                : 'Errore durante la traduzione. Riprova.',
          })
        )
        controller.close()
      }
    },
    cancel() {
      abort.abort()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
