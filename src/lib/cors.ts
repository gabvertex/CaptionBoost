import { NextResponse } from 'next/server'

const ALLOWED_ORIGINS = [
  'chrome-extension://',
  'moz-extension://',
  'edge-extension://',
]

/** Solo le estensioni del browser possono chiamare le API da un'altra origine. */
export function addCorsHeaders(response: NextResponse, request: Request) {
  const origin = request.headers.get('origin') || ''
  const isExt = ALLOWED_ORIGINS.some((p) => origin.startsWith(p))
  if (isExt) {
    response.headers.set('Access-Control-Allow-Origin', origin)
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-Api-Key, X-AI-Provider, X-AI-Model')
  }
  return response
}
