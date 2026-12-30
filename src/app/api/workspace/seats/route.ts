import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getAuthenticatedUser } from '@/lib/get-user'
import { EXTRA_SEAT_ITEM, EXTRA_SEAT_PRICE, calculateAnnualPrice, PRICING_CONFIG } from '@/lib/plans'
import { getSupabase } from '@/lib/supabase'
import { fail, listMembers, logAudit, workspaceRoute } from '@/lib/workspace'
import { INCLUDED_SEATS, MAX_EXTRA_SEATS } from '@/lib/workspace-rules'

const PRODUCT_ID = 'captionboost_extra_seat'

async function ensureProduct(stripe: Stripe) {
  try {
    await stripe.products.create({ id: PRODUCT_ID, name: 'CaptionBoost Pro - extra user' })
  } catch (error) {
    if ((error as { code?: string }).code !== 'resource_already_exists') throw error
  }
}

/** Cambia i posti a pagamento sull'abbonamento del proprietario. */
export async function POST(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'owner', async (user, workspace) => {
    const extraSeats = (await request.json().catch(() => null))?.extraSeats
    if (!Number.isInteger(extraSeats) || extraSeats < 0 || extraSeats > MAX_EXTRA_SEATS) {
      return fail('Numero di posti non valido.', 400)
    }
    const used = (await listMembers(workspace.id)).length
    if (used > INCLUDED_SEATS + extraSeats) {
      return fail('Togli prima le persone in più, poi riduci i posti.', 409)
    }
    if (!process.env.STRIPE_SECRET_KEY || !user.subscriptionId) {
      return fail('Pagamento non disponibile. Riprova.', 503)
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    const subscription = await stripe.subscriptions.retrieve(user.subscriptionId)
    const item = subscription.items.data.find((i) => i.metadata?.type === EXTRA_SEAT_ITEM)
    const interval = subscription.items.data[0].price.recurring?.interval || 'month'
    const price = interval === 'year' ? calculateAnnualPrice(EXTRA_SEAT_PRICE).annual : EXTRA_SEAT_PRICE

    if (item) {
      await stripe.subscriptions.update(subscription.id, {
        items: [extraSeats > 0 ? { id: item.id, quantity: extraSeats } : { id: item.id, deleted: true }],
      })
    } else if (extraSeats > 0) {
      await ensureProduct(stripe)
      await stripe.subscriptions.update(subscription.id, {
        items: [
          {
            quantity: extraSeats,
            metadata: { type: EXTRA_SEAT_ITEM },
            price_data: {
              currency: PRICING_CONFIG.stripe.currency.toLowerCase(),
              product: PRODUCT_ID,
              unit_amount: Math.round(price * 100),
              recurring: { interval },
            },
          },
        ],
      })
    }

    // Il webhook di Stripe scrive lo stesso valore: qui serve per vederlo subito
    const { error } = await getSupabase().from('workspaces').update({ extraSeats }).eq('id', workspace.id)
    if (error) throw new Error(error.message)
    await logAudit(workspace.id, user.email, 'seats.changed', { from: workspace.extraSeats, to: extraSeats })
    return NextResponse.json({ success: true })
  })
}
