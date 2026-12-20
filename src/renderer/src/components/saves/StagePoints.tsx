// « Reprendre depuis un point de sauvegarde » : la liste des points, sous les boutons Jouer / Infos / Retour de
// l'avant-lancement (LaunchStage.tsx, choix d'Isaac dans la maquette maquettes/sauvegardes, 20/12/2026).
// Fermée, on n'en voit que le titre et une ligne ; bas l'ouvre (elle se déroule, grille 0fr → 1fr). Le point choisi
// reste le 2e visible : on voit toujours celui d'avant, et la liste s'arrête net sur le bord d'une carte.

import { useLayoutEffect, useRef, useState, type MouseEvent, type WheelEvent } from 'react'
import { formatPlaytime } from '@shared/playtime'
import type { GameSaves, SavePoint } from '@shared/saves'
import type { StageSaves } from './useStageSaves'
import { isKeptBeforeRestore, pointName, pointWhen } from './pointText'
import { SaveIcon } from './saveIcons'
import './savePoints.css'

/** La ligne sous le titre : où en sont les sauvegardes du jeu. */
function statusLine(saves: GameSaves | null): { icon: 'cloud' | 'clock' | 'info' | 'user'; text: string } {
  if (!saves || saves.status === 'loading') return { icon: 'info', text: 'Gamer Room cherche où ce jeu range ses sauvegardes…' }
  // (la partie dans le jeu est celle d'un autre joueur : elle sera rangée au lancement, main/saves/saveReturn.ts)
  if (saves.status === 'ok' && saves.inPlaceName) {
    return saves.points.length > 0
      ? { icon: 'user', text: `La partie de ${saves.inPlaceName} est dans le jeu : Jouer mettra la tienne en place` }
      : { icon: 'user', text: `Pas encore de partie : Jouer en commencera une nouvelle. Celle de ${saves.inPlaceName} est rangée avant, elle ne risque rien.` }
  }
  if (saves.status === 'unknown') return { icon: 'info', text: 'Gamer Room ne sait pas où ce jeu range ses sauvegardes.' }
  if (saves.status === 'too-big') return { icon: 'info', text: 'Ses sauvegardes sont trop grosses pour faire des points.' }
  if (saves.status === 'nothing') return { icon: 'info', text: 'Rien à garder sur ce PC pour l’instant (parties en ligne, ou jamais joué).' }
  if (saves.cloud) return { icon: 'cloud', text: `Aussi dans le Cloud ${saves.cloud} · Gamer Room n’y touche jamais` }
  return { icon: 'clock', text: 'Un point est fait tout seul à la fin de chaque partie' }
}

interface Props {
  stage: StageSaves
}

