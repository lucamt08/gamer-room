// « Personnaliser » : quand on déplace une ligne, les autres GLISSENT à leur nouvelle place au lieu d'y sauter ; une nouvelle
// arrive en fondu. (Le navigateur les a déjà mises à leur place : on les fait repartir d'où on les voyait.)
// Toute la liste a changé (autre menu, ensemble tout prêt) : elle arrive en fondu, sinon les noms se croiseraient.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { GLIDE } from '../motion'

const GLIDE_MS = 420
const ARRIVE_MS = 260

type Places = Map<string, { x: number; y: number }>

/** `order` : change quand il faut regarder qui a bougé (null : la liste n'est pas à l'écran). Les lignes portent `data-row`. */
export function useGlide(root: RefObject<HTMLElement | null>, order: string | null): void {
  const places = useRef<Places | null>(null)
  const moves = useRef(new Map<string, Animation>())
  useLayoutEffect(() => {
    const nodes = [...(root.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])]
    const before = places.current
    const now: Places = new Map(nodes.map((node) => [node.dataset.row!, { x: node.offsetLeft, y: node.offsetTop }]))
    places.current = order === null ? null : now
    // (la liste vient d'arriver : rien ne bouge, on retient seulement où est chacune)
    if (!before) return
    const gliding = oneMoved([...before.keys()].filter((id) => now.has(id)), [...now.keys()].filter((id) => before.has(id)))
    for (const node of nodes) {
      const id = node.dataset.row!
      const from = before.get(id)
      const place = now.get(id)!
      if (!from || !gliding) {
        moves.current.get(id)?.cancel()
        node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ARRIVE_MS, easing: 'ease-out' })
        continue
      }
      if (from.x === place.x && from.y === place.y) continue
      // (elle glissait encore : on repart de là où elle en est, pas de là où elle allait)
      const running = new DOMMatrixReadOnly(getComputedStyle(node).transform)
      const [x, y] = [from.x + running.e - place.x, from.y + running.f - place.y]
      moves.current.get(id)?.cancel()
      moves.current.set(id, node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: GLIDE_MS, easing: GLIDE }))
    }
  }, [root, order])
}

/** D'un ordre à l'autre, une seule chose a changé de place (ou aucune) ? */
function oneMoved(before: string[], now: string[]): boolean {
  const at = before.findIndex((id, i) => id !== now[i])
  if (at < 0) return true
  const without = (list: string[], id: string): string => list.filter((one) => one !== id).join()
  return [before[at], now[at]].some((id) => without(before, id) === without(now, id))
}
