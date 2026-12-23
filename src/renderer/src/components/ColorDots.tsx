// Une rangée de couleurs à choisir : des ronds, et UN SEUL anneau qui glisse jusqu'à celui qu'on a pris (jamais un
// anneau par rond qui s'allume et s'éteint). Un choix peut avoir une autre forme qu'un rond (« Couleurs du jeu » :
// GameColorsSwatch.tsx) : l'anneau en prend la forme en arrivant.
// Taille : les ronds rapetissent tout seuls si la place manque (colorChoice.css).
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export interface ColorDot {
  id: string
  name: string
  /** Ce qui remplit le rond (une couleur ou un dégradé CSS). */
  fill?: string
  /** …ou un dessin à part, à la place du rond. */
  shape?: ReactNode
}

interface Props {
  label: string
  dots: ColorDot[]
  value: string
  onChange: (id: string) => void
  /** Premier démarrage : la manette part du choix actuel. */
  autoFocus?: boolean
}

export default function ColorDots({ label, dots, value, onChange, autoFocus = false }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLElement>(null)
  const placed = useRef(false)

  // L'anneau se pose autour du choix (et le suit si la fenêtre change de taille)
  useLayoutEffect(() => {
    const place = (glide: boolean): void => {
      const dot = row.current?.querySelector<HTMLElement>('[aria-checked="true"]')
      const el = ring.current
      if (!dot || !el || dot.offsetWidth === 0) return
      // (la première fois, il est déjà à sa place : il ne traverse pas la rangée à l'ouverture)
      if (!glide) el.style.transition = 'none'
      el.style.setProperty('--x', `${dot.offsetLeft}px`)
      el.style.setProperty('--y', `${dot.offsetTop}px`)
      el.style.setProperty('--w', `${dot.offsetWidth}px`)
      el.style.setProperty('--h', `${dot.offsetHeight}px`)
      el.style.setProperty('--r', getComputedStyle(dot).borderTopLeftRadius)
      if (!glide) {
        void el.offsetWidth
        el.style.transition = ''
      }
    }
    place(placed.current)
    placed.current = true
    const watcher = new ResizeObserver(() => place(false))
    if (row.current) watcher.observe(row.current)
    return () => watcher.disconnect()
  }, [value])

  return (
    <div className="color-dots" role="radiogroup" aria-label={label} ref={row}>
      <i className="color-ring" ref={ring} aria-hidden="true" />
      {dots.map((dot) => (
        <button
          key={dot.id}
          type="button"
          role="radio"
          aria-checked={value === dot.id}
          aria-label={dot.name}
          title={dot.name}
          className={`color-dot${dot.shape ? ' color-dot-shape' : ''}`}
          style={dot.fill ? ({ '--fill': dot.fill } as CSSProperties) : undefined}
          onClick={() => onChange(dot.id)}
          {...(autoFocus && value === dot.id ? { 'data-autofocus': '' } : {})}
        >
          {dot.shape}
        </button>
      ))}
    </div>
  )
}
