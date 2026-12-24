// Le MENU SOUS LE CARROUSEL : on y descend avec le stick (ou le bouton Menu, ou la poignée en bas de l'écran).
//
// Le carrousel se replie en une petite pile de jaquettes, en haut à gauche, et des LIGNES arrivent dessous : le jeu choisi,
// les nouveautés, les amis, la musique, les bibliothèques, ce PC. Elles tournent comme posées sur un tambour
// (FloorLine.tsx), et chacune a sa propre forme. Ce qu'il y a dedans : useFloorLines.tsx.
//
// Choisi par Isaac dans la maquette « Ton mélange » (maquettes/sous-le-carrousel, hors de Git, 24/12/2026).
//
// À la manette et au clavier : gauche / droite choisissent, bas va TOUJOURS à la ligne d'après (jamais dans un tiroir), haut
// ressort du tiroir puis remonte, A entre dans ce qui est montré dessous (ou agit tout de suite quand tout se voit déjà),
// B ressort puis ramène aux jeux, LB / RB sautent d'un groupe à l'autre dans la ligne.
// À la souris : la survoler (en bougeant) choisit, un clic agit, on peut attraper une rangée et la lancer, la molette change
// de ligne partout sur l'écran, un clic en haut ramène aux jeux.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type WheelEvent } from 'react'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { playBack, playConfirm, playDeny } from '../uiSounds'
import FloorLine, { lineHeight, LINE_TOP, type FloorHands } from './FloorLine'
import FloorMarks from './FloorMarks'
import GameTitle from './GameTitle'
import { clamp, Spring, stage, useFrame, useStage } from './motion'
import type { FloorChoice, FloorLineData, FloorPiece } from './floorTypes'
import { useFloorLines, type FloorContent } from './useFloorLines'
import './floors.css'
import './floorLines.css'
import './floorCards.css'
import './floorDrawings.css'

interface Props extends FloorContent {
  /** La ligne où l'on est (0 = le carrousel : le menu est fermé). */
  floor: number
  /** `quiet` : sans son (la même ligne, qui a changé de rang). */
  onFloor: (floor: number, quiet?: boolean) => void
  /** Petit « tic » quand le choix bouge (réglage du son du défilement). */
  onTick: () => void
  /** Les boutons de la manette et les touches (App.tsx) : dit s'il s'en est occupé. */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Où l'on est, pour la légende de la manette (App.tsx) : dans un tiroir, ou sur un élément qui en a un. */
  onPlace: (place: FloorPlace) => void
  /** La poignée sous le carrousel se montre (carrousel à l'écran, à la souris ou au clavier). */
  peek: boolean
}

export type FloorPlace = 'piece' | 'closed-drawer' | 'drawer'

/** Temps minimum entre deux changements de ligne à la molette (une molette envoie plein de petits crans). */
const WHEEL_GAP_MS = 380

/** Où l'on en était dans une liste. Ce n'est plus là (un téléchargement fini, un autre jeu) : `lost` dit où aller. */
function placeIn(list: { id: string }[], choice: FloorChoice | undefined, lost: 'stay' | 'start'): number {
  if (!choice) return 0
  const n = list.findIndex((item) => item.id === choice.id)
  return n >= 0 ? n : lost === 'start' ? 0 : clamp(choice.n, 0, Math.max(0, list.length - 1))
}
const hasDrawer = (piece: FloorPiece | undefined): piece is FloorPiece & { drawer: NonNullable<FloorPiece['drawer']> } =>
  !!piece?.drawer && piece.drawer.length > 0

