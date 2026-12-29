// Un contenu À LA PLACE d'un autre, dans le menu sous le carrousel : l'ancien s'en va d'abord (vite), le nouveau arrive
// juste après. Jamais de coupure nette, jamais deux textes l'un sur l'autre (floorLines.css, « .floor-swap »).
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Le temps que met l'ancien à partir (comme dans floorLines.css). */
const OUT_MS = 140

interface SwapState {
  id: string | null
  old: { id: string; node: ReactNode } | null
  /** Quelque chose a changé (à la première apparition, rien n'est animé). */
  moved: boolean
}

/** `id` : ce qu'on montre (null = rien). Quand il change, `children` aussi, et le passage se fait en douceur. */
export function Swap({ id, kind, children }: { id: string | null; kind: 'rise' | 'fade'; children?: ReactNode }) {
  const [now, setNow] = useState<SwapState>({ id, old: null, moved: false })
  const node = useRef<ReactNode>(children)
  if (now.id !== id) setNow({ id, moved: true, old: now.id === null ? null : { id: now.id, node: node.current } })
  else node.current = children
  useEffect(() => {
    if (!now.old) return
    const timer = setTimeout(() => setNow((state) => ({ ...state, old: null })), OUT_MS)
    return () => clearTimeout(timer)
  }, [now.id])
  return (
    <>
      {now.old && (
        <div key={now.old.id} className={`floor-swap floor-swap-${kind} is-out`}>
          {now.old.node}
        </div>
      )}
      {now.id !== null && (
        <div key={now.id} className={`floor-swap floor-swap-${kind}${now.moved ? ' is-in' : ''}`}>
          {now.id === id ? children : node.current}
        </div>
      )}
    </>
  )
}

/** Une image à la place d'une autre : la nouvelle arrive en fondu PAR-DESSUS l'ancienne, jamais de vide entre les deux. */
export function SwapImage({ src, position, onBroken }: { src: string; position?: string; onBroken?: (src: string) => void }) {
  const [stack, setStack] = useState([{ src, first: true }])
  if (stack[stack.length - 1].src !== src) setStack([...stack.slice(-1), { src, first: false }])
  useEffect(() => {
    const timer = setTimeout(() => setStack((list) => (list.length > 1 ? list.slice(-1) : list)), 520)
    return () => clearTimeout(timer)
  }, [src])
  return (
    <>
      {stack.map((image) => (
        <img
          key={image.src}
          className={`floor-img floor-img-swap${image.first ? ' is-first' : ''}`}
          src={image.src}
          alt=""
          draggable={false}
          onError={() => onBroken?.(image.src)}
          style={position ? { objectPosition: position } : undefined}
        />
      ))}
    </>
  )
}
