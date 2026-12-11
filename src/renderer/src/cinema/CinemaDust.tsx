// Les poussières de lumière de la DA « Cinéma » : de petits grains clairs qui flottent lentement devant l'image du
// jeu, comme dans le faisceau d'un projecteur. Dessinées sur un <canvas> (quelques dizaines de points : presque
// rien pour la carte graphique). Leur couleur vient de la palette ; le réglage « Fond lampe à lave » des
// Paramètres les ralentit ou les fige, comme la lave de la DA d'origine.

import { useEffect, useRef } from 'react'
import type { Settings } from '@shared/types'
import { hexToRgb } from '../theme/palettes'
import { currentPalette, onPaletteChange } from '../theme/theme'

/** Nombre de grains à l'écran. */
const COUNT = 70

/** Un grain : sa place (de 0 à 1 dans l'écran), sa vitesse (écrans par seconde), sa taille, son scintillement. */
interface Speck {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  glow: number
  phase: number
  rate: number
}

function newSpeck(): Speck {
  return {
    // (plus nombreux à gauche, là où tombe le faisceau de lumière : voir .cinema-background)
    x: Math.random() ** 1.5,
    y: Math.random(),
    vx: 0.004 + Math.random() * 0.01,
    vy: -(0.003 + Math.random() * 0.009),
    size: 0.6 + Math.random() * 1.7,
    glow: 0.12 + Math.random() * 0.4,
    phase: Math.random() * Math.PI * 2,
    rate: 0.3 + Math.random() * 0.9
  }
}

/** La couleur des grains : celle de la palette, tirée vers le blanc (une poussière éclairée). */
function dustColor(accent: string): string {
  const [r, g, b] = hexToRgb(accent).map((c) => Math.round(c + (255 - c) * 0.55))
  return `${r}, ${g}, ${b}`
}

export default function CinemaDust({ motion }: { motion: Settings['backgroundMotion'] }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let color = dustColor(currentPalette().accent)
    const specks = Array.from({ length: COUNT }, newSpeck)
    const speed = motion === 'slow' ? 0.4 : 1
    let frame = 0
    let last = performance.now()

    const draw = (seconds: number): void => {
      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)
      for (const speck of specks) {
        speck.x += speck.vx * seconds * speed
        speck.y += speck.vy * seconds * speed
        speck.phase += speck.rate * seconds * speed
        // Sorti par la droite ou par le haut : il revient de l'autre côté
        if (speck.x > 1.02) speck.x = -0.02
        if (speck.y < -0.02) speck.y = 1.02
        const alpha = speck.glow * (0.55 + 0.45 * Math.sin(speck.phase))
        ctx.fillStyle = `rgba(${color}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(speck.x * width, speck.y * height, speck.size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const resize = (): void => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      draw(0)
    }
    const loop = (now: number): void => {
      // (au plus 50 ms d'un coup : pas de grand saut après une pause, ex. le hub caché pendant une partie)
      draw(Math.min(0.05, Math.max(0, (now - last) / 1000)))
      last = now
      frame = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    const stopPalette = onPaletteChange((palette) => {
      color = dustColor(palette.accent)
      draw(0)
    })
    // « Fixe » : une image immobile. Sinon ça flotte (le navigateur met tout seul en pause une fenêtre cachée).
    if (motion !== 'still') frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      stopPalette()
    }
  }, [motion])

  return <canvas ref={ref} className="cinema-dust" aria-hidden="true" />
}
