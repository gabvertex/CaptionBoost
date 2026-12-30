import { randomInt } from 'crypto'
import jwt from 'jsonwebtoken'
import { getSupabase } from './supabase'
import { hasRole } from './workspace-rules'
import type {
  User,
  UserWithoutPassword,
  Subtitle,
  Feedback,
  SubtitleLine,
} from './types'

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Toglie dal profilo i campi che non devono mai uscire dal server. */
export function sanitizeUser(user: User): UserWithoutPassword {
  const rest: Partial<User> = { ...user }
  delete rest.password
  delete rest.verificationTokens
  delete rest.apiKeyHash
  delete rest.webhookUrl
  delete rest.webhookSecret
  delete rest.workspace
  return rest as UserWithoutPassword
}

async function findUser(column: 'id' | 'email' | 'apiKeyHash', value: string): Promise<User | null> {
  const { data, error } = await getSupabase()
    .from('users')
    .select('*')
    .eq(column, value)
    .maybeSingle()

  // Un errore del database non deve sembrare "utente inesistente"
  if (error) throw new Error(error.message)
  return data as User | null
}

/** Supabase Auth salva le email in minuscolo. */
export async function findUserByEmail(email: string): Promise<User | null> {
  return findUser('email', email.trim().toLowerCase())
}

export async function findUserById(id: string): Promise<User | null> {
  return findUser('id', id)
}

export async function findUserByApiKeyHash(hash: string): Promise<User | null> {
  return findUser('apiKeyHash', hash)
}

export async function updateUser(
  id: string,
  updates: Partial<Omit<User, 'id' | 'password'>>
): Promise<User> {
  const { data, error } = await getSupabase()
    .from('users')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as User
}

const CODE_TTL_MS = 10 * 60 * 1000
const CODE_RESEND_MS = 60 * 1000
const CODE_MAX_ATTEMPTS = 5

/** Crea un codice a 6 cifre. Ritorna null se ne è appena stato inviato uno. */
export async function createVerificationToken(
  user: User,
  type: string
): Promise<string | null> {
  const tokens = user.verificationTokens || []
  const previous = tokens.find((t) => t.type === type)
  if (
    previous &&
    new Date(previous.expiresAt).getTime() - CODE_TTL_MS + CODE_RESEND_MS > Date.now()
  ) {
    return null
  }

  const code = String(randomInt(100000, 1000000))
  await updateUser(user.id, {
    verificationTokens: [
      ...tokens.filter((t) => t.type !== type),
      { type, code, expiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString() },
    ],
  })
  return code
}

/**
 * Verifica un codice e lo consuma. Dopo 5 tentativi sbagliati il codice decade.
 * shortcut: il contatore non è atomico, tentativi simultanei possono contare per
 * uno; il limite di richieste in proxy.ts resta la seconda barriera.
 */
export async function verifyVerificationToken(
  user: User,
  code: string,
  type: string
): Promise<boolean> {
  const tokens = user.verificationTokens || []
  const token = tokens.find((t) => t.type === type)
  if (!token) return false

  const others = tokens.filter((t) => t !== token)
  const attempts = (token.attempts || 0) + 1
  const expired = new Date(token.expiresAt) < new Date()
  const matches = !expired && token.code === String(code).trim()
  const burn = matches || expired || attempts >= CODE_MAX_ATTEMPTS

  await updateUser(user.id, {
    verificationTokens: burn ? others : [...others, { ...token, attempts }],
  })
  return matches
}

export async function generateToken(
  user: { id: string; email: string; name?: string | null }
): Promise<string> {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is not configured')
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    secret,
    { expiresIn: '30d' }
  )
}

export async function verifyToken(
  token: string
): Promise<{ id: string; email: string; name?: string } | null> {
  try {
    const secret = process.env.NEXTAUTH_SECRET
    if (!secret) throw new Error('NEXTAUTH_SECRET is not configured')
    return jwt.verify(token, secret) as { id: string; email: string; name?: string }
  } catch {
    return null
  }
}

