// Affichage des ÉTAGES du hub (liste dans floorList.ts, navigation dans App.tsx) :
//  - les rangées sont empilées les unes sous les autres. L'étage choisi est au milieu de l'écran, l'étage suivant
//    se devine en dessous, plus petit et plus pâle (la « profondeur »), ceux du dessus s'effacent ;
//  - dans une rangée, la tuile choisie grandit avec un petit rebond, s'entoure d'une lumière qui respire, son icône
//    SE DESSINE (FloorIcon.tsx) et ses voisines s'écartent un peu ; la rangée glisse pour que la tuile choisie reste
//    toujours bien visible ;
//  - trois allures de tuile, d'après ce qu'elle a : une IMAGE = une carte (Nouveautés) ; des JAQUETTES = un éventail
//    qui s'ouvre quand on la choisit (bibliothèques, fiche du jeu) ; sinon = un bouton rond avec son icône ;
//  - un TIROIR (tuile qui en range plusieurs : `items`) a l'air d'une petite pile. Choisi, son contenu se devine
//    juste dessous, dans un plateau de verre ; A y entre (l'élément choisi du tiroir s'allume, la tuile reste
//    « parent ») ; l'étage du dessous descend un peu pour lui laisser la place ;
//  - en changeant d'étage, les rangées tournent un peu, comme sur un tambour (floors.css) ;
//  - sur la droite, un rail montre tous les étages et celui où l'on est (on peut aussi y cliquer).
// L'étage 0 (le carrousel) n'est pas dessiné ici : c'est l'étagère en 3D, qui remonte en petit (floors.css).
//
// À la souris : la survoler (en bougeant) = la choisir, clic sur une tuile = l'ouvrir (un tiroir : y entrer), molette =
// changer d'étage (partout sur l'écran), clic en haut de l'écran (sur le carrousel remonté) = revenir aux jeux.
// Pour y descendre depuis le carrousel : la POIGNÉE « Menu » tout en bas au milieu (clic, ou molette dessus), ou un
// coup de souris vers le haut sur le carrousel (Shelf.tsx, comme on tire un tiroir). Pas à la manette : le stick.

import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type WheelEvent } from 'react'
import FloorIcon from './FloorIcon'
import type { Floor, FloorTile } from './floorList'
import './floors.css'
import { t } from '@shared/i18n'

interface Props {
  floors: Floor[]
  /** L'étage où l'on est (0 = le carrousel : les rangées sont cachées). */
  floor: number
  /** La tuile choisie dans chaque étage (index = numéro de l'étage). */
  focus: number[]
  /** Dans le tiroir de la tuile choisie : l'élément choisi (-1 = on est sur la tuile elle-même). */
  drawer: number
  /** Aller à cet étage (rail, molette, clic sur l'étage suivant, haut de l'écran). */
  onFloor: (floor: number) => void
  /** La souris passe sur une tuile de l'étage choisi : elle devient la tuile choisie. */
  onFocus: (floor: number, index: number) => void
  /** Clic sur une tuile de l'étage choisi (un tiroir : on y entre). */
  onRun: (floor: number, index: number) => void
  /** La souris passe sur un élément d'un tiroir : on y entre, sur lui. */
  onDrawerFocus: (floor: number, index: number, item: number) => void
  /** Clic sur un élément d'un tiroir. */
  onRunItem: (floor: number, index: number, item: number) => void
  /** La poignée sous le carrousel se montre (carrousel à l'écran, à la souris ou au clavier). */
  peek: boolean
}

/** Temps minimum entre deux changements d'étage à la molette (une molette envoie plein de petits crans). */
const WHEEL_GAP_MS = 380

/** Place que prend un tiroir ouvert (l'étage du dessous descend d'autant) : cartes avec image, ou pastilles. */
const DRAWER_ROOM_CARDS = '20vh'
const DRAWER_ROOM_CHIPS = '14vh'

/** La souris a vraiment bougé (une rangée qui glisse sous une souris immobile envoie de faux mouvements). */
const moved = (e: MouseEvent): boolean => e.movementX !== 0 || e.movementY !== 0

