import { NextResponse } from 'next/server'
import {
  saveSubtitle,
  getUserSubtitles,
  deleteSubtitle,
} from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'

export async function GET(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const subtitles = await getUserSubtitles(user.id)
  return NextResponse.json({ subtitles })
}

export async function POST(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json() as Record<string, unknown>
    const text = (value: unknown, max: number) =>
      typeof value === 'string' ? value.slice(0, max) : undefined
    const { videoId } = body
    const lines = (Array.isArray(body.lines) ? body.lines : [])
      .slice(0, 20000)
      .map((l) => ({
        start: Number(l?.start) || 0,
        end: Number(l?.end) || 0,
        text: String(l?.text || '').slice(0, 1000),
      }))
      .filter((l) => l.text)

    if (typeof videoId !== 'string' || !/^[\w-]{11}$/.test(videoId) || lines.length === 0) {
      return NextResponse.json(
        { error: 'videoId e lines sono obbligatori' },
        { status: 400 }
      )
    }

    // URL e miniatura si ricavano dall'ID: così il client non può salvare link arbitrari
    const result = await saveSubtitle(user.id, {
      videoId,
      videoTitle: text(body.videoTitle, 300),
      videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
      language: text(body.language, 10) || 'it',
      lines,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    })

    return NextResponse.json({ subtitle: result }, { status: 201 })
  } catch (error) {
    console.error('Save subtitle error:', error)
    return NextResponse.json(
      { error: 'Failed to save subtitle' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const subtitleId = searchParams.get('id')

    if (!subtitleId) {
      return NextResponse.json(
        { error: 'Subtitle ID required' },
        { status: 400 }
      )
    }

    const deleted = await deleteSubtitle(subtitleId, user.id)
    if (!deleted) {
      return NextResponse.json(
        { error: 'Subtitle not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete subtitle error:', error)
    return NextResponse.json(
      { error: 'Failed to delete subtitle' },
      { status: 500 }
    )
  }
}
