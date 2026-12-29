// La langue d'avant le dernier changement : de quoi proposer « Revenir au français » à qui s'est perdu dans une langue qu'il
// ne lit pas (components/LanguageSettings.tsx, panels/settings/inside.tsx). Et le nom d'une langue dans celle qui est affichée.
import { isLanguage, language, locale, type LanguageChoice, type LanguageId } from '@shared/i18n'

/** Retenue même si l'on ferme la fenêtre : on peut être perdu plus tard. */
export interface Before {
  language: LanguageId
  /** Le réglage d'avant : une langue, ou « auto ». */
  choice: LanguageChoice
  at: number
}
const BEFORE_KEY = 'language-before'
/** Plusieurs langues essayées de suite (ms) : on garde la première, celle que le joueur comprend. */
const TRYING_MS = 10 * 60_000

export function readBefore(): Before | null {
  try {
    const before = JSON.parse(localStorage.getItem(BEFORE_KEY) ?? 'null') as Before | null
    return before && isLanguage(before.language) && (before.choice === 'auto' || isLanguage(before.choice)) ? before : null
  } catch {
    return null
  }
}

export function rememberBefore(choice: LanguageChoice): void {
  const last = readBefore()
  const now = Date.now()
  const before: Before = last && now - last.at < TRYING_MS ? { ...last, at: now } : { language: language(), choice, at: now }
  try {
    localStorage.setItem(BEFORE_KEY, JSON.stringify(before))
  } catch {
    // (pas de localStorage : seulement pas de bouton « Revenir »)
  }
}

export const forgetBefore = (): void => localStorage.removeItem(BEFORE_KEY)

/** Le nom d'une langue dans la langue affichée : « allemand », « German »… (vide si l'ordinateur ne le connaît pas). */
export function translatedName(id: LanguageId): string {
  try {
    const code = id === 'zh' ? 'zh-Hans' : id === 'pt' ? 'pt-BR' : id
    const name = new Intl.DisplayNames([locale()], { type: 'language' }).of(code) ?? ''
    return name.charAt(0).toLocaleUpperCase(locale()) + name.slice(1)
  } catch {
    return ''
  }
}
