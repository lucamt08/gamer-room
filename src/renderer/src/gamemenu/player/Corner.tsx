// Le LECTEUR du menu en jeu : les petits mots en haut à droite (« Rechercher », « Service », « Plein écran »), et « Retour » à gauche,
// à la souris seulement (la manette a son bouton).
import type { ReactElement, Ref } from 'react'
import { t } from '@shared/i18n'
import { openPage } from '../../panels/openPage'
import { Icon, type IconName } from '../icons'

export interface Word {
  id: 'search' | 'service' | 'full'
  label: string
  icon: IconName
  go: () => void
}

/** Changer de service de musique, ou en relier un : la page « Ta musique », qui ramène ici. */
export const serviceWord = (): Word => ({ id: 'service', label: t('Service¦de musique'), icon: 'sliders', go: () => openPage('service', {}, { id: 'music' }) })

/** `chosen` : le mot choisi à la manette ou au clavier (-1 : aucun). */
export function Corner({ ref, words, chosen }: { ref: Ref<HTMLDivElement>; words: Word[]; chosen: number }): ReactElement {
  return (
    <div ref={ref} className="mp-corner">
      {words.map((word, i) => (
        <button
          key={word.id}
          type="button"
          tabIndex={-1}
          className={`mp-word${i === chosen ? ' is-on' : ''}`}
          onClick={(event) => {
            event.stopPropagation()
            word.go()
          }}
        >
          <Icon name={word.icon} />
          {word.label}
        </button>
      ))}
    </div>
  )
}

/** `ref` : le lecteur dit quand on le voit. */
export function Back({ ref, small = false, onBack }: { ref?: Ref<HTMLButtonElement>; small?: boolean; onBack: () => void }): ReactElement {
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      className={small ? 'mp-less' : 'mp-word mp-back'}
      aria-label={t('Retour')}
      onClick={(event) => {
        event.stopPropagation()
        onBack()
      }}
    >
      <Icon name="left" />
      {!small && t('Retour')}
    </button>
  )
}
