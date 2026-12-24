// Barre du haut du hub : un bouton « Menu » (☰) tout à gauche, le logo, les onglets des PAGES (Carnet · Jeux ·
// Magasin : pages/PageTabs.tsx), le nombre de jeux, et à droite le BANDEAU
// (floors/HubBand.tsx : Rechercher, Amis, Son, Paramètres, Plein écran), le haut de la croix du hub.
// Le bouton Menu descend dans le menu sous le carrousel (floors/) ; ses trois barres se croisent alors (✕), et un 2e clic
// remonte sur le carrousel.
// Le bandeau, lui, s'allume avec « haut » depuis le carrousel (clavier et manette, voir App.tsx, onAction).
// À la manette, le bouton Menu s'efface : le stick vers le bas, ou le bouton Menu ☰ de la manette, font la même chose.
// Barre « discrète » (DA de la maquette, theme/da-classic.css) : le bouton Menu n'est plus que ses trois barres, le logo
// est empilé (GAMER au-dessus de ROOM), le nombre de jeux s'efface, et l'heure est tout à droite.

import { useEffect, useState, type ReactNode } from 'react'
import { locale, t, tn } from '@shared/i18n'
import { useLanguage } from '../i18n/language'

const timeNow = (): string => new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

/** L'heure, à droite de la barre (relue toutes les 5 s : elle change à la bonne minute, à 5 s près). */
function Clock() {
  const [time, setTime] = useState(timeNow)
  const lang = useLanguage() // (« 11:22 PM » en anglais, « 23:22 » en français : à réécrire tout de suite)
  useEffect(() => {
    setTime(timeNow())
    const timer = window.setInterval(() => setTime(timeNow()), 5000)
    return () => window.clearInterval(timer)
  }, [lang])
  return <span className="topbar-clock">{time}</span>
}

interface Props {
  /** Nombre de jeux de la bibliothèque affichée. */
  count: number
  /** On joue à la manette : le bouton Menu s'efface (le stick vers le bas fait la même chose). */
  padUi: boolean
  /** On est descendu dans le menu : le bouton devient ✕. */
  menuOpen: boolean
  /** Clic : descend dans le menu (ou remonte sur le carrousel). */
  onOpenMenu: () => void
  /** Le bandeau, à droite (HubBand.tsx). */
  band: ReactNode
  /** Les onglets des pages du hub, après le logo (pages/PageTabs.tsx). */
  pages?: ReactNode
}

export default function TopBar({ count, padUi, menuOpen, onOpenMenu, band, pages }: Props) {
  return (
    <header className={`topbar${padUi ? ' topbar-pad' : ''}`}>
      <button
        className={`btn topbar-menu${menuOpen ? ' is-open' : ''}`}
        onClick={onOpenMenu}
        title={menuOpen ? t('Revenir aux jeux') : t('Menu : ce jeu, nouveautés, bibliothèques, musique')}
      >
        <span className="topbar-menu-bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>{' '}
        <span className="topbar-menu-label">{t('Menu')}</span>
      </button>
      <h1 className="logo">
        GAMER<span>ROOM</span>
      </h1>
      {pages}
      <span className="count">
        {tn(count, '{n} jeu', '{n} jeux')}
      </span>
      <span className="spacer" />
      {band}
      <Clock />
    </header>
  )
}
