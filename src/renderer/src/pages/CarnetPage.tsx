// La page CARNET du hub (DA principale) : à gauche des jeux (gâchette LT, hubPages.ts), en plein écran.
// Notre carnet de jeux, façon réseau social (docs/fonctionnalites/carnet.md) : le fil de nos amis, notre profil,
// notre pile « À jouer » et l'Activité, dans un rail à gauche (LB / RB). Tout le contenu est dans
// carnet/CarnetSheets.tsx, le même que dans la fenêtre des DA de test (carnet/CarnetPanel.tsx) ; ce qui s'y passe
// est dans carnet/useCarnetBook.ts.
//
// B revient d'un cran ; quand il n'y a plus rien à refermer, il ramène aux jeux (c'est App.tsx qui le fait : on
// répond false). Tout en haut, Haut monte dans le bandeau (on répond false). Clic du stick gauche (L3) : « Noter un
// jeu ».
import { useEffect, useRef, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from '../components/ControlHints'
import { focusElement } from '../input/focusNav'
import { useCarnetBook } from '../carnet/useCarnetBook'
import CarnetSheets from '../carnet/CarnetSheets'
import { useStarsFocused } from '../carnet/useStarsFocused'
import type { CarnetOpen } from '../carnet/carnetView'
import type { PageAction } from './hubPages'
import '../carnet/carnet.css'
import './pages.css'
import './carnetPage.css'

interface Props {
  /** La page est affichée (sinon elle est rangée à gauche, et ne fait rien). */
  active: boolean
  games: Game[]
  /** Ce qu'il faut montrer (demandé ailleurs dans le hub) : un écran, ou la fiche d'un jeu. `id` change à chaque demande. */
  request: { open: CarnetOpen; id: number } | null
  /** Rempli par la page : App.tsx lui passe d'abord les boutons de la manette / du clavier. */
  actionRef: MutableRefObject<PageAction | null>
  /** « Aller au jeu » : retour à la page des jeux, le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
  /** B sur une fiche ouverte directement depuis les jeux (« Mon avis ») : retour aux jeux. */
  onExit: () => void
}

/** Le temps que la page glisse hors de l'écran (--page-ms de pages.css), et un peu plus. */
const LEAVE_MS = 950

export default function CarnetPage({ active, games, request, actionRef, onGoToGame, onExit }: Props) {
  const book = useCarnetBook(games, {}, onExit)
  const { state, screen, modals } = book
  const rootRef = useRef<HTMLElement>(null)
  const onStars = useStarsFocused(rootRef)

  // Demandé ailleurs dans le hub (tuile « Mon avis », case Amis du bandeau) : on montre ça
  useEffect(() => {
    if (request) book.show(request.open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  // La page est rangée (on est reparti aux jeux ou au Magasin) : une fois hors de l'écran, ce qui est ouvert
  // par-dessus se referme. La fiche d'un jeu s'enregistre en se refermant (rien n'est perdu si on quitte Gamer Room
  // ensuite), et en revenant on retrouve le rail, pas la fiche d'un jeu noté il y a une heure.
  const open = !!screen || modals.length > 0
  useEffect(() => {
    if (active || !open) return
    const timer = window.setTimeout(() => book.show({}), LEAVE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open])

  // La page arrive : l'écran du rail affiché est choisi (la manette part de là), sauf si quelque chose l'est déjà
  // dedans. Elle repart : plus rien n'y est choisi (une touche ne doit pas agir sur une page rangée).
  const ready = !!state
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!active) {
      if (focused && root.contains(focused)) focused.blur()
      return
    }
    if (focused && root.contains(focused)) return
    if (focused && focused !== document.body) focused.blur()
    const start = root.querySelector<HTMLElement>(screen ? '.ck-main > .ck-view:not([hidden]) [data-first]' : `[data-rail="${book.view}"]`)
    if (start) focusElement(start)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ready])

  // Les boutons de la manette / du clavier (donnés par App.tsx tant que la page est affichée)
  useEffect(() => {
    if (!active) return
    actionRef.current = (action, key) => book.handleAction(action, key)
    return () => {
      actionRef.current = null
    }
  })

  return (
    <section
      ref={rootRef}
      className={`hub-page hub-page-carnet${active ? ' is-active' : ''}${screen ? ' has-screen' : ''}`}
      aria-label={t('Carnet')}
      aria-hidden={!active}
    >
      <CarnetSheets book={book} onGoToGame={onGoToGame} />

      {active && (
        <ControlHints
          hints={[
            onStars ? { pad: 'dpad-h', keys: ['←', '→'], label: t('Note') } : { pad: 'dpad', keys: ['↑↓←→'], label: t('Parcourir') },
            { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Choisir') },
            !screen && modals.length === 0 && { pad: 'lb-rb', keys: [t('Page↑'), t('Page↓')], label: t('Menu') },
            modals.length === 0 && { pad: 'stick-left-click', keys: [t('Ctrl+F')], label: t('Noter un jeu') },
            screen?.kind === 'clip' && book.clips.length > 1 && { pad: 'dpad-v', keys: ['↑↓'], label: t('Clip suivant') },
            { pad: 'face-right', keys: [t('Échap')], label: screen || modals.length > 0 || book.view !== 'feed' ? t('Retour') : t('Retour aux jeux') }
          ]}
        />
      )}
    </section>
  )
}
