// Viser les touches du clavier virtuel en bougeant la manette (gyroscope d'une manette PlayStation).
//
// Le clavier ouvert demande le gyroscope au processus principal (window.api.setPadMotionWanted), qui envoie
// ~60 fois par seconde de combien la manette a tourné (main/padMotion.ts). Ici, ces degrés font avancer un
// petit pointeur posé sur les touches ; la touche sous le pointeur devient la touche choisie (A la tape).
// La croix et le stick marchent toujours : après eux, le pointeur saute au milieu de la touche choisie.
//
// Réglages (Paramètres › Manette) : `gyroKeyboard` (oui / non) et `gyroSensitivity` (1 à 9).

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** À la sensibilité moyenne (5), tourner la manette de ce nombre de degrés traverse tout le clavier. */
const DEGREES_FOR_WIDTH = 30

/** Degrés pour traverser le clavier : 5 = 30°, chaque cran à gauche double presque ce chiffre (1 = 60°, 9 = 15°). */
function degreesForWidth(sensitivity: number): number {
  return DEGREES_FOR_WIDTH * 2 ** ((5 - Math.min(9, Math.max(1, sensitivity))) / 4)
}

/**
 * `keys` : le bloc des touches (chaque touche porte data-row / data-col). `activeKey` : « rangée:colonne » de
 * la touche choisie en ce moment. `onAim(row, col)` : le pointeur est arrivé sur une autre touche.
 * Renvoie la position du pointeur dans le bloc des touches (en pixels), ou null s'il est caché (pas de
 * gyroscope, option décochée).
 */
export function useGyroPointer(
  open: boolean,
  keys: RefObject<HTMLDivElement | null>,
  activeKey: string,
  onAim: (row: number, col: number) => void
): { x: number; y: number } | null {
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const position = useRef<{ x: number; y: number } | null>(null)
  /** Dernière touche choisie PAR le gyroscope (pour savoir quand c'est la croix qui a bougé) */
  const aimed = useRef<string | null>(null)
  const aim = useRef(onAim)
  aim.current = onAim

  // Clavier ouvert : on lit les réglages puis on demande le gyroscope ; fermé : on arrête
  useEffect(() => {
    if (!open) return
    let alive = true
    let stop: (() => void) | null = null
    void window.api.getSettings().then((settings) => {
      if (!alive || !settings.gyroKeyboard) return
      const span = degreesForWidth(settings.gyroSensitivity)
      window.api.setPadMotionWanted(true)
      const unlisten = window.api.onPadMotion((motion) => {
        const box = keys.current
        if (!box) return
        const width = box.clientWidth
        const height = box.clientHeight
        // Première mesure : le pointeur part du milieu de la touche choisie
        const start = position.current ?? keyCenter(box) ?? { x: width / 2, y: height / 2 }
        const perDegree = width / span
        const next = {
          x: clamp(start.x + motion.right * perDegree, 0, width),
          y: clamp(start.y - motion.up * perDegree, 0, height)
        }
        position.current = next
        setPointer(next)
        // La touche sous le pointeur (entre deux touches : on garde la précédente)
        const rect = box.getBoundingClientRect()
        const key = document.elementFromPoint(rect.left + next.x, rect.top + next.y)?.closest<HTMLElement>('.vkb-key')
        if (key && box.contains(key)) {
          const row = Number(key.dataset.row)
          const col = Number(key.dataset.col)
          aimed.current = `${row}:${col}`
          aim.current(row, col)
        }
      })
      stop = () => {
        unlisten()
        window.api.setPadMotionWanted(false)
      }
    })
    return () => {
      alive = false
      stop?.()
      position.current = null
      aimed.current = null
      setPointer(null)
    }
  }, [open, keys])

  // La touche choisie a changé SANS le gyroscope (croix, stick, clic) : le pointeur saute dessus
  useLayoutEffect(() => {
    if (!position.current || aimed.current === activeKey || !keys.current) return
    const center = keyCenter(keys.current)
    if (!center) return
    position.current = center
    aimed.current = activeKey
    setPointer(center)
  }, [activeKey, keys])

  return pointer
}

/** Milieu de la touche choisie, dans le bloc des touches (en pixels). */
function keyCenter(box: HTMLElement): { x: number; y: number } | null {
  const key = box.querySelector<HTMLElement>('.vkb-key-active')
  if (!key) return null
  const boxRect = box.getBoundingClientRect()
  const rect = key.getBoundingClientRect()
  return { x: rect.left - boxRect.left + rect.width / 2, y: rect.top - boxRect.top + rect.height / 2 }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
