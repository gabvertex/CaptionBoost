import { after, NextResponse } from 'next/server';
import { findUserByEmail, createVerificationToken } from '@/lib/db';
import { sendLoginCodeEmail } from '@/lib/email';
import { addCorsHeaders } from '@/lib/cors';

export async function OPTIONS(request: Request) {
  return addCorsHeaders(new NextResponse(null, { status: 204 }), request)
}

// FormSubmit può impiegare più di un minuto: l'email parte dopo la risposta.
// shortcut: un invio fallito resta solo nei log, se capita spesso serve una coda.
export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const { email } = await request.json() as { email?: unknown };

    if (typeof email !== 'string' || !email.trim()) {
      return addCorsHeaders(
        NextResponse.json({ error: 'Inserisci la tua email' }, { status: 400 }),
        request
      );
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return addCorsHeaders(
        NextResponse.json({ message: 'If the email exists, a code has been sent' }, { status: 200 }),
        request
      );
    }

    const code = await createVerificationToken(user, 'login');
    // code null = codice già inviato da poco: è ancora valido
    if (code) {
      after(async () => {
        if (!(await sendLoginCodeEmail(user.email, code))) {
          console.error('Login code: invio email non riuscito');
        }
      });
    }

    return addCorsHeaders(
      NextResponse.json({ message: 'If the email exists, a code has been sent' }, { status: 200 }),
      request
    );
  } catch (error) {
    console.error('Request login code error:', error);
    return addCorsHeaders(
      NextResponse.json({ error: 'Servizio non disponibile. Riprova.' }, { status: 500 }),
      request
    );
  }
}
