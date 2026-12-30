import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getPlanById, calculateAnnualPrice, PRICING_CONFIG } from '@/lib/plans'
import { getAuthenticatedUser } from '@/lib/get-user'

export async function POST(request: Request) {
  const { user } = await getAuthenticatedUser(request)
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Una seconda checkout creerebbe un secondo abbonamento, pagato in parallelo.
  if (user.subscriptionId) {
    return NextResponse.json(
      { error: 'Hai già un abbonamento attivo. Per cambiare piano scrivi a gabriele.forestieri0912@gmail.com.' },
      { status: 409 }
    )
  }

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    return NextResponse.json(
      { error: 'Stripe is not configured on server' },
      { status: 500 }
    )
  }

  try {
    const { planId, isAnnual } = await request.json() as {
      planId?: string
      isAnnual?: boolean
    }
    const plan = getPlanById(String(planId))
    if (plan.id === 'free') {
      return NextResponse.json({ error: 'Piano non valido' }, { status: 400 })
    }

    // Il prezzo si calcola qui: quello inviato dal browser si può manomettere.
    const monthly = parseFloat(plan.price)
    const amount = isAnnual ? calculateAnnualPrice(monthly).annual : monthly
    const metadata = { app: 'captionboost', planId: plan.id, userId: user.id }
    const { origin } = new URL(request.url)

    const stripe = new Stripe(secretKey)
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: user.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: PRICING_CONFIG.stripe.currency.toLowerCase(),
            unit_amount: Math.round(amount * 100),
            recurring: { interval: isAnnual ? 'year' : 'month' },
            product_data: {
              name: `CaptionBoost ${plan.name}`,
              description: plan.description,
            },
          },
        },
      ],
      // Dopo il pagamento si torna alla landing page (con conferma in evidenza),
      // non più alla pagina dei piani: chi ha appena pagato non ha bisogno di
      // rivedere il pricing.
      success_url: `${origin}/?checkout=success`,
      cancel_url: `${origin}/pricing?checkout=cancel`,
      metadata,
      // Serve al webhook: rinnovi e disdette arrivano solo con l'abbonamento.
      subscription_data: { metadata },
      allow_promotion_codes: true,
    })

    return NextResponse.json({ url: checkoutSession.url })
  } catch (error) {
    console.error('Stripe checkout creation error:', error)
    return NextResponse.json(
      { error: 'Non è stato possibile avviare il pagamento. Riprova.' },
      { status: 500 }
    )
  }
}
