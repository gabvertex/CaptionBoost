import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { challengeOf, decryptKey, readToken, signToken } from '@/lib/agentcloud-rules'
import { getSupabase } from '@/lib/supabase'

/**
 * Collegamento con AgentCloud nei due sensi, una riga per utente in `agentcloud_links`.
 *
 * CaptionBoost -> AgentCloud: l'utente acconsente su AgentCloud e qui arriva una
 * chiave a suo nome. Il codice di ritorno vale solo con il verifier (PKCE) nel
 * cookie di quel browser.
 *
 * AgentCloud -> CaptionBoost: l'utente acconsente su /connect/agentcloud e
 * AgentCloud riceve i token per /api/mcp. Valgono finché `grantId` resta nella riga.
 */
const AGENTCLOUD_URL = (process.env.AGENTCLOUD_URL || 'https://www.agentcloud.agency').replace(/\/$/, '')
/** Unico indirizzo a cui possono tornare i codici del connettore. */
export const MCP_CALLBACK = `${AGENTCLOUD_URL}/api/mcp/callback`

export const CONNECT_COOKIE = 'agentcloud_verifier'
export const CONNECT_TTL_SECONDS = 10 * 60
export const ACCESS_TTL_SECONDS = 7 * 24 * 3600

interface LinkRow {
  keyEncrypted: string | null
  accountEmail: string | null
  grantId: string | null
}

const links = () => getSupabase().from('agentcloud_links')

function check(error: { message: string } | null) {
  if (error) throw new Error(`agentcloud_links: ${error.message}`)
}

/** Lancia se il database non risponde: non va confuso con "non collegato". */
export async function getLink(userId: string) {
  const { data, error } = await links()
    .select('keyEncrypted, accountEmail, grantId')
    .eq('userId', userId)
    .maybeSingle()
  check(error)
  const row = data as LinkRow | null
  return {
    key: row?.keyEncrypted ? decryptKey(row.keyEncrypted) : null,
    email: row?.accountEmail ?? null,
    grantId: row?.grantId ?? null,
  }
}

export async function saveLink(userId: string, fields: Partial<LinkRow>): Promise<void> {
  check((await links().upsert({ userId, ...fields })).error)
}

/** Chiude il consenso solo se è ancora quello indicato: un token vecchio non spegne un collegamento nuovo. */
export async function endGrant(userId: string, grantId: string): Promise<void> {
  check((await links().update({ grantId: null }).eq('userId', userId).eq('grantId', grantId)).error)
}

/** Risposta quando il database non è raggiungibile. */
export function unavailable(error: unknown, body: object = { error: 'acFailed' }) {
  console.error('AgentCloud link error:', error)
  return NextResponse.json(body, { status: 503 })
}

/* ---------- CaptionBoost -> AgentCloud ---------- */

export function createConnect(userId: string): { url: string; verifier: string } {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = challengeOf(verifier)
  const state = signToken('connect', userId, { challenge }, CONNECT_TTL_SECONDS)
  return {
    url: `${AGENTCLOUD_URL}/connect/captionboost?${new URLSearchParams({ state, code_challenge: challenge })}`,
    verifier,
  }
}

/** Utente che ha avviato il collegamento da questo stesso browser, o null. */
export function verifyConnect(state: string | null, verifier: string | undefined): string | null {
  const payload = verifier ? readToken('connect', state) : null
  return payload && payload.challenge === challengeOf(verifier!) ? payload.sub : null
}

const request = (path: string, init: RequestInit, timeoutMs = 20_000) =>
  fetch(`${AGENTCLOUD_URL}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) }).catch(() => null)

export async function exchangeCode(code: string, verifier: string) {
  const res = await request('/api/connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier }),
  })
  const data = res?.ok ? await res.json().catch(() => null) : null
  if (typeof data?.key !== 'string') return null
  return { key: data.key as string, email: typeof data.email === 'string' ? (data.email as string) : null }
}

/** false se AgentCloud non ha confermato la revoca. */
export async function revokeKey(key: string): Promise<boolean> {
  const res = await request('/api/connect/token', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${key}` },
  })
  // 401: la chiave era già stata revocata da AgentCloud
  return !!res && (res.ok || res.status === 401)
}

/** Gli errori sono chiavi di traduzione, oppure il motivo scritto da AgentCloud. */
export type AgentResult<T> = { data: T } | { error: string; status: number }

async function call<T>(path: string, key: string, language: string, timeoutMs: number, body?: object): Promise<AgentResult<T>> {
  const res = await request(
    path,
    {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'Accept-Language': language, Authorization: `Bearer ${key}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    timeoutMs
  )
  const data = await res?.json().catch(() => null)
  if (res?.ok && data) return { data }
  const status = res?.status ?? 502
  if (status === 409) return { status, error: 'acNeedsConfirmation' }
  // Piano, crediti o agente non disponibile: il motivo lo scrive AgentCloud
  if ([402, 403, 404, 429].includes(status) && typeof data?.error === 'string') {
    return { status, error: `AgentCloud: ${data.error}` }
  }
  return { status, error: 'acNoAnswer' }
}

export interface Agent {
  slug: string
  name: string
  owned: boolean
}

export function listAgents(key: string, language: string) {
  return call<{ agents: Agent[] }>(`/api/v1/agents?locale=${language}`, key, language, 20_000)
}

export async function runAgent(key: string, language: string, agent: string, content: string): Promise<AgentResult<{ reply: string }>> {
  const result = await call<{ reply?: string }>('/api/v1/run', key, language, 280_000, {
    agent,
    messages: [{ role: 'user', content }],
  })
  if ('error' in result) return result
  const reply = result.data.reply?.trim()
  return reply ? { data: { reply } } : { status: 502, error: 'acEmptyAnswer' }
}

/* ---------- AgentCloud -> CaptionBoost ---------- */

/** Utente di un token del connettore, o null se è falso, scaduto o il consenso è stato tolto. */
export async function mcpUser(purpose: 'mcp-access' | 'mcp-refresh', token: unknown) {
  const payload = readToken(purpose, token)
  if (!payload?.gid || (await getLink(payload.sub)).grantId !== payload.gid) return null
  return { userId: payload.sub, grantId: payload.gid }
}
