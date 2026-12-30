import { NextResponse } from 'next/server'
import { saveFeedback } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/get-user'
import { escapeHtml, sendEmail } from '@/lib/resend'

const FEEDBACK_TYPES = ['general', 'bug', 'feature', 'translation']

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request)
    const userEmail = user?.email || 'anonymous'
    const userName = user?.name || 'Anonymous'

    const body = await request.json() as Record<string, unknown>
    const type = FEEDBACK_TYPES.find((t) => t === body.type) || 'general'
    const stars = Number(body.rating)
    const rating = Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 5000) : ''

    if (message.length < 3) {
      return NextResponse.json(
        { error: 'Il messaggio deve avere almeno 3 caratteri' },
        { status: 400 }
      )
    }

    const result = await saveFeedback(user?.id || null, { type, message, rating })

    // Email di notifica (Resend). Destinatario fisso del proprietario:
    // i feedback arrivano SEMPRE qui, indipendentemente da RESEND_ADMIN_EMAIL
    // (usata invece per le notifiche delle email inbound).
    const FEEDBACK_DESTINATION = 'gabriele.forestieri0912@gmail.com'
    try {
      await sendEmail({
        to: FEEDBACK_DESTINATION,
        subject: `CaptionBoost Feedback: ${type}`,
        html: `
          <div style="font-family: -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h2 style="color: #0f172a;">Nuovo Feedback Ricevuto</h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 8px 0; font-weight: bold; color: #475569;">Tipo</td><td style="padding: 8px 0; color: #1e293b;">${type}</td></tr>
              <tr><td style="padding: 8px 0; font-weight: bold; color: #475569;">Utente</td><td style="padding: 8px 0; color: #1e293b;">${escapeHtml(`${userName} (${userEmail})`)}</td></tr>
              <tr><td style="padding: 8px 0; font-weight: bold; color: #475569;">Rating</td><td style="padding: 8px 0; color: #1e293b;">${rating ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : 'Non fornito'}</td></tr>
            </table>
            <div style="margin-top: 16px; padding: 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #1e293b; white-space: pre-wrap;">${escapeHtml(message)}</p>
            </div>
            <p style="margin-top: 16px; font-size: 12px; color: #94a3b8;">Feedback ID: ${result.id || 'N/A'}</p>
          </div>
        `,
      })
    } catch (emailError) {
      console.error('Feedback email send error:', emailError)
    }

    return NextResponse.json({ feedback: result }, { status: 201 })
  } catch (error) {
    console.error('Feedback save error:', error)
    return NextResponse.json(
      { error: 'Invio del feedback non riuscito. Riprova.' },
      { status: 500 }
    )
  }
}
