import { mcpUser } from '@/lib/agentcloud'
import { subtitlePages } from '@/lib/agentcloud-rules'
import { findUserById, getUserSubtitle, getUserSubtitles, UUID } from '@/lib/db'
import type { User } from '@/lib/types'
import { withWorkspace } from '@/lib/workspace'

/** Connettore per AgentCloud (Model Context Protocol, risposte JSON senza sessione). Sola lettura. */

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const MAX_LISTED = 50

type Args = Record<string, unknown>

const TOOLS = [
  {
    name: 'list_subtitles',
    description:
      "Elenca i sottotitoli dei video YouTube che l'utente ha tradotto e salvato su CaptionBoost, i più recenti per primi: id, titolo, link, lingua e numero di righe. Usa l'id con get_subtitle per leggere il testo.",
    inputSchema: {
      type: 'object',
      properties: { search: { type: 'string', description: 'Parole da cercare nel titolo del video (facoltativo)' } },
    },
    run: async (user: User, args: Args) => {
      const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : ''
      const found = (await getUserSubtitles(user)).filter((s) => s.videoTitle.toLowerCase().includes(search))
      return {
        total: found.length,
        subtitles: found.slice(0, MAX_LISTED).map((s) => ({
          id: s.id,
          title: s.videoTitle,
          url: s.videoUrl,
          language: s.language,
          lines: s.lines.length,
          updated_at: s.updatedAt,
        })),
      }
    },
  },
  {
    name: 'get_subtitle',
    description:
      'Legge il testo di un sottotitolo salvato, con il minuto di ogni riga. I video lunghi sono divisi in pagine: se "pages" è maggiore di 1, richiama lo strumento con "page" 2, 3 e così via.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'id restituito da list_subtitles' },
        page: { type: 'integer', minimum: 1, description: 'Pagina da leggere, parte da 1' },
      },
      required: ['id'],
    },
    run: async (user: User, args: Args) => {
      const id = String(args.id ?? '')
      const subtitle = UUID.test(id) ? await getUserSubtitle(id, user) : null
      if (!subtitle) return null
      const pages = subtitlePages(subtitle.lines)
      const page = Math.min(Math.max(Math.trunc(Number(args.page)) || 1, 1), pages.length)
      return {
        title: subtitle.videoTitle,
        url: subtitle.videoUrl,
        language: subtitle.language,
        page,
        pages: pages.length,
        text: pages[page - 1],
      }
    },
  },
]

const rpc = (id: unknown, body: object, init?: ResponseInit) =>
  Response.json({ jsonrpc: '2.0', id: id ?? null, ...body }, init)

async function handle(request: Request): Promise<Response> {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer /i, '')
  const grant = await mcpUser('mcp-access', token)
  const profile = grant && (await findUserById(grant.userId))
  if (!profile) {
    const metadata = `${new URL(request.url).origin}/.well-known/oauth-protected-resource`
    return rpc(null, { error: { code: -32001, message: 'Autenticazione richiesta' } }, {
      status: 401,
      headers: { 'WWW-Authenticate': `Bearer resource_metadata="${metadata}"` },
    })
  }

  const message = await request.json().catch(() => null)
  if (typeof message?.method !== 'string') {
    return rpc(null, { error: { code: -32600, message: 'Richiesta non valida' } }, { status: 400 })
  }
  // Le notifiche non hanno id e non vogliono risposta
  if (message.id === undefined) return new Response(null, { status: 202 })

  switch (message.method) {
    case 'initialize': {
      const asked = message.params?.protocolVersion
      return rpc(message.id, {
        result: {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[1],
          capabilities: { tools: {} },
          serverInfo: { name: 'CaptionBoost', version: '1.0.0' },
        },
      })
    }
    case 'ping':
      return rpc(message.id, { result: {} })
    case 'tools/list':
      return rpc(message.id, {
        result: {
          tools: TOOLS.map(({ name, description, inputSchema }) => ({
            name,
            description,
            inputSchema,
            annotations: { readOnlyHint: true },
          })),
        },
      })
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === message.params?.name)
      if (!tool) return rpc(message.id, { error: { code: -32602, message: 'Strumento sconosciuto' } })
      const result = await tool.run(await withWorkspace(profile), message.params.arguments ?? {})
      return rpc(message.id, {
        result: result
          ? { content: [{ type: 'text', text: JSON.stringify(result) }] }
          : { content: [{ type: 'text', text: 'Sottotitolo non trovato' }], isError: true },
      })
    }
    default:
      return rpc(message.id, { error: { code: -32601, message: 'Metodo non supportato' } })
  }
}

export async function POST(request: Request) {
  try {
    return await handle(request)
  } catch (error) {
    console.error('MCP error:', error)
    return rpc(null, { error: { code: -32603, message: 'Servizio non disponibile' } }, { status: 503 })
  }
}
