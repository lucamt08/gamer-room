// Viser les touches du clavier virtuel en bougeant la manette (gyroscope d'une manette PlayStation).
//
// Le clavier ouvert demande le gyroscope au processus principal (window.api.setPadMotionWanted), qui envoie
// ~60 fois par seconde de combien la manette a tourné (main/padMotion.ts). Ici, ces degrés font avancer un
// petit pointeur posé sur les touches ; la touche sous le pointeur devient la touche choisie (A la tape).
//
// - Le pointeur part TOUJOURS du milieu du clavier (au premier mouvement après l'ouverture), et la touche du
//   milieu devient la touche choisie : on sait où il est sans le chercher.
// - FLUIDE : les mesures arrivent par à-coups (environ 60 par seconde, pas régulières), et l'écran se redessine plus
//   souvent. Les mesures déplacent une CIBLE ; le pointeur, lui, la rejoint à chaque image de l'écran, en douceur
//   (SMOOTH_MS). Il est déplacé directement (transform), sans redessiner tout le clavier à chaque image.
// - La croix et le stick marchent toujours : après eux, le pointeur saute au milieu de la touche choisie.
//
// Réglages (Paramètres › Manette) : `gyroKeyboard` (oui / non) et `gyroSensitivity` (1 à 9).

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/**
 * À la sensibilité moyenne (5), tourner la manette de ce nombre de degrés traverse tout le clavier.
 * (30° avant : un peu trop lent, il fallait tourner loin pour aller d'un bord à l'autre)
 */
const DEGREES_FOR_WIDTH = 24
/**
 * Lissage : le pointeur fait ~63 % du chemin vers sa cible en ce temps (ms). Assez court pour ne sentir aucun retard,
 * assez long pour effacer les à-coups des mesures.
 */
const SMOOTH_MS = 40

type Point = { x: number; y: number }

/** Degrés pour traverser le clavier : 5 = 24°, chaque cran à gauche double presque ce chiffre (1 = 48°, 9 = 12°). */
function degreesForWidth(sensitivity: number): number {
  return DEGREES_FOR_WIDTH * 2 ** ((5 - Math.min(9, Math.max(1, sensitivity))) / 4)
}

/**
 * `keys` : le bloc des touches (chaque touche porte data-row / data-col). `pointerRef` : le petit rond du pointeur,
 * posé dans ce bloc (déplacé ici, par son transform). `activeKey` : « rangée:colonne » de la touche choisie en ce
 * moment. `onAim(row, col)` : le pointeur est arrivé sur une autre touche.
 * Renvoie true quand le pointeur doit se voir (gyroscope en route ; jamais sans manette qui en a un).
 */