export default function StagePoints({ stage }: Props) {
  const { saves, cards, zone, index } = stage
  const open = zone === 'points' && cards.length > 0
  const line = statusLine(saves)
  const pointCount = saves?.points.length ?? 0

  // La liste glisse pour garder le point choisi en 2e place (jamais un saut, jamais une carte coupée en haut).
  // Choisi à la SOURIS : elle ne glisse pas (sinon une autre carte arrive sous la souris, qui la choisit, et la liste
  // s'enfuit) ; la molette avance d'une carte.
  const viewRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)
  const byMouse = useRef(false)
  useLayoutEffect(() => {
    const view = viewRef.current
    const list = listRef.current
    if (!view || !list) return
    const items = [...list.children] as HTMLElement[]
    if (!open || items.length === 0) return setShift(0)
    if (byMouse.current) {
      byMouse.current = false
      return
    }
    const style = getComputedStyle(view)
    const visible = view.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    const top = (el: HTMLElement): number => el.offsetTop - items[0].offsetTop
    const last = items[items.length - 1]
    const total = top(last) + last.offsetHeight
    let next = index > 1 ? top(items[index - 1]) : 0
    next = Math.max(0, Math.min(next, total - visible))
    setShift(next)
  }, [open, index, cards.length])
  const wheel = useRef(0)
  const onWheel = (event: WheelEvent): void => {
    if (!open) return
    wheel.current += event.deltaY
    if (Math.abs(wheel.current) < 60) return
    const step = wheel.current > 0 ? 1 : -1
    wheel.current = 0
    const next = Math.max(0, Math.min(cards.length - 1, index + step))
    if (next !== index) stage.setIndex(next)
  }

  // La souris ne choisit une carte que si elle BOUGE (une carte qui arrive sous une souris immobile ne vole pas le
  // choix de la manette, comme les boutons)
  const hover = (i: number) => (event: MouseEvent): void => {
    if (event.movementX === 0 && event.movementY === 0) return
    if (i === index && zone === 'points') return
    byMouse.current = true
    stage.setZone('points')
    stage.setIndex(i)
  }

  return (
    <section className={`stage-points${open ? ' is-open' : ''}`}>
      <div className="stage-points-head">
        <span>Reprendre depuis un point de sauvegarde</span>
        {pointCount > 0 && <span className="stage-points-count">{pointCount}</span>}
        {/* (à la souris ; à la manette : Y, touche E) */}
        <button type="button" tabIndex={-1} className="stage-points-help" aria-label="Comment ça marche ?" onClick={stage.openHelp}>
          ?
        </button>
      </div>
      <p className="stage-points-line">
        <SaveIcon name={line.icon} />
        {line.text}
      </p>
      <div className="stage-points-fold">
        <div className="stage-points-view" ref={viewRef} onWheel={onWheel}>
          <div className="stage-points-list" ref={listRef} style={{ transform: `translateY(${-shift}px)` }}>
            {cards.map((card, i) =>
              card.kind === 'make' ? (
                <button
                  key="make"
                  className={`stage-point is-make${open && i === index ? ' is-focus' : ''}`}
                  onMouseMove={hover(i)}
                  onClick={() => stage.chooseCard(i)}
                >
                  <span className="stage-point-tile">
                    <SaveIcon name="plus" />
                  </span>
                  <span className="stage-point-text">
                    <span className="stage-point-when">Faire un point maintenant</span>
                    <span className="stage-point-meta">Ta partie a changé depuis le dernier point</span>
                  </span>
                </button>
              ) : (
                <PointCard
                  key={card.point.id}
                  point={card.point}
                  focus={open && i === index}
                  onMouseMove={hover(i)}
                  onClick={() => stage.chooseCard(i)}
                  onOptions={() => stage.openOptions(i)}
                />
              )
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function PointCard({
  point,
  focus,
  onMouseMove,
  onClick,
  onOptions
}: {
  point: SavePoint
  focus: boolean
  onMouseMove: (event: MouseEvent) => void
  onClick: () => void
  onOptions: () => void
}) {
  const name = pointName(point)
  const playtime = point.playtimeSeconds ? formatPlaytime(point.playtimeSeconds) : ''
  const tile = point.kind === 'before-restore' || isKeptBeforeRestore(point) ? 'shield' : point.kind === 'manual' ? 'flag' : 'clock'
  return (
    <button
      className={`stage-point${focus ? ' is-focus' : ''}${point.current ? ' is-current' : ''}`}
      onMouseMove={onMouseMove}
      onClick={onClick}
      onContextMenu={(event) => {
        event.preventDefault()
        onOptions()
      }}
    >
      <span className="stage-point-tile">
        <SaveIcon name={tile} />
      </span>
      <span className="stage-point-text">
        <span className="stage-point-when">{pointWhen(point)}</span>
        {name && <span className="stage-point-name">{name}</span>}
        <span className="stage-point-meta">{playtime ? `${playtime} de jeu` : `${point.fileCount} fichier${point.fileCount > 1 ? 's' : ''}`}</span>
      </span>
      <span className="stage-point-tags">
        {point.current && <span className="stage-point-tag is-now">Ta partie actuelle</span>}
        {isKeptBeforeRestore(point) && (
          <span className="stage-point-tag">
            <SaveIcon name="shield" />
            Gardé 30 jours
          </span>
        )}
        {point.pinned && (
          <span className="stage-point-tag is-pin" title="Épinglé : jamais effacé">
            <SaveIcon name="pin" />
          </span>
        )}
      </span>
    </button>
  )
}
