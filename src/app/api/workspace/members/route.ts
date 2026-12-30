import { NextResponse } from 'next/server'
import { UUID } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'
import { getSupabase } from '@/lib/supabase'
import { fail, listMembers, logAudit, workspaceRoute } from '@/lib/workspace'
import { canManage, parseEmail, parseRole } from '@/lib/workspace-rules'

const table = () => getSupabase().from('workspace_members')
const ok = () => NextResponse.json({ success: true })

/**
 * Invita un'email. Non parte nessun messaggio: l'invito compare a chi accede con
 * quell'indirizzo, che Supabase ha già verificato.
 * shortcut: posti contati prima di inserire, due inviti nello stesso istante possono superare di uno il limite; se conta usare una funzione SQL
 */
export async function POST(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'admin', async (user, workspace) => {
    const body = (await request.json().catch(() => null)) || {}
    const email = parseEmail(body.email)
    if (!email) return fail('Inserisci un indirizzo email valido.', 400)
    const role = parseRole(body.role)
    if (!role) return fail('Ruolo non valido.', 400)
    if (!canManage(workspace.role, role)) return fail('Il tuo ruolo non permette questa operazione.', 403)

    const members = await listMembers(workspace.id)
    if (members.some((m) => m.email === email)) return fail('Questa persona è già stata invitata.', 409)
    if (members.length >= workspace.seats) return fail('Hai usato tutti i posti. Aggiungine altri per invitare.', 409)

    const { error } = await table().insert({ workspaceId: workspace.id, email, role })
    if (error) throw new Error(error.message)
    await logAudit(workspace.id, user.email, 'member.invited', { email, role })
    return ok()
  })
}

export async function PATCH(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'admin', async (user, workspace) => {
    const body = (await request.json().catch(() => null)) || {}
    const role = parseRole(body.role)
    if (!role) return fail('Ruolo non valido.', 400)
    const target = (await listMembers(workspace.id)).find((m) => m.id === body.id)
    if (!target) return fail('Persona non trovata.', 404)
    if (!canManage(workspace.role, target.role) || !canManage(workspace.role, role)) {
      return fail('Il tuo ruolo non permette questa operazione.', 403)
    }
    const { error } = await table().update({ role }).eq('id', target.id)
    if (error) throw new Error(error.message)
    await logAudit(workspace.id, user.email, 'member.role', { email: target.email, from: target.role, to: role })
    return ok()
  })
}

/** Toglie un membro o un invito. Senza id si esce dallo spazio. */
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return leave(request)
  return workspaceRoute(() => getAuthenticatedUser(request), 'admin', async (user, workspace) => {
    const target = (await listMembers(workspace.id)).find((m) => m.id === id)
    if (!target) return fail('Persona non trovata.', 404)
    if (!canManage(workspace.role, target.role)) return fail('Il tuo ruolo non permette questa operazione.', 403)
    const { error } = await table().delete().eq('id', target.id)
    if (error) throw new Error(error.message)
    await logAudit(workspace.id, user.email, 'member.removed', { email: target.email })
    return ok()
  })
}

// Si esce anche se il piano del proprietario è scaduto
async function leave(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user?.workspace) return fail('Non fai parte di uno spazio di lavoro.', 404)
    if (user.workspace.role === 'owner') return fail('Il proprietario non può uscire dal proprio spazio.', 409)
    const { error } = await table().delete().eq('userId', user.id)
    if (error) throw new Error(error.message)
    await logAudit(user.workspace.id, user.email, 'member.left')
    return ok()
  } catch (error) {
    console.error('Workspace leave error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}

/** Accetta o rifiuta un invito arrivato alla propria email. */
export async function PUT(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    const body = (await request.json().catch(() => null)) || {}
    if (typeof body.id !== 'string' || !UUID.test(body.id)) return fail('Invito non trovato.', 404)
    if (body.accept && user.workspace) return fail('Fai già parte di uno spazio di lavoro.', 409)

    const invites = body.accept ? table().update({ userId: user.id }) : table().delete()
    const { data, error } = await invites
      .eq('id', body.id)
      .eq('email', user.email.toLowerCase())
      .is('userId', null)
      .select('workspaceId')
    if (error) throw new Error(error.message)
    if (!data?.length) return fail('Invito non trovato.', 404)
    await logAudit(data[0].workspaceId, user.email, body.accept ? 'member.joined' : 'member.declined')
    return ok()
  } catch (error) {
    console.error('Workspace invite error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}
