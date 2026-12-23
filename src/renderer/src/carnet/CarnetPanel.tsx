// Fenêtre « Carnet » : notre carnet de jeux, façon réseau social (docs/fonctionnalites/carnet.md).
// Dans la DA principale, le Carnet est une PAGE en plein écran (pages/CarnetPage.tsx) : cette fenêtre sert aux DA de
// test. Les deux partagent ce qui s'y passe (useCarnetBook.ts) et leur contenu (CarnetSheets.tsx) : le rail (Fil,
// Profil, À jouer, Activité ; LB / RB), les écrans posés par-dessus (B revient d'un cran) et les calques.
// La fenêtre peut aussi s'ouvrir directement sur la fiche d'un jeu : B la referme alors tout de suite.
//
// AppConsole.tsx nous donne d'abord toutes les touches (`actionRef`) ; false : il fait comme pour toute fenêtre
// (B la ferme, les directions s'y déplacent).
import { forwardRef, useEffect, useRef, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import Modal from '../components/Modal'
import ControlHints from '../components/ControlHints'
import type { CarnetOpen } from './carnetView'
import { useCarnetBook } from './useCarnetBook'
import CarnetSheets from './CarnetSheets'
import { useStarsFocused } from './useStarsFocused'
import './carnet.css'

interface Props {
  games: Game[]
  open: CarnetOpen
  onClose: () => void
  actionRef: MutableRefObject<((action: NavAction, key?: string) => boolean) | null>
  /** « Aller au jeu » : la fenêtre se ferme et le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
}

const CarnetPanel = forwardRef<HTMLDivElement, Props>(function CarnetPanel({ games, open, onClose, actionRef, onGoToGame }, ref) {
  // (ouverte directement sur une fiche : y revenir en arrière referme la fenêtre)
  const book = useCarnetBook(games, open, onClose)
  const { screen, modals } = book
  const content = useRef<HTMLDivElement>(null)
  const onStars = useStarsFocused(content)

  useEffect(() => {
    actionRef.current = (action, key) => book.handleAction(action, key)
    return () => {
      actionRef.current = null
    }
  })

  return (
    <Modal title={t('Carnet')} onClose={onClose} ref={ref} className="carnet-modal">
      <div className="ck-panel" ref={content}>
        <CarnetSheets book={book} onGoToGame={onGoToGame} designHeight={960} minWidth={1660} />
      </div>
      <ControlHints
        placement="inline"
        className="ck-panel-hints"
        hints={[
          onStars ? { pad: 'dpad-h', keys: ['←', '→'], label: t('Note') } : { pad: 'dpad', keys: ['↑↓←→'], label: t('Parcourir') },
          { label: t('Choisir'), pad: 'face-down', keys: [t('Entrée')] },
          !screen && modals.length === 0 && { label: t('Menu'), pad: 'lb-rb', keys: [t('Page↑'), t('Page↓')] },
          modals.length === 0 && { pad: 'stick-left-click', keys: [t('Ctrl+F')], label: t('Noter un jeu') },
          screen?.kind === 'clip' && book.clips.length > 1 && { pad: 'dpad-v', keys: ['↑↓'], label: t('Clip suivant') },
          { label: screen || modals.length > 0 || book.view !== 'feed' ? t('Retour') : t('Fermer'), pad: 'face-right', keys: [t('Échap')] }
        ]}
      />
    </Modal>
  )
})

export default CarnetPanel
