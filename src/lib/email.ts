import { sendCodeViaFormSubmit } from './formsubmit'
import { sendEmail } from './resend'

/** Permette di provare l'accesso in locale senza inviare email. Mai in produzione. */
function logCodeInDev(email: string, code: string) {
  if (process.env.NODE_ENV === 'development' && !process.env.RESEND_API_KEY && !process.env.FORMSUBMIT_EMAIL) {
    console.log('\n📧 Codice per', email, '→', code, '\n')
  }
}

export async function sendLoginCodeEmail(
  email: string,
  code: string
): Promise<boolean> {
  logCodeInDev(email, code)

  if (process.env.FORMSUBMIT_EMAIL) {
    return sendCodeViaFormSubmit(
      email,
      'Il tuo codice di accesso - CaptionBoost',
      'Usa il codice per accedere a CaptionBoost. Scade tra 10 minuti. Se non lo hai richiesto, ignora questa email.',
      code
    )
  }

  const result = await sendEmail({
    to: email,
    subject: 'Il tuo codice di accesso - CaptionBoost',
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <h1 style="font-size: 24px; color: #0f172a; margin: 0;">CaptionBoost</h1>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px;">
          <h2 style="font-size: 20px; color: #0f172a; margin: 0 0 8px;">Codice di accesso</h2>
          <p style="color: #64748b; margin: 0 0 24px; line-height: 1.5;">
            Usa il codice qui sotto per accedere a CaptionBoost. Il codice scade tra 10 minuti.
          </p>
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background: #EDF4FF; border: 2px dashed #4C94FF; border-radius: 12px; padding: 16px 32px; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #4C94FF;">
              ${code}
            </div>
          </div>
          <p style="color: #94a3b8; font-size: 13px; margin: 0; text-align: center;">
            Se non hai richiesto questo codice, puoi ignorare questa email.
          </p>
        </div>
      </div>
    `,
  })

  // In dev (senza chiave) il codice è già stato stampato nel terminale
  return result.sent || (process.env.NODE_ENV === 'development' && Boolean(result.dev))
}

export async function sendPasswordResetEmail(
  email: string,
  code: string
): Promise<boolean> {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const resetUrl = `${appUrl}/reset-password?email=${encodeURIComponent(email)}`

  logCodeInDev(email, code)

  if (process.env.FORMSUBMIT_EMAIL) {
    return sendCodeViaFormSubmit(
      email,
      'Reimposta la password - CaptionBoost',
      `Inserisci il codice in ${resetUrl} per scegliere una nuova password. Scade tra 10 minuti. Se non lo hai richiesto, ignora questa email.`,
      code
    )
  }

  const result = await sendEmail({
    to: email,
    subject: 'Reimposta la password - CaptionBoost',
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <h1 style="font-size: 24px; color: #0f172a; margin: 0;">CaptionBoost</h1>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px;">
          <h2 style="font-size: 20px; color: #0f172a; margin: 0 0 8px;">Reimposta la password</h2>
          <p style="color: #64748b; margin: 0 0 24px; line-height: 1.5;">
            Usa il codice qui sotto per scegliere una nuova password. Il codice scade tra 10 minuti.
          </p>
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background: #EDF4FF; border: 2px dashed #4C94FF; border-radius: 12px; padding: 16px 32px; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #4C94FF;">
              ${code}
            </div>
          </div>
          <p style="color: #64748b; margin: 0 0 24px; line-height: 1.5;">
            Inseriscilo nella pagina che si apre da questo pulsante:
          </p>
          <div style="text-align: center; margin-bottom: 24px;">
            <a href="${resetUrl}" style="display: inline-block; background: #4C94FF; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 600; font-size: 16px;">
              Reimposta password
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 13px; margin: 0; text-align: center;">
            Se non hai richiesto tu il reset, puoi ignorare questa email.
          </p>
        </div>
      </div>
    `,
  })

  return result.sent || (process.env.NODE_ENV === 'development' && Boolean(result.dev))
}
