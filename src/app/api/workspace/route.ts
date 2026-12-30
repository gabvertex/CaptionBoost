import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/get-user'
import { hasOwnPlan } from '@/lib/plans'
import { getSupabase } from '@/lib/supabase'
import { fail, listInvites, listMembers, logAudit, workspaceRoute } from '@/lib/workspace'
import { hasRole, parseColor, parseLogo, parseName } from '@/lib/workspace-rules'

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    const { workspace } = user
    if (!workspace) {
      return NextResponse.json({
        workspace: null,
        canCreate: hasOwnPlan(user, 'team'),
        invites: await listInvites(user.email),
      })
    }
    const members = workspace.active ? await listMembers(workspace.id) : []
    return NextResponse.json({
      workspace,
      members: members.map(({ id, email, userId, role }) => ({
        id,
        // Gli inviti in sospeso li vede solo chi può gestirli
        email,
        role,
        pending: !userId,
        you: userId === user.id,
      })).filter((m) => !m.pending || hasRole(workspace.role, 'admin')),
      invites: [],
    })
  } catch (error) {
    console.error('Workspace load error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}

/** Crea lo spazio di lavoro: serve un proprio piano Pro. */
export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    if (!hasOwnPlan(user, 'team')) return fail('Lo spazio di lavoro richiede un piano Pro attivo.', 403)
    if (user.workspace) return fail('Fai già parte di uno spazio di lavoro.', 409)

    const name = parseName((await request.json().catch(() => null))?.name)
    if (!name) return fail('Il nome deve avere da 2 a 60 caratteri.', 400)

    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('workspaces')
      .insert({ ownerId: user.id, name })
      .select()
      .single()
    if (error) throw new Error(error.message)

    const { error: memberError } = await supabase
      .from('workspace_members')
      .insert({ workspaceId: data.id, email: user.email.toLowerCase(), userId: user.id, role: 'owner' })
    if (memberError) {
      await supabase.from('workspaces').delete().eq('id', data.id)
      throw new Error(memberError.message)
    }
    await logAudit(data.id, user.email, 'workspace.created', { name })
    return NextResponse.json({ success: true }, { status: 201 })
  } catch (error) {
    console.error('Workspace create error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}

/** Nome, colore e logo che sostituiscono il marchio CaptionBoost. */
export async function PATCH(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'admin', async (user, workspace) => {
    const body = (await request.json().catch(() => null)) || {}
    const name = parseName(body.name)
    if (!name) return fail('Il nome deve avere da 2 a 60 caratteri.', 400)
    const brandColor = parseColor(body.brandColor)
    if (body.brandColor && !brandColor) return fail('Colore non valido.', 400)
    const brandLogo = parseLogo(body.brandLogo)
    if (body.brandLogo && !brandLogo) return fail('Logo non valido: usa un file PNG, JPEG o WebP.', 400)

    const { error } = await getSupabase()
      .from('workspaces')
      .update({ name, brandColor, brandLogo })
      .eq('id', workspace.id)
    if (error) throw new Error(error.message)
    await logAudit(workspace.id, user.email, 'brand.updated', { name, brandColor, logo: Boolean(brandLogo) })
    return NextResponse.json({ success: true })
  })
}
