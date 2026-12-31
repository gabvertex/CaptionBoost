'use client'

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

interface LanguageContextType {
  language: string
  changeLanguage: (lang: string) => void
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextType | null>(null)

export const useLanguage = () => {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return context
}

/**
 * Rileva la lingua in base al paese di accesso: 'it' con browser italiano o
 * fuso orario italiano, altrimenti 'en'.
 */
function detectCountryLanguage(): 'it' | 'en' {
  if (navigator.language?.toLowerCase().startsWith('it')) return 'it'
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  return ['Europe/Rome', 'Europe/Vatican', 'Europe/San_Marino'].includes(timeZone) ? 'it' : 'en'
}

// La scelta manuale ha la precedenza sulla lingua rilevata
function readLanguage(): 'it' | 'en' {
  try {
    const stored = localStorage.getItem('language')
    if (stored === 'it' || stored === 'en') return stored
  } catch {
    // archivio del browser bloccato: vale la lingua rilevata
  }
  return detectCountryLanguage()
}

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const LanguageProvider = ({
  children,
  fixed,
}: {
  children: ReactNode
  /** Lingua imposta dalla pagina (es. /it), qualunque sia quella del visitatore. */
  fixed?: 'it' | 'en'
}) => {
  // Il server non conosce la lingua del visitatore: parte da 'en' e il browser
  // si allinea dopo l'idratazione, senza differenze nell'HTML.
  const detected = useSyncExternalStore(subscribe, readLanguage, () => 'en')
  const language = fixed ?? detected

  // Sincronizza <html lang> per SEO/accessibilità
  useEffect(() => {
    try {
      document.documentElement.lang = language
    } catch {}
  }, [language])

  const changeLanguage = (lang: string) => {
    try {
      localStorage.setItem('language', lang === 'it' ? 'it' : 'en')
    } catch {
      // archivio del browser bloccato: la scelta non si può salvare
    }
    listeners.forEach((listener) => listener())
  }

  const translations: Record<string, Record<string, string>> = {
    en: {
      // Navigation
      features: 'Features',
      featuresBadge: 'Features',
      pricing: 'Pricing',
      docs: 'Docs',
      support: 'Support',
      login: 'Log in',
      signup: 'Sign Up',
      settings: 'Settings',
      account: 'Account',
      logout: 'Logout',
      howItWorks: 'How it works',
      howItWorksBadge: 'How it works',
      mySubtitles: 'My Subtitles',

      // Hero section
      heroBadge: 'AI-powered subtitle translation',
      heroTitle:
        'YouTube subtitles inaccurate and unprofessional? Perfect AI translations with CaptionBoost, in real time.',
      heroH1a: 'YouTube auto-subtitles are',
      heroH1b: 'inaccurate',
      heroH1c: 'CaptionBoost',
      heroH1d: 'perfects them',
      heroSub2: 'Generate accurate AI subtitles for any video.',
      heroSubtitle:
        'Translate and generate professional-quality subtitles with low latency and direct player integration. Expand the reach of your videos and improve accessibility.',
      getStarted: 'Get started — Free',
      watchDemo: 'Watch demo',
      addToChrome: 'Add to Chrome',
      checkoutSuccess: 'Payment received. Your plan will be active in a few moments.',

      // Features
      smartSubtitles: 'Smart Subtitles',
      smartSubtitlesDesc:
        'Natural, contextual translation powered by advanced AI in real time.',
      oneMinuteSetup: 'One-minute setup',
      oneMinuteSetupDesc:
        'Install the extension and enable it on YouTube videos immediately.',
      globalLanguages: 'Global Languages',
      globalLanguagesDesc:
        'Multi-language support for creators, students and international teams.',
      customizableLook: 'Customizable Look',
      customizableLookDesc:
        'Full control over subtitle style, position and readability.',
      privacyFirst: 'Privacy-first',
      privacyFirstDesc:
        'Designed workflows to minimize tracking and user friction.',
      reliableAutomation: 'Reliable Automation',
      reliableAutomationDesc:
        'Robust pipeline for consistent syncing and rendering.',
      whyChoose: 'Why choose CaptionBoost',
      whyChooseDesc:
        'A complete set of tools for large-scale video localization.',

      // How it works
      howItWorksTitle: 'Get started in 3 simple steps',
      howItWorksDesc:
        'CaptionBoost integrates with YouTube, processes audio with AI and generates accurate subtitles in real time.',
      step1Title: 'Install',
      step1Desc: 'Add CaptionBoost from the Chrome Web Store in one click.',
      step2Title: 'Play & translate',
      step2Desc: 'Open any YouTube video: AI translates subtitles in real time.',
      step3Title: 'Choose & manage',
      step3Desc: 'Select the target language, save subtitles and manage them from your account.',

      // Lead capture
      leadBadge: 'Free trial',
      leadTitle: 'Try CaptionBoost — 14 days free',
      leadDesc: 'No credit card required. Start now with a free account and discover the power of AI applied to subtitles.',
      leadCta: 'Create free account',
      viewPlans: 'View plans',

      // Demo section
      realtimeProcessing: 'Realtime processing',
      realtimeProcessingDesc:
        'Low latency on live streams and recorded content.',
      subtitleControls: 'Subtitle controls',
      subtitleControlsDesc:
        'Preset styling and advanced options inside the extension.',

      // CTA section
      readyToStart: 'Ready to get started?',
      readyToStartDesc:
        'Install the extension, choose your plan, and translate your content in minutes. Join thousands of creators.',
      downloadExtension: 'Download extension',

      // Demo preview
      demoBadge: 'Interactive demo',
      demoLivePreview: 'Live Preview',
      demoTitle: 'See it in action',
      demoDesc:
        'Choose a language and press play: real video subtitles are translated by AI, synced to the voice.',
      demoCurrently: 'Currently translating to',
      demoTarget: 'English',
      demoNote: 'Demo with real video transcripts and AI translation · Quality in the live version is identical.',

      // Pricing
      pricingBadge: 'Plans',
      pricingTitle: 'Subscription plans',
      pricingDesc: 'Choose the plan that fits your translation volume. Change plan at any time.',
      monthly: 'Monthly',
      annual: 'Annual',
      per: 'per',
      saveAnnual: 'Save',
      perYear: '/year',
      freeForever: 'Free forever',
      billedAnnually: 'Billed annually',
      checkoutCancel: 'Checkout cancelled. You can retry anytime.',
      guarantee: '14-Day Guarantee',
      guaranteeDesc: 'Try risk-free. Cancel anytime.',
      teamDiscount: 'Team Discount',
      teamDiscountDesc: 'Contact us for custom plans and high volumes.',

      // FAQ
      faqTitle: 'Frequently asked questions',
      faqDesc: 'Answers to the most common questions about plans, privacy and usage.',
      faq1q: 'How much does CaptionBoost cost?',
      faq1a: 'We offer a free plan and paid plans with monthly or annual billing. See the Pricing section for details.',
      faq2q: 'Can I use CaptionBoost offline?',
      faq2a: 'CaptionBoost is a cloud service and requires an internet connection to work.',
      faq3q: 'Which export formats are supported?',
      faq3a: 'SRT on every plan. Paid plans add VTT, ASS, SBV and JSON.',
      faq4q: 'How do I protect my privacy?',
      faq4a: 'In the extension settings you can choose "This device": Chrome translates on your computer, and the subtitle text is neither sent to our servers nor saved to your account. Otherwise the text goes through our server and the AI service that translates it.',
      faq5q: 'Are subtitles saved automatically?',
      faq5a: "Yes! Every time you enable subtitles on a YouTube video, they are automatically saved to your account under 'My Subtitles'.",

      // Testimonials
      testimonialsBadge: 'Testimonials',
      testimonialsTitle: 'What users say',
      testimonialsDesc: 'Real feedback from creators, agencies and educators.',
      testimonial1: "I grew my reach by 30% — perfect subtitles in a few clicks. The AI is incredibly accurate.",
      testimonial2: 'Stable workflow and easy integration with our CMS. It saved us hundreds of hours of manual work.',
      testimonial3: 'Students understand better now: improved accessibility. An essential tool for every online course creator.',
      roleYoutuber: 'YouTuber',
      roleAgency: 'Agency',
      roleEducator: 'Educator',

      // Screenshots
      screenshotsTitle: 'See the app in action',
      screenshotsDesc: 'Real screenshots of the workflow: capture, translate and export. Designed for speed and ease of use.',

      // QA overlay
      qaGreeting: 'Hi! Ask me anything about the content of this video',
      qaPlaceholder: 'Ask a question about the video...',
      qaError: 'Sorry, I could not process the question.',
      qaNetworkError: 'An error occurred. Please try again later.',

      // Account / Subtitles
      mySubtitlesDesc:
        'All your saved subtitles from YouTube videos',
      noSubtitles: 'No subtitles saved yet',
      noSubtitlesDesc:
        'Install the extension and enable subtitles on a YouTube video to see them here.',
      installExtension: 'Install extension',
      searchSubtitles: 'Search by title or language...',
      deleteSubtitle: 'Delete',
      confirmDelete: 'Delete this subtitle?',

      // Settings / Account
      languageTitle: 'Language',
      languageDesc2: 'Choose the interface language',
      saveProfile: 'Save profile',
      saving: 'Saving...',
      backHome: 'Back to home',
      loadingSubtitles: 'Loading subtitles...',
      videosSaved: 'saved videos',
      linesTotal: 'total lines',
      noResults: 'No results',
      signInGoogle: 'Sign in with Google',
      signUpGoogle: 'Sign up with Google',
      confirmNewPassword: 'Confirm new password',
      resetting: 'Resetting...',
      resetPassword: 'Reset password',
      profile: 'Profile',
      name: 'Name',
      email: 'Email',
      profileUpdated: 'Profile updated successfully.',
      passwordsNoMatch: 'Passwords do not match.',
      loadingSettings: 'Loading settings...',
      sending: 'Sending...',
      sendFeedback: 'Send feedback',
      featureRequest: 'Feature request',

      // Auth / Login / Signup
      welcomeBack: 'Welcome back',
      signInAccount: 'Sign in to your CaptionBoost account',
      invalidCredentials: 'Invalid email or password',
      oauthFailedRetry: 'Google sign-in failed. Please retry.',
      forgotPassword: 'Forgot password?',
      signingIn: 'Signing in...',
      signInBtn: 'Sign In',
      dontHaveAccount: "Don't have an account?",
      signUpLink: 'Sign up',
      createAccountTitle: 'Create account',
      joinToday: 'Join CaptionBoost today',
      fullName: 'Full name',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm password',
      passwordMin8: 'Password must be at least 8 characters',
      registrationFailed: 'Registration failed',
      registrationSuccess: 'Registration completed! Check your email to confirm your account.',
      creatingAccount: 'Creating account...',
      createAccountBtn: 'Create Account',
      alreadyHaveAccount: 'Already have an account?',
      signInLink: 'Sign in',
      orContinueWith: 'Or continue with',
      genericError: 'An error occurred. Please try again.',
      emailNotConfirmed: 'Confirm your account first, using the link we sent you by email.',
      emailExists: 'An account with this email already exists.',
      weakPassword: 'This password is too simple: choose a longer one.',
      emailInvalid: 'The email address is not valid.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      authUnavailable: 'The sign-in service is not responding. Try again shortly.',

      // Messaggi del server, che risponde in italiano: la chiave è il messaggio
      'Il nome deve avere almeno 2 caratteri.': 'The name must be at least 2 characters.',
      'Non è stato possibile caricare il profilo.': 'Your profile could not be loaded.',
      'Non è stato possibile caricare le impostazioni.': 'The settings could not be loaded.',
      'Non è stato possibile caricare i sottotitoli.': 'Your subtitles could not be loaded.',
      'Non è stato possibile salvare il profilo.': 'Your profile could not be saved.',
      'La nuova password deve avere almeno 8 caratteri.': 'The new password must be at least 8 characters.',
      'La password deve avere almeno 8 caratteri.': 'Password must be at least 8 characters.',
      'Inserisci la password attuale.': 'Enter your current password.',
      'Il cambio password non è disponibile per questo account.': 'Password change is not available for this account.',
      'La password attuale non è corretta.': 'The current password is not correct.',
      'Non è stato possibile cambiare la password.': 'The password could not be changed.',
      'Non è stato possibile aggiornare la password.': 'The password could not be updated.',
      'Non è stato possibile aggiornare la password. Riprova.': 'The password could not be updated. Please try again.',
      'Inserisci la tua email.': 'Enter your email.',
      "Se l'email è registrata, riceverai un codice di reset.": 'If the email is registered, you will receive a reset code.',
      'Servizio non disponibile. Riprova tra poco.': 'Service unavailable. Try again shortly.',
      'Email, codice e nuova password sono obbligatori.': 'Email, code and new password are required.',
      'Codice non valido o scaduto.': 'Invalid or expired code.',
      'Il messaggio deve avere almeno 3 caratteri': 'The message must be at least 3 characters.',
      'Invio del feedback non riuscito. Riprova.': 'Your feedback could not be sent. Please try again.',
      'Non è stato possibile inviare il feedback.': 'Your feedback could not be sent.',
      'Hai già un abbonamento attivo. Per cambiare piano scrivi a gabriele.forestieri0912@gmail.com.': 'You already have an active subscription. To change plan, write to gabriele.forestieri0912@gmail.com.',
      'Non è stato possibile avviare il pagamento. Riprova.': 'The payment could not be started. Please try again.',
      'Pagamento non disponibile. Riprova.': 'Payment unavailable. Please try again.',
      'API e webhook sono inclusi nei piani a pagamento.': 'API and webhooks are included in the paid plans.',
      'Operazione non riuscita. Riprova.': 'Something went wrong. Please try again.',
      'Non fai parte di uno spazio di lavoro.': 'You are not part of a workspace.',
      'Lo spazio di lavoro richiede un piano Pro attivo.': 'The workspace requires an active Pro plan.',
      'Il tuo ruolo non permette questa operazione.': 'Your role does not allow this.',
      'Fai già parte di uno spazio di lavoro.': 'You are already part of a workspace.',
      'Il nome deve avere da 2 a 60 caratteri.': 'The name must be 2 to 60 characters long.',
      'Colore non valido.': 'Invalid color.',
      'Logo non valido: usa un file PNG, JPEG o WebP.': 'Invalid logo: use a PNG, JPEG or WebP file.',
      'Inserisci un indirizzo email valido.': 'Enter a valid email address.',
      'Ruolo non valido.': 'Invalid role.',
      'Questa persona è già stata invitata.': 'This person has already been invited.',
      'Hai usato tutti i posti. Aggiungine altri per invitare.': 'All seats are taken. Add more to invite people.',
      'Persona non trovata.': 'Person not found.',
      'Il proprietario non può uscire dal proprio spazio.': 'The owner cannot leave the workspace.',
      'Invito non trovato.': 'Invitation not found.',
      'Numero di posti non valido.': 'Invalid number of seats.',
      'Togli prima le persone in più, poi riduci i posti.': 'Remove the extra people first, then reduce the seats.',
      'Sottotitolo non trovato.': 'Subtitle not found.',
      "L'assistente è incluso nei piani a pagamento.": 'The assistant is included in the paid plans.',
      'La domanda è obbligatoria.': 'Please write a question.',
      'Inserisci un indirizzo https pubblico, per esempio https://esempio.it/webhook.': 'Enter a public https address, for example https://example.com/webhook.',

      // Forgot / Reset password
      enterEmailReset: 'Enter your email to receive a reset code',
      resetCodeSentFallback: 'Reset code sent to your email.',
      checkInboxCode: 'Check your inbox and enter the code on the next page.',
      devMode: 'Development mode',
      enterCodeBtn: 'Enter code',
      sendAgain: 'Send again',
      sendResetCode: 'Send reset code',
      rememberPassword: 'Remember your password?',
      enterCodeByEmail: 'Enter the code received by email',
      resetCodeLabel: 'Reset code',
      newPasswordLabel: 'New password',
      passwordResetSuccess: 'Password reset successfully! Redirecting to login...',
      requestNewCode: 'Request a new code',

      // Settings
      settingsTitle: 'Settings',
      manageProfilePrefs: 'Manage your profile, language and preferences.',
      editPublicName: 'Edit your public name',
      securityTitle: 'Security',
      changePasswordDesc: 'Change your password',
      socialAccountNote: "This account uses social sign-in. Password change is not available.",
      currentPasswordLabel: 'Current password',
      updatePasswordBtn: 'Update password',
      updatingBtn: 'Updating...',
      passwordChanged: 'Password changed successfully.',
      newPasswordMin8: 'The new password must be at least 8 characters.',
      feedbackTitle: 'Feedback',
      helpImprove: 'Help us improve CaptionBoost',
      thanksFeedback: 'Thanks for your feedback!',
      feedbackUseNote: "We'll use it to improve the experience.",
      typeLabel: 'Type',
      generalSuggestion: 'General suggestion',
      bugReport: 'Bug report',
      translationIssue: 'Translation issue',
      ratingLabel: 'Rating',
      ratingPoor: 'Poor',
      ratingFair: 'Fair',
      ratingGood: 'Good',
      ratingVeryGood: 'Very good',
      ratingExcellent: 'Excellent',
      yourMessageLabel: 'Your message',
      feedbackPlaceholder: 'Write your feedback, suggestion or report here...',

      // Subtitle customization
      subtitlesTitle: 'Subtitles',
      subtitlesDesc: 'Customize subtitle language, appearance and position',
      subtitleLanguageLabel: 'Subtitle language',
      showCaptionsLabel: 'Show translated captions',
      showOriginalLabel: 'Show original captions',
      translationNotesLabel: 'Translation notes',
      originalCaptions: 'Original captions',
      translatedCaptions: 'Translated captions',
      sizeLabel: 'Size',
      weightLabel: 'Weight',
      colorLabel: 'Color',
      captionBox: 'Caption box',
      positionLabel: 'Position',
      positionBottom: 'Bottom',
      positionTop: 'Top',
      backgroundLabel: 'Background',
      radiusLabel: 'Border radius',
      paddingLabel: 'Padding',
      marginLabel: 'Horizontal margin',
      previewTitle: 'Live preview',
      previewOriginal: 'This is how the original subtitles will look.',
      previewTranslated: 'This is how the translated subtitles will look.',
      resetDefaults: 'Reset defaults',
      saveChanges: 'Save changes',
      subtitlesSaved: 'Subtitle settings saved.',
      extensionSynced: 'Synced with the extension.',
      extensionNotFound: 'Extension not detected: settings saved on this device only.',

      // Account quota
      monthlyTranslations: 'Monthly translations',
      planLabel: 'Plan',
      quotaUnlimited: 'You have unlimited translations with the {plan} plan.',
      quotaExhaustedFree: 'You have reached the Free plan monthly limit.',
      quotaUsedPrefix: 'You used',
      quotaUsedMiddle: 'of',
      quotaUsedSuffix: 'translations this month.',
      managePlan: 'Manage plan',
      upgradePremium: 'Upgrade to Premium',
      limitResetNote: 'The limit resets automatically on the first day of the month. Upgrade to Premium for unlimited translations.',
      remainingPrefix: 'You have',
      remainingSuffix: 'translations left this month.',
      openVideo: 'Open video',
      linesWord: 'lines',
      recommendedBadge: 'Recommended',
      switchAnnualBilling: 'Switch to annual billing',

      // Pricing / Welcome
      pricingHeaderTitle: 'CaptionBoost - Plans',
      legalTitle: 'Legal',
      welcomeTitle: 'Welcome to CaptionBoost!',
      freeSignupActive: 'Your free signup is active. Start translating YouTube videos with AI subtitles.',
      whatFreePlan: 'What you can do with the Free plan:',
      freeFeat1: '50 translations per month',
      freeFeat2: '20 supported languages',
      freeFeat3: 'Basic customization',
      startNow: 'Start now',

      // Footer
      footerTagline: 'AI-powered subtitle translation for YouTube. Break language barriers and reach a global audience.',
      product: 'Product',
      contact: 'Contact',
      privacy: 'Privacy',
      terms: 'Terms',
      allRights: 'All rights reserved.',

      // Spazio di lavoro, condivisione e assistenza
      wsTitle: 'Workspace',
      wsIntro: 'Subtitles, people and brand of your agency in one place.',
      wsLoading: 'Loading...',
      wsYourRole: 'Your role',
      wsRole: 'Role',
      wsRoleOwner: 'Owner',
      wsRoleAdmin: 'Admin',
      wsRoleMember: 'Member',
      wsRoleViewer: 'Viewer',
      wsInviteFrom: '{name} invited you to its workspace',
      wsInviteNote: 'If you accept, the subtitles you save from now on will be visible to your colleagues, and admins will see your activity. Those saved so far stay private, unless you translate them again.',
      wsAccept: 'Accept',
      wsDecline: 'Decline',
      wsJoined: 'You joined the workspace.',
      wsCreateTitle: 'Create your workspace',
      wsNamePlaceholder: 'Agency or company name',
      wsCreate: 'Create',
      wsNeedsPro: 'The workspace is included in the Pro plan. If someone invited you, sign in with the email address they used.',
      wsInactive: "The owner's Pro plan is not active: the workspace is paused, and nothing has been deleted.",
      wsMembers: 'People',
      wsYou: 'you',
      wsPending: 'invitation pending',
      wsRemove: 'Remove',
      wsRemoveConfirm: 'Remove {email} from the workspace?',
      wsInviteLabel: 'Invite someone by email. We do not send a message: tell them to sign in with this address and open the Workspace page.',
      wsInvite: 'Invite',
      wsInvited: 'Invitation saved. The person will find it on the Workspace page.',
      wsRolesNote: 'Viewers see and export. Members also translate and share. Admins also manage people, brand and activity log.',
      wsSeatsLabel: 'Extra users beyond the 5 included: €{price} a month each, 20% less with annual billing.',
      wsSeatsSave: 'Change seats',
      wsSeatsConfirm: 'Set extra users to {n}? The price of your subscription changes from now and the difference goes on the next invoice.',
      wsSeatsSaved: 'Seats updated.',
      wsBrandTitle: 'Your brand',
      wsBrandNote: "Replaces CaptionBoost on the pages you share with clients and in your colleagues' extension.",
      wsBrandName: 'Name',
      wsBrandColor: 'Color',
      wsBrandLogo: 'Logo (PNG, JPEG or WebP)',
      wsBrandSave: 'Save brand',
      wsBrandSaved: 'Brand saved.',
      wsLeave: 'Leave the workspace',
      wsLeaveConfirm: 'Leave the workspace? The subtitles you shared stay available to your colleagues.',
      wsReportTitle: 'Last 30 days',
      wsReportSubtitles: 'Subtitles saved',
      wsReportVideos: 'Videos',
      wsReportLines: 'Lines translated',
      wsReportByMember: 'By person',
      wsReportByLanguage: 'By language',
      wsLogTitle: 'Activity log',
      wsLogExport: 'Export CSV',
      'log.workspace.created': 'Workspace created',
      'log.member.invited': 'Person invited',
      'log.member.joined': 'Invitation accepted',
      'log.member.declined': 'Invitation declined',
      'log.member.role': 'Role changed',
      'log.member.removed': 'Person removed',
      'log.member.left': 'Left the workspace',
      'log.brand.updated': 'Brand changed',
      'log.seats.changed': 'Extra users changed',
      'log.subtitle.saved': 'Subtitle saved',
      'log.subtitle.deleted': 'Subtitle deleted',
      'log.subtitle.shared': 'Link created',
      'log.subtitle.unshared': 'Link disabled',
      sharedBy: 'Saved by',
      shareCreate: 'Share with a client',
      shareCopied: 'Link copied. Anyone who has it can see these subtitles.',
      shareStop: 'Disable link',
      shareStopped: 'Link disabled.',
      download: 'Download',
      supportTitle: 'Help',
      supportNote: 'The AI assistant answers 24/7 about how to use CaptionBoost. For payments, or to talk to a person, write to',
      supportPlaceholder: 'Write your question',
      supportAsk: 'Ask',
      supportBusy: 'Answering...',
      supportPaidOnly: 'The assistant is included in the paid plans.',

      // API e webhook, estensione
      extensionSignedIn: 'Signed in. Go back to YouTube: the extension connects by itself.',
      exportAs: 'Export',
      devTitle: 'API and webhooks',
      devIntro: 'Translate and export subtitles from your own programs. Included in the Starter and Pro plans.',
      devSignIn: 'Sign in to create your API key.',
      devPaidOnly: 'API and webhooks are included in the paid plans.',
      devKeyTitle: 'API key',
      devKeyActive: 'You have an active key. For security it cannot be shown again.',
      devKeyNone: 'You have no active key.',
      devKeyOnce: 'Copy your key now: you will not be able to see it again.',
      devCreateKey: 'Create key',
      devReplaceKey: 'Replace key',
      devRevokeKey: 'Revoke key',
      devKeyRevoked: 'Key revoked.',
      devConfirmReplace: 'The current key will stop working immediately. Continue?',
      devConfirmRevoke: 'Programs using this key will stop working. Continue?',
      devWebhookLabel: 'https address to notify when a subtitle is saved. Leave empty to turn it off.',
      devSaveWebhook: 'Save and test',
      devWebhookSecret: 'Secret to verify the signature:',
      devWebhookOk: 'Saved. Your address replied to the test event.',
      devWebhookNoReply: 'Saved, but your address did not reply correctly to the test event.',
      devWebhookOff: 'Webhook turned off.',
      devDocTranslate: 'Translate a video',
      devDocTranslateText: 'Downloads the subtitles from YouTube, translates them and saves them to your account. If YouTube does not provide them, send your own in "lines", as a list of start and end (in seconds) and text. If "complete" is false some lines stayed in the original language and nothing is saved.',
      devDocList: 'List saved subtitles',
      devDocListText: 'Returns id, video, language and number of lines.',
      devDocExport: 'Export a subtitle',
      devDocExportText: 'Formats: json, srt, vtt, ass, sbv.',
      devDocWebhook: 'Receive webhooks',
      devDocWebhookText: 'When you save the address we send a "ping" event, then "subtitles.saved" for every saved subtitle. Reply with a 2xx status within 10 seconds: failed deliveries are not repeated. Check the signature to be sure the message comes from CaptionBoost.',

      // Collegamento con AgentCloud
      acIntro: 'Hand your subtitles to your AI agents, and let them read the ones you saved.',
      acLinkedAs: 'Linked. AgentCloud account:',
      acGranted: 'Your agents can read your saved subtitles.',
      acLink: 'Link AgentCloud',
      acUnlink: 'Unlink',
      acOutcomeConnected: 'AgentCloud linked. In My subtitles, use the robot icon to hand a video to an agent.',
      acOutcomeDenied: 'Linking cancelled.',
      acOutcomeExpired: 'The link request expired. Try again.',
      acFailed: 'AgentCloud is not available right now. Try again.',
      acUnlinked: 'AgentCloud unlinked.',
      acUnlinkedHere: 'Unlinked here, but AgentCloud did not answer: delete the “CaptionBoost” key in your AgentCloud account.',
      acHandoff: 'Hand to an agent',
      acClose: 'Close',
      acCancel: 'Cancel',
      acNotConnected: 'Link AgentCloud to have an agent work on this video: it can write a post, an article or a summary from it.',
      acNoAgents: 'There are no agents available in your AgentCloud account.',
      acPartial: 'The video is long: the agent only received the first part.',
      acCopy: 'Copy the answer',
      acCopied: 'Copied',
      acCopyFailed: 'Copy failed. Select the text and copy it manually.',
      acAgent: 'Agent',
      acYourAgents: 'Your agents',
      acOtherAgents: 'Other agents',
      acTask: 'What should it do?',
      acTaskPlaceholder: 'Write a LinkedIn post about this video',
      acWhatIsSent: "AgentCloud receives your request and the video's title, link and subtitles. It uses your AgentCloud credits.",
      acSend: 'Send to the agent',
      acWorking: 'The agent is working...',
      acNeedsConfirmation: 'The agent wants to take an action that needs your confirmation. Continue in the AgentCloud chat.',
      acNoAnswer: 'AgentCloud did not answer. Try again shortly.',
      acEmptyAnswer: 'The agent wrote no answer. Try again.',
      acInvalid: 'Choose an agent and write what it should do.',
      acLinkInvalid: 'This link is not valid. Start again from AgentCloud.',
      acConsentTitle: 'Link CaptionBoost to AgentCloud?',
      acConsentRead: 'Your agents will be able to read the subtitles you saved, including those in your workspace: titles, links and text.',
      acConsentLimits: 'They cannot change or delete anything, or see your payments and settings.',
      acConsentStop: 'You can unlink them at any time from CaptionBoost settings or from AgentCloud.',
      acConsentWarning: 'If you did not start this, choose Cancel.',
    },
    it: {
      // Navigation
      features: 'Funzionalità',
      featuresBadge: 'Funzionalità',
      pricing: 'Prezzi',
      docs: 'Documentazione',
      support: 'Supporto',
      login: 'Accedi',
      signup: 'Registrati',
      settings: 'Impostazioni',
      account: 'Account',
      logout: 'Esci',
      howItWorks: 'Come funziona',
      howItWorksBadge: 'Come funziona',
      mySubtitles: 'I miei sottotitoli',

      // Hero section
      heroBadge: 'Traduzione sottotitoli con AI',
      heroTitle:
        'Sottotitoli YouTube imprecisi e poco professionali? Traduzioni AI perfette con CaptionBoost, in tempo reale.',
      heroH1a: 'I sottotitoli automatici di YouTube sono',
      heroH1b: 'imprecisi',
      heroH1c: 'CaptionBoost',
      heroH1d: 'li perfeziona',
      heroSub2: 'Genera sottotitoli AI accurati per qualsiasi video.',
      heroSubtitle:
        "Traduci e genera sottotitoli di qualità professionale con bassa latenza e integrazione diretta nel player. Espandi la portata dei tuoi video e migliora l'accessibilità.",
      getStarted: 'Inizia — Gratis',
      watchDemo: 'Guarda demo',
      addToChrome: 'Aggiungi a Chrome',
      checkoutSuccess: 'Pagamento riuscito. Il tuo piano sarà attivo tra pochi istanti.',

      // Features
      smartSubtitles: 'Sottotitoli Intelligenti',
      smartSubtitlesDesc:
        'Traduzione naturale e contestuale potenziata da AI avanzata in tempo reale.',
      oneMinuteSetup: 'Configurazione in un minuto',
      oneMinuteSetupDesc:
        "Installa l'estensione e attivala sui video YouTube immediatamente.",
      globalLanguages: 'Lingue Globali',
      globalLanguagesDesc:
        'Supporto multilingua per creator, studenti e team internazionali.',
      customizableLook: 'Aspetto Personalizzabile',
      customizableLookDesc:
        'Controllo completo su stile, posizione e leggibilità dei sottotitoli.',
      privacyFirst: 'Privacy First',
      privacyFirstDesc:
        "Flussi di lavoro progettati per minimizzare il tracciamento e l'attrito degli utenti.",
      reliableAutomation: 'Automazione Affidabile',
      reliableAutomationDesc:
        'Pipeline robusta per sincronizzazione e rendering consistenti.',
      whyChoose: 'Perché scegliere CaptionBoost',
      whyChooseDesc:
        'Un set completo di strumenti per la localizzazione video su larga scala.',

      // How it works
      howItWorksTitle: 'Inizia in 3 semplici passi',
      howItWorksDesc:
        "CaptionBoost si integra con YouTube, elabora l'audio con AI e genera sottotitoli accurati in tempo reale.",
      step1Title: 'Installa',
      step1Desc: 'Aggiungi CaptionBoost dal Chrome Web Store in un clic.',
      step2Title: 'Riproduci e traduci',
      step2Desc: "Apri qualsiasi video YouTube: l'AI traduce i sottotitoli in tempo reale.",
      step3Title: 'Scegli e gestisci',
      step3Desc: 'Seleziona la lingua target, salva i sottotitoli e gestiscili dal tuo account.',

      // Lead capture
      leadBadge: 'Prova gratuita',
      leadTitle: 'Prova CaptionBoost — 14 giorni gratis',
      leadDesc: "Nessuna carta di credito richiesta. Inizia ora con un account gratuito e scopri la potenza dell'AI applicata ai sottotitoli.",
      leadCta: 'Crea account gratuito',
      viewPlans: 'Vedi piani',

      // Demo section
      realtimeProcessing: 'Elaborazione in tempo reale',
      realtimeProcessingDesc:
        'Bassa latenza su live streaming e contenuti registrati.',
      subtitleControls: 'Controlli sottotitoli',
      subtitleControlsDesc:
        "Stile predefinito e opzioni avanzate all'interno dell'estensione.",

      // CTA section
      readyToStart: 'Pronto per iniziare?',
      readyToStartDesc:
        "Installa l'estensione, scegli il tuo piano e traduci i tuoi contenuti in pochi minuti. Unisciti a migliaia di creator.",
      downloadExtension: 'Scarica estensione',

      // Demo preview
      demoBadge: 'Demo interattiva',
      demoLivePreview: 'Anteprima Live',
      demoTitle: 'Guardalo in azione',
      demoDesc:
        'Scegli una lingua e premi play: i sottotitoli reali del video vengono tradotti in italiano dall\u2019AI, sincronizzati con la voce.',
      demoCurrently: 'Stai traducendo in',
      demoTarget: 'Italiano',
      demoNote: 'Demo con trascrizioni reali dei video e traduzione AI · La qualità nella versione reale è identica.',

      // Pricing
      pricingBadge: 'Piani',
      pricingTitle: 'Piani di abbonamento',
      pricingDesc: 'Scegli il piano adatto al tuo volume di traduzione. Cambia piano in qualsiasi momento.',
      monthly: 'Mensile',
      annual: 'Annuale',
      per: 'al',
      saveAnnual: 'Risparmi',
      perYear: "all'anno",
      freeForever: 'Gratuito per sempre',
      billedAnnually: 'Fatturato annualmente',
      checkoutCancel: 'Checkout annullato. Puoi riprovare quando vuoi.',
      guarantee: 'Garanzia 14 Giorni',
      guaranteeDesc: 'Prova senza rischi. Cancella in qualsiasi momento.',
      teamDiscount: 'Sconto Team',
      teamDiscountDesc: 'Contattaci per piani personalizzati e volumi elevati.',

      // FAQ
      faqTitle: 'Domande frequenti',
      faqDesc: 'Risposte alle domande più comuni su piani, privacy e utilizzo.',
      faq1q: 'Quanto costa CaptionBoost?',
      faq1a: 'Offriamo un piano gratuito e piani a pagamento con fatturazione mensile o annuale. Consulta la sezione Prezzi per i dettagli.',
      faq2q: 'Posso usare CaptionBoost offline?',
      faq2a: 'CaptionBoost è un servizio cloud e richiede una connessione internet per funzionare.',
      faq3q: 'Quali formati di esportazione sono supportati?',
      faq3a: 'SRT con tutti i piani. I piani a pagamento aggiungono VTT, ASS, SBV e JSON.',
      faq4q: 'Come proteggere la mia privacy?',
      faq4a: "Nelle impostazioni dell'estensione puoi scegliere \"Questo dispositivo\": traduce Chrome sul tuo computer e il testo dei sottotitoli non viene inviato ai nostri server né salvato nel tuo account. Altrimenti il testo passa dal nostro server e dal servizio AI che lo traduce.",
      faq5q: 'I sottotitoli vengono salvati automaticamente?',
      faq5a: "Sì! Ogni volta che abiliti i sottotitoli su un video YouTube, vengono salvati automaticamente nel tuo account nella sezione 'I miei sottotitoli'.",

      // Testimonials
      testimonialsBadge: 'Testimonianze',
      testimonialsTitle: 'Cosa dicono gli utenti',
      testimonialsDesc: 'Feedback reali da creator, agenzie e educatori.',
      testimonial1: "Ho aumentato la portata del 30% — sottotitoli perfetti in pochi clic. L'AI è incredibilmente accurata.",
      testimonial2: 'Flusso di lavoro stabile e facile integrazione con il nostro CMS. Ci ha risparmiato centinaia di ore di lavoro manuale.',
      testimonial3: 'Gli studenti capiscono meglio ora: accessibilità migliorata. Uno strumento indispensabile per ogni creatore di corsi online.',
      roleYoutuber: 'YouTuber',
      roleAgency: 'Agenzia',
      roleEducator: 'Educatrice',

      // Screenshots
      screenshotsTitle: "Vedi l'app in azione",
      screenshotsDesc: "Screenshot reali del flusso di lavoro: cattura, traduci ed esporta. Progettato per velocità e facilità d'uso.",

      // QA overlay
      qaGreeting: 'Ciao! Chiedimi qualsiasi cosa sul contenuto di questo video',
      qaPlaceholder: 'Fai una domanda sul video...',
      qaError: 'Mi dispiace, non ho potuto elaborare la domanda.',
      qaNetworkError: 'Si è verificato un errore. Riprova più tardi.',

      // Account / Subtitles
      mySubtitlesDesc:
        'Tutti i tuoi sottotitoli salvati dai video YouTube',
      noSubtitles: 'Nessun sottotitolo salvato',
      noSubtitlesDesc:
        "Installa l'estensione e abilita i sottotitoli su un video YouTube per vederli apparire qui.",
      installExtension: 'Installa estensione',
      searchSubtitles: 'Cerca per titolo o lingua...',
      deleteSubtitle: 'Elimina',
      confirmDelete: 'Eliminare questo sottotitolo?',

      // Settings / Account
      languageTitle: 'Lingua',
      languageDesc2: "Scegli la lingua dell'interfaccia",
      saveProfile: 'Salva profilo',
      saving: 'Salvataggio...',
      backHome: 'Torna alla home',
      loadingSubtitles: 'Caricamento sottotitoli...',
      videosSaved: 'video salvati',
      linesTotal: 'righe totali',
      noResults: 'Nessun risultato',
      signInGoogle: 'Accedi con Google',
      signUpGoogle: 'Registrati con Google',
      confirmNewPassword: 'Conferma nuova password',
      resetting: 'Reimpostazione...',
      resetPassword: 'Reimposta password',
      profile: 'Profilo',
      name: 'Nome',
      email: 'Email',
      profileUpdated: 'Profilo aggiornato con successo.',
      passwordsNoMatch: 'Le password non corrispondono.',
      loadingSettings: 'Caricamento impostazioni...',
      sending: 'Invio in corso...',
      sendFeedback: 'Invia feedback',
      featureRequest: 'Richiesta funzionalità',

      // Auth / Login / Signup
      welcomeBack: 'Bentornato',
      signInAccount: 'Accedi al tuo account CaptionBoost',
      invalidCredentials: 'Email o password non validi',
      oauthFailedRetry: 'Accesso con Google non riuscito. Riprova.',
      forgotPassword: 'Password dimenticata?',
      signingIn: 'Accesso in corso...',
      signInBtn: 'Accedi',
      dontHaveAccount: 'Non hai un account?',
      signUpLink: 'Registrati',
      createAccountTitle: 'Crea account',
      joinToday: 'Unisciti a CaptionBoost oggi',
      fullName: 'Nome completo',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Conferma password',
      passwordMin8: 'La password deve avere almeno 8 caratteri.',
      registrationFailed: 'Registrazione non riuscita',
      registrationSuccess: "Registrazione completata! Controlla la tua email per confermare l'account.",
      creatingAccount: 'Creazione account in corso...',
      createAccountBtn: 'Crea account',
      alreadyHaveAccount: 'Hai già un account?',
      signInLink: 'Accedi',
      orContinueWith: 'Oppure continua con',
      genericError: 'Si è verificato un errore. Riprova.',
      emailNotConfirmed: "Conferma prima l'account dal link che ti abbiamo inviato via email.",
      emailExists: 'Esiste già un account con questa email.',
      weakPassword: 'La password è troppo semplice: scegline una più lunga.',
      emailInvalid: "L'indirizzo email non è valido.",
      tooManyAttempts: 'Troppi tentativi. Riprova tra qualche minuto.',
      authUnavailable: 'Il servizio di accesso non risponde. Riprova tra poco.',

      // Forgot / Reset password
      enterEmailReset: 'Inserisci la tua email per ricevere un codice di reset',
      resetCodeSentFallback: 'Codice di reset inviato alla tua email.',
      checkInboxCode: 'Controlla la tua casella di posta e inserisci il codice nella pagina successiva.',
      devMode: 'Modalità sviluppo',
      enterCodeBtn: 'Inserisci codice',
      sendAgain: 'Invia di nuovo',
      sendResetCode: 'Invia codice di reset',
      rememberPassword: 'Ricordi la password?',
      enterCodeByEmail: 'Inserisci il codice ricevuto via email',
      resetCodeLabel: 'Codice di reset',
      newPasswordLabel: 'Nuova password',
      passwordResetSuccess: 'Password reimpostata con successo! Reindirizzamento al login...',
      requestNewCode: 'Richiedi un nuovo codice',

      // Settings
      settingsTitle: 'Impostazioni',
      manageProfilePrefs: 'Gestisci il tuo profilo, lingua e preferenze.',
      editPublicName: 'Modifica il tuo nome pubblico',
      securityTitle: 'Sicurezza',
      changePasswordDesc: 'Cambia la tua password',
      socialAccountNote: "Questo account utilizza l'accesso sociale. Il cambio password non è disponibile.",
      currentPasswordLabel: 'Password attuale',
      updatePasswordBtn: 'Aggiorna password',
      updatingBtn: 'Aggiornamento...',
      passwordChanged: 'Password cambiata con successo.',
      newPasswordMin8: 'La nuova password deve avere almeno 8 caratteri.',
      feedbackTitle: 'Feedback',
      helpImprove: 'Aiutaci a migliorare CaptionBoost',
      thanksFeedback: 'Grazie per il tuo feedback!',
      feedbackUseNote: "Lo utilizzeremo per migliorare l'esperienza.",
      typeLabel: 'Tipo',
      generalSuggestion: 'Suggerimento generale',
      bugReport: 'Segnalazione bug',
      translationIssue: 'Problema di traduzione',
      ratingLabel: 'Valutazione',
      ratingPoor: 'Scarso',
      ratingFair: 'Mediocre',
      ratingGood: 'Buono',
      ratingVeryGood: 'Molto buono',
      ratingExcellent: 'Eccellente',
      yourMessageLabel: 'Il tuo messaggio',
      feedbackPlaceholder: 'Scrivi qui il tuo feedback, suggerimento o segnalazione...',

      // Personalizzazione sottotitoli
      subtitlesTitle: 'Sottotitoli',
      subtitlesDesc: 'Personalizza lingua, aspetto e posizione dei sottotitoli',
      subtitleLanguageLabel: 'Lingua dei sottotitoli',
      showCaptionsLabel: 'Mostra sottotitoli tradotti',
      showOriginalLabel: 'Mostra sottotitoli originali',
      translationNotesLabel: 'Note di traduzione',
      originalCaptions: 'Sottotitoli originali',
      translatedCaptions: 'Sottotitoli tradotti',
      sizeLabel: 'Dimensione',
      weightLabel: 'Spessore',
      colorLabel: 'Colore',
      captionBox: 'Riquadro sottotitoli',
      positionLabel: 'Posizione',
      positionBottom: 'In basso',
      positionTop: 'In alto',
      backgroundLabel: 'Sfondo',
      radiusLabel: 'Raggio bordi',
      paddingLabel: 'Padding',
      marginLabel: 'Margine orizzontale',
      previewTitle: 'Anteprima live',
      previewOriginal: 'Così appariranno i sottotitoli originali.',
      previewTranslated: 'Così appariranno i sottotitoli tradotti.',
      resetDefaults: 'Ripristina predefiniti',
      saveChanges: 'Salva modifiche',
      subtitlesSaved: 'Impostazioni sottotitoli salvate.',
      extensionSynced: 'Sincronizzate con l’estensione.',
      extensionNotFound: 'Estensione non rilevata: impostazioni salvate solo su questo dispositivo.',

      // Account quota
      monthlyTranslations: 'Traduzioni del mese',
      planLabel: 'Piano',
      quotaUnlimited: 'Hai traduzioni illimitate con il piano {plan}.',
      quotaExhaustedFree: 'Hai esaurito il limite mensile del piano Free.',
      quotaUsedPrefix: 'Hai usato',
      quotaUsedMiddle: 'di',
      quotaUsedSuffix: 'traduzioni questo mese.',
      managePlan: 'Gestisci piano',
      upgradePremium: 'Passa a Premium',
      limitResetNote: 'Il limite si azzera automaticamente il primo giorno del mese. Passa a Premium per traduzioni illimitate.',
      remainingPrefix: 'Ti restano',
      remainingSuffix: 'traduzioni questo mese.',
      openVideo: 'Apri video',
      linesWord: 'righe',
      recommendedBadge: 'Consigliato',
      switchAnnualBilling: 'Passa alla fatturazione annuale',

      // Pricing / Welcome
      pricingHeaderTitle: 'CaptionBoost - Piani',
      legalTitle: 'Legale',
      welcomeTitle: 'Benvenuto in CaptionBoost!',
      freeSignupActive: 'La tua registrazione gratuita è attiva. Inizia a tradurre video YouTube con sottotitoli AI.',
      whatFreePlan: 'Cosa puoi fare con il piano Free:',
      freeFeat1: '50 traduzioni al mese',
      freeFeat2: '20 lingue supportate',
      freeFeat3: 'Personalizzazione base',
      startNow: 'Inizia ora',

      // Footer
      footerTagline: 'Traduzione sottotitoli con AI per YouTube. Supera le barriere linguistiche e raggiungi un pubblico globale.',
      product: 'Prodotto',
      contact: 'Contatto',
      privacy: 'Privacy',
      terms: 'Termini',
      allRights: 'Tutti i diritti riservati.',

      // Spazio di lavoro, condivisione e assistenza
      wsTitle: 'Spazio di lavoro',
      wsIntro: 'Sottotitoli, persone e marchio della tua agenzia in un unico posto.',
      wsLoading: 'Caricamento...',
      wsYourRole: 'Il tuo ruolo',
      wsRole: 'Ruolo',
      wsRoleOwner: 'Proprietario',
      wsRoleAdmin: 'Amministratore',
      wsRoleMember: 'Membro',
      wsRoleViewer: 'Lettore',
      wsInviteFrom: '{name} ti ha invitato nel suo spazio di lavoro',
      wsInviteNote: 'Se accetti, i sottotitoli che salvi da ora in poi saranno visibili ai colleghi e gli amministratori vedranno le tue attività. Quelli già salvati restano privati, a meno che tu non li traduca di nuovo.',
      wsAccept: 'Accetta',
      wsDecline: 'Rifiuta',
      wsJoined: 'Sei entrato nello spazio di lavoro.',
      wsCreateTitle: 'Crea il tuo spazio di lavoro',
      wsNamePlaceholder: "Nome dell'agenzia o dell'azienda",
      wsCreate: 'Crea',
      wsNeedsPro: "Lo spazio di lavoro è incluso nel piano Pro. Se qualcuno ti ha invitato, accedi con l'indirizzo email che ha usato.",
      wsInactive: 'Il piano Pro del proprietario non è attivo: lo spazio di lavoro è in pausa e nulla è stato cancellato.',
      wsMembers: 'Persone',
      wsYou: 'tu',
      wsPending: 'invito in attesa',
      wsRemove: 'Togli',
      wsRemoveConfirm: 'Togliere {email} dallo spazio di lavoro?',
      wsInviteLabel: 'Invita una persona con la sua email. Non inviamo messaggi: dille di accedere con questo indirizzo e aprire la pagina Spazio di lavoro.',
      wsInvite: 'Invita',
      wsInvited: 'Invito salvato. La persona lo troverà nella pagina Spazio di lavoro.',
      wsRolesNote: 'I lettori vedono ed esportano. I membri possono anche tradurre e condividere. Gli amministratori gestiscono anche persone, marchio e registro.',
      wsSeatsLabel: 'Utenti in più oltre ai 5 inclusi: {price} € al mese ciascuno, 20% in meno con il pagamento annuale.',
      wsSeatsSave: 'Cambia posti',
      wsSeatsConfirm: "Portare gli utenti in più a {n}? Il prezzo dell'abbonamento cambia da subito e la differenza va nella prossima fattura.",
      wsSeatsSaved: 'Posti aggiornati.',
      wsBrandTitle: 'Il tuo marchio',
      wsBrandNote: "Sostituisce CaptionBoost nelle pagine che condividi con i clienti e nell'estensione dei colleghi.",
      wsBrandName: 'Nome',
      wsBrandColor: 'Colore',
      wsBrandLogo: 'Logo (PNG, JPEG o WebP)',
      wsBrandSave: 'Salva marchio',
      wsBrandSaved: 'Marchio salvato.',
      wsLeave: 'Esci dallo spazio di lavoro',
      wsLeaveConfirm: 'Uscire dallo spazio di lavoro? I sottotitoli che hai condiviso restano disponibili ai colleghi.',
      wsReportTitle: 'Ultimi 30 giorni',
      wsReportSubtitles: 'Sottotitoli salvati',
      wsReportVideos: 'Video',
      wsReportLines: 'Righe tradotte',
      wsReportByMember: 'Per persona',
      wsReportByLanguage: 'Per lingua',
      wsLogTitle: 'Registro delle attività',
      wsLogExport: 'Esporta CSV',
      'log.workspace.created': 'Spazio di lavoro creato',
      'log.member.invited': 'Persona invitata',
      'log.member.joined': 'Invito accettato',
      'log.member.declined': 'Invito rifiutato',
      'log.member.role': 'Ruolo cambiato',
      'log.member.removed': 'Persona tolta',
      'log.member.left': 'Uscita dallo spazio di lavoro',
      'log.brand.updated': 'Marchio modificato',
      'log.seats.changed': 'Utenti in più modificati',
      'log.subtitle.saved': 'Sottotitolo salvato',
      'log.subtitle.deleted': 'Sottotitolo eliminato',
      'log.subtitle.shared': 'Link creato',
      'log.subtitle.unshared': 'Link disattivato',
      sharedBy: 'Salvato da',
      shareCreate: 'Condividi con un cliente',
      shareCopied: 'Link copiato. Chi lo riceve può vedere questi sottotitoli.',
      shareStop: 'Disattiva link',
      shareStopped: 'Link disattivato.',
      download: 'Scarica',
      supportTitle: 'Assistenza',
      supportNote: "L'assistente AI risponde 24 ore su 24 sull'uso di CaptionBoost. Per i pagamenti, o per parlare con una persona, scrivi a",
      supportPlaceholder: 'Scrivi la tua domanda',
      supportAsk: 'Chiedi',
      supportBusy: 'Rispondo...',
      supportPaidOnly: "L'assistente è incluso nei piani a pagamento.",

      // API e webhook, estensione
      extensionSignedIn: "Accesso effettuato. Torna su YouTube: l'estensione si collega da sola.",
      exportAs: 'Esporta',
      devTitle: 'API e webhook',
      devIntro: 'Traduci ed esporta i sottotitoli dai tuoi programmi. Inclusi nei piani Starter e Pro.',
      devSignIn: 'Accedi per creare la tua chiave API.',
      devPaidOnly: 'API e webhook sono inclusi nei piani a pagamento.',
      devKeyTitle: 'Chiave API',
      devKeyActive: 'Hai una chiave attiva. Per sicurezza non si può rivedere.',
      devKeyNone: 'Non hai una chiave attiva.',
      devKeyOnce: 'Copia ora la chiave: non potrai più rivederla.',
      devCreateKey: 'Crea chiave',
      devReplaceKey: 'Sostituisci chiave',
      devRevokeKey: 'Revoca chiave',
      devKeyRevoked: 'Chiave revocata.',
      devConfirmReplace: 'La chiave attuale smetterà subito di funzionare. Continuare?',
      devConfirmRevoke: 'I programmi che usano questa chiave smetteranno di funzionare. Continuare?',
      devWebhookLabel: 'Indirizzo https da avvisare quando viene salvato un sottotitolo. Lascia vuoto per disattivarlo.',
      devSaveWebhook: 'Salva e prova',
      devWebhookSecret: 'Segreto per verificare la firma:',
      devWebhookOk: "Salvato. Il tuo indirizzo ha risposto all'evento di prova.",
      devWebhookNoReply: "Salvato, ma il tuo indirizzo non ha risposto correttamente all'evento di prova.",
      devWebhookOff: 'Webhook disattivato.',
      devDocTranslate: 'Tradurre un video',
      devDocTranslateText: 'Scarica i sottotitoli da YouTube, li traduce e li salva nel tuo account. Se YouTube non li fornisce, invia i tuoi in "lines", come elenco di start ed end (in secondi) e text. Se "complete" è false alcune righe sono rimaste in lingua originale e non viene salvato nulla.',
      devDocList: 'Elencare i sottotitoli salvati',
      devDocListText: 'Restituisce id, video, lingua e numero di righe.',
      devDocExport: 'Esportare un sottotitolo',
      devDocExportText: 'Formati: json, srt, vtt, ass, sbv.',
      devDocWebhook: 'Ricevere i webhook',
      devDocWebhookText: "Quando salvi l'indirizzo inviamo un evento \"ping\", poi \"subtitles.saved\" per ogni sottotitolo salvato. Rispondi con uno stato 2xx entro 10 secondi: gli invii falliti non vengono ripetuti. Controlla la firma per essere sicuro che il messaggio arrivi da CaptionBoost.",

      // Collegamento con AgentCloud
      acIntro: 'Passa i sottotitoli ai tuoi agenti AI e lascia che leggano quelli che hai salvato.',
      acLinkedAs: 'Collegato. Account AgentCloud:',
      acGranted: 'I tuoi agenti possono leggere i sottotitoli salvati.',
      acLink: 'Collega AgentCloud',
      acUnlink: 'Scollega',
      acOutcomeConnected: "AgentCloud collegato. In I miei sottotitoli usa l'icona del robot per passare un video a un agente.",
      acOutcomeDenied: 'Collegamento annullato.',
      acOutcomeExpired: 'Collegamento scaduto. Riprova.',
      acFailed: 'AgentCloud non è disponibile in questo momento. Riprova.',
      acUnlinked: 'AgentCloud scollegato.',
      acUnlinkedHere: 'Scollegato da qui, ma AgentCloud non ha risposto: elimina la chiave “CaptionBoost” dal tuo account AgentCloud.',
      acHandoff: 'Passa a un agente',
      acClose: 'Chiudi',
      acCancel: 'Annulla',
      acNotConnected: 'Collega AgentCloud per far lavorare un agente su questo video: può scriverne un post, un articolo o un riassunto.',
      acNoAgents: 'Nel tuo account AgentCloud non ci sono agenti disponibili.',
      acPartial: "Il video è lungo: l'agente ha ricevuto solo la prima parte.",
      acCopy: 'Copia la risposta',
      acCopied: 'Copiato',
      acCopyFailed: 'Copia non riuscita. Seleziona il testo e copialo a mano.',
      acAgent: 'Agente',
      acYourAgents: 'I tuoi agenti',
      acOtherAgents: 'Altri agenti',
      acTask: 'Cosa deve fare?',
      acTaskPlaceholder: 'Scrivi un post LinkedIn su questo video',
      acWhatIsSent: 'Ad AgentCloud arrivano la tua richiesta e il titolo, il link e i sottotitoli del video. Usa i crediti di AgentCloud.',
      acSend: "Invia all'agente",
      acWorking: "L'agente sta lavorando...",
      acNeedsConfirmation: "L'agente vuole fare un'azione che va confermata. Continua dalla chat di AgentCloud.",
      acNoAnswer: 'AgentCloud non ha risposto. Riprova tra poco.',
      acEmptyAnswer: "L'agente non ha scritto una risposta. Riprova.",
      acInvalid: 'Scegli un agente e scrivi cosa deve fare.',
      acLinkInvalid: 'Questo link non è valido. Riparti da AgentCloud.',
      acConsentTitle: 'Collegare CaptionBoost ad AgentCloud?',
      acConsentRead: 'I tuoi agenti potranno leggere i sottotitoli che hai salvato, compresi quelli del tuo spazio di lavoro: titoli, link e testo.',
      acConsentLimits: 'Non potranno modificare o eliminare nulla, né vedere pagamenti e impostazioni.',
      acConsentStop: 'Puoi scollegarli quando vuoi dalle impostazioni di CaptionBoost o da AgentCloud.',
      acConsentWarning: 'Se non hai avviato tu il collegamento, scegli Annulla.',
    },
  }

  const t = (key: string): string => {
    // Un testo senza traduzione (es. un messaggio del server) resta com'è
    return translations[language]?.[key] ?? key
  }

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}
