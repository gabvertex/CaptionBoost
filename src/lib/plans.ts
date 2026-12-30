import type { Plan, AnnualPrice } from './types'

export const PLANS: Record<string, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'Start translating with basic features.',
    price: '0',
    interval: 'month',
    cta: 'Get started',
    suggested: false,
    features: [
      '50 translations / month',
      '20 supported languages',
      'Basic subtitle presets',
      'SRT export',
      'Community support',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Starter',
    description:
      'Perfect for creators and translators who publish regularly.',
    price: '4.99',
    interval: 'month',
    cta: 'Choose Starter',
    suggested: false,
    features: [
      'Unlimited translations',
      'AI priority (up to 1.5x faster processing)',
      'All export formats (SRT, VTT, ASS, SBV, JSON)',
      'Cloud storage 180 days',
      'API access + webhooks',
      'Multi-device sync',
      '24/7 AI assistant + email support',
    ],
  },
  team: {
    id: 'team',
    name: 'Pro',
    description:
      'For agencies and companies with shared workspaces.',
    price: '9.99',
    interval: 'month',
    cta: 'Choose Pro',
    suggested: true,
    badge: 'Most popular',
    features: [
      'Everything included from Starter',
      '5 users included (add more at €4/month)',
      'Centralized workspace and permissions',
      'Audit logs and advanced reporting',
      'White-label branding',
      'SLA 99.9%',
      'Dedicated support via chat + email',
    ],
  },
}

/** Voce dell'abbonamento Stripe con i posti in più del piano Pro. */
export const EXTRA_SEAT_ITEM = 'extra_seat'
export const EXTRA_SEAT_PRICE = 4

/** Vero se l'utente paga di persona un piano attivo (quello indicato, o uno qualsiasi). */
export function hasOwnPlan(
  user: { subscriptionPlan: string; subscriptionStatus: string | null },
  plan?: string
): boolean {
  return (
    user.subscriptionStatus === 'active' &&
    !!user.subscriptionPlan &&
    (plan ? user.subscriptionPlan === plan : user.subscriptionPlan !== 'free')
  )
}

export const PLANS_ORDERED: Plan[] = [PLANS.pro, PLANS.team]

export function getPlanById(planId: string): Plan {
  return Object.hasOwn(PLANS, planId) ? PLANS[planId] : PLANS.free
}

/** Override italiano per i piani (base in inglese). */
const PLANS_IT: Record<string, Partial<Plan>> = {
  free: {
    description: 'Inizia a tradurre con le funzioni base.',
    interval: 'mese',
    cta: 'Inizia gratis',
    features: [
      '50 traduzioni / mese',
      '20 lingue supportate',
      'Preset sottotitoli base',
      'Esportazione SRT',
      'Supporto community',
    ],
  },
  pro: {
    description: 'Perfetto per creator e traduttori che pubblicano regolarmente.',
    interval: 'mese',
    cta: 'Scegli Starter',
    features: [
      'Traduzioni illimitate',
      'Priorità AI (elaborazione fino a 1,5x più veloce)',
      'Tutti i formati di export (SRT, VTT, ASS, SBV, JSON)',
      'Archiviazione cloud 180 giorni',
      'Accesso API + webhook',
      'Sincronizzazione multi-dispositivo',
      'Assistente AI 24/7 + supporto via email',
    ],
  },
  team: {
    description: 'Per agenzie e aziende con spazi di lavoro condivisi.',
    interval: 'mese',
    cta: 'Scegli Pro',
    badge: 'Più popolare',
    features: [
      'Tutto incluso dallo Starter',
      '5 utenti inclusi (aggiuntivi a 4 € al mese)',
      'Workspace centralizzato e permessi',
      'Log di audit e report avanzati',
      'Branding white-label',
      'SLA 99,9%',
      'Supporto dedicato via chat + email',
    ],
  },
}

/** Ritorna il piano localizzato: 'it' per l'Italia, inglese per tutti gli altri paesi. */
export function getLocalizedPlan(planId: string, lang: string): Plan {
  const base = getPlanById(planId)
  if (lang !== 'it') return base
  return { ...base, ...PLANS_IT[planId] }
}

export function getLocalizedPlans(lang: string): Plan[] {
  return PLANS_ORDERED.map((p) => getLocalizedPlan(p.id, lang))
}

export function calculateAnnualPrice(
  monthlyPrice: number
): AnnualPrice {
  const annual = monthlyPrice * 12
  const discount = annual * 0.2
  return {
    monthly: monthlyPrice,
    annual: annual - discount,
    monthlyEquivalent: (annual - discount) / 12,
    savings: discount,
    savingsPercent: 20,
  }
}

export const PRICING_CONFIG = {
  stripe: {
    currency: 'EUR',
    currencySymbol: '€',
    freePlanId: 'free',
  },
  limits: {
    free: {
      translationsPerMonth: 50,
      maxCharactersPerTranslation: 5000,
      exportFormats: ['SRT'],
      cloudStorageDays: 30,
      concurrentVideos: 1,
    },
    pro: {
      translationsPerMonth: 'unlimited' as const,
      maxCharactersPerTranslation: 'unlimited' as const,
      exportFormats: ['SRT', 'VTT', 'ASS', 'SBV', 'JSON'],
      cloudStorageDays: 180,
      concurrentVideos: 'unlimited' as const,
    },
    team: {
      translationsPerMonth: 'unlimited' as const,
      maxCharactersPerTranslation: 'unlimited' as const,
      exportFormats: ['SRT', 'VTT', 'ASS', 'SBV', 'JSON'],
      cloudStorageDays: 365,
      concurrentVideos: 'unlimited' as const,
    },
  },
}
