import type { User as SupabaseUser } from '@supabase/supabase-js'
import { findUserById, updateUser } from '@/lib/db'
import { getSupabase } from '@/lib/supabase'
import type { User } from '@/lib/types'

function profileName(user: SupabaseUser): string | null {
  const meta = user.user_metadata || {}
  return meta.name || meta.full_name || null
}

function profileImage(user: SupabaseUser): string | null {
  const meta = user.user_metadata || {}
  return meta.avatar_url || meta.picture || null
}

/**
 * Garantisce che per ogni utente di Supabase Auth esista una riga nella tabella
 * `users` (profilo dell'app, con piani e abbonamenti). Se esiste già, completa
 * solo nome e immagine mancanti: il nome scelto nelle impostazioni va rispettato.
 */
export async function ensureUserProfile(
  user: SupabaseUser
): Promise<User | null> {
  const existing = await findUserById(user.id)
  const name = profileName(user)
  const image = profileImage(user)

  if (existing) {
    const missing = {
      ...(name && !existing.name ? { name } : {}),
      ...(image && !existing.image ? { image } : {}),
    }
    return Object.keys(missing).length > 0 ? updateUser(user.id, missing) : existing
  }

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('users')
    .insert({
      id: user.id,
      email: user.email || '',
      name: name || null,
      image: image || null,
    })
    .select()
    .single()

  if (error) {
    // Due richieste insieme al primo accesso: la riga l'ha appena creata l'altra.
    const created = error.code === '23505' ? await findUserById(user.id) : null
    if (!created) console.error('ensureUserProfile insert error:', error)
    return created
  }

  return data as User
}
