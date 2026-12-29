// Le LECTEUR en plein écran : une rangée de mots (les familles, « Écouter » et « Aléatoire », « Rechercher » et « Réduire »). Pas de
// boîte : le mot choisi s'éclaire, et UN trait glisse dessous. Il n'est là que quand le choix est dans cette rangée.
import { useLayoutEffect, useRef, type ReactElement, type Ref } from 'react'
import { Icon, type IconName } from '../../icons'
import { stage } from '../geometry'

export interface PageWord {
  id: string
  label: string
  icon?: IconName
  go: () => void
}

interface Props {
  ref?: Ref<HTMLDivElement>
  words: PageWord[]
  /** Celui qu'on choisit à la manette ou au clavier (-1 : le choix est ailleurs). */
  chosen: number
  /** Celui où on en est, même quand le choix est ailleurs (la famille de la pochette). */
  here?: number
  className: string
}

export function Words({ ref, words, chosen, here = -1, className }: Props): ReactElement {
  const row = useRef<HTMLDivElement>(null)
  const trait = useRef<HTMLElement>(null)
  const written = words.map((one) => one.label).join()
  useLayoutEffect(() => {
    const line = trait.current
    const word = chosen < 0 ? null : (row.current?.children[chosen] as HTMLElement | undefined)
    if (!line) return
    // (il revient : il est tout de suite à sa place, sans traverser la rangée)
    const back = word && !line.classList.contains('is-on')
    if (back) line.style.transition = 'none'
    if (word) {
      line.style.transform = `translateX(${(word.offsetLeft / stage.unit).toFixed(2)}cqh)`
      line.style.width = `${(word.offsetWidth / stage.unit).toFixed(2)}cqh`
    }
    if (back) {
      void line.offsetWidth
      line.style.transition = ''
    }
    line.classList.toggle('is-on', !!word)
  }, [chosen, written])
  return (
    <div ref={ref} className={`mf-words ${className}`}>
      <div ref={row} className="mf-row">
        {words.map((word, i) => (
          <button
            key={word.id}
            type="button"
            tabIndex={-1}
            className={`mf-word${i === chosen || (chosen < 0 && i === here) ? ' is-on' : ''}`}
            onClick={(event) => {
              event.stopPropagation()
              word.go()
            }}
          >
            {word.icon && <Icon name={word.icon} />}
            {word.label}
          </button>
        ))}
      </div>
      <i ref={trait} className="mf-trait" />
    </div>
  )
}