export function useGyroPointer(
  open: boolean,
  keys: RefObject<HTMLDivElement | null>,
  pointerRef: RefObject<HTMLSpanElement | null>,
  activeKey: string,
  onAim: (row: number, col: number) => void
): boolean {
  const [visible, setVisible] = useState(false)
  /** Où les mesures du gyroscope ont mené (en pixels, dans le bloc des touches) */
  const target = useRef<Point | null>(null)
  /** Où le pointeur est dessiné : il rejoint `target` en douceur */
  const shown = useRef<Point | null>(null)
  /** Dernière touche choisie PAR le gyroscope (pour savoir quand c'est la croix qui a bougé) */
  const aimed = useRef<string | null>(null)
  const aim = useRef(onAim)
  aim.current = onAim

  // Clavier ouvert : on lit les réglages puis on demande le gyroscope ; fermé : on arrête
  useEffect(() => {
    if (!open) return
    let alive = true
    let stop: (() => void) | null = null
    let frame = 0
    let last = 0

    const place = (p: Point): void => {
      const dot = pointerRef.current
      if (dot) dot.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`
    }

    /** La touche sous ce point devient la touche choisie (entre deux touches : on garde la précédente) */
    const aimAt = (p: Point): void => {
      const box = keys.current
      if (!box) return
      const rect = box.getBoundingClientRect()
      const key = document.elementFromPoint(rect.left + p.x, rect.top + p.y)?.closest<HTMLElement>('.vkb-key')
      if (!key || !box.contains(key)) return
      const id = `${key.dataset.row}:${key.dataset.col}`
      if (id === aimed.current) return
      aimed.current = id
      aim.current(Number(key.dataset.row), Number(key.dataset.col))
    }

    // À chaque image de l'écran : le pointeur avance vers sa cible (plus il en est loin, plus il va vite)
    const loop = (now: number): void => {
      frame = requestAnimationFrame(loop)
      const dt = last ? Math.min(100, now - last) : 16
      last = now
      const to = target.current
      const from = shown.current
      if (!to || !from) return
      const dx = to.x - from.x
      const dy = to.y - from.y
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return // (arrivé : rien à redessiner)
      const k = 1 - Math.exp(-dt / SMOOTH_MS)
      const next = { x: from.x + dx * k, y: from.y + dy * k }
      shown.current = next
      place(next)
      aimAt(next)
    }

    void window.api.getSettings().then((settings) => {
      if (!alive || !settings.gyroKeyboard) return
      const span = degreesForWidth(settings.gyroSensitivity)
      window.api.setPadMotionWanted(true)
      const unlisten = window.api.onPadMotion((motion) => {
        const box = keys.current
        if (!box) return
        const width = box.clientWidth
        const height = box.clientHeight
        // Premier mouvement : le pointeur apparaît au MILIEU du clavier, sur la touche la plus proche du milieu
        if (!target.current) {
          const middle = nearestKeyCenter(box, { x: width / 2, y: height / 2 }) ?? { x: width / 2, y: height / 2 }
          target.current = middle
          shown.current = middle
          place(middle)
          aimAt(middle)
          setVisible(true)
        }
        // (bloqué aux bords : revenir en arrière répond tout de suite, sans « rattraper » ce qui a dépassé)
        const perDegree = width / span
        target.current = {
          x: clamp(target.current.x + motion.right * perDegree, 0, width),
          y: clamp(target.current.y - motion.up * perDegree, 0, height)
        }
      })
      frame = requestAnimationFrame(loop)
      stop = () => {
        unlisten()
        window.api.setPadMotionWanted(false)
      }
    })
    return () => {
      alive = false
      stop?.()
      cancelAnimationFrame(frame)
      target.current = null
      shown.current = null
      aimed.current = null
      setVisible(false)
    }
  }, [open, keys, pointerRef])

  // La touche choisie a changé SANS le gyroscope (croix, stick, clic) : le pointeur saute dessus, d'un coup
  // (en glissant, il choisirait les touches sur son chemin)
  useLayoutEffect(() => {
    if (!shown.current || aimed.current === activeKey || !keys.current) return
    const center = keyCenter(keys.current)
    if (!center) return
    target.current = center
    shown.current = center
    aimed.current = activeKey
    const dot = pointerRef.current
    if (dot) dot.style.transform = `translate(${center.x.toFixed(1)}px, ${center.y.toFixed(1)}px)`
  }, [activeKey, keys, pointerRef])

  return visible
}

/** Milieu de la touche choisie, dans le bloc des touches (en pixels). */
function keyCenter(box: HTMLElement): Point | null {
  const key = box.querySelector<HTMLElement>('.vkb-key-active')
  return key ? centerIn(box, key) : null
}

/** Milieu de la touche la plus proche de ce point (le milieu du bloc tombe parfois entre deux touches). */
function nearestKeyCenter(box: HTMLElement, point: Point): Point | null {
  let best: Point | null = null
  let bestDistance = Infinity
  for (const key of box.querySelectorAll<HTMLElement>('.vkb-key')) {
    const center = centerIn(box, key)
    const distance = (center.x - point.x) ** 2 + (center.y - point.y) ** 2
    if (distance < bestDistance) {
      best = center
      bestDistance = distance
    }
  }
  return best
}

function centerIn(box: HTMLElement, key: HTMLElement): Point {
  const boxRect = box.getBoundingClientRect()
  const rect = key.getBoundingClientRect()
  return { x: rect.left - boxRect.left + rect.width / 2, y: rect.top - boxRect.top + rect.height / 2 }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
