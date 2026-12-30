import { NextResponse } from 'next/server'
import { sanitizeUser, updateUser } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'
import { createServerSupabase } from '@/lib/supabase-server'
import { checkTranslationLimit } from '@/lib/usage-limit'

function hasEmailLogin(
  authUser: { app_metadata?: { provider?: string; providers?: string[] } } | null
): boolean {
  const meta = authUser?.app_metadata
  return (meta?.providers || [meta?.provider]).includes('email')
}

export async function GET(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // La password è gestita da Supabase: c'è solo se tra i metodi di accesso
  // dell'utente figura l'email (può averne anche altri, come Google).
  let hasPassword = false
  try {
    const supabase = await createServerSupabase()
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()
    hasPassword = hasEmailLogin(authUser)
  } catch (error) {
    console.error('Account auth lookup error:', error)
  }

  const planInfo: {
    plan: string
    translatedVideosCount: number
    subscriptionStatus: string
    translationsUsed?: number
    translationsLimit?: number | 'unlimited'
    translationsRemaining?: number | null
  } = {
    // Chi fa parte di uno spazio Pro ne ha tutti i vantaggi
    plan: user.workspace?.active ? 'team' : user.subscriptionPlan || 'free',
    translatedVideosCount: user.translatedVideosCount || 0,
    subscriptionStatus: user.workspace?.active ? 'active' : user.subscriptionStatus || 'none',
  }

  // Quota traduzioni mensile calcolata lato server (il popup non deve più
  // fare affidamento su contatori locali manipolabili).
  try {
    const quota = await checkTranslationLimit(user)
    planInfo.translationsUsed = quota.used
    planInfo.translationsLimit = quota.limit
    planInfo.translationsRemaining = quota.remaining
  } catch (error) {
    console.error('Translation quota check error:', error)
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      image: user.image || null,
      hasPassword,
    },
    plan: planInfo,
    // Marchio da mostrare nel popup dell'estensione
    workspace: user.workspace?.active
      ? {
          name: user.workspace.name,
          brandColor: user.workspace.brandColor,
          brandLogo: user.workspace.brandLogo,
          role: user.workspace.role,
        }
      : null,
  })
}

export async function PATCH(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { name } = await request.json() as { name?: string }
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json(
        { error: 'Il nome deve avere almeno 2 caratteri.' },
        { status: 400 }
      )
    }

    const cleanName = name.trim().slice(0, 100)
    const updated = await updateUser(user.id, { name: cleanName })
    // Il menu del sito legge il nome dalla sessione Supabase
    const supabase = await createServerSupabase()
    await supabase.auth.updateUser({ data: { name: cleanName } })
    return NextResponse.json({ user: sanitizeUser(updated) })
  } catch (error) {
    console.error('Account profile update error:', error)
    return NextResponse.json(
      { error: 'Non è stato possibile salvare il profilo.' },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { currentPassword, newPassword } = await request.json() as {
      currentPassword?: string
      newPassword?: string
    }

    if (
      !newPassword ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      return NextResponse.json(
        { error: 'La nuova password deve avere almeno 8 caratteri.' },
        { status: 400 }
      )
    }

    if (!currentPassword || typeof currentPassword !== 'string') {
      return NextResponse.json(
        { error: 'Inserisci la password attuale.' },
        { status: 400 }
      )
    }

    const supabase = await createServerSupabase()
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser?.email || !hasEmailLogin(authUser)) {
      return NextResponse.json(
        { error: 'Il cambio password non è disponibile per questo account.' },
        { status: 400 }
      )
    }

    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: authUser.email,
      password: currentPassword,
    })
    if (verifyErr) {
      return NextResponse.json(
        { error: 'La password attuale non è corretta.' },
        { status: 400 }
      )
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: newPassword,
    })
    if (updateErr) throw updateErr

    return NextResponse.json({ message: 'Password aggiornata.' })
  } catch (error) {
    console.error('Account password update error:', error)
    return NextResponse.json(
      { error: 'Non è stato possibile aggiornare la password.' },
      { status: 500 }
    )
  }
}
