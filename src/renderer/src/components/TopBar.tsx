// Barre du haut du hub : un bouton « Menu » (☰) tout à gauche, le logo, le nombre de jeux, et à droite le BANDEAU
// (floors/HubBand.tsx : Rechercher, Amis, Son, Paramètres, Plein écran), le haut de la croix du hub.
// Le bouton Menu descend dans les étages du hub (floors/), sous le carrousel ; un 2e clic remonte sur le carrousel.
// Le bandeau, lui, s'allume avec « haut » depuis le carrousel (clavier et manette, voir App.tsx, onAction).
// À la manette, le bouton Menu s'efface : le stick vers le bas, ou le bouton Menu ☰ de la manette, mènent aux étages.

import type { ReactNode } from 'react'

interface Props {
  /** Nombre de jeux de la bibliothèque affichée. */
  count: number
  /** On joue à la manette : le bouton Menu s'efface (le stick vers le bas mène aux étages). */
  padUi: boolean
  /** Clic : descend dans les étages (ou remonte sur le carrousel). */
  onOpenMenu: () => void
  /** Le bandeau, à droite (HubBand.tsx). */
  band: ReactNode
}

export default function TopBar({ count, padUi, onOpenMenu, band }: Props) {
  return (
    <header className={`topbar${padUi ? ' topbar-pad' : ''}`}>
      <button
        className="btn topbar-menu"
        onClick={onOpenMenu}
        title="Menu : ce jeu, nouveautés, bibliothèques, musique"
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
      {band}
    </header>
  )
}
