import { findUserById, verifyToken } from '@/lib/db'
import { createServerSupabase } from '@/lib/supabase-server'
import { ensureUserProfile } from '@/lib/auth'
import { withWorkspace } from '@/lib/workspace'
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
    const user = decoded?.id ? await findUserById(decoded.id) : null
    return { user: user && (await withWorkspace(user)) }
  }

  const supabase = await createServerSupabase()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  const user = authUser ? await ensureUserProfile(authUser) : null
  return { user: user && (await withWorkspace(user)) }
}
