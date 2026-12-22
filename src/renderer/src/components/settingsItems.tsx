// Les briques de la fenêtre Paramètres (SettingsPanel.tsx), rangée comme sur une console :
//  - à gauche, les rubriques (Général, Apparence…) ;
//  - à droite, la liste des réglages de la rubrique : une LIGNE par réglage, avec sa valeur actuelle en clair ;
//    A (ou un clic) sur une ligne ouvre sa petite page, où l'on choisit ; B revient à la liste.
//  - un réglage oui / non est un interrupteur directement dans la liste (pas besoin de page).
// Chaque rubrique décrit ses lignes avec `SettingsItem` (GeneralSettings.tsx, AppearanceSettings.tsx,
// InputSettings.tsx). Tout ce qu'on change est enregistré tout seul (`update`, voir SettingsPanel.tsx).
import type { ReactNode } from 'react'
import type { Settings } from '@shared/types'

/** Ce qu'une rubrique reçoit pour dessiner ses réglages. */
export interface SettingsContext {
  settings: Settings
  /**
   * Change des réglages : ils s'appliquent et s'enregistrent tout seuls.
   * `typing` : un champ de texte, enregistré quand on arrête d'écrire ; `local` : affiché mais pas encore enregistré
   * (ex. une adresse pas finie) ; `now` : tout de suite, sans la petite attente (la langue).
   */
  update: (patch: Partial<Settings>, mode?: 'typing' | 'local' | 'now') => void
}

/** Une ligne de la liste d'une rubrique. */
export type SettingsItem =
  /** Une ligne qui ouvre sa page (A / clic) : son nom, sa valeur actuelle, et ce que montre la page. */
  | { kind: 'page'; id: string; label: string; value?: string; render: () => ReactNode }
  /** Un interrupteur oui / non, directement dans la liste. */
  | { kind: 'switch'; id: string; label: string; hint?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }
  /** Une ligne qui fait une action (ouvrir une autre fenêtre, chercher une mise à jour…). */
  | { kind: 'action'; id: string; label: string; value?: string; run: () => void }
  /** Un petit titre au-dessus d'un groupe de lignes. */
  | { kind: 'heading'; id: string; label: string }
  /** Un contenu à part (ex. la liste des bibliothèques), posé tel quel. */
  | { kind: 'node'; id: string; node: ReactNode }

/** Ligne qui ouvre une page : « Nom ………… valeur › ». */
export function SettingsRow({ id, label, value, onOpen }: { id: string; label: string; value?: string; onOpen: () => void }) {
  return (
    <button type="button" className="settings-row" data-row={id} onClick={onOpen}>
      <span className="settings-row-label">{label}</span>
      {value && <span className="settings-row-value">{value}</span>}
      <span className="settings-row-chevron" aria-hidden="true">
        ›
      </span>
    </button>
  )
}

/** Ligne qui fait une action : comme une ligne de page, sans la flèche. */
export function SettingsAction({ id, label, value, run }: { id: string; label: string; value?: string; run: () => void }) {
  return (
    <button type="button" className="settings-row" data-row={id} onClick={run}>
      <span className="settings-row-label">{label}</span>
      {value && <span className="settings-row-value">{value}</span>}
    </button>
  )
}

/** Interrupteur oui / non : toute la ligne est le bouton (A ou un clic l'allume / l'éteint). */
export function SettingsSwitch({
  id,
  label,
  hint,
  on,
  disabled,
  onChange
}: {
  id?: string
  label: string
  hint?: string
  on: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      className={`settings-row settings-switch${on ? ' is-on' : ''}`}
      data-row={id}
      onClick={() => onChange(!on)}
    >
      <span className="settings-row-text">
        <span className="settings-row-label">{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </span>
      <span className="settings-switch-track" aria-hidden="true">
        <span />
      </span>
    </button>
  )
}

/** Un choix d'une liste (style du hub…), avec la phrase qui l'explique. */
export interface Choice<T extends string> {
  id: T
  label: string
  hint: string
}

/**
 * Liste de choix, l'un sous l'autre, chacun avec sa phrase d'explication : on voit tout d'un coup d'œil.
 * Le choix s'applique tout de suite (on reste sur la page pour en essayer d'autres ; B revient).
 */
export function ChoiceList<T extends string>({
  label,
  choices,
  value,
  onChange
}: {
  label: string
  choices: Choice<T>[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="choice-list" role="radiogroup" aria-label={label}>
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={value === choice.id}
          className={`choice-item${value === choice.id ? ' is-chosen' : ''}`}
          onClick={() => onChange(choice.id)}
        >
          <span className="choice-dot" aria-hidden="true" />
          <span className="settings-row-text">
            <span className="settings-row-label">{choice.label}</span>
            <span className="hint">{choice.hint}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
