// Ce qui se passe dans le Carnet, quel que soit son habillage : la page en plein écran de la DA principale
// (pages/CarnetPage.tsx) et la fenêtre des DA de test (CarnetPanel.tsx).
//  - l'onglet affiché (Mon profil, Journal, Amis, À jouer) ;
//  - la PILE d'écrans posés par-dessus un onglet : la fiche d'un jeu (« Mon avis »), le carnet d'un ami, « Noter un
//    jeu ». B revient d'un cran, sur l'élément d'où l'on était parti ;
//  - le petit message (« Hades est dans ta pile ») ;
//  - les gestes : aimer l'avis d'un ami, mettre un jeu dans sa pile, commencer un jeu.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { postCheerKey, type CarnetCard, type FriendCarnetView } from '@shared/carnet'
import { focusElement } from '../input/focusNav'
import { useSocialState } from '../social/useSocialState'
import { applyCarnetState, useCarnet } from './useCarnet'
import { refFromCard, type CarnetGameRef, type CarnetOpen, type CarnetTab } from './carnetView'
import { clipItems, freshCount, sameClip, type ClipItem } from './feed'

/** Un écran posé par-dessus les onglets. `from` : l'élément choisi avant de l'ouvrir (on y revient). */
export type ScreenKind =
  | { kind: 'entry'; game: CarnetGameRef }
  | { kind: 'friend'; id: string }
  | { kind: 'picker' }
  /** Un clip en grand (`owner` : l'ami qui l'a publié, null : le nôtre). Haut / bas passent au clip voisin. */
  | { kind: 'clip'; owner: string | null; id: string }
type Screen = ScreenKind & { from: HTMLElement | null }

/** Durée du petit message (« Hades est dans ton carnet »). */
const FLASH_MS = 3200

/**
 * @param games  la bibliothèque du joueur
 * @param open   ce qui s'ouvre au début : un onglet, ou directement la fiche d'un jeu
 * @param onExit ouvert directement sur une fiche : B (ou « Retour ») sur elle fait ça, au lieu de montrer les onglets
 */
export function useCarnetBook(games: Game[], open: CarnetOpen, onExit: () => void) {
  const state = useCarnet()
  const social = useSocialState()
  const [tab, setTab] = useState<CarnetTab>(open.tab ?? 'friends')
  const [screens, setScreens] = useState<Screen[]>(() => (open.game ? [{ kind: 'entry', game: open.game, from: null }] : []))
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null)
  /** L'écran du dessus : son 1er élément est choisi à l'ouverture (à donner au conteneur de l'écran). */
  const screenRef = useRef<HTMLDivElement>(null)
  const screen = screens[screens.length - 1] ?? null
  // Ouvert directement sur une fiche : y revenir en arrière « sort » du carnet (onExit)
  const direct = useRef(!!open.game)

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

  /** Montre autre chose (demandé de l'extérieur) : un onglet, ou directement la fiche d'un jeu. */
  const show = (next: CarnetOpen): void => {
    direct.current = !!next.game
    if (next.tab) setTab(next.tab)
    setScreens(next.game ? [{ kind: 'entry', game: next.game, from: null }] : [])
  }

  /** Revient d'un cran. Renvoie false s'il n'y a plus rien à refermer. */
  const back = (): boolean => {
    if (screens.length === 0) return false
    if (screens.length === 1 && direct.current) {
      onExit()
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

  // ---------- Les clips ----------
  const clips = state ? clipItems(state) : []
  /** Le clip affiché en grand (null : aucun, ou il n'existe plus). */
  const clip: ClipItem | null = screen?.kind === 'clip' ? (clips.find((item) => sameClip(item, screen.owner, screen.id)) ?? null) : null
  const openClip = (item: ClipItem): void => push({ kind: 'clip', owner: item.owner?.id ?? null, id: item.id })
  /** Clip suivant (1) ou précédent (-1), comme on fait défiler des vidéos. Renvoie false au bout de la liste. */
  const stepClip = (step: 1 | -1): boolean => {
    if (!clip) return false
    const next = clips[clips.indexOf(clip) + step]
    if (!next) return false
    setScreens((list) => [...list.slice(0, -1), { kind: 'clip', owner: next.owner?.id ?? null, id: next.id, from: list[list.length - 1]?.from ?? null }])
    return true
  }
  const publishClip = (id: string, caption: string): void => {
    void window.api.publishClip(id, caption).then((next) => {
      applyCarnetState(next)
      say(next.share ? 'Clip publié : tes amis le verront dans leur fil.' : 'Clip publié dans ton carnet.')
    })
  }
  const unpublishClip = (id: string): void => {
    void window.api.unpublishClip(id).then((next) => {
      applyCarnetState(next)
      say('Clip retiré du carnet (il reste dans tes clips).')
    })
  }
  const deleteClip = (id: string): void => {
    void window.api.removeClip(id).then((next) => {
      applyCarnetState(next)
      say('Clip effacé.')
    })
  }
  const captionClip = (id: string, caption: string): void => {
    void window.api.setPostCaption(id, caption).then(applyCarnetState)
  }
  /** « J'aime » le clip d'un ami. */
  const cheerClip = (item: ClipItem): void => {
    if (item.owner) void window.api.toggleCarnetCheer(item.owner.id, postCheerKey(item.id)).then(applyCarnetState)
  }

  const friend = screen?.kind === 'friend' ? state?.friends.find((f) => f.id === screen.id) : undefined
  /** Le titre de ce qu'on regarde (« Mon avis », « Carnet de Luca »…). */
  const title =
    screen?.kind === 'entry'
      ? 'Mon avis'
      : screen?.kind === 'friend'
        ? `Carnet de ${friend?.name ?? 'mon ami'}`
        : screen?.kind === 'picker'
          ? 'Noter un jeu'
          : screen?.kind === 'clip'
            ? clip?.owner
              ? `Clip de ${clip.owner.name}`
              : 'Mon clip'
            : 'Carnet'

  return {
    state,
    myName: social?.myName ?? 'Moi',
    tab,
    setTab,
    screens,
    screen,
    screenRef,
    flash,
    say,
    push,
    show,
    back,
    openGame,
    openCard,
    openKey,
    cheer,
    addToPile,
    startGame,
    clips,
    clip,
    openClip,
    stepClip,
    publishClip,
    unpublishClip,
    deleteClip,
    captionClip,
    cheerClip,
    friend,
    title
  }
}

export type CarnetBook = ReturnType<typeof useCarnetBook>

/** Le nombre de nouveautés du fil depuis notre dernière visite (pastille de l'onglet Fil ; le calcul : feed.ts). */
export function freshFriendCards(state: NonNullable<ReturnType<typeof useCarnet>>): number {
  return freshCount(state)
}
