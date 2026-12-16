// Affichage des ÉTAGES du hub (liste dans floorList.ts, navigation dans App.tsx) :
//  - les rangées sont empilées les unes sous les autres. L'étage choisi est au milieu de l'écran, l'étage suivant
//    se devine en dessous, plus petit et plus pâle (la « profondeur »), ceux du dessus s'effacent ;
//  - dans une rangée, la tuile choisie grandit avec un petit rebond, s'entoure d'une lumière qui respire, son icône
//    SE DESSINE (FloorIcon.tsx) et ses voisines s'écartent un peu ; la rangée glisse pour que la tuile choisie reste
//    toujours bien visible ;
//  - trois allures de tuile, d'après ce qu'elle a : une IMAGE = une carte (Nouveautés) ; des JAQUETTES = un éventail
//    qui s'ouvre quand on la choisit (bibliothèques, fiche du jeu) ; sinon = un bouton rond avec son icône ;
//  - en changeant d'étage, les rangées tournent un peu, comme sur un tambour (floors.css) ;
//  - sur la droite, un rail montre tous les étages et celui où l'on est (on peut aussi y cliquer).
// L'étage 0 (le carrousel) n'est pas dessiné ici : c'est l'étagère en 3D, qui remonte en petit (floors.css).
//
// À la souris : la survoler (en bougeant) = la choisir, clic sur une tuile = l'ouvrir, molette = changer d'étage, clic en haut de l'écran (sur le
// carrousel remonté) = revenir aux jeux.

import { useLayoutEffect, useRef, useState, type CSSProperties, type WheelEvent } from 'react'
import FloorIcon from './FloorIcon'
import type { Floor } from './floorList'
import './floors.css'

interface Props {
  floors: Floor[]
  /** L'étage où l'on est (0 = le carrousel : les rangées sont cachées). */
  floor: number
  /** La tuile choisie dans chaque étage (index = numéro de l'étage). */
  focus: number[]
  /** Aller à cet étage (rail, molette, clic sur l'étage suivant, haut de l'écran). */
  onFloor: (floor: number) => void
  /** La souris passe sur une tuile de l'étage choisi : elle devient la tuile choisie. */
  onFocus: (floor: number, index: number) => void
  /** Clic sur une tuile de l'étage choisi. */
  onRun: (floor: number, index: number) => void
}

/** Temps minimum entre deux changements d'étage à la molette (une molette envoie plein de petits crans). */
const WHEEL_GAP_MS = 380

