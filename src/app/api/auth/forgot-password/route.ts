import { after, NextResponse } from 'next/server';
import { findUserByEmail, createVerificationToken } from '@/lib/db';
import { sendPasswordResetEmail } from '@/lib/email';

// FormSubmit può impiegare più di un minuto: l'email parte dopo la risposta.
// shortcut: un invio fallito resta solo nei log, se capita spesso serve una coda.
export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const { email } = await request.json() as { email?: unknown };

    if (typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'Inserisci la tua email.' }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (user) {
      const code = await createVerificationToken(user, 'password-reset');
      if (code) {
        after(async () => {
          if (!(await sendPasswordResetEmail(user.email, code))) {
            console.error('Forgot password: invio email non riuscito');
          }
        });
      }
    }

    // Risposta sempre uguale: non deve rivelare se l'email è registrata.
    return NextResponse.json({
      message: "Se l'email è registrata, riceverai un codice di reset.",
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: 'Servizio non disponibile. Riprova tra poco.' },
      { status: 500 }
    );
  }
}
