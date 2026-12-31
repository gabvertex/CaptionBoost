import { NextResponse } from 'next/server'
import { getLink, listAgents, runAgent, saveLink, unavailable, type AgentResult } from '@/lib/agentcloud'
import { buildAgentMessage } from '@/lib/agentcloud-rules'
import { getUserSubtitle, UUID } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'
import type { User } from '@/lib/types'

// Un agente può lavorare qualche minuto prima di rispondere
export const maxDuration = 300

const MAX_INSTRUCTION_CHARS = 1_000
const fail = (error: string, status: number) => NextResponse.json({ error }, { status })
const languageOf = (value: unknown) => (value === 'it' ? 'it' : 'en')

/** Usa la chiave dell'utente. "acNotConnected" dice alla pagina di proporre il collegamento. */
async function withKey<T>(user: User, run: (key: string) => Promise<AgentResult<T>>) {
  const { key } = await getLink(user.id)
  if (!key) return fail('acNotConnected', 409)
  const result = await run(key)
  if ('data' in result) return NextResponse.json(result.data)
  if (result.status !== 401) return fail(result.error, 502)
  // Chiave revocata da AgentCloud: il collegamento non esiste più
  await saveLink(user.id, { keyEncrypted: null, accountEmail: null })
  return fail('acNotConnected', 409)
}

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    const language = languageOf(new URL(request.url).searchParams.get('language'))
    return await withKey(user, (key) => listAgents(key, language))
  } catch (error) {
    return unavailable(error)
  }
}

/** `{ agent, instruction, subtitleId }` -> `{ reply, partial }`. Usa i crediti di AgentCloud. */
export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    const body = await request.json().catch(() => null)
    const agent = typeof body?.agent === 'string' ? body.agent.trim() : ''
    const instruction = typeof body?.instruction === 'string' ? body.instruction.trim() : ''
    if (!agent || !instruction || instruction.length > MAX_INSTRUCTION_CHARS) return fail('acInvalid', 400)
    const subtitle = UUID.test(body.subtitleId) ? await getUserSubtitle(body.subtitleId, user) : null
    if (!subtitle) return fail('acInvalid', 404)

    const { message, partial } = buildAgentMessage(instruction, subtitle)
    return await withKey(user, async (key) => {
      const result = await runAgent(key, languageOf(body.language), agent, message)
      return 'data' in result ? { data: { ...result.data, partial } } : result
    })
  } catch (error) {
    return unavailable(error)
  }
}
