import { endGrant, unavailable } from '@/lib/agentcloud'
import { readToken } from '@/lib/agentcloud-rules'

/** Revoca (RFC 7009): AgentCloud la chiama quando l'utente scollega. Un token sconosciuto risponde comunque 200. */
export async function POST(request: Request) {
  const token = new URLSearchParams(await request.text()).get('token')
  try {
    const payload = readToken('mcp-refresh', token) ?? readToken('mcp-access', token)
    if (payload?.gid) await endGrant(payload.sub, payload.gid)
    return new Response(null, { status: 200 })
  } catch (error) {
    return unavailable(error, { error: 'temporarily_unavailable' })
  }
}
