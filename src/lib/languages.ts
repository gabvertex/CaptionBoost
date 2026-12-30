const LANGUAGE_NAMES: Record<string, string> = {
  it: 'Italiano',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  ru: 'Русский',
  ja: '日本語',
  zh: '中文',
  ko: '한국어',
  ar: 'العربية',
  hi: 'हिन्दी',
  nl: 'Nederlands',
  pl: 'Polski',
  tr: 'Türkçe',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  id: 'Bahasa Indonesia',
  sv: 'Svenska',
  da: 'Dansk',
}

export function isSupportedLanguage(code: string): boolean {
  return Object.hasOwn(LANGUAGE_NAMES, code)
}

/** Nome leggibile della lingua; un codice sconosciuto ripiega sull'italiano. */
export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] || LANGUAGE_NAMES.it
}
