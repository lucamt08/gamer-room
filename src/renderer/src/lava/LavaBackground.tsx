// Le fond de Gamer Room, tout derrière l'interface : un fond animé au choix (Paramètres → Apparence), la lampe à lave
// en 3D ou un autre (la liste : backgroundStyles.ts ; le moteur commun : LavaRenderer.ts). Dans ce fichier et les
// voisins, « lave » veut dire « le fond animé », quel qu'il soit.
// Il réagit doucement à ce que fait le joueur :
//  - le jeu choisi → les gouttes prennent une légère teinte de sa jaquette (ou TOUTES ses couleurs, `gameColors` :
//    coverPalette.ts), et le liquide s'éclaire à ses couleurs derrière sa carte (la « lueur » de l'étagère, faite par
//    la lave elle-même : voir lavaLink.ts) ;
//  - on lance un jeu → la lave prend les couleurs de sa jaquette, s'illumine, accélère et grossit jusqu'à tout
//    envahir, pendant le fondu au noir.
import { useEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { LavaRenderer, type LavaMotion } from './LavaRenderer'
import { coverColor } from './coverColor'
import { coverPalette } from './coverPalette'
import { registerLava } from './lavaSync'
import { currentPalette, onPaletteChange } from '../theme/theme'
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
  /** Le fond prend les couleurs de la jaquette du jeu choisi (hub de la DA principale), au lieu de celles de la palette. */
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

  // Création, palette et taille
  useEffect(() => {
    const renderer = new LavaRenderer(canvasRef.current!, styleRef.current)
    rendererRef.current = renderer
    const palette = currentPalette()
    renderer.setPalette(palette.background, palette.lava, palette.lampGlow)
    const stopPalette = onPaletteChange((p) => renderer.setPalette(p.background, p.lava, p.lampGlow))
    if (warm) renderer.warmup()
    const onResize = (): void => renderer.resize(window.innerWidth, window.innerHeight)
    onResize()
    window.addEventListener('resize', onResize)
    return () => {
      stopPalette()
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      rendererRef.current = null
    }
  }, [])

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

  // Teinte du jeu choisi (attend un peu : en défilant vite, on ne recalcule pas chaque jaquette)
  const coverFile = game?.coverFile
  useEffect(() => {
    if (!coverFile) {
      rendererRef.current?.setTint(null)
      rendererRef.current?.setHaloColor(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      coverColor(coverFile).then((rgb) => {
        if (cancelled) return
        rendererRef.current?.setTint(rgb)
        // La même couleur sert à la lueur derrière la carte du jeu (dans le hub, voir lavaLink.ts)
        rendererRef.current?.setHaloColor(rgb)
      })
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [coverFile])

  // Couleurs du jeu choisi (quand on s'arrête dessus) : le fond entier les prend, en glissant
  useEffect(() => {
    if (!gameColors || !coverFile) {
      rendererRef.current?.setGameColors(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      coverPalette(coverFile).then((colors) => {
        if (!cancelled) rendererRef.current?.setGameColors(colors)
      })
    }, GAME_COLORS_SETTLE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [coverFile, gameColors])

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
