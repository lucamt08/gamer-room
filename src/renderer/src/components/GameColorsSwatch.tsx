// La « pastille » du choix « Couleurs du jeu » (Paramètres › Allure › « Couleur du fond », et premier démarrage).
// Ce n'est PAS une couleur parmi les autres : elle ne doit pas y ressembler. Avant, c'était un rond de la couleur du jeu
// du moment ; un jour il était vert, et on croyait choisir du vert (Isaac, 22/12/2026).
// D'où une petite bande de jaquettes de la bibliothèque, chacune posée sur SA couleur : on comprend sans lire, même
// arrêtée, que la couleur vient du jeu et change avec lui. Toutes les quelques secondes, elle avance d'une jaquette.
//  - fond animé « Fixe » (ou animations coupées dans Windows) : elle ne bouge pas ;
//  - pas encore de jaquette (premier démarrage) : des jaquettes dessinées.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Game } from '@shared/types'
import { BACKGROUND_COLORS, hexToRgb } from '@shared/palettes'
import { coverPalette } from '../lava/coverPalette'
import { gameColors, type Rgb } from '../lava/lavaColors'
import { backgroundFill } from './colorFills'

/** Une case de la bande : une jaquette et les couleurs que le fond animé prendrait avec elle. */
interface Frame {
  key: string
  /** L'image (absente : une jaquette dessinée). */
  image?: string
  /** Les 4 couleurs de la jaquette (coverPalette.ts). */
  cover: Rgb[]
}

/** Temps passé sur chaque jaquette (ms), puis durée du passage à la suivante. */
const STAY_MS = 3200
const SLIDE_MS = 900
/** Jaquettes dans la bande, et combien on en regarde pour choisir les plus différentes. */
const FRAMES = 5
const LOOK_AT = 14

/** Des jaquettes dessinées, quand la bibliothèque n'en a pas (assez) : quatre couleurs bien différentes. */
const DRAWN: Frame[] = ['ardoise', 'orchidee', 'ambre', 'foret'].map((id) => ({
  key: id,
  cover: BACKGROUND_COLORS.find((c) => c.id === id)!.lava.map(hexToRgb)
}))

/** Les cases déjà préparées (la page se rouvre sans attendre). */
let ready: { covers: string; frames: Frame[] } | null = null

interface Props {
  /** Le fond animé est « Fixe » : la bande aussi. */
  still: boolean
  /** Prévient quand une autre jaquette arrive au milieu (premier démarrage : le vrai fond prend ses couleurs). */
  onCover?: (cover: Rgb[]) => void
}

export default function GameColorsSwatch({ still, onCover }: Props) {
  const [frames, setFrames] = useState<Frame[] | null>(ready?.frames ?? null)
  // La bande : la dernière jaquette, puis toutes, puis les deux premières (elle tourne ainsi sans fin, sans trou)
  const strip = useMemo(() => {
    if (!frames) return []
    const n = frames.length
    return [frames[n - 1], ...frames, frames[0], frames[1 % n]]
  }, [frames])
  /** Quelle case de la bande est au milieu (la case 0 ne sert que de voisine de gauche). */
  const [at, setAt] = useState(1)
  const stripRef = useRef<HTMLSpanElement>(null)
  const onCoverRef = useRef(onCover)
  onCoverRef.current = onCover

  useEffect(() => {
    let cancelled = false
    void window.api.getGames().then(async (games) => {
      const found = await pickFrames(games)
      if (!cancelled) setFrames(found)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Elle avance d'une jaquette, puis s'arrête dessus. Au bout, elle est revenue à la première : on se replace au
  // départ, sans que rien ne bouge à l'écran, et on repart.
  const atRef = useRef(1)
  useEffect(() => {
    if (!frames || still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      const el = stripRef.current
      if (document.hidden || !el) return
      if (atRef.current > frames.length) {
        atRef.current = 1
        el.style.transition = 'none'
        el.style.setProperty('--at', '1')
        void el.offsetWidth
        el.style.transition = ''
      }
      atRef.current += 1
      setAt(atRef.current)
    }, STAY_MS + SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [frames, still])

  const shown = strip[at]
  useEffect(() => {
    if (shown) onCoverRef.current?.(shown.cover)
  }, [shown])

  return (
    <span className={`game-colors${frames ? ' is-ready' : ''}`} aria-hidden="true">
      <span
        className="game-colors-strip"
        ref={stripRef}
        style={{ '--at': at, '--slide': `${SLIDE_MS}ms` } as CSSProperties}
      >
        {strip.map((frame, i) => (
          <span key={i} className="game-colors-frame" style={{ background: backgroundFill(gameColors(frame.cover).lava) }}>
            {frame.image ? <img src={frame.image} alt="" draggable={false} /> : <DrawnCover colors={frame.cover} />}
          </span>
        ))}
      </span>
    </span>
  )
}

/** Une jaquette dessinée : un soleil, deux montagnes, aux couleurs de la case. */
function DrawnCover({ colors }: { colors: Rgb[] }) {
  const [dark, deep, light, bright] = colors.map((c) => `rgb(${c.join(' ')})`)
  return (
    <svg viewBox="0 0 20 30">
      <rect width="20" height="30" fill={dark} />
      <circle cx="13" cy="9" r="4" fill={bright} />
      <path d="M0 21 7 12l5 6 3-3 5 6v9H0z" fill={light} />
      <path d="M0 26l6-5 5 4 4-3 5 4v4H0z" fill={deep} />
    </svg>
  )
}

/**
 * Les jaquettes de la bande : des jeux de la bibliothèque, les plus DIFFÉRENTS possible en couleur (cinq jaquettes
 * bleues ne montreraient pas que la couleur change).
 */
async function pickFrames(games: Game[]): Promise<Frame[]> {
  const files = [...games]
    .sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
    .flatMap((game) => (game.coverFile ? [game.coverFile] : []))
    .slice(0, LOOK_AT)
  const covers = files.join('|')
  if (ready?.covers === covers) return ready.frames
  const read: Frame[] = []
  for (const file of files) {
    const cover = await coverPalette(file)
    if (cover) read.push({ key: file, image: `cover://img/${encodeURIComponent(file)}`, cover })
  }
  // On part de la première, puis on prend à chaque fois celle dont la couleur est la plus loin des précédentes
  const frames = read.splice(0, 1)
  while (frames.length < FRAMES && read.length > 0) {
    const far = read.map((frame) => Math.min(...frames.map((other) => colorDistance(frame, other))))
    frames.push(...read.splice(far.indexOf(Math.max(...far)), 1))
  }
  // (moins de trois jaquettes : complétées par des jaquettes dessinées)
  if (frames.length < 3) frames.push(...DRAWN.slice(0, 4 - frames.length))
  ready = { covers, frames }
  return frames
}

/** À quel point deux jeux donnent des fonds de couleurs différentes. */
function colorDistance(a: Frame, b: Frame): number {
  const [x, y] = [a, b].map((frame) => hexToRgb(gameColors(frame.cover).lava[1]))
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}