export default function HubFloors(props: Props) {
  const { floors, floor, focus, drawer, onFloor, peek } = props
  const open = floor > 0
  const lastWheel = useRef(0)

  /** Un cran de molette (pas plus d'un étage à la fois). Renvoie le sens (1 = vers le bas), ou 0 si on l'ignore. */
  const wheelStep = (e: WheelEvent): number => {
    if (Math.abs(e.deltaY) < 8) return 0
    const now = performance.now()
    if (now - lastWheel.current < WHEEL_GAP_MS) return 0
    lastWheel.current = now
    return Math.sign(e.deltaY)
  }
  const onWheel = (e: WheelEvent): void => {
    if (!open) return
    const step = wheelStep(e)
    if (step) onFloor(Math.max(0, Math.min(floors.length - 1, floor + step)))
  }

  // Le tiroir de la tuile choisie se devine : l'étage du dessous lui laisse la place
  const chosen = open ? floors[floor]?.tiles[focus[floor] ?? 0] : undefined
  const room = chosen?.items ? (chosen.items.some((item) => item.image) ? DRAWER_ROOM_CARDS : DRAWER_ROOM_CHIPS) : '0vh'

  return (
    <>
      {/* Le voile sous les rangées : à part, pour qu'il ne recule pas avec elles quand une fenêtre s'ouvre (floors.css) */}
      <div className={`hub-floors-veil${open ? ' is-open' : ''}`} aria-hidden="true" />
      <div className={`hub-floors${open ? ' is-open' : ''}`} onWheel={onWheel} style={{ '--drawer-room': room } as CSSProperties}>
        {/* Le haut de l'écran (le carrousel remonté en petit) : un clic y ramène */}
        {open && <button className="hub-floors-back" aria-label={t('Revenir aux jeux')} onClick={() => onFloor(0)} />}

        {floors.map((row, index) =>
          index === 0 ? null : (
            <FloorRow
              key={row.id}
              {...props}
              row={row}
              index={index}
              offset={index - floor}
              rowFocus={focus[index] ?? 0}
              drawer={index === floor ? drawer : -1}
            />
          )
        )}

        {/* Le rail des étages, sur la droite */}
        <nav className="floor-rail" aria-label={t('Étages du hub')}>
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

      {/* La poignée, sous le carrousel : un clic (ou la molette vers le bas dessus) et les étages arrivent. À part
          des étages, par-dessus le nom du jeu et ses boutons (sa grande marge du bas la recouvrait, floors.css) */}
      {floors.length > 1 && (
        <button
          type="button"
          tabIndex={-1}
          className={`hub-floors-peek${peek && !open ? ' is-shown' : ''}`}
          aria-label={t('Descendre dans le menu')}
          onClick={() => onFloor(1)}
          onWheel={(e) => {
            if (!open && wheelStep(e) > 0) onFloor(1)
          }}
        >
          <span className="hub-floors-peek-label">{t('Menu')}</span>
          <svg className="hub-floors-peek-chevron" viewBox="0 0 24 12" aria-hidden="true">
            <path d="M3 2.5 12 9.5 21 2.5" />
          </svg>
        </button>
      )}
    </>
  )
}

interface RowProps extends Props {
  row: Floor
  index: number
  /** Place par rapport à l'étage choisi : 0 = c'est lui, 1 = juste en dessous, -1 = juste au-dessus… */
  offset: number
  rowFocus: number
}

/** Marge (en part de la largeur) gardée de chaque côté de la tuile choisie quand la rangée glisse. */
const EDGE = 0.1

