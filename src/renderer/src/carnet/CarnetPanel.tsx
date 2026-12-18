// Fenêtre « Carnet » : notre carnet de jeux, comme Letterboxd pour les films (docs/fonctionnalites/carnet.md).
// Quatre onglets (LB / RB à la manette) :
//  - Mon profil : nos 4 jeux de chevet, nos chiffres, l'histogramme de nos notes, nos trophées du carnet ;
//  - Journal    : ce qui s'est passé avec nos jeux, jour après jour ;
//  - Amis       : le fil de ce que nos amis ont noté (J'aime, + À jouer), et le carnet de chacun ;
//  - À jouer    : notre pile (et « Pioche un jeu »), les jeux en cours, ceux à noter.
// Par-dessus un onglet s'ouvrent des écrans (une PILE d'écrans : B revient d'un cran) : la fiche d'un jeu (« Mon
// avis », EntryEditor.tsx), le carnet d'un ami, « Noter un jeu ». La fenêtre peut aussi s'ouvrir directement sur la
// fiche d'un jeu (tuile « Mon avis » des étages du hub) : B la referme alors tout de suite.
//
// Navigation à la manette : celle de toutes les fenêtres (input/focusNav.ts) ; App.tsx nous donne d'abord B
// (`actionRef`) pour revenir d'un cran.
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import type { CarnetCard, FriendCarnetView } from '@shared/carnet'
import type { NavAction } from '../input/actions'
import { focusElement } from '../input/focusNav'
import Modal from '../components/Modal'
import ControlHints from '../components/ControlHints'
import { useSocialState } from '../social/useSocialState'
import { applyCarnetState, useCarnet } from './useCarnet'
import { CARNET_TABS, refFromCard, type CarnetGameRef, type CarnetOpen, type CarnetTab } from './carnetView'
import ProfileTab from './ProfileTab'
import DiaryTab from './DiaryTab'
import FriendsTab from './FriendsTab'
import PileTab from './PileTab'
import EntryEditor from './EntryEditor'
import FriendProfile from './FriendProfile'
import GamePicker from './GamePicker'
import './carnet.css'

interface Props {
  games: Game[]
  open: CarnetOpen
  onClose: () => void
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** « Aller au jeu » : la fenêtre se ferme et le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
}

/** Un écran posé par-dessus les onglets. `from` : l'élément choisi avant de l'ouvrir (on y revient). */
type ScreenKind = { kind: 'entry'; game: CarnetGameRef } | { kind: 'friend'; id: string } | { kind: 'picker' }
type Screen = ScreenKind & { from: HTMLElement | null }

/** Durée du petit message en haut de la fenêtre (« Hades est dans ton carnet »). */
const FLASH_MS = 3200

