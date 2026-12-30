import { NextResponse } from 'next/server'
import { getUserSubtitles } from '@/lib/db'
import { authenticateApiKey } from '@/lib/developer'

export async function GET(request: Request) {
  try {
    const auth = await authenticateApiKey(request)
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }
    const subtitles = await getUserSubtitles(auth.user.id)
    return NextResponse.json({
      subtitles: subtitles.map(({ id, videoId, videoTitle, language, lines, updatedAt }) => ({
        id,
        videoId,
        videoTitle,
        language,
        lineCount: lines.length,
        updatedAt,
      })),
    })
  } catch (error) {
    console.error('API v1 subtitles error:', error)
    return NextResponse.json({ error: 'Internal error.' }, { status: 500 })
  }
}
