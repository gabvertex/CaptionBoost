import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { addCorsHeaders } from '@/lib/cors'

const rateLimit = new Map<string, { count: number; resetAt: number }>()
const RATE_LIMIT_WINDOW = 60 * 1000
// Generoso: l'estensione fa chiamate in raffica (verify/refresh/account) e su
// localhost tutte le richieste condividono lo stesso IP. Resta una protezione
// base contro i flood, senza bloccare l'uso legittimo.
const RATE_LIMIT_MAX = 120

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    const isPreflight = request.method === 'OPTIONS'

    if (isPreflight) {
      return addCorsHeaders(new NextResponse(null, { status: 204 }), request)
    }

    const ip = (
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0] ||
      '127.0.0.1'
    ).trim()

    const now = Date.now()
    // Senza pulizia la mappa crescerebbe per sempre
    if (rateLimit.size > 5000) {
      for (const [key, value] of rateLimit) {
        if (now > value.resetAt) rateLimit.delete(key)
      }
    }
    const entry = rateLimit.get(ip)

    if (!entry || now > entry.resetAt) {
      rateLimit.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW })
    } else {
      entry.count++
      if (entry.count > RATE_LIMIT_MAX) {
        return addCorsHeaders(
          NextResponse.json({ error: 'Troppe richieste. Riprova tra un minuto.' }, { status: 429 }),
          request
        )
      }
    }
  }

  return addCorsHeaders(NextResponse.next(), request)
}

export const config = {
  matcher: '/api/:path*',
}
