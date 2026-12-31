import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { ACCESS_TTL_SECONDS, MCP_CALLBACK, mcpUser, saveLink, unavailable } from '@/lib/agentcloud'
import { challengeOf, readToken, signToken } from '@/lib/agentcloud-rules'

const invalid = (error: string) => NextResponse.json({ error }, { status: 400 })

function tokens(userId: string, gid: string, refreshToken?: string) {
  return NextResponse.json(
    {
      access_token: signToken('mcp-access', userId, { gid }, ACCESS_TTL_SECONDS),
      token_type: 'Bearer',
      expires_in: ACCESS_TTL_SECONDS,
      scope: 'mcp:read',
      ...(refreshToken ? { refresh_token: refreshToken } : {}),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}

/** Scambio del codice (PKCE S256) e rinnovo. Il token di rinnovo non scade: vale finché c'è il consenso. */
export async function POST(request: Request) {
  const body = new URLSearchParams(await request.text())
  try {
    if (body.get('grant_type') === 'refresh_token') {
      const user = await mcpUser('mcp-refresh', body.get('refresh_token'))
      return user ? tokens(user.userId, user.grantId) : invalid('invalid_grant')
    }
    if (body.get('grant_type') !== 'authorization_code') return invalid('unsupported_grant_type')

    const code = readToken('mcp-code', body.get('code'))
    if (
      !code ||
      body.get('redirect_uri') !== MCP_CALLBACK ||
      code.challenge !== challengeOf(body.get('code_verifier') ?? '')
    ) {
      return invalid('invalid_grant')
    }
    const gid = randomUUID()
    await saveLink(code.sub, { grantId: gid })
    return tokens(code.sub, gid, signToken('mcp-refresh', code.sub, { gid }))
  } catch (error) {
    return unavailable(error, { error: 'temporarily_unavailable' })
  }
}
