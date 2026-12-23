// Le fond de Gamer Room, tout derrière l'interface : un fond animé au choix (Paramètres → Apparence), la lampe à lave
// en 3D ou un autre (la liste : backgroundStyles.ts ; le moteur commun : LavaRenderer.ts). Dans ce fichier et les
// voisins, « lave » veut dire « le fond animé », quel qu'il soit.
// Il réagit doucement à ce que fait le joueur :
//  - le jeu choisi → le fond prend TOUTES les couleurs de sa jaquette (`gameColors` : coverPalette.ts), sauf si le
//    joueur a choisi un fond fixe (Paramètres → Apparence → « Couleurs ») ; et le liquide s'éclaire à ses couleurs
//    derrière sa carte (la « lueur » de l'étagère, faite par la lave elle-même : voir lavaLink.ts) ;
//  - on lance un jeu → la lave prend les couleurs de sa jaquette, s'illumine, accélère et grossit jusqu'à tout
//    envahir, pendant le fondu au noir.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { LavaRenderer, type LavaMotion } from './LavaRenderer'
import { coverColor } from './coverColor'
import { coverPalette } from './coverPalette'
import { lavaColors, type Rgb } from './lavaColors'
import { useDemoColors } from './demoColors'
import { registerLava } from './lavaSync'
import { usePalette } from '../theme/theme'
import { useLook } from '../theme/look'
import { backgroundStyle } from './backgroundStyles'

interface Props {
  /** Le hub est à l'écran ? (sinon la lave s'arrête complètement) */
  active: boolean
  motion: LavaMotion
  /** Jeu choisi sur l'étagère (pour la teinte). La lave ne bouge PAS quand l'étagère défile (ça donnait mal à la tête). */
  game: Game | undefined
  /** Un jeu est en train de se lancer. */
  launching: boolean
  /** Pas de glissement : la lave apparaît directement « embrasée » (le rideau, qui prend la suite du hub). */
  instant?: boolean
  /** Dessine une image minuscule dès la création : la carte graphique prépare le shader à l'avance (rideau caché). */
  warm?: boolean
  /** Fin de l'animation de lancement (hub) : la lave se disperse vers les bords jusqu'au noir absolu. */
  disperse?: boolean
  /** Durée de la dispersion (ms) : plus courte pour « Reprendre le jeu » (voir shared/launchTimeline.ts). */
  disperseMs?: number
  /**
   * Le fond prend les couleurs de la jaquette du jeu choisi (hub de la DA principale), si le joueur a choisi
   * « Couleurs du jeu ». Avec un fond fixe, il garde les siennes, quel que soit le jeu.
   */
  gameColors?: boolean
}

/**
 * Temps sans changer de jeu avant que le fond prenne ses couleurs (ms) : comme l'image du jeu derrière le carrousel
 * (components/HubBackdrop.tsx). En défilant vite, les couleurs ne changent donc pas à chaque jaquette.
 */
const GAME_COLORS_SETTLE_MS = 450

/**
 * Après avoir reçu la lave embrasée de l'autre fenêtre, le hub la garde ainsi un instant, puis elle se calme (ms).
 * Juste le temps que le rideau se lève par-dessus (dessin + fondu de 0,22 s) : la lave du hub est alors encore
 * identique à celle du rideau. Avant, 1,5 s : la lave restait embrasée trop longtemps au retour dans le hub.
 */
const BURST_MS = 350

