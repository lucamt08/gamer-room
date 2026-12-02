// Le fond de Gamer Room : une lampe à lave en 3D (voir LavaRenderer.ts et lavaShader.ts), tout derrière l'interface.
// Elle réagit doucement à ce que fait le joueur :
//  - le jeu choisi → les gouttes prennent une légère teinte de sa jaquette ;
//  - on lance un jeu → la lave s'illumine et accélère pendant le fondu au noir.
import { useEffect, useRef } from 'react'
import type { Game } from '@shared/types'
import { LavaRenderer, type LavaMotion } from './LavaRenderer'
import { coverColor } from './coverColor'
import { currentPalette, onPaletteChange } from '../theme/theme'

interface Props {
  /** Le hub est à l'écran ? (sinon la lave s'arrête complètement) */
  active: boolean
  motion: LavaMotion
  /** Jeu choisi sur l'étagère (pour la teinte). La lave ne bouge PAS quand l'étagère défile (ça donnait mal à la tête). */
  game: Game | undefined
  /** Un jeu est en train de se lancer. */
  launching: boolean
}

export default function LavaBackground({ active, motion, game, launching }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<LavaRenderer | null>(null)

  // Création, palette et taille
  useEffect(() => {
    const renderer = new LavaRenderer(canvasRef.current!)
    rendererRef.current = renderer
    const palette = currentPalette()
    renderer.setPalette(palette.background, palette.lava, palette.lampGlow)
    const stopPalette = onPaletteChange((p) => renderer.setPalette(p.background, p.lava, p.lampGlow))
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

  useEffect(() => rendererRef.current?.setActive(active), [active])
  useEffect(() => rendererRef.current?.setMotion(motion), [motion])
  useEffect(() => rendererRef.current?.setEnergy(launching ? 1 : 0), [launching])

  // Teinte du jeu choisi (attend un peu : en défilant vite, on ne recalcule pas chaque jaquette)
  const coverFile = game?.coverFile
  useEffect(() => {
    if (!coverFile) {
      rendererRef.current?.setTint(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      coverColor(coverFile).then((rgb) => !cancelled && rendererRef.current?.setTint(rgb))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [coverFile])

  return <canvas ref={canvasRef} className="lava-background" aria-hidden="true" />
}
