// Barre du haut du hub : logo, nombre de jeux, et les boutons (Rechercher, Nouveautés, + Ajouter, + Jeux de ce PC,
// Vue d'ensemble, Gérer, Son, Paramètres, plein écran).
// Au clavier : « haut » depuis l'étagère (ou la 1re rangée du mur de jaquettes) monte ici,
// gauche / droite choisissent un bouton, Entrée le valide, bas / Échap redescendent (voir App.tsx, onAction).
// À la manette, les boutons s'effacent : le bouton Menu ☰ ouvre le menu rapide (QuickMenu.tsx), qui a les mêmes.

import { ICON_SOUND } from './soundIcons'

/** Les boutons de la barre, dans l'ordre (la manette s'y déplace avec gauche / droite). */
export const TOP_BUTTONS = ['search', 'news', 'media', 'add', 'pc', 'grid', 'manage', 'sound', 'settings', 'fullscreen'] as const
export type TopButton = (typeof TOP_BUTTONS)[number]

interface Props {
  /** Nombre de jeux de la bibliothèque affichée. */
  count: number
  /** Bouton choisi à la manette / au clavier (index dans TOP_BUTTONS), ou null. */
  focus: number | null
  /** Le mur de jaquettes est-il ouvert ? (bouton « Vue d'ensemble » allumé) */
  gridMode: boolean
  /** On joue à la manette : les boutons s'effacent (tout est dans le menu rapide, bouton Menu ☰, QuickMenu.tsx). */
  padUi: boolean
  onRun: (button: TopButton) => void
}

export default function TopBar({ count, focus, gridMode, padUi, onRun }: Props) {
  /** Classe d'un bouton : « pad-focus » quand il est choisi à la manette. */
  const cls = (button: TopButton, base: string): string =>
    focus !== null && TOP_BUTTONS[focus] === button ? `${base} pad-focus` : base

  return (
    <header className={`topbar${padUi ? ' topbar-pad' : ''}`}>
      <h1 className="logo">
        GAMER<span>ROOM</span>
      </h1>
      <span className="count">
        {count} jeu{count > 1 ? 'x' : ''}
      </span>
      <button
        className={cls('search', 'btn topbar-search')}
        onClick={() => onRun('search')}
        title="Chercher un jeu par son nom, même mal orthographié (Ctrl+F, clic du stick gauche à la manette)"
      >
        <span aria-hidden="true">⌕</span> Rechercher
      </button>
      <button
        className={cls('news', 'btn topbar-news')}
        onClick={() => onRun('news')}
        title="Nouveautés du moment : promos Steam, jeux gratuits Epic, sorties à venir et actus du jeu vidéo"
      >
        <span aria-hidden="true">✦</span> Nouveautés
      </button>
      <button
        className={cls('media', 'btn topbar-media')}
        onClick={() => onRun('media')}
        title="Musique et vocal : Spotify, Deezer, Apple Music, Discord… ouverts dans Gamer Room"
      >
        <span aria-hidden="true">♫</span> Musique
      </button>
      <span className="spacer" />
      <button className={cls('add', 'btn')} onClick={() => onRun('add')}>
        + Ajouter
      </button>
      <button
        className={cls('pc', 'btn')}
        onClick={() => onRun('pc')}
        title="Ajouter tous les jeux de ce PC, quel que soit le launcher : Steam, Epic Games, Battle.net, GOG, Riot Games et jeux sans launcher"
      >
        + Jeux de ce PC
      </button>
      <button
        className={cls('grid', `btn${gridMode ? ' btn-active' : ''}`)}
        onClick={() => onRun('grid')}
        title="Voir beaucoup de jeux d'un coup (LT / RT à la manette, touche Z, Ctrl + molette)"
      >
        ▦ Vue d'ensemble
      </button>
      <button className={cls('manage', 'btn')} onClick={() => onRun('manage')} title="Supprimer plusieurs jeux d'un coup">
        Gérer
      </button>
      <button
        className={cls('sound', 'btn topbar-sound')}
        onClick={() => onRun('sound')}
        title="Son : volume et sortie (casque, enceintes, écran…)"
        aria-label="Son"
      >
        {ICON_SOUND}
      </button>
      <button className={cls('settings', 'btn')} onClick={() => onRun('settings')}>
        Paramètres
      </button>
      <button className={cls('fullscreen', 'btn btn-ghost')} onClick={() => onRun('fullscreen')} title="Plein écran (F11)">
        ⛶
      </button>
    </header>
  )
}
