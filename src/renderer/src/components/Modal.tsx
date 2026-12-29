// Fenêtre modale générique : une fenêtre de verre centrée, sur un fond légèrement assombri.
// Elle naît du bouton qui l'a ouverte et s'y rétracte à la fermeture (voir morph.ts). Dans la DA principale, elle prend
// tout l'écran et arrive comme une page (fullpage/windows.css), avec une flèche « retour » à gauche du titre au lieu de
// la croix (theme/da-classic.css : le bouton porte les deux dessins, la DA choisit lequel se voit).
import { forwardRef, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { morphIn, morphOut } from './morph'
import { focusOptions } from '../input/focusNav'
import { t } from '@shared/i18n'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  /** Classe en plus sur la boîte (ex. « search-modal » : la fenêtre Rechercher, placée en haut de l'écran). */
  className?: string
  /** Variables CSS en plus sur la boîte (ex. les couleurs de la pochette du lecteur de musique, MediaPanel.tsx) */
  style?: CSSProperties
}

const Modal = forwardRef<HTMLDivElement, Props>(function Modal({ title, onClose, children, className, style }, ref) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)

  // La boîte est aussi donnée au parent (ref transmise : navigation à la manette dans la fenêtre)
  const setBox = (node: HTMLDivElement | null): void => {
    boxRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  // Ouverture et fermeture animées
  useLayoutEffect(() => {
    const backdrop = backdropRef.current!
    const box = boxRef.current!
    morphIn(box)
    return () => morphOut(backdrop, box)
  }, [])

  // Au moment de l'ouverture, on met le focus sur le premier élément du contenu (utile à la manette) ;
  // la croix de fermeture seulement s'il n'y a rien d'autre
  useEffect(() => {
    const root = boxRef.current
    // (le contenu a déjà choisi où mettre le focus, ex. Paramètres → une rubrique : on n'y touche pas. Utile aussi en
    // développement, où React lance cet effet deux fois de suite)
    if (root && document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) return
    const first =
      root?.querySelector<HTMLElement>('.modal-body :is(input, button, select):not([disabled])') ??
      root?.querySelector<HTMLElement>('button')
    first?.focus(focusOptions(false)) // (à la manette : cadre toujours dessiné, voir focusNav.ts)
  }, [])

  return (
    <div className="modal-backdrop" ref={backdropRef} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${className ? ` ${className}` : ''}`} ref={setBox} role="dialog" aria-label={title} style={style}>
        <header className="modal-header">
          <h2>{title}</h2>
          <button className="btn btn-ghost modal-close" onClick={onClose} aria-label={t('Fermer')}>
            <span className="modal-close-x" aria-hidden="true">
              ✕
            </span>
            <svg className="modal-close-back" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
})

export default Modal
