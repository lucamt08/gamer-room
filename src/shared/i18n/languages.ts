// Les langues de Gamer Room, dans l'ordre où elles s'affichent. Une langue de plus = une ligne ici, une ligne dans
// main/appLanguage.ts (son fichier de textes), et son fichier dans locales/ (docs/fonctionnalites/langues.md).

export type LanguageId = 'fr' | 'en' | 'es' | 'de' | 'it' | 'pt' | 'nl' | 'pl' | 'tr' | 'ru' | 'ja' | 'zh'

export interface LanguageInfo {
  id: LanguageId
  /**
   * Son nom écrit DANS CETTE LANGUE, et jamais traduit : un joueur perdu dans une langue inconnue reconnaît toujours
   * la sienne dans la liste.
   */
  name: string
  /** « Revenir au français », écrit dans cette langue : le bouton de secours après un changement (LanguageSettings.tsx). */
  back: string
  /** Pour écrire les dates et les nombres (la région de Windows passe avant quand c'est la même langue). */
  locale: string
  /** Son nom pour Steam (paramètre « l= » de ses adresses). */
  steam: string
  /** Son nom pour GOG (paramètre « locale= »). */
  gog: string
  /** Son nom pour Epic (paramètre « locale= » et adresse des pages de son magasin). */
  epic: string
}

export const LANGUAGES: readonly LanguageInfo[] = [
  { id: 'fr', name: 'Français', back: 'Revenir au français', locale: 'fr-FR', steam: 'french', gog: 'fr-FR', epic: 'fr' }, // pas-a-traduire
  { id: 'en', name: 'English', back: 'Go back to English', locale: 'en-US', steam: 'english', gog: 'en-US', epic: 'en-US' },
  { id: 'es', name: 'Español', back: 'Volver al español', locale: 'es-ES', steam: 'spanish', gog: 'es-ES', epic: 'es-ES' },
  { id: 'de', name: 'Deutsch', back: 'Zurück zu Deutsch', locale: 'de-DE', steam: 'german', gog: 'de-DE', epic: 'de' },
  { id: 'it', name: 'Italiano', back: 'Torna all’italiano', locale: 'it-IT', steam: 'italian', gog: 'it-IT', epic: 'it' },
  { id: 'pt', name: 'Português (Brasil)', back: 'Voltar para o português', locale: 'pt-BR', steam: 'brazilian', gog: 'pt-BR', epic: 'pt-BR' },
  { id: 'nl', name: 'Nederlands', back: 'Terug naar het Nederlands', locale: 'nl-NL', steam: 'dutch', gog: 'en-US', epic: 'en-US' },
  { id: 'pl', name: 'Polski', back: 'Wróć do polskiego', locale: 'pl-PL', steam: 'polish', gog: 'pl-PL', epic: 'pl' },
  { id: 'tr', name: 'Türkçe', back: 'Türkçeye dön', locale: 'tr-TR', steam: 'turkish', gog: 'tr-TR', epic: 'tr' },
  { id: 'ru', name: 'Русский', back: 'Вернуть русский язык', locale: 'ru-RU', steam: 'russian', gog: 'ru-RU', epic: 'ru' },
  { id: 'ja', name: '日本語', back: '日本語に戻す', locale: 'ja-JP', steam: 'japanese', gog: 'ja-JP', epic: 'ja' },
  { id: 'zh', name: '简体中文', back: '切换回简体中文', locale: 'zh-CN', steam: 'schinese', gog: 'zh-Hans', epic: 'zh-CN' }
]

/** Le réglage du joueur : une langue, ou celle de Windows (« auto », au départ). */
export type LanguageChoice = LanguageId | 'auto'

export const isLanguage = (id: unknown): id is LanguageId => LANGUAGES.some((l) => l.id === id)

export const languageInfo = (id: LanguageId): LanguageInfo => LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0]

/**
 * La langue de Gamer Room qui correspond le mieux aux langues de Windows (« fr-CA », « pt-PT », « zh-Hant-TW »…, la
 * préférée d'abord). Aucune ne correspond : l'anglais, le plus compris.
 */
export function matchLanguage(systemLanguages: readonly string[]): LanguageId {
  for (const tag of systemLanguages) {
    const base = tag.toLowerCase().split(/[-_]/)[0]
    if (isLanguage(base)) return base
  }
  return 'en'
}

/** Les règles d'écriture des dates et des nombres : la région de Windows si elle parle cette langue (fr-CA, en-GB…). */
export function matchLocale(language: LanguageId, systemLanguages: readonly string[]): string {
  const regional = systemLanguages.find((tag) => tag.toLowerCase().startsWith(`${language}-`))
  // (le chinois traditionnel s'écrit autrement : on garde le simplifié, celui des textes de Gamer Room)
  if (!regional || language === 'zh') return languageInfo(language).locale
  try {
    return Intl.getCanonicalLocales(regional)[0] ?? languageInfo(language).locale
  } catch {
    return languageInfo(language).locale
  }
}
