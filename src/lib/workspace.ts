import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { hasOwnPlan } from '@/lib/plans'
import { hasRole, INCLUDED_SEATS, type AuditLog, type Role } from '@/lib/workspace-rules'
import type { Subtitle, User, UserWorkspace } from '@/lib/types'

export interface Member {
  id: string
  workspaceId: string
  email: string
  userId: string | null
  role: Role
  createdAt: string
}

const members = () => getSupabase().from('workspace_members')

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

/** Spazio di lavoro di cui l'utente fa parte. Vale finché il proprietario ha il piano Pro attivo. */
export async function findUserWorkspace(user: User): Promise<UserWorkspace | undefined> {
  const member = check(await members().select('*').eq('userId', user.id).maybeSingle()) as Member | null
  if (!member) return undefined

  const workspace = check(
    await getSupabase().from('workspaces').select('*').eq('id', member.workspaceId).single()
  )
  const owner =
    workspace.ownerId === user.id
      ? user
      : check(
          await getSupabase()
            .from('users')
            .select('subscriptionPlan, subscriptionStatus')
            .eq('id', workspace.ownerId)
            .single()
        )
  return {
    id: workspace.id,
    ownerId: workspace.ownerId,
    name: workspace.name,
    brandColor: workspace.brandColor,
    brandLogo: workspace.brandLogo,
    extraSeats: workspace.extraSeats,
    seats: INCLUDED_SEATS + workspace.extraSeats,
    role: member.role,
    active: hasOwnPlan(owner!, 'team'),
  }
}

/** Aggiunge lo spazio di lavoro al profilo: da qui dipendono piano e permessi. */
export async function withWorkspace(user: User): Promise<User> {
  return { ...user, workspace: await findUserWorkspace(user) }
}

export async function listMembers(workspaceId: string): Promise<Member[]> {
  return check(await members().select('*').eq('workspaceId', workspaceId).order('createdAt')) as Member[]
}

/** Inviti in attesa per questa email, con il nome dello spazio che li ha mandati. */
export async function listInvites(email: string): Promise<{ id: string; workspace: string }[]> {
  const rows = check(
    await members().select('*').eq('email', email.toLowerCase()).is('userId', null)
  ) as Member[]
  if (rows.length === 0) return []
  const workspaces = check(
    await getSupabase().from('workspaces').select('id, name').in('id', rows.map((r) => r.workspaceId))
  ) as { id: string; name: string }[]
  return rows.map((r) => ({
    id: r.id,
    workspace: workspaces.find((w) => w.id === r.workspaceId)?.name || '',
  }))
}

/** Registra un'azione. Un errore qui non deve annullare l'azione già avvenuta. */
export async function logAudit(
  workspaceId: string,
  actor: string,
  action: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  const { error } = await getSupabase().from('audit_logs').insert({ workspaceId, actor, action, details })
  if (error) console.error('Audit log error:', action, error.message)
}

const PAGE = 1000 // massimo di righe che Supabase restituisce in una richiesta
const MAX_LOGS = 20_000

/** Registro dal più recente. shortcut: al massimo 20.000 righe, oltre serve un'esportazione a parte */
export async function listAuditLogs(workspaceId: string, since?: Date): Promise<AuditLog[]> {
  const logs: AuditLog[] = []
  while (logs.length < MAX_LOGS) {
    let query = getSupabase()
      .from('audit_logs')
      .select('actor, action, details, createdAt')
      .eq('workspaceId', workspaceId)
    if (since) query = query.gte('createdAt', since.toISOString())
    const page = check(
      await query.order('id', { ascending: false }).range(logs.length, logs.length + PAGE - 1)
    ) as AuditLog[]
    logs.push(...page)
    if (page.length < PAGE) break
  }
  return logs
}

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Controlli comuni alle route: accesso, spazio attivo e ruolo minimo. */
export async function workspaceRoute(
  getUser: () => Promise<{ user: User | null }>,
  needed: Role,
  action: (user: User, workspace: UserWorkspace) => Promise<Response>
): Promise<Response> {
  try {
    const { user } = await getUser()
    if (!user) return fail('Unauthorized', 401)
    const { workspace } = user
    if (!workspace) return fail('Non fai parte di uno spazio di lavoro.', 404)
    if (!workspace.active) return fail('Lo spazio di lavoro richiede un piano Pro attivo.', 403)
    if (!hasRole(workspace.role, needed)) return fail('Il tuo ruolo non permette questa operazione.', 403)
    return await action(user, workspace)
  } catch (error) {
    console.error('Workspace error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}

/** Sottotitolo condiviso con un link pubblico, con il solo marchio dello spazio di lavoro. */
export async function findSharedSubtitle(token: string) {
  const supabase = getSupabase()
  const subtitle = check(
    await supabase
      .from('subtitles')
      .select('videoId, videoTitle, language, lines, thumbnail, workspaceId')
      .eq('shareToken', token)
      .maybeSingle()
  )
  if (!subtitle?.workspaceId) return null
  const workspace = check(
    await supabase
      .from('workspaces')
      .select('ownerId, name, brandColor, brandLogo')
      .eq('id', subtitle.workspaceId)
      .single()
  )!
  const owner = check(
    await supabase.from('users').select('subscriptionPlan, subscriptionStatus').eq('id', workspace.ownerId).single()
  )!
  if (!hasOwnPlan(owner, 'team')) return null
  const { videoId, videoTitle, language, lines, thumbnail } = subtitle
  return {
    subtitle: { videoId, videoTitle, language, lines, thumbnail } as Pick<
      Subtitle,
      'videoId' | 'videoTitle' | 'language' | 'lines' | 'thumbnail'
    >,
    brand: {
      name: workspace.name as string,
      color: workspace.brandColor as string | null,
      logo: workspace.brandLogo as string | null,
    },
  }
}
