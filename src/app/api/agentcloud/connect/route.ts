import { NextResponse } from 'next/server'
import { CONNECT_COOKIE, CONNECT_TTL_SECONDS, createConnect, unavailable } from '@/lib/agentcloud'
import { getAuthenticatedUser } from '@/lib/get-user'

/** Avvia il collegamento: restituisce la pagina di consenso di AgentCloud. */
export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { url, verifier } = createConnect(user.id)
    const response = NextResponse.json({ url })
    response.cookies.set(CONNECT_COOKIE, verifier, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax', // il ritorno da AgentCloud è una navigazione GET
      path: '/api/agentcloud',
      maxAge: CONNECT_TTL_SECONDS,
    })
    return response
  } catch (error) {
    return unavailable(error)
  }
}
