// Le choix de la langue : rubrique « Langue » des Paramètres (SettingsPanel.tsx) et premier démarrage
// (firstRun/WelcomeScreen.tsx). Tout est fait pour s'y retrouver même dans une langue qu'on ne lit pas :
//  - chaque langue est écrite DANS CETTE LANGUE (« Deutsch », « 日本語 »), jamais traduite ;
//  - après un changement, un bouton « Revenir au français » reste en haut, écrit dans la langue d'avant ;
//  - la rubrique a un globe (la seule avec une icône) et le mot « Language » à côté de son nom ;
//  - près de l'horloge, l'icône de Gamer Room a aussi un menu « Language » (main/background.ts).
// Le changement se voit tout de suite, sans fermer la fenêtre (i18n/language.ts).
import { useEffect, useState, type ReactElement } from 'react'
import { languageInfo, LANGUAGES, type LanguageChoice, type LanguageId, language, t } from '@shared/i18n'
import TileIcon from '../home/TileIcon'
import { forgetBefore, readBefore, rememberBefore, translatedName } from '../i18n/languageBefore'
import './languageSettings.css'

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
            forgetBefore()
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