export default function HubFloors({ floors, floor, focus, onFloor, onFocus, onRun }: Props) {
  const open = floor > 0
  const lastWheel = useRef(0)

  const onWheel = (e: WheelEvent): void => {
    if (!open || Math.abs(e.deltaY) < 8) return
    const now = performance.now()
    if (now - lastWheel.current < WHEEL_GAP_MS) return
    lastWheel.current = now
    onFloor(Math.max(0, Math.min(floors.length - 1, floor + Math.sign(e.deltaY))))
  }

  return (
    <div className={`hub-floors${open ? ' is-open' : ''}`} onWheel={onWheel}>
      {/* Le haut de l'écran (le carrousel remonté en petit) : un clic y ramène */}
      {open && <button className="hub-floors-back" aria-label="Revenir aux jeux" onClick={() => onFloor(0)} />}

      {floors.map((row, index) =>
        index === 0 ? null : (
          <FloorRow
            key={row.id}
            row={row}
            index={index}
            offset={index - floor}
            focus={focus[index] ?? 0}
            onFloor={onFloor}
            onFocus={onFocus}
            onRun={onRun}
          />
        )
      )}

      {/* Le rail des étages, sur la droite */}
      <nav className="floor-rail" aria-label="Étages du hub">
        {floors.map((row, index) => (
          <button
            key={row.id}
            className={`floor-rail-item${index === floor ? ' is-current' : ''}`}
            onClick={() => onFloor(index)}
            tabIndex={open ? 0 : -1}
          >
            <span className="floor-rail-dot" />
            <span className="floor-rail-label">{row.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

interface RowProps {
  row: Floor
  index: number
  /** Place par rapport à l'étage choisi : 0 = c'est lui, 1 = juste en dessous, -1 = juste au-dessus… */
  offset: number
  focus: number
  onFloor: (floor: number) => void
  onFocus: (floor: number, index: number) => void
  onRun: (floor: number, index: number) => void
}

/** Marge (en part de la largeur) gardée de chaque côté de la tuile choisie quand la rangée glisse. */
const EDGE = 0.1

function FloorRow({ row, index, offset, focus, onFloor, onFocus, onRun }: RowProps) {
  const current = offset === 0
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  // Décalage de la rangée (px) pour garder la tuile choisie à l'écran
  const [shift, setShift] = useState(0)

  useLayoutEffect(() => {
    const view = viewport.current
    const tile = track.current?.children[focus] as HTMLElement | undefined
    if (!view || !tile || !track.current) return
    const width = view.clientWidth
    const margin = width * EDGE
    const left = tile.offsetLeft
    const right = left + tile.offsetWidth
    setShift((x) => {
      let next = x
      if (left - next < margin) next = left - margin
      if (right - next > width - margin) next = right - width + margin
      const max = Math.max(0, track.current!.scrollWidth - width)
      return Math.max(0, Math.min(max, next))
    })
  }, [focus, row.tiles.length])

  const place = current ? 'is-current' : offset === 1 ? 'is-next' : offset < 0 ? 'is-above' : 'is-far'
  return (
    <section
      className={`floor-row floor-${row.kind} ${place}`}
      style={{ '--offset': offset } as CSSProperties}
      aria-hidden={!current}
      // L'étage juste en dessous : un clic y descend
      onClick={offset === 1 ? () => onFloor(index) : undefined}
    >
      <header className="floor-head">
        <FloorIcon name={row.icon} size={22} />
        <span className="floor-head-title">{row.label}</span>
        {row.summary && <span className="floor-head-summary">{row.summary}</span>}
      </header>
      <div className="floor-viewport" ref={viewport}>
        {row.tiles.length === 0 && row.emptyText && <p className="floor-empty">{row.emptyText}</p>}
        <div className="floor-track" ref={track} style={{ transform: `translateX(${-shift}px)` }}>
          {row.tiles.map((tile, i) => {
            const chosen = current && i === focus
            const covers = tile.covers ?? []
            const look = tile.image ? 'card' : covers.length > 0 ? 'fan' : 'dock'
            return (
              <button
                key={tile.id}
                className={`floor-tile floor-tile-${look}${look === 'fan' && covers.length === 1 ? ' is-single' : ''}${chosen ? ' pad-focus' : ''}${tile.muted ? ' is-muted' : ''}`}
                // --i : rang (cascade) ; --d : écart avec la tuile choisie (ses voisines s'écartent)
                style={{ '--i': i, ...(current ? { '--d': i - focus } : {}) } as CSSProperties}
                tabIndex={current ? 0 : -1}
                // La souris choisit la tuile qu'elle survole, mais seulement si elle BOUGE vraiment : une rangée qui
                // glisse sous une souris immobile (posée au milieu de l'écran) volait sinon le choix de la manette
                onMouseMove={(e) => {
                  if (current && !chosen && (e.movementX !== 0 || e.movementY !== 0)) onFocus(index, i)
                }}
                onClick={(e) => {
                  if (!current) return
                  e.stopPropagation()
                  onRun(index, i)
                }}
              >
                {look === 'dock' && (
                  <>
                    <span className="floor-disc">
                      {tile.icon && <FloorIcon name={tile.icon} />}
                      {tile.badge && <span className="floor-badge">{tile.badge}</span>}
                    </span>
                    <span className="floor-label">{tile.label}</span>
                    {tile.sub && <span className="floor-sub">{tile.sub}</span>}
                  </>
                )}
                {look === 'fan' && (
                  <>
                    {/* (la 1re jaquette devant, les deux autres derrière, de chaque côté) */}
                    <span className="floor-fan">
                      {covers.slice(0, 3).map((src, k) => (
                        <img key={k} className="floor-fan-cover" src={src} alt="" loading="lazy" draggable={false} />
                      ))}
                      {tile.badge && <span className="floor-badge">{tile.badge}</span>}
                    </span>
                    <span className="floor-label">{tile.label}</span>
                    {tile.sub && <span className="floor-sub">{tile.sub}</span>}
                  </>
                )}
                {look === 'card' && (
                  <span className="floor-card">
                    <img className="floor-card-image" src={tile.image!} alt="" loading="lazy" draggable={false} />
                    <span className="floor-card-text">
                      {tile.sub && <span className="floor-card-sub">{tile.sub}</span>}
                      <span className="floor-card-label">{tile.label}</span>
                    </span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
