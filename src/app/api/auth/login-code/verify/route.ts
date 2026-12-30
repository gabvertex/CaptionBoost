import { NextResponse } from 'next/server';
import { findUserByEmail, verifyVerificationToken, updateUser, generateToken, sanitizeUser } from '@/lib/db';
import { addCorsHeaders } from '@/lib/cors';

export async function OPTIONS(request: Request) {
  return addCorsHeaders(new NextResponse(null, { status: 204 }), request)
}

export async function POST(request: Request) {
  try {
    const { email, code } = await request.json() as { email?: unknown; code?: unknown };

    if (typeof email !== 'string' || typeof code !== 'string' || !email || !code) {
      return addCorsHeaders(
        NextResponse.json({ error: 'Email e codice sono obbligatori' }, { status: 400 }),
        request
      );
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return addCorsHeaders(
        NextResponse.json({ error: 'Codice non valido o scaduto' }, { status: 401 }),
        request
      );
    }

    const isValid = await verifyVerificationToken(user, code, 'login');
    if (!isValid) {
      return addCorsHeaders(
        NextResponse.json({ error: 'Codice non valido o scaduto' }, { status: 401 }),
        request
      );
    }

    const updated = await updateUser(user.id, { lastLoginAt: new Date().toISOString() });

    const token = await generateToken(user);

    return addCorsHeaders(
      NextResponse.json({ message: 'Login successful', user: sanitizeUser(updated), token }, { status: 200 }),
      request
    );
  } catch (error) {
    console.error('Verify login code error:', error);
    return addCorsHeaders(
      NextResponse.json({ error: 'Servizio non disponibile. Riprova.' }, { status: 500 }),
      request
    );
  }
}