function FloorRow({ row, index, offset, rowFocus: focus, drawer, onFloor, onFocus, onRun, onDrawerFocus, onRunItem }: RowProps) {
  const current = offset === 0
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  // Décalage de la rangée (px) pour garder la tuile choisie (ou l'élément choisi de son tiroir) à l'écran
  const [shift, setShift] = useState(0)

  useLayoutEffect(() => {
    const view = viewport.current
    const line = track.current
    const slot = line?.children[focus] as HTMLElement | undefined
    if (!view || !line || !slot) return
    const width = view.clientWidth
    const margin = width * EDGE
    let left = slot.offsetLeft
    let right = left + slot.offsetWidth
    // (la rangée peut glisser jusqu'au bout de la dernière tuile… ou du tiroir ouvert, qui peut dépasser)
    let extent = line.offsetWidth
    const tray = slot.querySelector<HTMLElement>('.floor-drawer')
    if (tray) {
      const padRight = parseFloat(getComputedStyle(line).paddingRight) || 0
      extent = Math.max(extent, slot.offsetLeft + tray.offsetLeft + tray.offsetWidth + padRight)
      const item = drawer >= 0 ? (tray.children[drawer] as HTMLElement | undefined) : undefined
      if (item) {
        left = slot.offsetLeft + tray.offsetLeft + item.offsetLeft
        right = left + item.offsetWidth
      } else if (row.tiles[focus]?.items) {
        // (le tiroir se devine : la rangée glisse pour le montrer en entier, si la tuile reste à l'écran)
        right = Math.max(right, slot.offsetLeft + tray.offsetLeft + tray.offsetWidth)
      }
    }
    setShift((x) => {
      let next = x
      if (right - next > width - margin) next = right - width + margin
      // (le début de ce qui est choisi passe avant : jamais une tuile poussée hors de l'écran par son tiroir)
      if (left - next < margin) next = left - margin
      return Math.max(0, Math.min(Math.max(0, extent - width), next))
    })
  }, [focus, drawer, row.tiles.length, row.tiles[focus]?.items?.length])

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
            const inside = chosen && drawer >= 0
            const look = tileLook(tile)
            return (
              <div
                key={tile.id}
                className={`floor-slot look-${look}${tile.items ? ' has-drawer' : ''}${chosen && tile.items ? ' is-open' : ''}${inside ? ' is-inside' : ''}`}
                // --i : rang (cascade) ; --d : écart avec la tuile choisie (ses voisines s'écartent)
                style={{ '--i': i, ...(current ? { '--d': i - focus } : {}) } as CSSProperties}
              >
                <button
                  className={`floor-tile floor-tile-${look}${look === 'fan' && tile.covers?.length === 1 ? ' is-single' : ''}${chosen && !inside ? ' pad-focus' : ''}${inside ? ' is-parent' : ''}${tile.items ? ' is-group' : ''}${tile.muted ? ' is-muted' : ''}`}
                  tabIndex={current ? 0 : -1}
                  // La souris choisit la tuile qu'elle survole, mais seulement si elle BOUGE vraiment : une rangée qui
                  // glisse sous une souris immobile (posée au milieu de l'écran) volait sinon le choix de la manette
                  onMouseMove={(e) => {
                    if (current && (!chosen || inside) && moved(e)) onFocus(index, i)
                  }}
                  onClick={(e) => {
                    if (!current) return
                    e.stopPropagation()
                    onRun(index, i)
                  }}
                >
                  <TileFace tile={tile} look={look} />
                </button>
                {tile.items && (
                  <div className="floor-drawer" aria-hidden={!chosen}>
                    {tile.items.map((item, j) => (
                      <button
                        key={item.id}
                        className={`floor-item floor-item-${item.image ? 'card' : 'chip'}${inside && j === drawer ? ' pad-focus' : ''}${item.muted ? ' is-muted' : ''}`}
                        style={{ '--j': j } as CSSProperties}
                        tabIndex={chosen ? 0 : -1}
                        onMouseMove={(e) => {
                          if (chosen && !(inside && j === drawer) && moved(e)) onDrawerFocus(index, i, j)
                        }}
                        onClick={(e) => {
                          if (!chosen) return
                          e.stopPropagation()
                          onRunItem(index, i, j)
                        }}
                      >
                        <ItemFace item={item} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

type Look = 'card' | 'fan' | 'dock'

/** L'allure d'une tuile vient de ce qu'elle a : une image, des jaquettes, ou seulement une icône. */
function tileLook(tile: FloorTile): Look {
  if (tile.image) return 'card'
  if ((tile.covers ?? []).length > 0) return 'fan'
  return 'dock'
}

/** Le dessin d'une tuile (dans son bouton). Un tiroir a en plus une « pile » derrière lui (.floor-stack). */
function TileFace({ tile, look }: { tile: FloorTile; look: Look }) {
  const stack = tile.items ? <span className="floor-stack" aria-hidden="true" /> : null
  if (look === 'card') {
    return (
      <>
        {stack}
        <span className="floor-card">
          <img className="floor-card-image" src={tile.image!} alt="" loading="lazy" draggable={false} />
          <span className="floor-card-text">
            {tile.sub && <span className="floor-card-sub">{tile.sub}</span>}
            <span className="floor-card-label">{tile.label}</span>
          </span>
        </span>
      </>
    )
  }
  if (look === 'fan') {
    return (
      <>
        {/* (la 1re jaquette devant, les deux autres derrière, de chaque côté) */}
        <span className="floor-fan">
          {(tile.covers ?? []).slice(0, 3).map((src, k) => (
            <img key={k} className="floor-fan-cover" src={src} alt="" loading="lazy" draggable={false} />
          ))}
          {tile.badge && <span className="floor-badge">{tile.badge}</span>}
        </span>
        <span className="floor-label">{tile.label}</span>
        {tile.sub && <span className="floor-sub">{tile.sub}</span>}
      </>
    )
  }
  return (
    <>
      <span className="floor-disc">
        {stack}
        {tile.icon && <FloorIcon name={tile.icon} />}
        {tile.badge && <span className="floor-badge">{tile.badge}</span>}
      </span>
      <span className="floor-label">{tile.label}</span>
      {tile.sub && <span className="floor-sub">{tile.sub}</span>}
    </>
  )
}

/** Un élément d'un tiroir : une petite carte (avec une image) ou une pastille (icône et nom). */
function ItemFace({ item }: { item: FloorTile }) {
  if (item.image) {
    return (
      <span className="floor-mini">
        <img className="floor-mini-image" src={item.image} alt="" loading="lazy" draggable={false} />
        <span className="floor-mini-text">
          {item.sub && <span className="floor-mini-sub">{item.sub}</span>}
          <span className="floor-mini-label">{item.label}</span>
        </span>
      </span>
    )
  }
  return (
    <>
      {item.icon && <FloorIcon name={item.icon} size={26} />}
      <span className="floor-chip-text">
        <span className="floor-chip-label">{item.label}</span>
        {item.sub && <span className="floor-chip-sub">{item.sub}</span>}
      </span>
    </>
  )
}
