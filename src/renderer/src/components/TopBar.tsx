// Barre du haut du hub : un bouton « Menu » (☰) tout à gauche, le logo, le nombre de jeux, et le bouton plein écran
// à droite. Le bouton Menu ouvre le menu rapide (QuickMenu.tsx, qui s'ouvre aussi sur la gauche) : Rechercher,
// Nouveautés, Collection, Partie vocale, Musique, + Ajouter, + Jeux de ce PC, Vue d'ensemble, Gérer, Son, Paramètres : la même chose à la
// souris, au clavier et à la manette.
// Au clavier : « haut » depuis l'étagère (ou la 1re rangée du mur de jaquettes) monte sur ce bouton, Entrée l'ouvre,
// bas / Échap redescendent (voir App.tsx, onAction).
// À la manette, le bouton s'efface : le bouton Menu ☰ de la manette ouvre le même menu.

/** Les lignes du menu, dans l'ordre (QuickMenu.tsx ; l'action de chacune est dans runTopButton, App.tsx). */
export const TOP_BUTTONS = ['search', 'news', 'collection', 'friends', 'media', 'add', 'pc', 'grid', 'manage', 'sound', 'settings'] as const
export type TopButton = (typeof TOP_BUTTONS)[number]

interface Props {
  /** Nombre de jeux de la bibliothèque affichée. */
  count: number
  /** Le bouton est choisi au clavier. */
  focus: boolean
  /** On joue à la manette : le bouton s'efface (le bouton Menu ☰ de la manette ouvre le même menu). */
  padUi: boolean
  /** Clic : ouvre le menu (QuickMenu.tsx). */
  onOpenMenu: () => void
  /** Clic sur le plein écran (F11). */
  onToggleFullscreen: () => void
}

export default function TopBar({ count, focus, padUi, onOpenMenu, onToggleFullscreen }: Props) {
  return (
    <header className={`topbar${padUi ? ' topbar-pad' : ''}`}>
      <button
        className={`btn topbar-menu${focus ? ' pad-focus' : ''}`}
        onClick={onOpenMenu}
        title="Menu : rechercher, nouveautés, musique, ajouter des jeux, paramètres…"
      >
        <span aria-hidden="true">☰</span> Menu
      </button>
      <h1 className="logo">
        GAMER<span>ROOM</span>
      </h1>
      <span className="count">
        {count} jeu{count > 1 ? 'x' : ''}
      </span>
      <span className="spacer" />
      <button className="btn btn-ghost" onClick={onToggleFullscreen} title="Plein écran (F11)">
        ⛶
      </button>
    </header>
  )
}
