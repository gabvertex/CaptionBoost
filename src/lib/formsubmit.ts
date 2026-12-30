// Il modulo è attivato per questo indirizzo: FormSubmit chiede una nuova
// conferma se la richiesta sembra arrivare da un altro sito.
const SITE_URL = 'https://captionboost.vercel.app'

/**
 * Invia un codice con FormSubmit, che recapita solo al proprietario del modulo
 * (FORMSUBMIT_EMAIL): l'utente riceve una copia con `_cc`.
 */
export async function sendCodeViaFormSubmit(
  to: string,
  subject: string,
  message: string,
  code: string
): Promise<boolean> {
  // `_cc` accetta un elenco: il codice deve arrivare a un solo indirizzo
  if (!/^[^\s,;]+@[^\s,;]+$/.test(to)) return false

  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(process.env.FORMSUBMIT_EMAIL || '')}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: SITE_URL,
          Referer: `${SITE_URL}/`,
        },
        body: JSON.stringify({
          _cc: to,
          _subject: subject,
          _template: 'table',
          Codice: code,
          Messaggio: message,
        }),
        // FormSubmit può impiegare più di mezzo minuto a rispondere
        signal: AbortSignal.timeout(60_000),
      }
    )
    const result = (await response.json()) as { success?: string | boolean; message?: string }
    if (String(result.success) === 'true') return true
    console.error('FormSubmit:', response.status, result.message)
  } catch (error) {
    console.error('FormSubmit:', (error as Error).message)
  }
  return false
}
