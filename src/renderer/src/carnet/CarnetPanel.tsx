// Fenêtre « Carnet » : notre carnet de jeux, comme Letterboxd pour les films (docs/fonctionnalites/carnet.md).
// Dans la DA principale, le Carnet est une PAGE en plein écran (pages/CarnetPage.tsx) : cette fenêtre sert aux DA de
// test. Les deux partagent ce qui s'y passe (useCarnetBook.ts) et leur contenu (CarnetSheets.tsx).
// Quatre onglets (LB / RB à la manette) :
//  - Mon profil : nos 4 jeux de chevet, nos chiffres, l'histogramme de nos notes, nos trophées du carnet ;
//  - Journal    : ce qui s'est passé avec nos jeux, jour après jour ;
//  - Amis       : le fil de ce que nos amis ont noté (J'aime, + À jouer), et le carnet de chacun ;
//  - À jouer    : notre pile (et « Pioche un jeu »), les jeux en cours, ceux à noter.
// Par-dessus un onglet s'ouvrent des écrans (une PILE d'écrans : B revient d'un cran) : la fiche d'un jeu (« Mon
// avis », EntryEditor.tsx), le carnet d'un ami, « Noter un jeu ». La fenêtre peut aussi s'ouvrir directement sur la
// fiche d'un jeu : B la referme alors tout de suite.
//
// Navigation à la manette : celle de toutes les fenêtres (input/focusNav.ts) ; App.tsx nous donne d'abord B
// (`actionRef`) pour revenir d'un cran.
import { forwardRef, useEffect, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import type { NavAction } from '../input/actions'
import Modal from '../components/Modal'
import ControlHints from '../components/ControlHints'
import { CARNET_TABS, type CarnetOpen } from './carnetView'
import { freshFriendCards, useCarnetBook } from './useCarnetBook'
import CarnetSheets from './CarnetSheets'
import './carnet.css'

interface Props {
  games: Game[]
  open: CarnetOpen
  onClose: () => void
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** « Aller au jeu » : la fenêtre se ferme et le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
}

const CarnetPanel = forwardRef<HTMLDivElement, Props>(function CarnetPanel({ games, open, onClose, actionRef, onGoToGame }, ref) {
  // (ouverte directement sur une fiche : y revenir en arrière referme la fenêtre)
  const book = useCarnetBook(games, open, onClose)
  const { state, tab, screen, screens, flash, back } = book

  // B à la manette (et Échap) : d'abord revenir d'un cran
  useEffect(() => {
    actionRef.current = (action: NavAction): boolean => (action === 'back' ? back() : false)
    return () => {
      actionRef.current = null
    }
  })

  return (
    <Modal title={book.title} onClose={() => (screens.length > 0 ? void back() : onClose())} ref={ref} className="carnet-modal">
      {flash && (
        <p key={flash.id} className="cn-flash" role="status">
          {flash.text}
        </p>
      )}
      {!state ? (
        <p className="cn-hint">Ouverture du carnet…</p>
      ) : (
        <>
          <div className="cn-head" hidden={!!screen}>
            <div className="tabs cn-tabs">
              {CARNET_TABS.map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`tab${tab === item.id ? ' tab-active' : ''}`}
                  onClick={() => book.setTab(item.id)}
                >
                  {item.label}
                  {item.id === 'friends' && freshFriendCards(state) > 0 && <span className="cn-tab-badge">{freshFriendCards(state)}</span>}
                </button>
              ))}
            </div>
          </div>
          <CarnetSheets book={book} games={games} onGoToGame={onGoToGame} />

          <ControlHints
            placement="inline"
            className="cn-hints"
            hints={[
              { label: 'Choisir', pad: 'face-down', keys: ['Entrée'] },
              !screen && { label: 'Onglets', pad: 'lb-rb', keys: ['Page↑', 'Page↓'] },
              { label: screen ? 'Revenir' : 'Fermer', pad: 'face-right', keys: ['Échap'] }
            ]}
          />
        </>
      )}
    </Modal>
  )
})

export default CarnetPanel
