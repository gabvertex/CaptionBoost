/** Chiave di traduzione del messaggio per un errore di Supabase Auth. */
export function authErrorKey(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'invalidCredentials'
    case 'email_not_confirmed':
      return 'emailNotConfirmed'
    case 'user_already_exists':
    case 'email_exists':
      return 'emailExists'
    case 'weak_password':
      return 'weakPassword'
    case 'email_address_invalid':
      return 'emailInvalid'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'tooManyAttempts'
    default:
      return 'authUnavailable'
  }
}
