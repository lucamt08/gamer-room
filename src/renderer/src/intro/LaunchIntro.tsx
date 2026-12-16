// Écran de lancement, 2e partie : QUAND l'ouvrir sur le hub (l'animation, elle, est lancée par introBoot.ts,
// avant le reste de l'interface). Ce composant ne dessine rien.
//  - L'écran s'ouvre quand l'appli est prête (`ready`), une fois l'animation jouée, ou plus tôt si le joueur
//    la passe (une touche, un clic ou un bouton de manette). Juste avant, le hub est dessiné dessous (`calm`).
//  - Sortie : tout part vers le joueur en grossissant et en s'effaçant (.intro-leaving), le hub apparaît dessous.
import { useEffect, useState } from 'react'
import { intro, INTRO_MS, TIMES } from './introBoot'
import { readGamepads } from '../input/relayedPads'

/** Durée de la sortie (ms), comme `.intro-leaving` dans intro.css. */
const EXIT_MS = 650
/** « Au calme » : CALM_FRAMES images d'affilée de moins de CALM_FRAME_MS (une image normale : 7 à 17 ms). */
const CALM_FRAMES = 8
const CALM_FRAME_MS = 25
/** Au plus, l'attente du calme avant la sortie (ms). */
const CALM_MAX_MS = 1000

interface Props {
  /** L'appli est prête (jeux chargés, étagère dessinée) : l'écran peut s'ouvrir. */
  ready: boolean
  /** La sortie commence : l'interface derrière peut se mettre en route (cascade des cartes). */
  onLeave: () => void
  /** La sortie est finie : l'écran est retiré. */
  onDone: () => void
}

export default function LaunchIntro({ ready, onLeave, onDone }: Props) {
  const [minDone, setMinDone] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [calm, setCalm] = useState(false)

  // Fin de l'animation : quand elle a été jouée en entier (elle a peut-être commencé avant ce composant)
  useEffect(() => {
    const screen = intro
    if (!screen) return setMinDone(true)
    const check = window.setInterval(() => {
      const length = screen.still ? 400 : INTRO_MS
      if (screen.startedAt && performance.now() - screen.startedAt >= length) setMinDone(true)
    }, 50)
    return () => clearInterval(check)
  }, [])

  // Passer l'animation : touche, clic ou bouton de manette (pris ici, sans aller jusqu'au hub derrière)
  useEffect(() => {
    if (leaving || !intro) return
    const skip = (event: Event): void => {
      event.preventDefault()
      event.stopPropagation()
      setSkipped(true)
    }
    window.addEventListener('keydown', skip, true)
    window.addEventListener('mousedown', skip, true)
    // Manette : un bouton appuyé APRÈS l'arrivée de l'écran (un bouton déjà tenu ne compte pas)
    const held = new Set<string>()
    for (const pad of readGamepads()) pad.buttons.forEach((b, i) => b.pressed && held.add(`${pad.index}:${i}`))
    let frame = requestAnimationFrame(function poll() {
      for (const pad of readGamepads()) {
        pad.buttons.forEach((b, i) => {
          const key = `${pad.index}:${i}`
          if (!b.pressed) held.delete(key)
          else if (!held.has(key)) setSkipped(true)
        })
      }
      frame = requestAnimationFrame(poll)
    })
    return () => {
      window.removeEventListener('keydown', skip, true)
      window.removeEventListener('mousedown', skip, true)
      cancelAnimationFrame(frame)
    }
  }, [leaving])

  // Avant la sortie, l'animation finie (plus rien ne bouge) : le hub est dessiné une 1re fois sous l'écran
  // (.intro-reveal, voir intro.css), puis on attend que ce soit fini, c.-à-d. quelques images rapides d'affilée
  // (au plus CALM_MAX_MS, pour ne jamais rester bloqué sur l'écran de lancement). La sortie est alors fluide.
  useEffect(() => {
    if (calm || !ready || !(minDone || skipped)) return
    intro?.element.classList.add('intro-reveal')
    const from = performance.now()
    let last = from
    let streak = 0
    let frame = requestAnimationFrame(function check(now) {
      streak = now - last < CALM_FRAME_MS ? streak + 1 : 0
      last = now
      if (streak >= CALM_FRAMES || now - from > CALM_MAX_MS) setCalm(true)
      else frame = requestAnimationFrame(check)
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, minDone, skipped, calm])

  // Sortie : quand l'appli est prête et au calme, une fois l'animation jouée (ou passée)
  useEffect(() => {
    if (leaving || !ready || !calm || !(minDone || skipped)) return
    setLeaving(true)
    onLeave()
    if (!intro) return
    intro.element.classList.add('intro-leaving')
    // Animation passée avant le clic : le clic et le ding ne sonnent plus (ils tomberaient pendant la sortie)
    if (!intro.startedAt || performance.now() - intro.startedAt < TIMES.click) intro.cancelSounds()
    // (onLeave : appelé une seule fois, à l'instant de la sortie)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, minDone, skipped, leaving, calm])

  // L'écran pendant l'attente : un petit trait patiente si l'appli n'est pas prête une fois l'animation jouée
  useEffect(() => {
    intro?.element.querySelector('.intro-wait')?.classList.toggle('intro-wait-on', minDone && !ready)
  }, [minDone, ready])

  // Fin de la sortie : l'écran est retiré. ⚠️ Minuteur dans son PROPRE effet : dans l'effet ci-dessus, il serait
  // annulé aussitôt (`leaving` change → l'effet est nettoyé) et l'écran, transparent, resterait par-dessus le hub
  // en bloquant la souris.
  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(
      () => {
        intro?.element.remove()
        onDone()
      },
      !intro || intro.still ? 250 : EXIT_MS
    )
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving])

  return null
}
