import { NextResponse } from 'next/server'
import { getUserSubtitle } from '@/lib/db'
import { authenticateApiKey } from '@/lib/developer'
import { EXPORT_FORMATS, exportSubtitles } from '@/lib/subtitle-export'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApiKey(request)
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const requested = new URL(request.url).searchParams.get('format') || 'json'
    const format = EXPORT_FORMATS.find((f) => f === requested.toUpperCase())
    if (!format) {
      return NextResponse.json(
        { error: `Unknown format. Use one of: ${EXPORT_FORMATS.join(', ').toLowerCase()}.` },
        { status: 400 }
      )
    }

    const { id } = await params
    const subtitle = UUID.test(id) ? await getUserSubtitle(id, auth.user.id) : null
    if (!subtitle) {
      return NextResponse.json({ error: 'Subtitle not found.' }, { status: 404 })
    }

    if (format === 'JSON') {
      const { videoId, videoTitle, language, lines, updatedAt } = subtitle
      return NextResponse.json({ id, videoId, videoTitle, language, lines, updatedAt })
    }
    return new Response(exportSubtitles(format, subtitle.lines), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch (error) {
    console.error('API v1 subtitle error:', error)
    return NextResponse.json({ error: 'Internal error.' }, { status: 500 })
  }
}
