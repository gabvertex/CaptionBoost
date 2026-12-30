import { authErrorMessage } from '@/lib/auth-errors'
import { createBrowserSupabase } from '@/lib/supabase-browser'

/** Avvia l'accesso con Google. Ritorna un messaggio solo se non riesce. */
export async function signInWithGoogle(next = '/'): Promise<string | null> {
  // La destinazione viaggia in un cookie: come parametro dell'URL di ritorno
  // Supabase la rifiuterebbe se non è tra gli indirizzi autorizzati.
  document.cookie = `auth_next=${encodeURIComponent(next)}; path=/auth; max-age=600; samesite=lax`
  const { error } = await createBrowserSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  })
  return error ? authErrorMessage(error) : null
}
