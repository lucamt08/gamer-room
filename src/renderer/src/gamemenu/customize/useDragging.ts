// « Personnaliser », à la souris : on attrape une ligne de la liste, ou une chose dans le menu lui-même, et on la pose
// ailleurs. Rien ne suit la flèche : la chose va de place en place, et les autres glissent pour lui en faire une.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { isFixed, type GameMenuKind, type MenuItemId } from '@shared/gameMenu'
import { moveItem } from './arrange'

/** En dessous, c'est un clic, pas un déplacement (pixels). */
const START = 5
/** Dans le menu : le temps que les autres finissent de glisser, avant de regarder de nouveau ce qu'il y a dessous (ms). */
const SETTLE = 260

interface Options {
  kind: GameMenuKind
  list: MenuItemId[]
  onList: (list: MenuItemId[]) => void
  /** Ce qu'on tient (null : on l'a posé). */
  onMoving: (id: MenuItemId | null) => void
}

export interface Dragging {
  /** On appuie sur une ligne de la liste. */
  grabRow: (id: MenuItemId, event: ReactPointerEvent) => void
  /** On appuie quelque part dans le menu. */
  grabInMenu: (event: ReactPointerEvent) => void
}

export function useDragging(options: Options): Dragging {
  // (les fonctions ci-dessous vivent pendant tout le geste : elles relisent toujours la dernière liste)
  const latest = useRef(options)
  latest.current = options

  const move = (id: MenuItemId, to: number): void => {
    const { list, onList } = latest.current
    const next = moveItem(list, id, to)
    if (next.join() !== list.join()) onList(next)
  }

  return {
    grabRow: (id, event) => {
      if (event.button !== 0 || isFixed(id)) return
      const row = event.currentTarget as HTMLElement
      const list = row.parentElement
      if (!list) return
      const height = row.offsetHeight
      let y = event.clientY
      const place = (): void => move(id, Math.floor((y - list.getBoundingClientRect().top + list.scrollTop) / height))
      let frame = 0
      // Près d'un bord, la liste défile toute seule
      const roll = (): void => {
        const box = list.getBoundingClientRect()
        const past = Math.min(0, y - box.top - height) + Math.max(0, y - box.bottom + height)
        if (past) {
          list.scrollTop += past * 0.12
          place()
        }
        frame = requestAnimationFrame(roll)
      }
      follow(event, {
        start: () => {
          latest.current.onMoving(id)
          frame = requestAnimationFrame(roll)
        },
        move: (now) => {
          y = now.clientY
          place()
        },
        end: () => {
          cancelAnimationFrame(frame)
          latest.current.onMoving(null)
        }
      })
    },
    grabInMenu: (event) => {
      const root = event.currentTarget as HTMLElement
      const target = event.target as HTMLElement
      const id = target.closest<HTMLElement>('[data-mod]')?.dataset.mod as MenuItemId | undefined
      if (event.button !== 0 || !id || isFixed(id)) return
      let ready = 0
      follow(event, {
        start: () => latest.current.onMoving(id),
        move: (now) => {
          if (performance.now() < ready) return
          const over = itemUnder(root, now, id, latest.current.kind)
          if (!over) return
          move(id, latest.current.list.indexOf(over))
          ready = performance.now() + SETTLE
        },
        end: () => latest.current.onMoving(null)
      })
    }
  }
}

/** Quelle chose du menu est sous la souris (autre que celle qu'on tient) ? */
function itemUnder(root: HTMLElement, at: PointerEvent, except: MenuItemId, kind: GameMenuKind): MenuItemId | null {
  for (const node of root.querySelectorAll<HTMLElement>('[data-mod]')) {
    const id = node.dataset.mod as MenuItemId
    if (id === except || isFixed(id)) continue
    const box = node.getBoundingClientRect()
    if (at.clientY < box.top || at.clientY > box.bottom) continue
    // (« Un seul trait » n'a qu'une colonne de mots : seule la hauteur compte)
    if (kind === 'volet' && (at.clientX < box.left || at.clientX > box.right)) continue
    // (ce qui a défilé sous le haut ou le bas du volet ne compte pas)
    const frame = node.closest('.gm-mid')?.getBoundingClientRect()
    if (frame && (at.clientY < frame.top || at.clientY > frame.bottom)) continue
    return id
  }
  return null
}

interface Steps {
  start: () => void
  move: (event: PointerEvent) => void
  end: () => void
}

/** Suit la souris depuis un appui jusqu'à ce qu'on lâche. (Pas de « capture » : la ligne change de place dans la page.) */
function follow(from: ReactPointerEvent, steps: Steps): void {
  let started = false
  const onMove = (event: PointerEvent): void => {
    if (!started) {
      if (Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) < START) return
      started = true
      steps.start()
    }
    steps.move(event)
  }
  const onUp = (): void => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    window.removeEventListener('blur', onUp)
    if (started) steps.end()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  window.addEventListener('blur', onUp)
}