const CarnetPanel = forwardRef<HTMLDivElement, Props>(function CarnetPanel({ games, open, onClose, actionRef, onGoToGame }, ref) {
  const state = useCarnet()
  const social = useSocialState()
  const [tab, setTab] = useState<CarnetTab>(open.tab ?? 'profile')
  const [screens, setScreens] = useState<Screen[]>(() => (open.game ? [{ kind: 'entry', game: open.game, from: null }] : []))
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const screen = screens[screens.length - 1] ?? null
  // Ouverte directement sur une fiche : y revenir en arrière referme la fenêtre
  const direct = !!open.game

  const say = (text: string): void => setFlash({ id: Date.now(), text })
  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS)
    return () => window.clearTimeout(timer)
  }, [flash])

  const push = (next: ScreenKind): void => {
    const from = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setScreens((list) => [...list, { ...next, from }])
  }

  /** Revient d'un cran. Renvoie false s'il n'y a plus rien à refermer (App.tsx ferme alors la fenêtre). */
  const back = (): boolean => {
    if (screens.length === 0) return false
    if (screens.length === 1 && direct) {
      onClose()
      return true
    }
    const leaving = screens[screens.length - 1]
    setScreens((list) => list.slice(0, -1))
    // (on retrouve l'élément d'où on était parti, s'il est toujours là)
    requestAnimationFrame(() => {
      if (leaving.from?.isConnected) focusElement(leaving.from)
    })
    return true
  }

  // B à la manette (et Échap) : d'abord revenir d'un cran
  useEffect(() => {
    actionRef.current = (action: NavAction): boolean => (action === 'back' ? back() : false)
    return () => {
      actionRef.current = null
    }
  })

  // Un écran s'ouvre : on choisit son premier élément (la manette part de là)
  useLayoutEffect(() => {
    if (!screen) return
    const first = screenRef.current?.querySelector<HTMLElement>('button:not([disabled]), input, textarea, [tabindex="0"]')
    if (first) focusElement(first)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screens.length])

  const openGame = (game: CarnetGameRef): void => push({ kind: 'entry', game })
  const openCard = (card: CarnetCard): void => openGame(refFromCard(card, games))
  const openKey = (key: string): void => {
    const card = state?.mine.find((e) => e.key === key)
    if (card) openCard(card)
  }

  const cheer = (friend: FriendCarnetView, card: CarnetCard): void => {
    void window.api.toggleCarnetCheer(friend.id, card.key).then(applyCarnetState)
  }
  const addToPile = (card: CarnetCard): void => {
    void window.api
      .saveCarnetEntry({
        key: card.key,
        name: card.name,
        steamAppId: card.steamAppId,
        rating: null,
        liked: false,
        status: 'wishlist',
        moods: [],
        review: '',
        spoiler: false,
        playtimeMinutes: null
      })
      .then((next) => {
        applyCarnetState(next)
        say(`${card.name} est dans ta pile « À jouer ».`)
      })
  }
  const startGame = (card: CarnetCard): void => {
    const { cover: _cover, gameId: _gameId, createdAt: _createdAt, updatedAt: _updatedAt, ...entry } = card
    void window.api.saveCarnetEntry({ ...entry, status: 'playing' }).then((next) => {
      applyCarnetState(next)
      say(`Bonne partie sur ${card.name} !`)
    })
  }

  const friend = screen?.kind === 'friend' ? state?.friends.find((f) => f.id === screen.id) : undefined
  const title =
    screen?.kind === 'entry' ? 'Mon avis' : screen?.kind === 'friend' ? `Carnet de ${friend?.name ?? 'mon ami'}` : screen?.kind === 'picker' ? 'Noter un jeu' : 'Carnet'

  return (
    <Modal title={title} onClose={() => (screens.length > 0 ? void back() : onClose())} ref={ref} className="carnet-modal">
      {flash && (
        <p key={flash.id} className="cn-flash" role="status">
          {flash.text}
        </p>
      )}
      {!state ? (
        <p className="cn-hint">Ouverture du carnet…</p>
      ) : (
        <>
          {/* Les onglets restent là (cachés) sous un écran : on retrouve l'élément d'où on était parti */}
          <div className="cn-head" hidden={!!screen}>
            <div className="tabs cn-tabs">
              {CARNET_TABS.map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`tab${tab === item.id ? ' tab-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                  {item.id === 'friends' && <FriendsBadge state={state} />}
                </button>
              ))}
            </div>
          </div>
          <div className="cn-page" ref={pageRef} hidden={!!screen} key={tab}>
            {tab === 'profile' && <ProfileTab state={state} myName={social?.myName ?? 'Moi'} onOpen={openCard} />}
            {tab === 'diary' && <DiaryTab state={state} onOpen={openKey} />}
            {tab === 'friends' && (
              <FriendsTab
                state={state}
                onOpenFriend={(id) => push({ kind: 'friend', id })}
                onCheer={cheer}
                onAddToPile={addToPile}
                onOpenMine={openCard}
              />
            )}
            {tab === 'pile' && (
              <PileTab
                state={state}
                games={games}
                onOpen={openGame}
                onOpenCard={openCard}
                onPickGame={() => push({ kind: 'picker' })}
                onGoToGame={onGoToGame}
                onStart={startGame}
              />
            )}
          </div>

          {screen && (
            <div className="cn-page cn-screen" ref={screenRef} key={`${screens.length}-${screen.kind}`}>
              {screen.kind === 'entry' && <EntryEditor game={screen.game} state={state} onBack={() => void back()} onSaved={say} />}
              {screen.kind === 'friend' &&
                (friend ? (
                  <FriendProfile
                    friend={friend}
                    state={state}
                    onCheer={(card) => cheer(friend, card)}
                    onAddToPile={addToPile}
                    onOpenMine={openCard}
                  />
                ) : (
                  <p className="cn-hint">Ce carnet n'est plus disponible.</p>
                ))}
              {screen.kind === 'picker' && <GamePicker games={games} state={state} onChoose={openGame} />}
            </div>
          )}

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

/** Pastille sur l'onglet Amis : le nombre de nouveautés depuis notre dernière visite du fil. */
function FriendsBadge({ state }: { state: NonNullable<ReturnType<typeof useCarnet>> }) {
  if (!state.feedSeenAt) return null
  const fresh = state.friends.reduce((sum, f) => sum + f.entries.filter((e) => e.updatedAt > state.feedSeenAt).length, 0)
  return fresh > 0 ? <span className="cn-tab-badge">{fresh}</span> : null
}

export default CarnetPanel
