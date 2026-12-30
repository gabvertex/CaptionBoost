import { after, NextResponse } from 'next/server'
import { streamParallel } from '@/lib/ai-parallel'
import { AiError } from '@/lib/ai-provider'
import { saveSubtitle } from '@/lib/db'
import { authenticateApiKey, onSubtitleSaved } from '@/lib/developer'
import { isSupportedLanguage, languageName } from '@/lib/languages'
import { applyTranslation, buildTranslationPrompt, cleanLines } from '@/lib/subtitle-lines'
import { fetchTranscript, VIDEO_ID } from '@/lib/transcript'
import { incrementTranslationUsage, MAX_PROMPT_CHARS } from '@/lib/usage-limit'

export const maxDuration = 300

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Traduce un video, o le righe fornite, e salva il risultato nell'account. */
export async function POST(request: Request) {
  try {
    const auth = await authenticateApiKey(request)
    if ('error' in auth) return fail(auth.error, auth.status)

    const body = (await request.json().catch(() => null)) || {}
    const { videoId, targetLanguage } = body
    if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) {
      return fail('"videoId" must be an 11-character YouTube video ID.', 400)
    }
    if (typeof targetLanguage !== 'string' || !isSupportedLanguage(targetLanguage)) {
      return fail('"targetLanguage" is not a supported language code.', 400)
    }

    const source = body.lines === undefined ? await fetchTranscript(videoId) : cleanLines(body.lines)
    if (source.length === 0) {
      return fail('No subtitles found for this video. Send them in "lines" instead.', 404)
    }

    const prompt = buildTranslationPrompt(source, languageName(targetLanguage))
    if (prompt.length > MAX_PROMPT_CHARS) return fail('The subtitles are too long.', 413)

    let response = ''
    for await (const text of streamParallel({ prompt, targetLanguage, signal: request.signal })) {
      response += text
    }
    const { lines, translated, complete } = applyTranslation(source, response)
    if (translated === 0) return fail('The AI did not return valid subtitles. Try again.', 502)
    await incrementTranslationUsage(auth.user.id)

    // Come nell'estensione, una traduzione parziale non finisce nell'account
    let id = null
    if (complete) {
      const subtitle = await saveSubtitle(auth.user, {
        videoId,
        videoTitle: typeof body.videoTitle === 'string' ? body.videoTitle.slice(0, 300) : undefined,
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        language: targetLanguage,
        lines,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      })
      id = subtitle.id
      after(() => onSubtitleSaved(auth.user, subtitle))
    }
    return NextResponse.json({ id, videoId, language: targetLanguage, complete, lines })
  } catch (error) {
    if (error instanceof AiError) return fail(error.message, 502)
    console.error('API v1 translate error:', error)
    return fail('Internal error.', 500)
  }
}