export default function HubFloors(props: Props) {
  const { floor, onFloor, onTick, actionRef, onPlace, peek } = props
  const open = floor > 0
  useStage()

  // Ce qu'on a choisi, gardé d'une fois à l'autre : l'élément de chaque ligne, sa partie, la carte de son tiroir
  const [pieceOf, setPieceOf] = useState<Record<string, FloorChoice>>({})
  const [partOf, setPartOf] = useState<Record<string, FloorChoice>>({})
  const [cardOf, setCardOf] = useState<Record<string, FloorChoice>>({})
  /** On est entré dans le tiroir de l'élément choisi. */
  const [inDrawer, setInDrawer] = useState(false)

  const { lines, game, logo, watch } = useFloorLines(props, floor)
  const at = clamp(floor - 1, 0, Math.max(0, lines.length - 1))
  const line = lines[at] as FloorLineData | undefined
  const chosen = (of: FloorLineData): number => placeIn(of.pieces, pieceOf[of.id], 'stay')
  const partAt = (piece: FloorPiece | undefined): number => (piece?.parts ? placeIn(piece.parts, partOf[piece.id], 'stay') : 0)
  const cardAt = (piece: FloorPiece | undefined): number => (piece?.drawer ? placeIn(piece.drawer, cardOf[piece.id], 'start') : 0)
  const piece = line?.pieces[chosen(line)]
  const deep = open && inDrawer && hasDrawer(piece)

  // Une ligne arrive ou part devant la nôtre (une partie commence ou finit) : on reste sur la nôtre
  const stay = useRef({ floor, id: line?.id })
  useLayoutEffect(() => {
    const before = stay.current
    if (open && before.floor === floor && before.id !== line?.id) {
      const n = lines.findIndex((item) => item.id === before.id)
      const to = n >= 0 ? n + 1 : Math.min(floor, lines.length)
      stay.current = { floor: to, id: lines[to - 1]?.id }
      if (to !== floor) onFloor(to, true)
    } else stay.current = { floor, id: line?.id }
  }, [floor, line?.id])

  // (une autre ligne, ou le menu fermé : on n'est plus dans aucun tiroir)
  const lineId = open ? line?.id : undefined
  useEffect(() => setInDrawer(false), [lineId])
  const place: FloorPlace = deep ? 'drawer' : hasDrawer(piece) ? 'closed-drawer' : 'piece'
  useEffect(() => onPlace(place), [place])

  // ---------- Choisir, entrer, agir ----------
  /** Se met sur l'élément `n`. `from` : d'où l'on vient (un dessin qui a plusieurs parties : on y entre par le bon bout). */
  const takePiece = (of: FloorLineData, n: number, from: -1 | 0 | 1 = 0): void => {
    const next = of.pieces[n]
    if (!next) return
    setInDrawer(false)
    setPieceOf((all) => ({ ...all, [of.id]: { id: next.id, n } }))
    if (next.parts && from !== 0) takePart(next, from > 0 ? 0 : next.parts.length - 1)
  }
  const takePart = (of: FloorPiece, n: number): void => {
    const next = of.parts?.[n]
    if (next) setPartOf((all) => ({ ...all, [of.id]: { id: next.id, n } }))
  }
  const takeCard = (n: number): void => {
    const next = piece?.drawer?.[n]
    if (!piece || !next) return
    setInDrawer(true)
    setCardOf((all) => ({ ...all, [piece.id]: { id: next.id, n } }))
  }
  const runCard = (n: number): void => {
    playConfirm()
    piece?.drawer?.[n]?.run()
  }
  /** A, ou un clic sur l'élément choisi : entrer dans ce qui est dessous (ou en ressortir), ou agir tout de suite. */
  const run = (): void => {
    if (!piece) return
    if (hasDrawer(piece)) {
      if (!deep) playConfirm()
      setInDrawer(!deep)
      return
    }
    playConfirm()
    if (piece.parts) piece.parts[partAt(piece)]?.run()
    else piece.run?.()
  }

  const act = (action: NavAction): boolean => {
    if (!open || !line || !piece) return false
    const n = chosen(line)
    switch (action) {
      case 'left':
      case 'right': {
        const side = action === 'right' ? 1 : -1
        if (deep) {
          const to = cardAt(piece) + side
          if (to < 0) {
            setInDrawer(false)
            onTick()
          } else if (to < piece.drawer!.length) {
            takeCard(to)
            onTick()
          }
          return true
        }
        const part = partAt(piece) + side
        if (piece.parts && part >= 0 && part < piece.parts.length) {
          takePart(piece, part)
          onTick()
        } else if (line.pieces[n + side]) {
          takePiece(line, n + side, side)
          onTick()
        }
        return true
      }
      case 'down':
        if (floor < lines.length) onFloor(floor + 1)
        return true
      case 'up':
        if (deep) {
          setInDrawer(false)
          onTick()
        } else onFloor(floor - 1)
        return true
      case 'confirm':
        if (deep) runCard(cardAt(piece))
        else run()
        return true
      case 'back':
        if (deep) {
          setInDrawer(false)
          playBack()
        } else onFloor(0)
        return true
      case 'menu':
        onFloor(0)
        return true
      case 'prevLibrary':
      case 'nextLibrary': {
        // LB / RB : le premier élément du groupe d'avant / d'après (des playlists aux radios…)
        const groups = line.pieces.map((item) => item.group).filter((group, k, all) => all.indexOf(group) === k)
        const next = groups[groups.indexOf(piece.group) + (action === 'nextLibrary' ? 1 : -1)]
        if (next === undefined) playDeny()
        else {
          takePiece(line, line.pieces.findIndex((item) => item.group === next))
          onTick()
        }
        return true
      }
      // Le mur de jaquettes : on remonte d'abord. Rechercher et les Paramètres gardent leur effet (App.tsx).
      case 'zoom':
        onFloor(0)
        return false
      case 'search':
      case 'settings':
        return false
      default:
        return true
    }
  }
  actionRef.current = act

  // La souris (toujours les mêmes fonctions : seule la ligne qui change est redessinée)
  const latest = useRef({ lines, at, open, deep, takePiece, takePart, takeCard, runCard, run, onFloor, floor })
  latest.current = { lines, at, open, deep, takePiece, takePart, takeCard, runCard, run, onFloor, floor }
  const hands = useMemo<FloorHands>(() => {
    const index = (id: string): number => latest.current.lines.findIndex((item) => item.id === id)
    return {
      go: (id) => latest.current.onFloor(index(id) + 1),
      piece: (id, n) => {
        const now = latest.current
        const k = index(id)
        const to = now.lines[k]
        if (!to) return
        now.takePiece(to, n)
        if (k + 1 !== now.floor) now.onFloor(k + 1)
      },
      part: (id, n, part) => {
        const to = latest.current.lines[index(id)]
        if (!to?.pieces[n]) return
        latest.current.takePiece(to, n)
        latest.current.takePart(to.pieces[n], part)
      },
      run: () => latest.current.run(),
      card: (n) => latest.current.takeCard(n),
      runCard: (n) => latest.current.runCard(n)
    }
  }, [])

  // ---------- La molette ----------
  const lastWheel = useRef(0)
  /** Un cran de molette (pas plus d'une ligne à la fois). Renvoie le sens (1 = vers le bas), ou 0 si on l'ignore. */
  const wheelStep = (e: WheelEvent): number => {
    if (Math.abs(e.deltaY) < 8) return 0
    const now = performance.now()
    if (now - lastWheel.current < WHEEL_GAP_MS) return 0
    lastWheel.current = now
    return Math.sign(e.deltaY)
  }
  const onWheel = (e: WheelEvent): void => {
    if (!open) return
    const to = clamp(floor + wheelStep(e), 0, lines.length)
    if (to !== floor) onFloor(to)
  }

  // ---------- Les places ----------
  /** Le menu qui s'ouvre : 0 (on est sur le carrousel) → 1. Toutes les lignes le lisent, image par image. */
  const opening = useRef(new Spring(open ? 1 : 0, 9.5)).current
  opening.to(open ? 1 : 0)
  useFrame((dt) => opening.step(dt))

  /** Le haut de chaque ligne : celle où l'on est à sa place, les autres au-dessus et au-dessous. */
  const tops = lines.map((_, n) => {
    let y = LINE_TOP
    if (n >= at) for (let k = at; k < n; k++) y += lineHeight(lines[k], k === at, lines[k].pieces[chosen(lines[k])])
    else for (let k = n; k < at; k++) y -= lineHeight(lines[k], false, undefined)
    return y
  })

  return (
    <>
      {watch}
      {/* Le voile sous les lignes : à part, pour qu'il ne recule pas avec elles quand une fenêtre s'ouvre (floors.css) */}
      <div className={`hub-floors-veil${open ? ' is-open' : ''}`} aria-hidden="true" />
      <div className={`hub-floors${open ? ' is-open' : ''}`} onWheel={onWheel}>
        {/* Le haut de l'écran (la pile de jaquettes) : un clic y ramène */}
        {open && <button className="hub-floors-back" tabIndex={-1} aria-label={t('Revenir aux jeux')} onClick={() => onFloor(0)} />}
        {game && <GameTitle name={game.name} logo={logo} shown={open && !!line?.aboutGame} opening={opening} />}
        <div className="floor-drum" data-width={Math.round(stage.W)}>
          {lines.map((item, n) => {
            const k = chosen(item)
            return (
              <FloorLine
                key={item.id}
                line={item}
                away={n - at}
                y={tops[n]}
                open={open}
                opening={opening}
                at={k}
                part={partAt(item.pieces[k])}
                card={cardAt(item.pieces[k])}
                deep={deep && n === at}
                hands={hands}
              />
            )
          })}
        </div>
        <FloorMarks labels={[t('Jeux'), ...lines.map((item) => item.label)]} at={floor} open={open} onPick={onFloor} />
      </div>

      {/* La poignée, sous le carrousel : un clic (ou la molette vers le bas dessus) et le menu arrive. À part, par-dessus le
          nom du jeu et ses boutons (sa grande marge du bas la recouvrait, floors.css) */}
      {lines.length > 0 && (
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
