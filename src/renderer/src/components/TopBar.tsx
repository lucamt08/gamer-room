// Barre du haut du hub : un bouton « Menu » (☰) tout à gauche, le logo, le nombre de jeux, et le bouton plein écran
// à droite. Le bouton Menu descend dans les étages du hub, sur les Raccourcis (floors/) : Rechercher, Nouveautés,
// Partie vocale, Musique, Jeux de ce PC, Vue d'ensemble, Son, Paramètres… ; un 2e clic remonte sur le carrousel.
// Au clavier : « haut » depuis l'étagère (ou la 1re rangée du mur de jaquettes) monte sur ce bouton, Entrée l'ouvre,
// bas / Échap redescendent (voir App.tsx, onAction).
// À la manette, le bouton s'efface : le stick vers le bas, ou le bouton Menu ☰ de la manette, mènent aux étages.

interface Props {
  /** Nombre de jeux de la bibliothèque affichée. */
  count: number
  /** Le bouton est choisi au clavier. */
  focus: boolean
  /** On joue à la manette : le bouton s'efface (le stick vers le bas mène aux étages). */
  padUi: boolean
  /** Clic : descend dans les étages (ou remonte sur le carrousel). */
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
        title="Menu : rechercher, nouveautés, musique, bibliothèques, paramètres…"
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
