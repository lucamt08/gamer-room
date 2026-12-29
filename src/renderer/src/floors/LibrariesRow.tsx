// La ligne « BIBLIOTHÈQUES » du menu sous le hub (le joueur l'ajoute s'il veut : elles sont aussi en haut du hub) : un éventail
// de jaquettes par bibliothèque affichée, puis de quoi ajouter un jeu.
import type { ReactElement } from 'react'
import { t, tn } from '@shared/i18n'
import { Choice } from './Choice'
import { Fan } from './libraryDrawings'
import { useMenuContent } from './menuContent'
import { lineRoom, lineSize } from './motion'

/** La place d'un éventail (en % de la hauteur de l'écran), et au plus combien on en montre. */
const FAN = { wide: 24.4, small: 19, most: 6 }

export default function LibrariesRow(): ReactElement {
  const { libraries, actions } = useMenuContent()
  const size = lineSize()
  // (autant qu'il en tient, « Ajouter un jeu » compris)
  const fit = Math.floor((lineRoom() + 2) / (size === ' is-small' ? FAN.small : FAN.wide)) - 1
  const shown = libraries
    .map((library, index) => ({ library, index }))
    .filter(({ library }) => library.count > 0)
    .slice(0, Math.min(FAN.most, Math.max(2, fit)))
  return (
    <div className={`hm-fans${size}`}>
      {shown.map(({ library, index }, n) => (
        <Choice key={library.id} k={library.id} verb={t('Voir')} first={n === 0} onPress={() => actions.current.openLibraryPage(index)} className="is-fan">
          <Fan covers={library.covers ?? []} label={library.label} sub={tn(library.count, '{n} jeu', '{n} jeux')} />
        </Choice>
      ))}
      <Choice k="add" verb={t('Ajouter un jeu')} first={shown.length === 0} onPress={() => actions.current.openPcImport()} className="is-fan">
        <Fan covers={[]} label={t('Ajouter un jeu')} plus />
      </Choice>
    </div>
  )
}
