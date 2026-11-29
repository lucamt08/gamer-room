// Fenêtre modale générique (fond sombre + boîte centrée).
import { forwardRef, useEffect, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  /** Classe en plus sur la boîte (ex. « search-modal » : la fenêtre Rechercher, placée en haut de l'écran). */
  className?: string
}

const Modal = forwardRef<HTMLDivElement, Props>(function Modal({ title, onClose, children, className }, ref) {
  // Au moment de l'ouverture, on met le focus sur le premier élément du contenu (utile à la manette) ;
  // la croix de fermeture seulement s'il n'y a rien d'autre
  useEffect(() => {
    const root = typeof ref === 'object' ? ref?.current : null
    const first =
      root?.querySelector<HTMLElement>('.modal-body :is(input, button, select):not([disabled])') ??
      root?.querySelector<HTMLElement>('button')
    first?.focus()
  }, [ref])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${className ? ` ${className}` : ''}`} ref={ref} role="dialog" aria-label={title}>
        <header className="modal-header">
          <h2>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
})

export default Modal
