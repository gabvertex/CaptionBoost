import { NextResponse } from 'next/server';
import { findUserByEmail, verifyVerificationToken } from '@/lib/db';
import { getSupabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const { email, code, password } = await request.json() as Record<string, unknown>;

    if (
      typeof email !== 'string' || !email ||
      typeof code !== 'string' || !code ||
      typeof password !== 'string'
    ) {
      return NextResponse.json(
        { error: 'Email, codice e nuova password sono obbligatori.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'La password deve avere almeno 8 caratteri.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user || !(await verifyVerificationToken(user, code, 'password-reset'))) {
      return NextResponse.json(
        { error: 'Codice non valido o scaduto.' },
        { status: 400 }
      );
    }

    // Il login del sito usa Supabase Auth: la password va cambiata lì.
    // Richiede SUPABASE_SERVICE_ROLE_KEY.
    const { error } = await getSupabase().auth.admin.updateUserById(user.id, { password });
    if (error) throw error;

    return NextResponse.json({ message: 'Password aggiornata. Ora puoi accedere.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { error: 'Non è stato possibile aggiornare la password. Riprova.' },
      { status: 500 }
    );
  }
}
