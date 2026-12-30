import { NextResponse } from 'next/server'
import { AiError, callAI, readAiChoice } from '@/lib/ai-provider'
import {
  authorizeTranslation,
  incrementTranslationUsage,
} from '@/lib/usage-limit'

export const maxDuration = 300

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const auth = await authorizeTranslation(request, body.prompt)
    if ('error' in auth) {
      return NextResponse.json(auth, { status: auth.status })
    }

    const text = await callAI({
      prompt: auth.prompt,
      targetLanguage: body.targetLanguage,
      signal: request.signal,
      ...readAiChoice(request, body),
    })
    if (!text.trim()) {
      throw new AiError("L'AI ha restituito una risposta vuota. Riprova.")
    }

    await incrementTranslationUsage(auth.user.id)

    const { used, remaining, limit } = auth.usage
    return NextResponse.json({
      response: text,
      usage: {
        used: used + 1,
        remaining: remaining === null ? null : Math.max(0, remaining - 1),
        limit,
      },
    })
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message }, { status: 502 })
    }
    console.error('AI API Route Error:', error)
    return NextResponse.json(
      { error: "Errore durante l'elaborazione della richiesta AI" },
      { status: 500 }
    )
  }
}
