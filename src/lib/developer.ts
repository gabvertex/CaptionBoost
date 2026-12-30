import { createHash, randomBytes } from 'crypto'
import { findUserByApiKeyHash, updateUser } from '@/lib/db'
import { isPaidUser } from '@/lib/usage-limit'
import { sendWebhook } from '@/lib/webhook'
import type { Subtitle, User } from '@/lib/types'

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex')

/** Crea la chiave API dell'utente, al posto di quella precedente. Nel database resta solo l'hash. */
export async function createApiKey(userId: string): Promise<string> {
  const key = `cb_${randomBytes(32).toString('base64url')}`
  await updateUser(userId, { apiKeyHash: hashKey(key) })
  return key
}

/**
 * Accesso alle route /api/v1. La chiave vale solo lì: se viene rubata non
 * permette di cambiare profilo, password o abbonamento.
 */
export async function authenticateApiKey(
  request: Request
): Promise<{ user: User } | { error: string; status: number }> {
  const key = request.headers.get('Authorization')?.match(/^Bearer (cb_[\w-]{43})$/)?.[1]
  const user = key ? await findUserByApiKeyHash(hashKey(key)) : null
  if (!user) return { error: 'Invalid or missing API key.', status: 401 }
  if (!isPaidUser(user)) return { error: 'API access requires an active paid plan.', status: 403 }
  return { user }
}

/** Avvisa il webhook dell'utente, se ne ha impostato uno. */
export async function notifySubtitleSaved(user: User, subtitle: Subtitle): Promise<void> {
  if (!user.webhookUrl || !user.webhookSecret || !isPaidUser(user)) return
  const { id, videoId, videoTitle, language, lines, updatedAt } = subtitle
  await sendWebhook({ url: user.webhookUrl, secret: user.webhookSecret }, 'subtitles.saved', {
    id,
    videoId,
    videoTitle,
    language,
    lineCount: lines.length,
    updatedAt,
  })
}
