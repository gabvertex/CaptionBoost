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

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  // Il server non conosce la lingua del visitatore: parte da 'en' e il browser
  // si allinea dopo l'idratazione, senza differenze nell'HTML.
  const language = useSyncExternalStore(subscribe, readLanguage, () => 'en')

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
      faq3a: 'SRT, VTT, ASS, SBV and JSON for custom integrations.',
      faq4q: 'How do I protect my privacy?',
      faq4a: 'Local processing is available; in the cloud we minimize logs and follow security best practices.',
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
      exportSrt: 'Export SRT',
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

      // Forgot / Reset password
      enterEmailReset: 'Enter your email to receive a reset code',
      resetCodeSentFallback: 'Reset code sent to your email.',
      checkInboxCode: 'Check your inbox and spam folder: the email can take a couple of minutes. Then enter the code on the next page.',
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
      faq3a: 'SRT, VTT, ASS, SBV e JSON per integrazioni personalizzate.',
      faq4q: 'Come proteggere la mia privacy?',
      faq4a: "L'elaborazione locale è disponibile; nel cloud minimizziamo i log e seguiamo le migliori pratiche di sicurezza.",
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
      exportSrt: 'Esporta SRT',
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
      checkInboxCode: "Controlla la posta e lo spam: l'email può metterci un paio di minuti. Poi inserisci il codice nella pagina successiva.",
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
