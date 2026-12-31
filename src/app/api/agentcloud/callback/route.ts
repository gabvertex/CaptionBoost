import { NextResponse, type NextRequest } from 'next/server'
import { CONNECT_COOKIE, exchangeCode, revokeKey, saveLink, verifyConnect } from '@/lib/agentcloud'
import { encryptKey } from '@/lib/agentcloud-rules'
import { getAuthenticatedUser } from '@/lib/get-user'

async function complete(request: NextRequest): Promise<string> {
  const params = request.nextUrl.searchParams
  if (params.get('error')) return 'denied'

  const verifier = request.cookies.get(CONNECT_COOKIE)?.value
  const userId = verifyConnect(params.get('state'), verifier)
  // Anche la sessione deve essere quella che ha avviato il collegamento
  if (!userId || userId !== (await getAuthenticatedUser()).user?.id) return 'expired'

  const code = params.get('code')
  const account = code ? await exchangeCode(code, verifier!) : null
  if (!account) return 'error'
  try {
    await saveLink(userId, { keyEncrypted: encryptKey(account.key), accountEmail: account.email })
  } catch (error) {
    // Una chiave che non possiamo salvare non deve restare attiva
    await revokeKey(account.key)
    throw error
  }
  return 'connected'
}

/** Ritorno da AgentCloud: rimanda alle impostazioni con l'esito in `?agentcloud=`. */
export async function GET(request: NextRequest) {
  const result = await complete(request).catch((error) => {
    console.error('AgentCloud callback error:', error)
    return 'error'
  })
  const response = NextResponse.redirect(new URL(`/settings?agentcloud=${result}#agentcloud`, request.nextUrl.origin))
  response.cookies.set(CONNECT_COOKIE, '', { path: '/api/agentcloud', maxAge: 0 })
  return response
}
