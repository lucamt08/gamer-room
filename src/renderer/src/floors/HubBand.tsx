// Affichage du BANDEAU du hub (liste dans bandList.ts, navigation dans App.tsx) : en haut à droite, dans la barre du
// haut (TopBar.tsx). Le haut de la croix du hub : au-dessus du carrousel, « toi et l'appli ».
//  - au repos, à la manette : une petite rangée d'icônes discrètes (un point de couleur signale du neuf : un ami en
//    ligne, une invitation). Au clavier et à la souris, leurs noms sont toujours écrits (la souris ne doit pas voir les
//    cases bouger sous elle) ;
//  - stick vers le haut depuis le carrousel : le bandeau S'ALLUME, les noms se déplient, la case choisie s'allume et
//    son tiroir se déroule dessous tout seul, sans rien valider (une liste dans du verre, alignée sur son bord droit :
//    le bandeau est à droite de l'écran, ses tiroirs ne sortent jamais de l'écran) ;
//  - bas entre dans le tiroir et le descend ; l'élément choisi s'allume, la case reste « parent ».
// À la souris : survoler une case montre son tiroir, clic = l'ouvrir (Rechercher, Plein écran) ; clic sur un élément du
// tiroir = le choisir.

import type { CSSProperties, MouseEvent } from 'react'
import FloorIcon from './FloorIcon'
import type { BandEntry } from './bandList'
import './band.css'

interface Props {
  entries: BandEntry[]
  /** La case choisie (null : le bandeau dort, on est ailleurs dans le hub). */
  focus: number | null
  /** Dans le tiroir de la case choisie : l'élément choisi (-1 = on est sur la case elle-même). */
  item: number
  /** Allumé à la manette ou au clavier (stick vers le haut) : noms dépliés, le carrousel recule un peu. */
  awake: boolean
  /** On joue à la manette : au repos, seulement les icônes. */
  padUi: boolean
  /** La souris passe sur une case (null : elle quitte le bandeau). */
  onHover: (index: number | null) => void
  /** La souris passe sur un élément d'un tiroir. */
  onItemHover: (index: number, item: number) => void
  onRun: (index: number) => void
  onRunItem: (index: number, item: number) => void
}

/** La souris a vraiment bougé (pas un faux mouvement envoyé quand quelque chose glisse sous elle). */
const moved = (e: MouseEvent): boolean => e.movementX !== 0 || e.movementY !== 0

export default function HubBand({ entries, focus, item, awake, padUi, onHover, onItemHover, onRun, onRunItem }: Props) {
  return (
    <nav
      className={`hub-band${awake ? ' is-awake' : ''}${padUi ? ' is-pad' : ''}`}
      aria-label="Rechercher, amis, son, paramètres, joueur"
      onMouseLeave={() => onHover(null)}
    >
      {entries.map((entry, i) => {
        const chosen = focus === i
        const inside = chosen && item >= 0
        return (
          <div
            key={entry.id}
            className={`band-slot${chosen ? ' is-open' : ''}${inside ? ' is-inside' : ''}`}
            style={{ '--i': i } as CSSProperties}
          >
            <button
              type="button"
              tabIndex={-1}
              className={`band-pill${chosen && !inside ? ' pad-focus' : ''}${inside ? ' is-parent' : ''}`}
              onMouseMove={(e) => {
                if ((!chosen || inside) && moved(e)) onHover(i)
              }}
              onClick={() => onRun(i)}
            >
              <span className="band-icon">
                <FloorIcon name={entry.icon} size={22} />
                {entry.badge && <span className="band-dot" />}
              </span>
              {/* (le nom et la pastille se plient ensemble : seulement l'icône au repos, à la manette) */}
              <span className="band-label">
                <span className="band-label-inner">
                  {entry.label}
                  {entry.badge && <span className="band-badge">{entry.badge}</span>}
                </span>
              </span>
            </button>
            {entry.items && (
              <div className="band-drawer glass" aria-hidden={!chosen}>
                {/* (une seule boîte dedans : le tiroir se déroule en faisant grandir sa hauteur, band.css) */}
                <div className="band-drawer-list">
                  {entry.items.length === 0 && <p className="band-empty">{entry.emptyText}</p>}
                  {entry.items.map((tile, j) => (
                    <button
                      key={tile.id}
                      type="button"
                      tabIndex={-1}
                      className={`band-item${inside && j === item ? ' pad-focus' : ''}${tile.checked ? ' is-checked' : ''}`}
                      style={{ '--j': j } as CSSProperties}
                      onMouseMove={(e) => {
                        if (chosen && !(inside && j === item) && moved(e)) onItemHover(i, j)
                      }}
                      onClick={() => onRunItem(i, j)}
                    >
                      {tile.icon && <FloorIcon name={tile.icon} size={22} />}
                      <span className="band-item-text">
                        <span className="band-item-label">{tile.label}</span>
                        {tile.sub && <span className="band-item-sub">{tile.sub}</span>}
                      </span>
                      {tile.badge && <span className="band-badge">{tile.badge}</span>}
                      {tile.checked && <span className="band-check" aria-label="choisi" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
