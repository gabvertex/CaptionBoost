import { NextResponse } from 'next/server'
import { saveInboundEmail } from '@/lib/db'
import { escapeHtml, getResend, sendEmail } from '@/lib/resend'

export const dynamic = 'force-dynamic'

/**
 * Webhook Inbound di Resend: riceve le email mandate a un indirizzo del dominio
 * (es. supporto@captionboost.it), le salva in `inbound_emails` e notifica
 * l'admin con un riepilogo (la risposta dell'admin può usare Reply-To per
 * rispondere al mittente originale).
 *
 * Configurazione in Resend: Webhooks > aggiungi `<app>/api/email/inbound` con
 * l'evento `email.received` e salva il signing secret in RESEND_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  const resend = getResend()
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET
  if (!resend || !webhookSecret) {
    return NextResponse.json({ error: 'Resend is not configured' }, { status: 500 })
  }

  let event
  try {
    event = resend.webhooks.verify({
      payload: await request.text(),
      headers: {
        id: request.headers.get('svix-id') || '',
        timestamp: request.headers.get('svix-timestamp') || '',
        signature: request.headers.get('svix-signature') || '',
      },
      webhookSecret,
    })
  } catch {
    console.warn('⚠️ Inbound email: firma non valida, richiesta scartata')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  if (event.type !== 'email.received') {
    return NextResponse.json({ received: true })
  }

  try {
    // Il webhook contiene solo i metadati: il testo va chiesto a parte.
    const { data: email, error } = await resend.emails.receiving.get(event.data.email_id)
    if (error || !email) throw new Error(error?.message || 'Email non trovata')

    const { from, subject } = email
    const textBody = email.text || ''
    const messageId = email.message_id
    const saved = await saveInboundEmail({
      from,
      to: email.to.join(', '),
      subject,
      textBody,
      htmlBody: email.html || '',
      messageId,
    })

    // Notifica l'admin con un riepilogo; rispondendo da questa email si risponde
    // direttamente al mittente originale (reply_to).
    const adminEmail = process.env.RESEND_ADMIN_EMAIL
    if (adminEmail && from) {
      await sendEmail({
        to: adminEmail,
        subject: `📬 Nuova email ricevuta: ${subject || '(nessun oggetto)'}`,
        replyTo: from,
        html: `
          <div style="font-family: -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h2 style="color: #0f172a;">Nuova email ricevuta</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
              <tr><td style="padding: 6px 0; font-weight: bold; color: #475569;">Da</td><td style="padding: 6px 0; color: #1e293b;">${escapeHtml(from)}</td></tr>
              <tr><td style="padding: 6px 0; font-weight: bold; color: #475569;">Oggetto</td><td style="padding: 6px 0; color: #1e293b;">${escapeHtml(subject || '—')}</td></tr>
              <tr><td style="padding: 6px 0; font-weight: bold; color: #475569;">Message-ID</td><td style="padding: 6px 0; color: #1e293b;">${escapeHtml(messageId || '—')}</td></tr>
            </table>
            <div style="padding: 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #1e293b; white-space: pre-wrap;">${escapeHtml((textBody || '—').slice(0, 5000))}</p>
            </div>
            <p style="margin-top: 16px; font-size: 12px; color: #94a3b8;">
              Rispondi a questa email per rispondere direttamente a ${escapeHtml(from)}. ID: ${saved.id}
            </p>
          </div>
        `,
      })
    }

    return NextResponse.json({ received: true, id: saved.id })
  } catch (error) {
    console.error('Inbound email processing error:', error)
    return NextResponse.json(
      { error: 'Failed to process inbound email' },
      { status: 500 }
    )
  }
}
