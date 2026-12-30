import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { updateUser } from '@/lib/db'
import { createApiKey } from '@/lib/developer'
import { getAuthenticatedUser } from '@/lib/get-user'
import { isPaidUser } from '@/lib/usage-limit'
import { parseWebhookUrl, sendWebhook } from '@/lib/webhook'
import type { User } from '@/lib/types'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Chiave API e webhook si gestiscono dal sito, con un piano a pagamento. */
async function withUser(
  request: Request,
  action: (user: User) => Promise<NextResponse>,
  { paidOnly = true } = {}
) {
  try {
    const { user } = await getAuthenticatedUser(request)
    if (!user) return fail('Unauthorized', 401)
    if (paidOnly && !isPaidUser(user)) {
      return fail('API e webhook sono inclusi nei piani a pagamento.', 403)
    }
    return await action(user)
  } catch (error) {
    console.error('Developer settings error:', error)
    return fail('Operazione non riuscita. Riprova.', 500)
  }
}

export async function GET(request: Request) {
  return withUser(
    request,
    async (user) =>
      NextResponse.json({
        paid: isPaidUser(user),
        hasApiKey: Boolean(user.apiKeyHash),
        webhookUrl: user.webhookUrl || '',
        webhookSecret: user.webhookSecret || '',
      }),
    { paidOnly: false }
  )
}

/** La chiave si vede solo qui, una volta: nel database c'è il suo hash. */
export async function POST(request: Request) {
  return withUser(request, async (user) =>
    NextResponse.json({ apiKey: await createApiKey(user.id) })
  )
}

export async function DELETE(request: Request) {
  return withUser(
    request,
    async (user) => {
      await updateUser(user.id, { apiKeyHash: null })
      return NextResponse.json({ success: true })
    },
    { paidOnly: false }
  )
}

/** Salva l'indirizzo del webhook e gli manda un evento di prova. Vuoto = disattivato. */
export async function PUT(request: Request) {
  return withUser(request, async (user) => {
    const body = (await request.json().catch(() => null)) || {}
    if (body.webhookUrl === '') {
      await updateUser(user.id, { webhookUrl: null, webhookSecret: null })
      return NextResponse.json({ webhookUrl: '', webhookSecret: '' })
    }
    const url = parseWebhookUrl(body.webhookUrl)
    if (!url) {
      return fail('Inserisci un indirizzo https pubblico, per esempio https://esempio.it/webhook.', 400)
    }
    const secret = user.webhookSecret || `whsec_${randomBytes(24).toString('base64url')}`
    await updateUser(user.id, { webhookUrl: url, webhookSecret: secret })
    const delivered = await sendWebhook({ url, secret }, 'ping', {})
    return NextResponse.json({ webhookUrl: url, webhookSecret: secret, delivered })
  })
}
