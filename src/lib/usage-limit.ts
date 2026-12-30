import { getSupabase } from '@/lib/supabase'
import { PRICING_CONFIG } from '@/lib/plans'
import { getAuthenticatedUser } from '@/lib/get-user'
import type { User } from '@/lib/types'

const FREE_TRANSLATIONS_PER_MONTH = Number(
  PRICING_CONFIG.limits.free.translationsPerMonth
)

/** Chiave del mese corrente, es. "2026-08". */
export function monthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Un piano è "a pagamento" solo se l'abbonamento risulta attivo. */
export function isPaidUser(user: User): boolean {
  return (
    user.subscriptionStatus === 'active' &&
    !!user.subscriptionPlan &&
    user.subscriptionPlan !== 'free'
  )
}

/** Limite traduzioni/mese: 50 per il piano free, illimitato per i piani a pagamento. */
export function getTranslationLimit(user: User): number | 'unlimited' {
  return isPaidUser(user) ? 'unlimited' : FREE_TRANSLATIONS_PER_MONTH
}

interface UsageRow {
  translatedVideosCount?: number | null
  translationsMonth?: string | null
}

async function readUsageRow(userId: string): Promise<UsageRow> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('users')
    .select('translatedVideosCount, translationsMonth')
    .eq('id', userId)
    .single()
  // Senza questo controllo un errore del database azzererebbe la quota usata.
  if (error) throw new Error(error.message)
  return (data || {}) as UsageRow
}

/**
 * Legge le traduzioni usate nel mese corrente. Il contatore viene azzerato
 * automaticamente al cambio mese (confronto con la colonna `translationsMonth`).
 */
export async function getTranslationUsage(
  userId: string
): Promise<{ used: number }> {
  const row = await readUsageRow(userId)
  return {
    used:
      row.translationsMonth === monthKey()
        ? Number(row.translatedVideosCount || 0)
        : 0,
  }
}

/**
 * Verifica il limite lato server (spec §7): restituisce se la richiesta è
 * consentita e i valori per la UI (usati, rimanenti, limite).
 */
export async function checkTranslationLimit(user: User): Promise<{
  allowed: boolean
  used: number
  remaining: number | null
  limit: number | 'unlimited'
}> {
  const limit = getTranslationLimit(user)
  if (limit === 'unlimited') {
    return { allowed: true, used: 0, remaining: null, limit }
  }
  const { used } = await getTranslationUsage(user.id)
  return {
    allowed: used < limit,
    used,
    remaining: Math.max(0, limit - used),
    limit,
  }
}

// Un'ora di parlato sta in circa 100.000 caratteri.
export const MAX_PROMPT_CHARS = 400_000

/** Controlli comuni alle route AI: prompt valido, accesso e limite mensile. */
export async function authorizeTranslation(request: Request, prompt: unknown) {
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return { error: 'Il parametro "prompt" è obbligatorio.', status: 400 }
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return { error: 'Il video è troppo lungo per essere tradotto.', status: 413 }
  }

  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return {
      error: "Devi effettuare l'accesso per usare la traduzione. Crea un account o accedi.",
      status: 401,
    }
  }

  const usage = await checkTranslationLimit(user)
  if (!usage.allowed) {
    return {
      error: `Hai raggiunto il limite gratuito di ${usage.limit} traduzioni al mese. Passa a Premium per traduzioni illimitate.`,
      status: 429,
    }
  }
  return { prompt, user, usage }
}

/**
 * Registra una traduzione usata nel mese corrente (resetta il contatore se il
 * mese è cambiato). Un errore qui viene solo registrato: la traduzione è pronta.
 * shortcut: lettura e scrittura separate, due richieste simultanee possono
 * contare per una; se diventa un problema usare una funzione SQL atomica.
 */
export async function incrementTranslationUsage(userId: string): Promise<void> {
  try {
    const { used } = await getTranslationUsage(userId)
    const { error } = await getSupabase()
      .from('users')
      .update({
        translatedVideosCount: used + 1,
        translationsMonth: monthKey(),
      })
      .eq('id', userId)
    if (error) throw new Error(error.message)
  } catch (error) {
    console.error('incrementTranslationUsage error:', error)
  }
}
