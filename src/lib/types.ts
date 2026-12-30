export interface User {
  id: string
  email: string
  name: string | null
  image: string | null
  password?: string | null
  createdAt: string
  lastLoginAt: string | null
  subscriptionPlan: string
  translatedVideosCount?: number
  translationsMonth?: string
  subscriptionStatus: string | null
  subscriptionId: string | null
  verificationTokens: VerificationToken[] | null
  apiKeyHash?: string | null
  webhookUrl?: string | null
  webhookSecret?: string | null
}

export interface VerificationToken {
  type: string
  code: string
  expiresAt: string
  attempts?: number
}

export interface UserWithoutPassword {
  id: string
  email: string
  name: string | null
  image: string | null
  createdAt: string
  lastLoginAt: string | null
  subscriptionPlan: string
  subscriptionStatus: string | null
  subscriptionId: string | null
}

export interface Subtitle {
  id: string
  userId: string
  videoId: string
  videoTitle: string
  videoUrl: string
  language: string
  lines: SubtitleLine[]
  thumbnail: string
  createdAt: string
  updatedAt: string
}

export interface SubtitleLine {
  id?: string
  start: number
  end: number
  text: string
}

export interface Feedback {
  id: string
  userId: string
  type: string
  message: string
  rating: number | null
  createdAt: string
}

export interface Plan {
  id: string
  name: string
  description: string
  price: string
  interval: string
  cta: string
  suggested: boolean
  badge?: string
  features: string[]
}

export interface AnnualPrice {
  monthly: number
  annual: number
  monthlyEquivalent: number
  savings: number
  savingsPercent: number
}
