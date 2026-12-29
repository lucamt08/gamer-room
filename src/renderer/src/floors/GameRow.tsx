// La ligne « CE JEU » du menu sous le hub : l'anneau des succès, la pile des sauvegardes, les étoiles… et, sous l'élément
// choisi, son TIROIR (ses cartes) avec une ligne d'infos. Ce qu'elle montre : gameLine.tsx.
//
// Ici, ce qui est choisi n'a pas le focus (la rangée glisse et grossit toute seule, Rail.tsx) : HubFloors.tsx passe les
// touches par `hold`. La souris ne choisit que si l'on est déjà sur cette ligne : elle ne fait jamais défiler le menu.
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { playBack, playConfirm } from '../uiSounds'
import { Caption } from './Caption'
import FloorCard from './FloorCard'
import type { FloorPiece } from './floorTypes'
import { gameLine } from './gameLine'
import { useMenuContent } from './menuContent'
import type { MenuSpot } from './menuHints'
import { clamp, LINE_RIGHT, lineLeft, stage } from './motion'
import PieceName from './PieceName'
import Rail from './Rail'
import { Swap } from './Swap'

/** La hauteur dans laquelle un élément est dessiné (son dessin, son nom dessous), et le bas de son dessin : lui ne bouge pas
 *  quand l'élément grandit. */
const BASE = 20
const DRAWING_FOOT = 13.4
/** Sous la rangée : le tiroir et sa ligne d'infos, ou juste la place de ce que fait « Valider ». */
const DRAWER = { top: 2.2, small: 11.6, big: 14, all: 23 }
const VERB = 4.4
/** Un écran très large montre les dessins un peu plus grands. */
const zoom = (): { small: number; big: number } => (stage.W > 200 ? { small: 1, big: 1.13 } : { small: 0.9, big: 1.02 })
const hasDrawer = (piece: FloorPiece | undefined): boolean => !!piece?.drawer?.length

export interface GameRowHold {
  /** Une touche : dit si la ligne s'en est servie (sinon, le menu change de ligne ou se ferme). */
  act: (action: NavAction) => boolean
  /** Redit où l'on est à la légende de la manette. */
  tell: () => void
}

interface Props {
  /** C'est la ligne où l'on est. */
  here: boolean
  hold: MutableRefObject<GameRowHold | null>
  onSpot: (spot: MenuSpot) => void
  /** Petit « tic » quand le choix bouge. */
  onTick: () => void
}

