// Le LECTEUR du menu en jeu : là où on attrape la barre du morceau, à la souris. (La barre elle-même est dessinée à part : LE
// trait dans « Un seul trait », `.mp-bar` ailleurs.)
import type { MutableRefObject, ReactElement, Ref } from 'react'
import { clamp } from '../motion'

/** `dragged` : où on la tire (0 à 1) ; null : on ne la tient pas. */
export function Seek({ ref, dragged, onSeek }: { ref: Ref<HTMLDivElement>; dragged: MutableRefObject<number | null>; onSeek: (part: number) => void }): ReactElement {
  return (
    <div
      ref={ref}
      className="mp-seek"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.stopPropagation()
        const node = event.currentTarget
        node.setPointerCapture(event.pointerId)
        const pull = (one: { clientX: number }): void => {
          const box = node.getBoundingClientRect()
          dragged.current = clamp((one.clientX - box.left) / box.width)
        }
        const drop = (): void => {
          node.removeEventListener('pointermove', pull)
          node.removeEventListener('lostpointercapture', drop)
          if (dragged.current !== null) onSeek(dragged.current)
          dragged.current = null
        }
        pull(event)
        node.addEventListener('pointermove', pull)
        node.addEventListener('lostpointercapture', drop)
      }}
    />
  )
}
