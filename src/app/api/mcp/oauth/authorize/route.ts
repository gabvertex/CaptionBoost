import { NextResponse } from 'next/server'
import { getLink, MCP_CALLBACK, unavailable } from '@/lib/agentcloud'
import { isChallenge, signToken } from '@/lib/agentcloud-rules'
import { getAuthenticatedUser } from '@/lib/get-user'

/** Risposta dell'utente sulla pagina /connect/agentcloud: restituisce dove tornare. */
export async function POST(request: Request) {
  // Il consenso deve partire dalla nostra pagina, non da un altro sito
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'acLinkInvalid' }, { status: 403 })
  }
  try {
    const { user } = await getAuthenticatedUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json().catch(() => null)
    const challenge = body?.code_challenge
    if (body?.redirect_uri !== MCP_CALLBACK || body.code_challenge_method !== 'S256' || !isChallenge(challenge)) {
      return NextResponse.json({ error: 'acLinkInvalid' }, { status: 400 })
    }
    const back = (params: Record<string, string>) => {
      const query = new URLSearchParams(params)
      if (typeof body.state === 'string') query.set('state', body.state)
      return NextResponse.json({ url: `${MCP_CALLBACK}?${query}` })
    }
    if (body.allow !== true) return back({ error: 'access_denied' })

    await getLink(user.id) // se il consenso non si potrà salvare, meglio dirlo qui
    return back({ code: signToken('mcp-code', user.id, { challenge }, 120) })
  } catch (error) {
    return unavailable(error)
  }
}
