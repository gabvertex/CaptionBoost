/** Traduce gli errori di Supabase Auth in un messaggio utile all'utente. */
export function authErrorMessage(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Email o password non corretti.'
    case 'email_not_confirmed':
      return "Conferma prima l'account dal link che ti abbiamo inviato via email."
    case 'user_already_exists':
    case 'email_exists':
      return 'Esiste già un account con questa email.'
    case 'weak_password':
      return 'La password è troppo semplice: scegline una più lunga.'
    case 'email_address_invalid':
      return "L'indirizzo email non è valido."
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Troppi tentativi. Riprova tra qualche minuto.'
    default:
      return 'Il servizio di accesso non risponde. Riprova tra poco.'
  }
}
