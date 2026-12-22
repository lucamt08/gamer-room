// Une rangée de boutons « sans boîte » (choix d'Isaac, 22/12/2026) : de simples mots, et UN SEUL trait de couleur, qui
// glisse sous le mot choisi. Sous le jeu (GameFooter.tsx), dans l'avant-lancement (LaunchStage.tsx), dans la grande
// fiche (GameDetails.tsx), au premier démarrage et dans le Magasin.
//  - `active` : le bouton choisi à la manette ou au clavier (son numéro dans la rangée), null = aucun ;
//  - la souris (ou Tab) désigne le sien toute seule : il passe devant, tant qu'elle reste dessus ;
//  - un bouton qui montre un téléchargement (PlayButton.tsx, classe `has-progress`) a déjà sa propre ligne, qui se remplit :
//    le trait lui laisse la place.
// L'allure est dans theme/action-row.css. Les DA de test gardent leurs propres boutons (le trait y est caché).

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react'
import { useInputMode } from '../input/inputMode'

interface Props {
  children: ReactNode
  /** Bouton choisi (manette, clavier) : son numéro parmi les boutons de la rangée. */
  active: number | null
  className?: string
}

export default function ActionRow({ children, active, className }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLElement>(null)
  /** Hauteur du trait, la dernière fois (px) : les boutons peuvent être sur deux lignes (la fiche). */
  const lastTop = useRef(0)
  /** Taille de la fenêtre au dernier placement. */
  const lastSize = useRef('')
  /** Le bouton sous la souris, ou atteint avec Tab. */
  const [pointed, setPointed] = useState<number | null>(null)
  const padUi = useInputMode() === 'pad'
  // À la manette, une souris oubliée sur un bouton ne compte plus
  const shown = padUi ? active : (pointed ?? active)

  // Le choix a changé à la manette ou au clavier : la souris, immobile, ne garde pas le trait
  useEffect(() => setPointed(null), [active])

  const buttons = (): HTMLButtonElement[] => [...(row.current?.querySelectorAll('button') ?? [])]
  const indexOf = (target: EventTarget): number | null => {
    const at = buttons().findIndex((button) => button.contains(target as Node))
    return at < 0 ? null : at
  }

  // Pose le trait sous le bouton choisi (et le suit s'il change de taille : « Jouer » → « Installation 42 % »)
  useLayoutEffect(() => {
    const place = (): void => {
      const button = shown === null ? undefined : buttons()[shown]
      const trait = line.current
      if (!trait) return
      // (éteint, sauf « Jouer » pendant que son jeu se lance : le trait s'efface alors avec tout le hub)
      const off = button?.disabled && !button.classList.contains('is-launching')
      if (!button || off || button.classList.contains('has-progress')) {
        trait.classList.remove('is-on')
        return
      }
      const top = button.offsetTop + button.offsetHeight - trait.offsetHeight
      // Il était effacé, ou il change de ligne (la fiche : « Jouer » → « Modifier », dessous) : il se pose directement à sa
      // place et s'y trace. S'il y glissait, il traverserait les autres boutons et barrerait leurs mots.
      const appears = !trait.classList.contains('is-on')
      // La fenêtre a changé de taille (plein écran) : il suit son mot tout de suite, sans rejouer son apparition.
      const size = `${window.innerWidth}x${window.innerHeight}`
      const resized = !appears && size !== lastSize.current
      const jumps = !resized && (appears || Math.abs(top - lastTop.current) > 2)
      lastTop.current = top
      lastSize.current = size
      if (jumps || resized) trait.style.transition = 'none'
      trait.style.width = `${button.offsetWidth}px`
      trait.style.translate = `${button.offsetLeft}px ${top}px`
      trait.classList.add('is-on')
      if (jumps || resized) {
        void trait.offsetWidth
        trait.style.transition = ''
        if (jumps && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          trait.animate([{ scale: '0 1', opacity: 0 }, { scale: '1 1', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
        }
      }
    }
    place()
    const watcher = new ResizeObserver(place)
    if (row.current) watcher.observe(row.current)
    for (const button of buttons()) watcher.observe(button)
    return () => watcher.disconnect()
  })

  return (
    <div
      ref={row}
      className={`action-row${className ? ` ${className}` : ''}`}
      onMouseMove={(event: MouseEvent) => {
        // (seulement si elle BOUGE : un bouton qui arrive sous une souris immobile ne vole pas le choix)
        if (event.movementX !== 0 || event.movementY !== 0) setPointed(indexOf(event.target))
      }}
      onMouseLeave={() => setPointed(null)}
      onFocus={(event: FocusEvent) => {
        if (event.target.matches(':focus-visible')) setPointed(indexOf(event.target))
      }}
      onBlur={() => setPointed(null)}
    >
      {children}
      <i ref={line} className="action-line" aria-hidden="true" />
    </div>
  )
}
