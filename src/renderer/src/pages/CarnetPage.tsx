// La page CARNET du hub (DA principale) : à gauche des jeux (gâchette LT, hubPages.ts), en plein écran.
// Notre carnet de jeux, comme Letterboxd pour les films (docs/fonctionnalites/carnet.md).
//
// Ce qu'on voit :
//  - à gauche, NOTRE CARTE, toujours là : pseudo, depuis quand, nos chiffres (jeux notés, moyenne, coups de cœur…),
//    l'histogramme de nos notes, nos humeurs de joueur, le bouton « Noter un jeu » et le partage avec les amis ;
//  - à droite, les ONGLETS en grand (LB / RB) : Mon profil (jeux de chevet, derniers jeux notés, trophées), Journal,
//    Amis (le fil de ce qu'ils ont noté), À jouer (la pile).
// Par-dessus s'ouvrent des écrans, sur toute la largeur (notre carte s'efface) : la fiche d'un jeu (« Mon avis »),
// le carnet d'un ami, « Noter un jeu ». B revient d'un cran ; quand il n'y a plus rien à refermer, il ramène aux jeux
// (c'est App.tsx qui le fait : on répond false).
//
// Ce qui s'y passe est le même que dans la fenêtre des DA de test (carnet/useCarnetBook.ts, carnet/CarnetSheets.tsx) ;
// seule la mise en page change. À la manette : la navigation « à l'écran » des fenêtres (input/focusNav.ts). Tout en
// haut, Haut monte dans le bandeau (on répond false). Clic du stick gauche (L3) : « Noter un jeu ».
import { useEffect, useRef, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import { recentWeeks, weekStreak } from '@shared/carnet'
import ControlHints, { ControlKey } from '../components/ControlHints'
import PadGlyph from '../components/PadGlyph'
import { focusElement, handleModalNav, moveFocus } from '../input/focusNav'
import { useInputMode } from '../input/inputMode'
import { applyCarnetState } from '../carnet/useCarnet'
import { freshFriendCards, useCarnetBook } from '../carnet/useCarnetBook'
import CarnetSheets from '../carnet/CarnetSheets'
import ProfileView from '../carnet/ProfileView'
import { Avatar } from '../carnet/Stars'
import { CARNET_TABS, plural, relativeDay, type CarnetOpen } from '../carnet/carnetView'
import type { PageAction } from './hubPages'
import '../carnet/carnet.css'
import './pages.css'
import './carnetPage.css'

interface Props {
  /** La page est affichée (sinon elle est rangée à gauche, et ne fait rien). */
  active: boolean
  games: Game[]
  /** Ce qu'il faut montrer (demandé ailleurs dans le hub) : un onglet, ou la fiche d'un jeu. `id` change à chaque demande. */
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
  const { state, tab, screen, flash } = book
  const padUi = useInputMode() === 'pad'
  const rootRef = useRef<HTMLElement>(null)
  /** Ce où la manette se déplace : notre carte et les onglets, ou l'écran du dessus. */
  const navRef = useRef<HTMLDivElement>(null)

  // Demandé ailleurs dans le hub (tuile « Mon avis », case Amis du bandeau) : on montre ça
  useEffect(() => {
    if (request) book.show(request.open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  // La page est rangée (on est reparti aux jeux ou au Magasin) : une fois hors de l'écran, l'écran ouvert par-dessus
  // se referme. La fiche d'un jeu s'enregistre en se refermant (rien n'est perdu si on quitte Gamer Room ensuite),
  // et en revenant on retrouve les onglets, pas la fiche d'un jeu noté il y a une heure.
  const hasScreen = !!screen
  useEffect(() => {
    if (active || !hasScreen) return
    const timer = window.setTimeout(() => book.show({}), LEAVE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, hasScreen])

  // La page arrive : l'onglet affiché est choisi (la manette part de là), sauf si quelque chose l'est déjà dedans.
  // Elle repart : plus rien n'y est choisi (une touche ne doit pas agir sur une page rangée).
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
    const start = root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (start && !screen) focusElement(start)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ready])

  // Les boutons de la manette / du clavier (donnés par App.tsx tant que la page est affichée)
  useEffect(() => {
    if (!active) return
    actionRef.current = (action, key): boolean => {
      const root = navRef.current
      if (!state || !root) return false
      // B : d'abord revenir d'un cran (false : plus rien à refermer, App.tsx ramène aux jeux)
      if (action === 'back') return book.back()
      // Clic du stick gauche / Ctrl+F : « Noter un jeu »
      if (action === 'search') {
        if (!screen) book.push({ kind: 'picker' })
        return true
      }
      // LB / RB (Page↑ / Page↓) : onglet précédent / suivant. (Tab garde son effet : champ suivant.)
      if (action === 'prevLibrary' || action === 'nextLibrary') {
        if (key === 'Tab') return false
        if (!screen) handleModalNav(root, action)
        return true
      }
      // Un clip en grand : haut / bas passent au clip voisin, comme on fait défiler des vidéos
      if (screen?.kind === 'clip' && (action === 'up' || action === 'down') && !(document.activeElement instanceof HTMLInputElement)) {
        if (book.stepClip(action === 'down' ? 1 : -1) || action === 'down') return true
      }
      if (action === 'up') {
        // (rien au-dessus : on répond false, App.tsx allume le bandeau)
        const focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null
        return !!focused && moveFocus(root, focused, 'up', false)
      }
      // Bas depuis un onglet : dans son contenu (pas sur notre carte d'à côté, parfois plus proche à l'écran)
      if (action === 'down' && document.activeElement?.getAttribute('role') === 'tab') {
        const first = root.querySelector<HTMLElement>(
          '.cn-page:not([hidden]) :is(button:not([disabled]), input, textarea, [tabindex="0"])'
        )
        if (first) {
          focusElement(first)
          return true
        }
      }
      if (action === 'down' || action === 'left' || action === 'right' || action === 'confirm') {
        handleModalNav(root, action)
        return true
      }
      return false
    }
    return () => {
      actionRef.current = null
    }
  })

  const fresh = state ? freshFriendCards(state) : 0
  const since = state ? state.mine.reduce((min, entry) => Math.min(min, entry.createdAt), Date.now()) : 0
  // La série : les semaines d'affilée où l'on a écrit dans le carnet (une ligne du journal, un clip publié)
  const written = state ? [...state.diary.map((line) => line.at), ...(state.posts ?? []).map((post) => post.at)] : []
  const streak = weekStreak(written)
  const weeks = recentWeeks(written, 8)

  return (
    <section
      ref={rootRef}
      // (« carnet-modal » : la page prend aussi l'allure du carnet écrite pour sa fenêtre, carnet.css et da-classic.css)
      className={`hub-page hub-page-carnet carnet-modal${active ? ' is-active' : ''}${screen ? ' has-screen' : ''}`}
      aria-label="Carnet"
      aria-hidden={!active}
    >
      {!state ? (
        <p className="hub-page-wait">Ouverture du carnet…</p>
      ) : (
        <div className="cnp-layout" ref={navRef}>
          {/* Notre carte, toujours là à gauche (elle s'efface sous un écran : il prend toute la largeur) */}
          <aside className="cnp-side" hidden={!!screen} aria-label="Ma carte">
            <div className="cnp-me">
              <Avatar name={book.myName} size={72} />
              <div className="cnp-me-text">
                <h2 className="cnp-name">{book.myName}</h2>
                <p className="cnp-since">
                  {state.mine.length > 0
                    ? `${plural(state.mine.length, 'jeu', 'jeux')} dans le carnet · commencé ${relativeDay(since)}`
                    : 'Ton carnet est encore vide : note un jeu pour commencer.'}
                </p>
              </div>
            </div>
            {streak.weeks > 0 && (
              <p className="cnp-streak" title="Les 8 dernières semaines">
                <span className="cnp-streak-weeks" aria-hidden="true">
                  {weeks.map((on, index) => (
                    <span key={index} className={`${on ? 'is-on' : ''}${index === weeks.length - 1 ? ' is-now' : ''}`} />
                  ))}
                </span>
                <span className="cnp-streak-text">
                  <strong>{plural(streak.weeks, 'semaine')} d'affilée</strong>
                  {streak.alive ? ' dans ton carnet' : ' · note un jeu avant dimanche pour continuer'}
                </span>
              </p>
            )}
            <ProfileView entries={state.mine} favorites={state.favorites} who="me" onOpen={book.openCard} parts="stats" />
            <button type="button" className="cnp-rate" onClick={() => book.push({ kind: 'picker' })}>
              <ControlKey pad="stick-left-click" keyName="Ctrl+F" size={18} />
              Noter un jeu
            </button>
            <label className="checkbox cn-share">
              <input
                type="checkbox"
                checked={state.share}
                onChange={(event) => void window.api.setCarnetSharing(event.target.checked).then(applyCarnetState)}
              />
              Mes amis voient mon carnet
            </label>
          </aside>

          <div className="cnp-main">
            {screen && (
              <div className="cnp-screen-head">
                <button type="button" className="btn btn-ghost cnp-back" onClick={() => void book.back()}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Retour
                </button>
                <h2 className="cnp-title">{book.title}</h2>
              </div>
            )}
            {/* Les onglets restent là (cachés) sous un écran : on retrouve l'élément d'où on était parti */}
            <div className="cn-head cnp-tabs" hidden={!!screen}>
              <span className="cnp-tabs-key">{padUi ? <PadGlyph name="lb" size={18} /> : <kbd>Page↑</kbd>}</span>
              {CARNET_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`cnp-tab${tab === item.id ? ' cnp-tab-active' : ''}`}
                  onClick={() => book.setTab(item.id)}
                >
                  {item.label}
                  {item.id === 'friends' && fresh > 0 && <span className="cn-tab-badge">{fresh}</span>}
                </button>
              ))}
              <span className="cnp-tabs-key">{padUi ? <PadGlyph name="rb" size={18} /> : <kbd>Page↓</kbd>}</span>
            </div>
            <CarnetSheets book={book} games={games} onGoToGame={onGoToGame} layout="page" />
          </div>
        </div>
      )}

      {flash && (
        <p key={flash.id} className="cn-flash" role="status">
          {flash.text}
        </p>
      )}

      {active && (
        <ControlHints
          hints={[
            { pad: 'dpad', keys: ['↑↓←→'], label: 'Parcourir' },
            { pad: 'face-down', keys: ['Entrée', 'clic'], label: 'Choisir' },
            !screen && { pad: 'lb-rb', keys: ['Page↑', 'Page↓'], label: 'Onglets' },
            !screen && { pad: 'stick-left-click', keys: ['Ctrl+F'], label: 'Noter un jeu' },
            screen?.kind === 'clip' && book.clips.length > 1 && { pad: 'dpad-v', keys: ['↑↓'], label: 'Clip suivant' },
            { pad: 'face-right', keys: ['Échap'], label: screen ? 'Revenir' : 'Retour aux jeux' }
          ]}
        />
      )}
    </section>
  )
}
