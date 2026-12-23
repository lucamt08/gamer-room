// L'accueil de la DA « Pop » : simple, rond et joyeux, sur un fond UNI (pas de grande image).
//
//  - au milieu : la rangée de grandes tuiles carrées (PopRow.tsx), le nom du jeu choisi écrit au-dessus ;
//  - dessous : la barre d'icônes rondes (PopDock.tsx) : Nouveautés, Musique, Paramètres… « Bas » y descend ;
//  - en haut à droite : rechercher, son, plein écran et l'heure (home/StatusPill.tsx ; « haut » y monte) ;
//  - en bas : un trait fin, et la légende des contrôles (posée par AppConsole.tsx).
// La navigation est dans AppConsole.tsx : ce composant ne fait qu'afficher.

import type { HomeProps } from '../home/homeProps'
import StatusPill from '../home/StatusPill'
import PopRow from './PopRow'
import PopDock from './PopDock'
import '../home/home.css'
import './pop.css'
import { t } from '@shared/i18n'

export default function HomePop(props: HomeProps) {
  const down = props.zone === 'sections'
  const dock = props.sections[0]

  return (
    <div
      className={`home pop${down ? ' pop-down' : ''}`}
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 20) props.onScrollTo(e.deltaY > 0)
      }}
    >
      <StatusPill
        onSearch={props.onSearch}
        onSound={props.onSound}
        onFullscreen={props.onFullscreen}
        focus={props.zone === 'top' ? props.topIndex : -1}
      />

      <PopRow
        games={props.games}
        focus={props.zone === 'row' ? props.rowIndex : -1}
        anchor={props.rowIndex}
        playingId={props.playingId}
        installProgress={props.installProgress}
        onPick={props.onPickGame}
        onOpenLibrary={props.onOpenLibrary}
        edge={props.edge}
      />
      {props.games.length === 0 && (
        <p className="pop-empty">{t('Ta bibliothèque est vide : ajoute tes jeux avec « Jeux de ce PC », dans la barre juste en dessous.')}</p>
      )}

      {dock && <PopDock section={dock} focus={down ? props.tileIndex : -1} onPick={props.onPickTile} />}

      <span className="pop-footer-line" aria-hidden="true" />
    </div>
  )
}
