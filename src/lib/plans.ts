import type { Plan, AnnualPrice } from './types'

export const PLANS: Record<string, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'Inizia a tradurre con le funzioni di base.',
    price: '0',
    interval: 'mese',
    cta: 'Inizia',
    suggested: false,
    features: [
      '50 traduzioni al mese',
      '20 lingue supportate',
      'Stili di base per i sottotitoli',
      'Esportazione SRT',
      'Supporto della community',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Starter',
    description:
      'Perfetto per creator e traduttori che pubblicano regolarmente.',
    price: '9.99',
    interval: 'mese',
    cta: 'Scegli Starter',
    suggested: false,
    features: [
      'Traduzioni illimitate',
      'Priorità AI (elaborazione 2 volte più veloce)',
      'Tutti i formati di esportazione (SRT, VTT, ASS, SBV)',
      'Archivio cloud per 180 giorni',
      'Accesso API e webhook',
      'Sincronizzazione su più dispositivi',
      'Supporto prioritario 24/7',
    ],
  },
  team: {
    id: 'team',
    name: 'Pro',
    description:
      'Per agenzie e aziende con spazi di lavoro condivisi.',
    price: '24.99',
    interval: 'mese',
    cta: 'Scegli Pro',
    suggested: true,
    badge: 'Più popolare',
    features: [
      'Tutto quello che offre Starter',
      '5 utenti inclusi (altri a 4 € al mese)',
      'Spazio di lavoro e permessi centralizzati',
      'Registro attività e report avanzati',
      'Personalizzazione con il tuo marchio',
      'SLA 99.9%',
      'Supporto dedicato via chat ed email',
    ],
  },
}

export const PLANS_ORDERED: Plan[] = [PLANS.pro, PLANS.team]

export function getPlanById(planId: string): Plan {
  return Object.hasOwn(PLANS, planId) ? PLANS[planId] : PLANS.free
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
      exportFormats: ['SRT', 'VTT'],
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
      exportFormats: ['SRT', 'VTT', 'ASS', 'SBV', 'JSON', 'CSV'],
      cloudStorageDays: 365,
      concurrentVideos: 'unlimited' as const,
    },
  },
}