export default function LavaBackground({ active, motion, game, launching: launchingProp, instant = false, warm = false, disperse = false, disperseMs, gameColors = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<LavaRenderer | null>(null)
  // Lave reçue de l'autre fenêtre (main/lavaSync.ts) : mêmes gouttes, même énergie, couleurs de la jaquette tout de
  // suite ; puis, si c'est le hub, elle redescend en douceur vers la palette du thème
  const [burst, setBurst] = useState(false)
  const snapNext = useRef(false)
  const launching = launchingProp || burst
  // Le fond choisi. Il vient de « l'allure » (theme/look.ts) : le rideau, qui est une autre fenêtre, l'apprend ainsi
  // en même temps que le hub, et l'aperçu des Paramètres (avant « Enregistrer ») marche tout seul.
  const look = useLook()
  const style = backgroundStyle(look.style === 'classic' ? look.background : '')
  const styleRef = useRef(style)
  styleRef.current = style
  // Ses couleurs : celles du fond choisi, ou celles du jeu (les 4 couleurs de sa jaquette ; lavaColors.ts)
  const palette = usePalette()
  const demo = useDemoColors()
  const [gameCover, setGameCover] = useState<Rgb[] | null>(null)
  const followsGame = gameColors && palette.followsGame
  const colors = useMemo(
    () => lavaColors(palette, followsGame ? (demo ?? gameCover) : null, style),
    [palette, followsGame, demo, gameCover, style]
  )
  const colorsRef = useRef(colors)
  colorsRef.current = colors

  // Création, couleurs et taille
  useEffect(() => {
    const renderer = new LavaRenderer(canvasRef.current!, styleRef.current)
    rendererRef.current = renderer
    const { background, lava, lampGlow } = colorsRef.current
    renderer.setPalette(background, lava, lampGlow)
    if (warm) renderer.warmup()
    const onResize = (): void => renderer.resize(window.innerWidth, window.innerHeight)
    onResize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      rendererRef.current = null
    }
  }, [])

  // (le moteur glisse doucement des anciennes couleurs aux nouvelles)
  useEffect(() => rendererRef.current?.setPalette(colors.background, colors.lava, colors.lampGlow), [colors])

  useEffect(() => {
    let timer = 0
    const stop = registerLava(
      () => rendererRef.current?.getState() ?? { time: 0, energy: 0 },
      (state) => {
        snapNext.current = true
        rendererRef.current?.applyState(state)
        // Couleur de la jaquette donnée par l'autre fenêtre : prise tout de suite (sans attendre de lire l'image).
        // Le hub aussi (retour d'une partie, menu PS) : il a alors exactement la lave du rideau, puis se calme
        if (state.color) rendererRef.current?.setLaunchColor(state.color, true)
        if (state.energy > 0.5) {
          setBurst(true)
          clearTimeout(timer)
          timer = window.setTimeout(() => setBurst(false), BURST_MS)
        }
      }
    )
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    rendererRef.current?.setStyle(style)
    // (rideau : le nouveau dessin est préparé tout de suite par la carte graphique, pas au prochain lancement)
    if (warm) rendererRef.current?.warmup()
  }, [style, warm])
  useEffect(() => rendererRef.current?.setActive(active), [active])
  useEffect(() => rendererRef.current?.setMotion(motion), [motion])
  useEffect(() => rendererRef.current?.setDisperse(disperse, disperseMs), [disperse, disperseMs])
  useEffect(() => rendererRef.current?.setEnergy(launching ? 1 : 0, instant), [launching, instant])

  // Couleur de la lueur derrière la carte du jeu choisi (attend un peu : en défilant vite, on ne recalcule pas chaque
  // jaquette). Elle suit le jeu même sur un fond fixe : c'est la lumière de sa jaquette, pas la couleur du fond.
  const coverFile = game?.coverFile
  useEffect(() => {
    if (!coverFile) {
      rendererRef.current?.setHaloColor(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      coverColor(coverFile).then((rgb) => {
        if (!cancelled) rendererRef.current?.setHaloColor(rgb) // (voir lavaLink.ts)
      })
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [coverFile])

  // Couleurs du jeu choisi (quand on s'arrête dessus) : le fond entier les prend, en glissant
  useEffect(() => {
    if (!followsGame || !coverFile) {
      setGameCover(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      coverPalette(coverFile).then((read) => {
        if (!cancelled) setGameCover(read)
      })
    }, GAME_COLORS_SETTLE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [coverFile, followsGame])

  // Lancement : la lave prend les couleurs de la jaquette du jeu lancé, puis revient à la palette du thème
  useEffect(() => {
    if (!launching || !coverFile) {
      rendererRef.current?.setLaunchColor(null)
      return
    }
    let cancelled = false
    coverColor(coverFile).then((rgb) => {
      if (cancelled) return
      rendererRef.current?.setLaunchColor(rgb, instant || snapNext.current)
      snapNext.current = false
    })
    return () => {
      cancelled = true
    }
  }, [launching, coverFile, instant])

  return <canvas ref={canvasRef} className="lava-background" aria-hidden="true" />
}
