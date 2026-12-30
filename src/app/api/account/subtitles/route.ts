import { after, NextResponse } from 'next/server'
import {
  canDeleteSubtitle,
  getUserEmails,
  saveSubtitle,
  getUserSubtitles,
  deleteSubtitle,
} from '@/lib/db'
import { onSubtitleSaved } from '@/lib/developer'
import { getAuthenticatedUser } from '@/lib/get-user'
import { cleanLines } from '@/lib/subtitle-lines'
import { logAudit } from '@/lib/workspace'

export async function GET(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const subtitles = await getUserSubtitles(user)
  const colleagues = [...new Set(subtitles.map((s) => s.userId))].filter((id) => id !== user.id)
  const emails = await getUserEmails(colleagues)
  return NextResponse.json({
    subtitles: subtitles.map((s) => ({
      ...s,
      inWorkspace: !!user.workspace?.active && s.workspaceId === user.workspace.id,
      author: s.userId === user.id ? null : emails.get(s.userId) || null,
      canDelete: canDeleteSubtitle(user, s),
    })),
  })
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
    const lines = cleanLines(body.lines)

    if (typeof videoId !== 'string' || !/^[\w-]{11}$/.test(videoId) || lines.length === 0) {
      return NextResponse.json(
        { error: 'videoId e lines sono obbligatori' },
        { status: 400 }
      )
    }

    // URL e miniatura si ricavano dall'ID: così il client non può salvare link arbitrari
    const result = await saveSubtitle(user, {
      videoId,
      videoTitle: text(body.videoTitle, 300),
      videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
      language: text(body.language, 10) || 'it',
      lines,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    })

    after(() => onSubtitleSaved(user, result))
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

    const deleted = await deleteSubtitle(subtitleId, user)
    if (!deleted) {
      return NextResponse.json(
        { error: 'Subtitle not found' },
        { status: 404 }
      )
    }

    if (deleted.workspaceId) {
      const { workspaceId, videoId, videoTitle: title, language } = deleted
      await logAudit(workspaceId, user.email, 'subtitle.deleted', { videoId, title, language })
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