export default function GameRow({ here, hold, onSpot, onTick }: Props): ReactElement | null {
  const { game, data, carnet, social, actions, copy, open } = useMenuContent()
  const [picked, setPicked] = useState<{ id: string; n: number } | null>(null)
  /** La carte choisie de chaque tiroir. */
  const [cardOf, setCardOf] = useState<Record<string, string>>({})
  /** On est entré dans le tiroir de l'élément choisi. */
  const [inDrawer, setInDrawer] = useState(false)
  /** Où est l'élément choisi : son tiroir s'ouvre juste dessous. */
  const spot = useRef({ x: 11 }).current

  const pieces = game ? gameLine({ game, data, carnet, social, actions, copy }) : []
  const found = pieces.findIndex((one) => one.id === picked?.id)
  // (il n'est plus là : un autre jeu, des succès qu'on vient de lire… on reste au même endroit)
  const at = found >= 0 ? found : clamp(picked?.n ?? 0, 0, Math.max(0, pieces.length - 1))
  const piece = pieces[at] as FloorPiece | undefined
  const cards = piece?.drawer ?? []
  const card = Math.max(0, cards.findIndex((one) => one.id === cardOf[piece?.id ?? '']))
  const deep = here && inDrawer && cards.length > 0

  useEffect(() => {
    if (!here) setInDrawer(false)
  }, [here])
  // (le menu s'est refermé : la prochaine fois, on repart du début, comme dans les autres lignes)
  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => {
      setPicked(null)
      setCardOf({})
    }, 500)
    return () => clearTimeout(timer)
  }, [open])

  const pick = (n: number): void => {
    if (!pieces[n]) return
    setInDrawer(false)
    setPicked({ id: pieces[n].id, n })
  }
  const pickCard = (n: number): void => {
    if (!piece || !cards[n]) return
    setInDrawer(true)
    setCardOf((all) => ({ ...all, [piece.id]: cards[n].id }))
  }
  const runCard = (n: number): void => {
    playConfirm()
    cards[n]?.run()
  }
  /** « Valider », ou un clic sur l'élément choisi : entrer dans ce qui est dessous (ou en ressortir), ou agir tout de suite. */
  const run = (): void => {
    if (!piece) return
    if (!deep) playConfirm()
    if (hasDrawer(piece)) return setInDrawer(!deep)
    piece.run?.()
  }

  const where: MenuSpot = deep
    ? { at: 'drawer', verb: cards[card].verb }
    : { at: 'choice', verb: hasDrawer(piece) ? t('Voir dedans') : piece?.verb }
  useEffect(() => {
    if (here) onSpot(where)
  }, [here, where.at, where.verb])

  hold.current = {
    tell: () => onSpot(where),
    act: (action) => {
      if (!piece) return false
      switch (action) {
        case 'left':
        case 'right': {
          const side = action === 'right' ? 1 : -1
          if (!deep) {
            if (!pieces[at + side]) return true
            pick(at + side)
          } else if (card + side < 0) setInDrawer(false)
          else if (cards[card + side]) pickCard(card + side)
          else return true
          onTick()
          return true
        }
        case 'confirm':
          if (deep) runCard(card)
          else run()
          return true
        case 'up':
        case 'back':
          if (!deep) return false
          setInDrawer(false)
          if (action === 'back') playBack()
          else onTick()
          return true
        default:
          return false
      }
    }
  }

  if (!game) return null
  const { small, big } = zoom()
  const drawer = hasDrawer(piece)
  return (
    <div className={`hm-game${deep ? ' is-deep' : ''}`} style={{ height: `${BASE * big + (here ? (drawer ? DRAWER.all : VERB) : 1.4)}vh` }}>
      <Rail
        items={pieces.map((one) => ({ id: one.id, ratio: one.width / BASE, dim: one.dim, piece: one }))}
        at={at}
        active={here}
        small={BASE * small}
        big={BASE * big}
        base={BASE}
        pivot={DRAWING_FOOT}
        air={0.9}
        gap={2.2}
        left={lineLeft()}
        right={LINE_RIGHT}
        spot={spot}
        onPick={(n) => {
          if (here && (!deep || n !== at)) pick(n)
        }}
        onOpen={run}
        render={({ piece: one }, on, n) => (
          <span className="floor-arrive" style={{ '--i': n } as CSSProperties}>
            <span className={`floor-piece floor-role-${one.role}${on ? ' is-on' : ''}`}>
              <span className="floor-drawing">{one.draw(on)}</span>
              <PieceName icon={one.icon} label={one.label} line={one.line} verb={one.verb} />
            </span>
          </span>
        )}
      />
      <Drawer piece={piece} show={here && drawer} deep={deep} at={card} top={BASE * big + DRAWER.top} spot={spot} onCard={pickCard} onRunCard={runCard} />
    </div>
  )
}

interface DrawerProps {
  piece: FloorPiece | undefined
  show: boolean
  deep: boolean
  at: number
  top: number
  spot: { x: number }
  onCard: (n: number) => void
  onRunCard: (n: number) => void
}

/** Ce qu'il y a dans l'élément choisi. Il s'ouvre juste dessous : on n'a qu'à descendre les yeux, ou la souris. */
function Drawer({ piece, show, deep, at, top, spot, onCard, onRunCard }: DrawerProps): ReactElement {
  const cards = piece?.drawer ?? []
  const gap = 1.1
  const widest = Math.max(0, ...cards.map((card) => card.ratio))
  const width = cards.reduce((sum, card) => sum + DRAWER.small * card.ratio + gap, -gap) + (DRAWER.big - DRAWER.small) * widest
  // (trop long pour tenir à droite : il recule vers la gauche)
  const edge = lineLeft()
  const left = clamp(spot.x, edge, Math.max(edge, stage.W - LINE_RIGHT - width))
  const card = cards[at]
  return (
    <div className={`floor-drawer${deep ? ' is-in' : ''}`} style={{ top: `${top}vh` }}>
      <Swap id={show && piece ? piece.id : null} kind="rise">
        {show && (
          <Rail
            items={cards}
            at={at}
            active={deep}
            small={DRAWER.small}
            big={DRAWER.big}
            gap={gap}
            left={left}
            right={LINE_RIGHT}
            align="bottom"
            onPick={onCard}
            onOpen={onRunCard}
            render={(item, on) => <FloorCard card={item} on={on} named={deep} />}
          />
        )}
      </Swap>
      <div className="floor-caption" style={{ top: `${DRAWER.big + 1.5}vh`, left: `${edge}vh`, '--shift': `${left - edge}vh` } as CSSProperties}>
        <Swap id={show && deep && card ? 'caption' : null} kind="fade">
          {card && <Caption card={card} id={`${piece?.id}/${card.id}`} onRun={() => onRunCard(at)} />}
        </Swap>
      </div>
    </div>
  )
}
