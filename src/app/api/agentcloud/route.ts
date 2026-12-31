import { NextResponse } from 'next/server'
import { getLink, revokeKey, saveLink, unavailable } from '@/lib/agentcloud'
import { getAuthenticatedUser } from '@/lib/get-user'

/** Stato del collegamento nei due sensi. */
export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { key, email, grantId } = await getLink(user.id)
    return NextResponse.json({ connected: !!key, email: key ? email : null, granted: !!grantId })
  } catch (error) {
    return unavailable(error)
  }
}

/** Scollega i due sensi insieme. */
export async function DELETE(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { key } = await getLink(user.id)
    await saveLink(user.id, { keyEncrypted: null, accountEmail: null, grantId: null })
    // false: la chiave è sparita da qui ma AgentCloud non ha confermato
    return NextResponse.json({ revoked: key ? await revokeKey(key) : true })
  } catch (error) {
    return unavailable(error)
  }
}
