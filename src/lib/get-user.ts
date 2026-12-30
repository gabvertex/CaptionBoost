import { findUserById, verifyToken } from '@/lib/db'
import { createServerSupabase } from '@/lib/supabase-server'
import { ensureUserProfile } from '@/lib/auth'
import type { User } from '@/lib/types'

/**
 * Restituisce l'utente autenticato.
 * 1) Token Bearer JWT, se presente (estensione / client API).
 * 2) Sessione Supabase Auth (cookie di sessione nel browser).
 * Se il database non risponde lancia un errore: rispondere 401 farebbe credere
 * all'estensione che l'accesso sia scaduto.
 */
export async function getAuthenticatedUser(
  request?: Request
): Promise<{ user: User | null }> {
  const authHeader = request?.headers.get('Authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const decoded = await verifyToken(authHeader.substring(7))
    return { user: decoded?.id ? await findUserById(decoded.id) : null }
  }

  const supabase = await createServerSupabase()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  return { user: authUser ? await ensureUserProfile(authUser) : null }
}
