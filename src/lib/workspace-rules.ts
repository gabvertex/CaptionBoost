// Regole pure degli spazi di lavoro: chi può fare cosa e quali dati sono validi.

export const ROLES = ['viewer', 'member', 'admin', 'owner'] as const
export type Role = (typeof ROLES)[number]

export const INCLUDED_SEATS = 5
export const MAX_EXTRA_SEATS = 100

export function hasRole(role: Role, needed: Role): boolean {
  return ROLES.indexOf(role) >= ROLES.indexOf(needed)
}

/**
 * Un admin gestisce solo chi sta sotto di lui: nominare o togliere un altro
 * admin spetta al proprietario, il cui ruolo non si può cambiare.
 */
export function canManage(actor: Role, target: Role): boolean {
  return hasRole(actor, 'admin') && target !== 'owner' && (actor === 'owner' || target !== 'admin')
}

/** Ruolo assegnabile a un membro (tutti tranne il proprietario). */
export function parseRole(value: unknown): Role | null {
  return ROLES.find((r) => r === value && r !== 'owner') || null
}

export function parseEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@,()"\\]+@[^\s@,()"\\]+\.[^\s@,()"\\]+$/.test(email) ? email : null
}

export function parseName(value: unknown): string | null {
  const name = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
  return name.length >= 2 && name.length <= 60 ? name : null
}

/** Colore "#rrggbb", oppure null se manca o non è valido. */
export function parseColor(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null
}

// Niente SVG: può contenere script. Il browser riduce il logo prima di inviarlo.
const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const MAX_LOGO_CHARS = 200_000

export function parseLogo(value: unknown): string | null {
  return typeof value === 'string' && value.length <= MAX_LOGO_CHARS && LOGO.test(value) ? value : null
}

/** Una cella che inizia con = + - @ verrebbe eseguita da Excel come formula. */
export function toCsv(rows: unknown[][]): string {
  const cell = (value: unknown) => {
    const text = String(value ?? '')
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export interface AuditLog {
  actor: string
  action: string
  details: Record<string, unknown>
  createdAt: string
}

/** Riassunto dei sottotitoli salvati, dal più attivo al meno attivo. */
export function buildReport(logs: AuditLog[]) {
  const saved = logs.filter((l) => l.action === 'subtitle.saved')
  const count = (key: (l: AuditLog) => string) => {
    const totals = new Map<string, number>()
    for (const l of saved) totals.set(key(l), (totals.get(key(l)) || 0) + 1)
    return [...totals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total)
  }
  return {
    subtitles: saved.length,
    videos: count((l) => String(l.details.videoId)).length,
    lines: saved.reduce((sum, l) => sum + (Number(l.details.lines) || 0), 0),
    byMember: count((l) => l.actor),
    byLanguage: count((l) => String(l.details.language)),
  }
}
