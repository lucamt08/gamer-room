// Menu rapide : le bouton Menu (☰, « Start » / « Options ») de la manette ouvre ce menu de verre sur la gauche.
// Il rassemble tout ce qui est dans la barre du haut (faite pour la souris) : Rechercher, Nouveautés, Ajouter,
// Son, Paramètres… À la manette : haut / bas pour choisir, A pour valider, B ou Menu pour refermer
// (App.tsx, onAction). À la souris : le bouton « Menu » de la barre du haut l'ouvre (focus = -1 : aucune ligne
// allumée), on clique une ligne, et un clic à côté le referme.
// La fenêtre ouverte depuis le menu naît de la ligne choisie (morph.ts : elle part de « .pad-focus ») : c'est
// pour ça que le menu reste affiché le temps de son fondu de fermeture.

import { useEffect, useState, type ReactNode } from 'react'
import type { TopButton } from './TopBar'
import { ICON_SOUND } from './soundIcons'
import ControlHints from './ControlHints'

/** Une ligne du menu : un bouton de la barre du haut, ou « Forcer la fermeture » du jeu en cours. */
export type MenuItem = TopButton | 'kill'

/** Durée du fondu de fermeture (ms), comme .quick-menu-closing dans styles.css. */
const CLOSE_MS = 260

const ITEMS: Record<MenuItem, { label: string; icon: ReactNode; danger?: boolean; hint?: string }> = {
  search: { label: 'Rechercher un jeu', icon: '⌕', hint: 'Chercher un jeu par son nom, même mal orthographié (Ctrl+F, clic du stick gauche à la manette)' },
  news: { label: 'Nouveautés', icon: '✦', hint: 'Promos Steam, jeux gratuits Epic, sorties à venir et actus du jeu vidéo' },
  collection: { label: 'Collection', icon: '▤', hint: 'Tous tes jeux sur une étagère : ceux du PC et ceux joués sur PS4 / PS5 (compte PlayStation)' },
  friends: { label: 'Partie vocale', icon: '🎧', hint: 'Tes amis Gamer Room, et parler avec eux (aussi : maintenir le bouton central de la manette)' },
  media: { label: 'Musique et vocal', icon: '♫', hint: 'Spotify, Deezer, Apple Music, Discord… ouverts dans Gamer Room' },
  add: { label: 'Ajouter un jeu (.exe)', icon: '+' },
  pc: { label: 'Jeux de ce PC', icon: '⌂', hint: 'Ajouter tous les jeux de ce PC : Steam, Epic Games, Battle.net, GOG, Riot Games et jeux sans launcher' },
  grid: { label: "Vue d'ensemble", icon: '▦', hint: "Voir beaucoup de jeux d'un coup (LT / RT à la manette, touche Z, Ctrl + molette)" },
  manage: { label: 'Gérer la bibliothèque', icon: '☰', hint: "Supprimer plusieurs jeux d'un coup" },
  sound: { label: 'Son', icon: ICON_SOUND, hint: 'Volume et sortie (casque, enceintes, écran…)' },
  settings: { label: 'Paramètres', icon: '⚙' },
  kill: { label: 'Forcer la fermeture du jeu', icon: '✕', danger: true }
}

interface Props {
  /** Lignes affichées, dans l'ordre. */
  items: MenuItem[]
  /** Ligne choisie à la manette / au clavier, -1 = ouvert à la souris (aucune ligne), null = menu fermé. */
  focus: number | null
  /** Vue d'ensemble ouverte : sa ligne est allumée. */
  gridMode: boolean
  onRun: (item: MenuItem) => void
  onClose: () => void
}

export default function QuickMenu({ items, focus, gridMode, onRun, onClose }: Props) {
  const open = focus !== null
  // Le menu reste affiché pendant son fondu de fermeture
  const [shown, setShown] = useState(open)
  // Dernière ligne choisie : gardée pendant la fermeture (la fenêtre ouverte naît d'elle)
  const [lastFocus, setLastFocus] = useState(0)
  useEffect(() => {
    if (open) {
      setShown(true)
      return
    }
    const timer = setTimeout(() => setShown(false), CLOSE_MS)
    return () => clearTimeout(timer)
  }, [open])
  useEffect(() => {
    if (focus !== null) setLastFocus(focus)
  }, [focus])

  if (!shown && !open) return null
  const current = focus ?? lastFocus
  return (
    <div className={`quick-menu-layer${open ? '' : ' quick-menu-closing'}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <nav className="quick-menu glass" aria-label="Menu">
        <div className="quick-menu-title">Menu</div>
        <ul>
          {items.map((item, index) => {
            const { label, icon, danger, hint } = ITEMS[item]
            const classes = [
              'quick-menu-item',
              index === current ? 'pad-focus' : '',
              danger ? 'quick-menu-danger' : '',
              item === 'grid' && gridMode ? 'quick-menu-on' : ''
            ]
            return (
              <li key={item}>
                <button type="button" tabIndex={-1} className={classes.filter(Boolean).join(' ')} title={hint} onClick={() => onRun(item)}>
                  <span className="quick-menu-icon" aria-hidden="true">
                    {icon}
                  </span>
                  {label}
                </button>
              </li>
            )
          })}
        </ul>
        <ControlHints
          placement="inline"
          className="quick-menu-hints"
          hints={[
            { pad: 'face-down', label: 'Choisir', keys: ['Entrée'] },
            { pad: 'face-right', label: 'Fermer', keys: ['Échap'] }
          ]}
        />
      </nav>
    </div>
  )
}
