// Affichage du BANDEAU du hub (liste dans bandList.ts, navigation dans App.tsx) : en haut à droite, dans la barre du
// haut (TopBar.tsx). Le haut de la croix du hub : au-dessus du carrousel, « toi et l'appli ».
//  - au repos, à la manette : une petite rangée d'icônes discrètes (un point de couleur signale du neuf : un ami en
//    ligne, une invitation). Au clavier et à la souris, leurs noms sont toujours écrits (la souris ne doit pas voir les
//    cases bouger sous elle) ;
//  - stick vers le haut depuis le carrousel : le bandeau S'ALLUME, les noms se déplient, la case choisie s'allume et
//    son tiroir se déroule dessous tout seul, sans rien valider (une liste dans du verre, alignée sur son bord droit :
//    le bandeau est à droite de l'écran, ses tiroirs ne sortent jamais de l'écran) ;
//  - bas entre dans le tiroir et le descend ; l'élément choisi s'allume, la case reste « parent ».
// À la souris : se POSER sur une case montre son tiroir (passer vite dessus ne fait rien : sinon des tiroirs à moitié
// déroulés clignotaient sous le bandeau), clic = l'ouvrir tout de suite ; clic sur un élément du tiroir = le choisir.
// La souris peut descendre dans le tiroir sans qu'il se referme : il attend un peu quand elle sort (LEAVE_GRACE_MS), et
// une case voisine traversée en descendant vers lui ne le remplace pas (elle doit s'y poser).

import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import FloorIcon from './FloorIcon'
import type { BandEntry } from './bandList'
import './band.css'
import { t } from '@shared/i18n'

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

/** La souris « se pose » sur une case : entre deux regards (toutes les INTENT_CHECK_MS), elle a bougé de moins de
 *  INTENT_STILL_PX pixels. (Elle ne fait que passer : elle va bien plus vite que ça.) */
const INTENT_CHECK_MS = 80
const INTENT_STILL_PX = 14
/** La souris sort du bandeau et de son tiroir : le tiroir attend avant de se replier (elle revient, ou elle passe
 *  juste l'espace entre la case et le tiroir en biais). */
const LEAVE_GRACE_MS = 320

/** L'anneau qui se remplit autour de la flèche des téléchargements. */
function BandRing({ progress, waiting, paused }: NonNullable<BandEntry['ring']>) {
  return (
    <svg className={`band-ring${waiting ? ' is-waiting' : ''}${paused ? ' is-paused' : ''}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle className="band-ring-track" cx="18" cy="18" r="16" />
      <circle className="band-ring-fill" cx="18" cy="18" r="16" pathLength={100} style={{ strokeDashoffset: 100 - progress }} />
    </svg>
  )
}

export default function HubBand({ entries, focus, item, awake, padUi, onHover, onItemHover, onRun, onRunItem }: Props) {
  // Où est la souris (pour savoir si elle se pose), la case qui attend qu'elle s'y pose, le repli qui attend
  const pointer = useRef({ x: 0, y: 0 })
  const waiting = useRef<{ index: number; timer: number } | null>(null)
  const leaving = useRef(0)
  // (les minuteries appellent toujours la DERNIÈRE version de onHover : celle d'App.tsx connaît l'état du moment)
  const hover = useRef(onHover)
  hover.current = onHover

  const stopWaiting = (): void => {
    if (waiting.current) window.clearTimeout(waiting.current.timer)
    waiting.current = null
  }
  useEffect(
    () => () => {
      stopWaiting()
      window.clearTimeout(leaving.current)
    },
    []
  )

  /** Choisit la case `index` dès que la souris s'y pose (pas si elle ne fait que passer dessus). */
  const chooseWhenStill = (index: number): void => {
    if (waiting.current?.index === index) return
    stopWaiting()
    let last = { ...pointer.current }
    const look = (): void => {
      const now = pointer.current
      if (Math.hypot(now.x - last.x, now.y - last.y) <= INTENT_STILL_PX) {
        waiting.current = null
        hover.current(index)
        return
      }
      last = { ...now }
      waiting.current = { index, timer: window.setTimeout(look, INTENT_CHECK_MS) }
    }
    waiting.current = { index, timer: window.setTimeout(look, INTENT_CHECK_MS) }
  }

  /** La souris bouge sur la case `index`. */
  const hoverPill = (index: number, e: MouseEvent): void => {
    pointer.current = { x: e.clientX, y: e.clientY }
    if (!moved(e)) return
    if (focus === index) {
      // (elle remonte du tiroir sur sa case : on ressort du tiroir)
      stopWaiting()
      if (item >= 0) onHover(index)
      return
    }
    // Rien d'ouvert, ou un tiroir ouvert vers lequel elle DESCEND (en passant sur une case voisine) : elle doit se
    // poser. Sinon (elle glisse le long du bandeau, un tiroir déjà ouvert) : on change de case tout de suite, comme
    // les menus d'un ordinateur.
    // (« descend » : plus de 25° sous l'horizontale, même en biais vers le tiroir, qui s'étend sous les cases voisines)
    const goingDown = e.movementY > 0 && e.movementY * 2 >= Math.abs(e.movementX)
    if (focus === null || goingDown) chooseWhenStill(index)
    else {
      stopWaiting()
      onHover(index)
    }
  }

  return (
    <nav
      className={`hub-band${awake ? ' is-awake' : ''}${padUi ? ' is-pad' : ''}`}
      aria-label={t('Rechercher, amis, son, paramètres')}
      onMouseEnter={() => window.clearTimeout(leaving.current)}
      onMouseLeave={() => {
        stopWaiting()
        window.clearTimeout(leaving.current)
        leaving.current = window.setTimeout(() => hover.current(null), LEAVE_GRACE_MS)
      }}
    >
      {entries.map((entry, i) => {
        const chosen = focus === i
        const inside = chosen && item >= 0
        return (
          <div
            key={entry.id}
            className={`band-slot${chosen ? ' is-open' : ''}${inside ? ' is-inside' : ''}${entry.ring ? ' band-slot-ring' : ''}${entry.leaving ? ' is-leaving' : ''}`}
            style={{ '--i': i } as CSSProperties}
          >
            <button
              type="button"
              tabIndex={-1}
              className={`band-pill${chosen && !inside ? ' pad-focus' : ''}${inside ? ' is-parent' : ''}`}
              onMouseMove={(e) => hoverPill(i, e)}
              onMouseLeave={() => {
                if (waiting.current?.index === i) stopWaiting()
              }}
              onClick={() => {
                stopWaiting()
                // Une case à tiroir : le clic le déroule tout de suite (sans attendre que la souris se pose). Les
                // autres (Rechercher, Plein écran) s'ouvrent.
                if (entry.items) {
                  if (!chosen) onHover(i)
                } else onRun(i)
              }}
            >
              <span className="band-icon">
                {entry.ring && <BandRing {...entry.ring} />}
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
                      {tile.image ? <img className="band-item-cover" src={tile.image} alt="" /> : tile.icon && <FloorIcon name={tile.icon} size={22} />}
                      <span className="band-item-text">
                        <span className="band-item-label">{tile.label}</span>
                        {tile.sub && <span className="band-item-sub">{tile.sub}</span>}
                        {tile.progress !== undefined && (
                          <i className="band-item-gauge" style={{ '--progress': `${tile.progress}%` } as CSSProperties} aria-hidden="true" />
                        )}
                      </span>
                      {tile.badge && <span className="band-badge">{tile.badge}</span>}
                      {tile.checked && <span className="band-check" aria-label={t('Choisi')} />}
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