export async function saveFeedback(
  userId: string | null,
  { type, message, rating }: { type: string; message: string; rating?: number | null }
): Promise<Feedback> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('feedback')
    .insert({
      userId: userId || 'anonymous',
      type: type || 'general',
      message,
      rating: rating || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Feedback
}

/** Chi può scrivere nello spazio di lavoro ci salva i sottotitoli, visibili ai colleghi. */
function writableWorkspaceId({ workspace }: User): string | null {
  return workspace?.active && hasRole(workspace.role, 'member') ? workspace.id : null
}

/** Filtro: i sottotitoli dell'utente e, se attivo, quelli del suo spazio di lavoro. */
function visibleTo({ id, workspace }: User): string {
  return workspace?.active ? `userId.eq.${id},workspaceId.eq.${workspace.id}` : `userId.eq.${id}`
}

export async function saveSubtitle(
  user: User,
  {
    videoId,
    videoTitle,
    videoUrl,
    language,
    lines,
    thumbnail,
  }: {
    videoId: string
    videoTitle?: string
    videoUrl?: string
    language?: string
    lines?: SubtitleLine[]
    thumbnail?: string
  }
): Promise<Subtitle> {
  const supabase = getSupabase()
  const userId = user.id
  const workspaceId = writableWorkspaceId(user)
  const { data: existing, error: lookupError } = await supabase
    .from('subtitles')
    .select('id')
    .eq('userId', userId)
    .eq('videoId', videoId)
    .eq('language', language || 'it')
    .limit(1)
    .maybeSingle()

  if (lookupError) throw new Error(lookupError.message)

  if (existing) {
    const { data, error } = await supabase
      .from('subtitles')
      .update({
        lines: lines || [],
        ...(videoTitle ? { videoTitle } : {}),
        ...(workspaceId ? { workspaceId } : {}),
        updatedAt: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single()

    if (error) throw new Error(error.message)
    return data as Subtitle
  }

  const { data, error } = await supabase
    .from('subtitles')
    .insert({
      userId,
      videoId,
      videoTitle: videoTitle || 'Untitled Video',
      videoUrl: videoUrl || '',
      language: language || 'it',
      lines: lines || [],
      thumbnail: thumbnail || '',
      workspaceId,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Subtitle
}

export async function getUserSubtitles(user: User): Promise<Subtitle[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('subtitles')
    .select('*')
    .or(visibleTo(user))
    .order('updatedAt', { ascending: false })

  if (error) throw new Error(error.message)
  return data as Subtitle[]
}

export async function getUserSubtitle(
  subtitleId: string,
  user: User
): Promise<Subtitle | null> {
  const { data, error } = await getSupabase()
    .from('subtitles')
    .select('*')
    .eq('id', subtitleId)
    .or(visibleTo(user))
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as Subtitle | null
}

/** Ognuno elimina i propri; admin e proprietario anche quelli dello spazio di lavoro. */
export function canDeleteSubtitle(user: User, subtitle: Subtitle): boolean {
  return (
    subtitle.userId === user.id ||
    (!!user.workspace?.active &&
      subtitle.workspaceId === user.workspace.id &&
      hasRole(user.workspace.role, 'admin'))
  )
}

/** Restituisce il sottotitolo eliminato, o null se non c'è o non si può eliminare. */
export async function deleteSubtitle(subtitleId: string, user: User): Promise<Subtitle | null> {
  const subtitle = UUID.test(subtitleId) ? await getUserSubtitle(subtitleId, user) : null
  if (!subtitle || !canDeleteSubtitle(user, subtitle)) return null
  const { error } = await getSupabase().from('subtitles').delete().eq('id', subtitleId)
  if (error) throw new Error(error.message)
  return subtitle
}

/** Email di chi ha salvato i sottotitoli, per mostrarne l'autore ai colleghi. */
export async function getUserEmails(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  const { data, error } = await getSupabase().from('users').select('id, email').in('id', ids)
  if (error) throw new Error(error.message)
  return new Map(data.map((u) => [u.id, u.email]))
}

export async function saveInboundEmail(data: {
  from: string
  to: string
  subject: string
  textBody: string
  htmlBody: string
  messageId: string
}): Promise<{ id: string }> {
  const supabase = getSupabase()
  const { data: row, error } = await supabase
    .from('inbound_emails')
    .insert({
      from: data.from,
      to: data.to,
      subject: data.subject,
      text_body: data.textBody,
      html_body: data.htmlBody,
      message_id: data.messageId,
    })
    .select('id')
    .single()

  if (error) throw new Error(error.message)
  return row
}
