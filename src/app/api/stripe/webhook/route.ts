import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { findUserById, updateUser } from '@/lib/db'
import { EXTRA_SEAT_ITEM, PLANS } from '@/lib/plans'
import { getSupabase } from '@/lib/supabase'

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET

// Stati in cui l'abbonamento è finito e l'utente torna al piano free.
const ENDED: Stripe.Subscription.Status[] = ['canceled', 'unpaid', 'incomplete_expired']

/**
 * Allinea il piano dell'utente allo stato attuale dell'abbonamento. Lo rilegge
 * da Stripe perché gli eventi possono arrivare in ritardo o fuori ordine.
 */
async function syncSubscription(
  stripe: Stripe,
  subscriptionId: string,
  sessionMetadata: Stripe.Metadata | null = null
) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const { userId, planId } = { ...sessionMetadata, ...subscription.metadata }
  const user = userId ? await findUserById(userId) : null
  if (!user || !planId || !Object.hasOwn(PLANS, planId)) {
    console.error('Stripe: nessun utente o piano per', subscriptionId)
    return
  }

  if (ENDED.includes(subscription.status)) {
    // La fine di un vecchio abbonamento non deve togliere quello nuovo.
    if (user.subscriptionId && user.subscriptionId !== subscriptionId) return
    await updateUser(user.id, {
      subscriptionPlan: 'free',
      subscriptionStatus: 'canceled',
      subscriptionId: null,
    })
    return
  }

  await updateUser(user.id, {
    subscriptionPlan: planId,
    subscriptionStatus:
      subscription.status === 'trialing' ? 'active' : subscription.status,
    subscriptionId,
  })

  // Posti in più del piano Pro, anche se cambiati dalla dashboard di Stripe
  const seats = subscription.items.data.find((i) => i.metadata?.type === EXTRA_SEAT_ITEM)
  const { error } = await getSupabase()
    .from('workspaces')
    .update({ extraSeats: seats?.quantity || 0 })
    .eq('ownerId', user.id)
  if (error) throw new Error(error.message)
}

export async function POST(request: Request) {
  if (!stripe) {
    return NextResponse.json(
      { error: 'Stripe is not configured' },
      { status: 500 }
    )
  }

  const buf = await request.text()
  const sig = request.headers.get('stripe-signature')

  if (!sig || !endpointSecret) {
    return NextResponse.json(
      { error: 'Missing signature or webhook secret' },
      { status: 400 }
    )
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(buf, sig, endpointSecret)
  } catch (err) {
    console.error(
      `Webhook signature verification failed: ${(err as Error).message}`
    )
    return NextResponse.json(
      { error: 'Invalid signature' },
      { status: 400 }
    )
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        const id =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id
        if (id) await syncSubscription(stripe, id, session.metadata)
        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await syncSubscription(stripe, event.data.object.id)
        break
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook handler error:', error)
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    )
  }
}
