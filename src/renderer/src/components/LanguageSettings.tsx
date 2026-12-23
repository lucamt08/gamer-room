// Le choix de la langue : rubrique « Langue » des Paramètres (SettingsPanel.tsx) et premier démarrage
// (firstRun/WelcomeScreen.tsx). Tout est fait pour s'y retrouver même dans une langue qu'on ne lit pas :
//  - chaque langue est écrite DANS CETTE LANGUE (« Deutsch », « 日本語 »), jamais traduite ;
//  - après un changement, un bouton « Revenir au français » reste en haut, écrit dans la langue d'avant ;
//  - la rubrique a un globe (la seule avec une icône) et le mot « Language » à côté de son nom ;
//  - près de l'horloge, l'icône de Gamer Room a aussi un menu « Language » (main/background.ts).
// Le changement se voit tout de suite, sans fermer la fenêtre (i18n/language.ts).
import { useEffect, useState, type ReactElement } from 'react'
import { isLanguage, languageInfo, LANGUAGES, type LanguageChoice, type LanguageId, language, locale, t } from '@shared/i18n'
import TileIcon from '../home/TileIcon'
import './languageSettings.css'

/** La langue d'avant le dernier changement (retenue même si l'on ferme la fenêtre : on peut être perdu plus tard). */
interface Before {
  language: LanguageId
  /** Le réglage d'avant : une langue, ou « auto ». */
  choice: LanguageChoice
  at: number
}
const BEFORE_KEY = 'language-before'
/** Plusieurs langues essayées de suite (ms) : on garde la première, celle que le joueur comprend. */
const TRYING_MS = 10 * 60_000

function readBefore(): Before | null {
  try {
    const before = JSON.parse(localStorage.getItem(BEFORE_KEY) ?? 'null') as Before | null
    return before && isLanguage(before.language) && (before.choice === 'auto' || isLanguage(before.choice)) ? before : null
  } catch {
    return null
  }
}

function rememberBefore(choice: LanguageChoice): void {
  const last = readBefore()
  const now = Date.now()
  const before: Before = last && now - last.at < TRYING_MS ? { ...last, at: now } : { language: language(), choice, at: now }
  try {
    localStorage.setItem(BEFORE_KEY, JSON.stringify(before))
  } catch {
    // (pas de localStorage : seulement pas de bouton « Revenir »)
  }
}

/** Le nom d'une langue dans la langue affichée : « allemand », « German »… (vide si l'ordinateur ne le connaît pas). */
function translatedName(id: LanguageId): string {
  try {
    const code = id === 'zh' ? 'zh-Hans' : id === 'pt' ? 'pt-BR' : id
    const name = new Intl.DisplayNames([locale()], { type: 'language' }).of(code) ?? ''
    return name.charAt(0).toLocaleUpperCase(locale()) + name.slice(1)
  } catch {
    return ''
  }
}

export default function LanguageSettings({ choice, onChange }: { choice: LanguageChoice; onChange: (choice: LanguageChoice) => void }): ReactElement {
  /** La langue de Windows (celle d'« Automatique »). */
  const [system, setSystem] = useState<LanguageId | null>(null)
  useEffect(() => {
    void window.api.systemLanguage().then(setSystem)
  }, [])

  const before = readBefore()
  const pick = (next: LanguageChoice): void => {
    if (next === choice) return
    rememberBefore(choice)
    onChange(next)
  }

  const option = (id: LanguageChoice, name: string, hint: string, lang?: string): ReactElement => (
    <button
      key={id}
      type="button"
      role="radio"
      aria-checked={choice === id}
      className={`choice-item language-item${choice === id ? ' is-chosen' : ''}`}
      onClick={() => pick(id)}
    >
      <span className="choice-dot" aria-hidden="true" />
      <span className="settings-row-text">
        <span className="settings-row-label" lang={lang}>
          {name}
        </span>
        {hint && <span className="hint">{hint}</span>}
      </span>
    </button>
  )

  return (
    <div className="language-settings">
      {before && before.language !== language() && (
        <button
          type="button"
          className="settings-row language-back"
          lang={languageInfo(before.language).locale}
          onClick={() => {
            onChange(before.choice)
            localStorage.removeItem(BEFORE_KEY)
          }}
        >
          <span aria-hidden="true">↩</span>
          <span className="settings-row-label">{languageInfo(before.language).back}</span>
        </button>
      )}
      <div className="language-list" role="radiogroup" aria-label={t('Langue')}>
        {option(
          'auto',
          t('Automatique'),
          system ? t('La langue de Windows : {langue}', { langue: languageInfo(system).name }) : t('La langue de Windows')
        )}
        {LANGUAGES.map((l) => {
          const translated = translatedName(l.id)
          return option(l.id, l.name, l.id === language() || translated === l.name ? '' : translated, l.locale)
        })}
      </div>
    </div>
  )
}

/** Le nom de la rubrique : un globe, le mot dans la langue affichée, et « Language » pour qui ne la lit pas. */
export function LanguageLabel(): ReactElement {
  const word = t('Langue')
  return (
    <span className="language-label">
      <TileIcon name="globe" size={20} />
      <span>{word}</span>
      {word !== 'Language' && (
        <span className="language-label-english" lang="en">
          Language
        </span>
      )}
    </span>
  )
}
