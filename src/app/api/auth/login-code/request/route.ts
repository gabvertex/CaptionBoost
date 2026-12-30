import { NextResponse } from 'next/server';
import { findUserByEmail, createVerificationToken } from '@/lib/db';
import { sendLoginCodeEmail } from '@/lib/email';
import { addCorsHeaders } from '@/lib/cors';

export async function OPTIONS(request: Request) {
  return addCorsHeaders(new NextResponse(null, { status: 204 }), request)
}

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
    // code null = codice già inviato meno di un minuto fa: è ancora valido
    const sent = !code || (await sendLoginCodeEmail(user.email, code));

    if (!sent) {
      return addCorsHeaders(
        NextResponse.json({ error: 'Invio del codice non riuscito. Riprova.' }, { status: 500 }),
        request
      );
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
