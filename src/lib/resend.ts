import nodemailer from 'nodemailer'
import { Resend } from 'resend'

let resendClient: Resend | null = null

/** Client Resend singleton. Ritorna null se RESEND_API_KEY non è configurata. */
export function getResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return null
  if (!resendClient) resendClient = new Resend(apiKey)
  return resendClient
}

/** Mittente predefinito: usa RESEND_EMAIL_FROM se configurato (dominio verificato). */
export function getEmailFrom(): string {
  return (
    process.env.RESEND_EMAIL_FROM ||
    '"CaptionBoost" <noreply@captionboost.it>'
  )
}

export interface SendEmailParams {
  to: string | string[]
  subject: string
  html: string
  replyTo?: string
  from?: string
}

/** Invio dal Gmail del proprietario con una password per le app (circa 500 email al giorno). */
async function sendWithGmail(params: SendEmailParams, user: string, pass: string) {
  try {
    const { messageId } = await nodemailer
      .createTransport({
        service: 'gmail',
        // Google mostra la password a gruppi di quattro lettere
        auth: { user, pass: pass.replace(/\s/g, '') },
        connectionTimeout: 15_000,
        socketTimeout: 30_000,
      })
      .sendMail({
        from: { name: 'CaptionBoost', address: user },
        to: params.to,
        subject: params.subject,
        html: params.html,
        replyTo: params.replyTo,
      })
    return { sent: true, id: messageId }
  } catch (error) {
    console.error('❌ Gmail send error:', (error as Error).message)
    return { sent: false }
  }
}

/**
 * Invia un'email con Gmail se configurato, altrimenti con Resend.
 * Senza nessuno dei due (es. sviluppo) logga il contenuto e ritorna
 * { sent: false, dev: true } così i flussi restano testabili in locale.
 */
export async function sendEmail(
  params: SendEmailParams
): Promise<{ sent: boolean; id?: string; dev?: boolean }> {
  const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env
  if (GMAIL_USER && GMAIL_APP_PASSWORD) return sendWithGmail(params, GMAIL_USER, GMAIL_APP_PASSWORD)

  const resend = getResend()
  if (!resend) {
    console.log(
      `\n📧 [EMAIL NON CONFIGURATE — aggiungi GMAIL_USER e GMAIL_APP_PASSWORD]\n   A: ${params.to}\n   Oggetto: ${params.subject}\n   Reply-To: ${params.replyTo || '—'}\n`
    )
    return { sent: false, dev: true }
  }

  try {
    const { data, error } = await resend.emails.send({
      from: params.from || getEmailFrom(),
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    })

    if (error) {
      console.error('❌ Resend send error:', error.message)
      return { sent: false }
    }

    return { sent: true, id: data?.id }
  } catch (error) {
    console.error('❌ Resend send error:', (error as Error).message)
    return { sent: false }
  }
}

/** Rende innocuo un testo scritto da altri prima di metterlo in un'email HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
