import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerSupabase } from '@/lib/supabase-server'
import { ensureUserProfile } from '@/lib/auth'
import { safeNextPath } from '@/lib/safe-next-path'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNextPath((await cookies()).get('auth_next')?.value ?? null)

  if (code) {
    try {
      const supabase = await createServerSupabase()
      // Il flusso OAuth di supabase-js (>= 2.8x) salva il code verifier PKCE in
      // una chiave per-flow e la riferisce nell'URL di redirect con `sb_flow_id`.
      // Senza passarla, exchangeCodeForSession cerca la chiave legacy (mai
      // scritta) e fallisce con AuthPKCECodeVerifierMissingError.
      const flowId = searchParams.get('sb_flow_id')
      const { error } = await supabase.auth.exchangeCodeForSession(
        code,
        flowId ? { flowId } : undefined
      )

      if (!error) {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          await ensureUserProfile(user)
        }
        return NextResponse.redirect(`${origin}${next}`)
      }

      console.error('OAuth code exchange error:', error)
    } catch (error) {
      console.error('OAuth callback error:', error)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth`)
}
