import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { getUserSubtitle, UUID } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'
import { getSupabase } from '@/lib/supabase'
import { fail, logAudit, workspaceRoute } from '@/lib/workspace'

/** Crea o disattiva la pagina pubblica, con il marchio dello spazio, di un sottotitolo. */
export async function POST(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'member', async (user, workspace) => {
    const { id, share } = (await request.json().catch(() => null)) || {}
    const subtitle = typeof id === 'string' && UUID.test(id) ? await getUserSubtitle(id, user) : null
    if (!subtitle || subtitle.workspaceId !== workspace.id) return fail('Sottotitolo non trovato.', 404)

    const shareToken = share ? subtitle.shareToken || randomBytes(24).toString('base64url') : null
    if (shareToken !== (subtitle.shareToken || null)) {
      const { error } = await getSupabase().from('subtitles').update({ shareToken }).eq('id', id)
      if (error) throw new Error(error.message)
      await logAudit(workspace.id, user.email, share ? 'subtitle.shared' : 'subtitle.unshared', {
        videoId: subtitle.videoId,
        title: subtitle.videoTitle,
        language: subtitle.language,
      })
    }
    return NextResponse.json({ shareToken })
  })
}
