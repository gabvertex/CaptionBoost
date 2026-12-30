/**
 * Accetta solo percorsi interni al sito: un link di login modificato non deve
 * poter mandare l'utente su un altro dominio.
 */
export function safeNextPath(path: string | null): string {
  if (!path) return '/'
  try {
    const url = new URL(path, 'http://internal')
    return path.startsWith('/') && url.origin === 'http://internal'
      ? url.pathname + url.search + url.hash
      : '/'
  } catch {
    return '/'
  }
}
