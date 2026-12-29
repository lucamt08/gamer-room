// Ce qui se passe dans le Carnet, quel que soit son habillage : la page en plein écran de la DA principale
// (pages/CarnetPage.tsx) et la fenêtre des DA de test (CarnetPanel.tsx). Le dessin est dans CarnetSheets.tsx.
//  - l'ÉCRAN du rail : Fil, Profil, À jouer, Activité (LB / RB) ;
//  - la PILE d'écrans posés par-dessus : la fiche d'un jeu, le carnet d'un ami, un clip en grand. B revient d'un cran,
//    sur l'élément d'où l'on était parti ;
//  - les CALQUES au-dessus de tout : écrire son avis, noter un jeu, conseiller un jeu, « Où j'en suis », la pioche ;
//  - la FICHE en cours (note, cœur, avis…), partagée par la fiche d'un jeu et « Ton avis » : elle s'enregistre quand
//    on la quitte, seulement si on y a touché (comme les Paramètres, docs/decisions/0038-…) ; « Publier » l'envoie tout
//    de suite ;
//  - les gestes : J'aime, réagir, dire merci, conseiller, mettre dans la pile… avec leur petit son et leur effet ;
//  - le carnet PUBLIC : « Tout le monde » dans le Fil, les avis de tous sur la fiche d'un jeu, le carnet de quelqu'un
//    qui n'est pas notre ami (lus sur les relais à la demande : main/carnet/publicReader.ts) ;
//  - le petit message en bas (« Hades est dans ta pile »).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { listText, t } from '@shared/i18n'
import {
  MAX_FAVORITES,
  isEmptyEntry,
  postCheerKey,
  type CarnetCard,
  type CarnetEntryInput,
  type CarnetState,
  type CarnetStatus,
  type FriendCarnetView,
  type ReactionId,
  type RecoCard
} from '@shared/carnet'
import type { NavAction } from '../input/actions'
import { focusElement, handleModalNav, moveFocus } from '../input/focusNav'
import { useSocialState } from '../social/useSocialState'
import { applyCarnetState, useCarnet } from './useCarnet'
import { CARNET_VIEWS, refFromCard, viewOfTab, type CarnetGameRef, type CarnetOpen, type CarnetView } from './carnetView'
import { clipItems, freshActivity, sameClip, type ClipItem } from './feed'
import { faceCover, type Person } from './Face'
import { carnetSounds } from './carnetSounds'
import { heartFx, popFx } from './fx'

export type ProfileTab = 'games' | 'diary' | 'reviews' | 'stats'
export type FriendTab = 'games' | 'reviews' | 'pile'
/** Le Fil : nos amis, ou tout le monde (le carnet public). */
export type FeedSource = 'friends' | 'everyone'
/** Où en est une lecture sur les relais : en cours, faite, ou sans réponse (hors ligne). */
export type PublicLoad = 'loading' | 'done' | 'offline'

/** Un écran posé par-dessus celui du rail. */
export type ScreenKind =
  | { kind: 'game'; game: CarnetGameRef }
  | { kind: 'friend'; id: string }
  /** Un clip en grand (`owner` : l'ami qui l'a publié, null : le nôtre). Haut / bas passent au clip voisin. */
  | { kind: 'clip'; owner: string | null; id: string }

/** Un calque au-dessus de tout. */
export type ModalKind =
  | { kind: 'compose'; game: CarnetGameRef }
  /** Choisir un jeu de sa bibliothèque : pour le noter, ou pour en faire un jeu de chevet. */
  | { kind: 'picker'; purpose: 'rate' | 'favorite' }
  | { kind: 'status'; game: CarnetGameRef }
  | { kind: 'more' }
  | { kind: 'reco'; game: CarnetGameRef }
  | { kind: 'pioche'; key: string }
  /** « Rendre mon carnet public ? » (ce que ça veut dire, avant de dire oui). */
  | { kind: 'public' }

/** `from` : l'élément choisi avant d'ouvrir (on y revient) ; `n` : un numéro, pour que React le recrée bien. */
type Opened<T> = T & { from: HTMLElement | null; n: number }
type Screen = Opened<ScreenKind>
type Modal = Opened<ModalKind> & { leaving?: boolean }

/** Ce qu'on dit d'un jeu dans sa fiche. */
export interface Draft {
  rating: number | null
  liked: boolean
  status: CarnetStatus | null
  moods: string[]
  review: string
  spoiler: boolean
}

/** Où mettre la manette après le prochain dessin : la zone principale, le calque du dessus, un élément, ou un sélecteur. */
type FocusTarget = 'main' | 'modal' | HTMLElement | string | (() => HTMLElement | null)

/** Durée du petit message en bas. */
const TOAST_MS = 2600
/** Un calque qui se referme repart en douceur pendant ce temps (carnet.css : ck-leave). */
const LEAVE_MS = 200

function draftOf(card: CarnetCard | undefined): Draft {
  return {
    rating: card?.rating ?? null,
    liked: card?.liked ?? false,
    status: card?.status ?? null,
    moods: card?.moods ?? [],
    review: card?.review ?? '',
    spoiler: card?.spoiler ?? false
  }
}

/** Ce qu'on envoie au main pour enregistrer une fiche. Le temps de jeu retenu : celui du moment où l'on a noté. */
function toInput(game: CarnetGameRef, draft: Draft, before: CarnetCard | undefined): CarnetEntryInput {
  const opinionChanged = !before || before.rating !== draft.rating || before.review !== draft.review.trim()
  return {
    key: game.key,
    name: game.name,
    steamAppId: game.steamAppId,
    ...draft,
    review: draft.review.trim(),
    playtimeMinutes: opinionChanged ? game.playtimeMinutes : before.playtimeMinutes
  }
}

/** La fiche ou le profil à montrer tout de suite (null : un écran du rail). */
function screenToOpen(open: CarnetOpen): ScreenKind | null {
  if (open.game) return { kind: 'game', game: open.game }
  return open.friend ? { kind: 'friend', id: open.friend } : null
}

/** Un élément de quoi on peut repartir. */
const activeElement = (): HTMLElement | null => (document.activeElement instanceof HTMLElement ? document.activeElement : null)

/**
 * @param games  la bibliothèque du joueur
 * @param open   ce qui s'ouvre au début : un écran du rail, ou directement la fiche d'un jeu, le profil d'un ami
 * @param onExit ouvert directement sur une fiche ou un profil : B (ou « Retour ») dessus fait ça, au lieu de montrer le rail
 */
export function useCarnetBook(games: Game[], open: CarnetOpen, onExit: () => void) {
  const opened = screenToOpen(open)
  const state = useCarnet()
  const social = useSocialState()
  const [view, setViewState] = useState<CarnetView>(viewOfTab(open.tab))
  const [profileTab, setProfileTab] = useState<ProfileTab>(open.tab === 'diary' ? 'diary' : 'games')
  const [friendTab, setFriendTab] = useState<FriendTab>('games')
  const [feedSource, setFeedSourceState] = useState<FeedSource>('friends')
  /** Les lectures sur les relais : « discover », « game:<clé> », « person:<id> ». */
  const [publicLoad, setPublicLoad] = useState<Record<string, PublicLoad>>({})
  const [screens, setScreens] = useState<Screen[]>(() => (opened ? [{ ...opened, from: null, n: 0 }] : []))
  const [modals, setModals] = useState<Modal[]>([])
  /** La publication dont on choisit la réaction (« propriétaire clé »), ou null. */
  const [reacting, setReacting] = useState<string | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; strong: string } | null>(null)
  const [draft, setDraft] = useState<{ game: CarnetGameRef; value: Draft; dirty: boolean } | null>(null)

  /** La scène (CarnetSheets.tsx) : la manette s'y déplace. */
  const stageRef = useRef<HTMLDivElement>(null)
  // (les dernières valeurs, pour ce qui se passe après une attente)
  const stateRef = useRef(state)
  stateRef.current = state
  const screensRef = useRef(screens)
  screensRef.current = screens
  const draftRef = useRef(draft)
  const counter = useRef(1)
  /** Ouvert directement sur une fiche ou un profil : y revenir en arrière « sort » du carnet (onExit). */
  const direct = useRef(!!opened)
  const closing = useRef(false)
  const focusNext = useRef<FocusTarget | null>(opened ? 'main' : null)

  // ---------- Le petit message ----------
  /** Un petit message en bas ; `{}` dans le texte = `strong`, écrit en gras (le nom d'un jeu, d'un ami). */
  const say = (text: string, strong = ''): void => setToast({ id: Date.now(), text, strong })
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  // ---------- La manette : où elle va après un changement ----------
  const firstIn = (root: Element | null | undefined): HTMLElement | null =>
    root?.querySelector<HTMLElement>('[data-first]:not([disabled])') ??
    root?.querySelector<HTMLElement>('button:not([disabled]):not(.ck-back), input:not([disabled]), textarea, [tabindex="0"]') ??
    null
  useLayoutEffect(() => {
    const target = focusNext.current
    const stage = stageRef.current
    if (!target || !stage) return
    focusNext.current = null
    let element: HTMLElement | null = null
    const view = stage.querySelector('.ck-main > .ck-view:not([hidden])')
    if (target === 'main') element = firstIn(view)
    else if (target === 'modal') element = firstIn(stage.querySelector('.ck-modal.is-top'))
    else if (typeof target === 'string') element = stage.querySelector<HTMLElement>(target)
    else if (typeof target === 'function') element = target()
    else element = target.isConnected ? target : null
    element ??= firstIn(stage.querySelector('.ck-modal.is-top') ?? view)
    if (element) focusElement(element)
  })

  // ---------- Les personnes ----------
  const okFriends = (social?.friends ?? []).filter((friend) => friend.status === 'ok')
  const me: Person = { id: 'me', name: social?.myName ?? t('Moi'), face: state ? faceCover(state.mine, state.favorites) : null }
  /** Le carnet d'un ami, ou celui (public) de quelqu'un d'autre qu'on a ouvert ; null : on n'en a rien. */
  const carnetOf = (id: string): FriendCarnetView | null =>
    state?.friends.find((f) => f.id === id) ?? state?.publicSeen?.persons.find((p) => p.id === id) ?? null
  /** Nous ('me'), un ami, ou quelqu'un vu dans le carnet public, avec son visage. */
  const personOf = (id: string): Person => {
    if (id === 'me') return me
    const friend = okFriends.find((f) => f.id === id)
    const copy = carnetOf(id)
    const lite = state?.people?.find((p) => p.id === id)
    const face = copy ? faceCover(copy.entries, copy.favorites) : null
    return { id, name: friend?.name ?? copy?.name ?? lite?.name ?? t('Quelqu’un'), face: face ?? lite?.face ?? null, online: friend?.online ?? false }
  }
  /** Cette personne est-elle notre amie (confirmée) ? */
  const isFriend = (id: string): boolean => okFriends.some((f) => f.id === id)
  /** Où on en est avec quelqu'un : ami, demande envoyée (il n'a pas encore dit oui), demande reçue, ou rien. */
  const friendStatus = (id: string): 'ok' | 'pending' | 'request' | null => {
    const friend = social?.friends.find((f) => f.id === id)
    if (friend) return friend.status
    return social?.requests.some((r) => r.id === id) ? 'request' : null
  }

  // ---------- La fiche en cours ----------
  draftRef.current = draft
  /** Ce qu'on dit de ce jeu : la fiche en cours si c'est lui, sinon ce qui est enregistré. */
  const draftFor = (game: CarnetGameRef): Draft =>
    draftRef.current?.game.key === game.key ? draftRef.current.value : draftOf(stateRef.current?.mine.find((e) => e.key === game.key))
  const putDraft = (next: { game: CarnetGameRef; value: Draft; dirty: boolean } | null): void => {
    draftRef.current = next
    setDraft(next)
  }

  /**
   * Enregistre la fiche en cours si on y a touché. `published` : « Publier » (le message le dit). Renvoie le carnet
   * tel que le main l'a enregistré (null : rien à enregistrer).
   */
  const flushDraft = async (published = false): Promise<CarnetState | null> => {
    const current = draftRef.current
    if (!current?.dirty) return null
    putDraft({ ...current, dirty: false })
    const before = stateRef.current?.mine.find((e) => e.key === current.game.key)
    const next = await window.api.saveCarnetEntry(toInput(current.game, current.value, before))
    applyCarnetState(next)
    const name = current.game.name
    if (isEmptyEntry(current.value)) {
      if (before) say(t("{} n'est plus dans ton carnet"), name)
    } else if (published) {
      say(next.share ? t('Publié · tes amis verront ton avis sur {}') : t('Publié dans ton carnet · {}'), name)
    } else {
      say(t('Enregistré · {}'), name)
    }
    return next
  }
  const flushRef = useRef(flushDraft)
  flushRef.current = flushDraft
  // Le carnet se ferme (fenêtre fermée, appli quittée) : la fiche en cours s'enregistre
  useEffect(() => () => void flushRef.current(), [])

  /** Change la fiche d'un jeu (une note donnée = « En cours », si on n'avait rien dit d'autre). */
  const edit = (game: CarnetGameRef, patch: Partial<Draft>): void => {
    const current = draftRef.current
    if (current && current.game.key !== game.key && current.dirty) void flushDraft()
    let value: Draft = { ...draftFor(game), ...patch }
    if (patch.rating && (!value.status || value.status === 'wishlist')) value = { ...value, status: 'playing' }
    putDraft({ game, value, dirty: true })
  }

  // ---------- Écrans et calques ----------
  const setView = (next: CarnetView): void => {
    void flushDraft()
    direct.current = false
    setViewState(next)
    setScreens([])
    setModals([])
    setReacting(null)
  }

  const pushScreen = (next: ScreenKind): void => {
    const from = activeElement()
    setReacting(null)
    setScreens((list) => [...list, { ...next, from, n: counter.current++ }])
    focusNext.current = 'main'
  }
  const openGame = (game: CarnetGameRef): void => {
    setModals([])
    pushScreen({ kind: 'game', game })
  }
  const openCard = (card: Pick<CarnetCard, 'key' | 'name' | 'steamAppId' | 'cover' | 'gameId'>): void => openGame(refFromCard(card, games))
  const openFriend = (id: string): void => {
    setFriendTab('games')
    pushScreen({ kind: 'friend', id })
  }

  const openModal = (next: ModalKind): void => {
    const from = activeElement()
    setModals((list) => [...list, { ...next, from, n: counter.current++ }])
    focusNext.current = 'modal'
    carnetSounds.open()
  }
  /** Remplace le calque du dessus par un autre (« Noter un jeu » → « Ton avis » sur le jeu choisi), au même endroit. */
  const swapModal = (next: ModalKind): void => {
    setModals((list) => {
      const top = list[list.length - 1]
      return [...list.slice(0, -1), { ...next, from: top?.from ?? null, n: counter.current++ }]
    })
    focusNext.current = 'modal'
  }
  /** Referme le calque du dessus : il repart en douceur, puis disparaît. `then` : ce qu'on fait ensuite. */
  const closeModal = (then?: () => void, silent = false): boolean => {
    const top = modals[modals.length - 1]
    if (!top) return false
    if (closing.current) return true
    closing.current = true
    if (!silent) carnetSounds.close()
    setModals((list) => list.map((modal) => (modal.n === top.n ? { ...modal, leaving: true } : modal)))
    window.setTimeout(() => {
      closing.current = false
      setModals((list) => list.filter((modal) => modal.n !== top.n))
      focusNext.current = top.from ?? 'main'
      then?.()
      // « Ton avis » refermé, sans la fiche du jeu dessous : il s'enregistre
      if (top.kind === 'compose' && !screensRef.current.some((s) => s.kind === 'game' && s.game.key === top.game.key)) void flushDraft()
    }, LEAVE_MS)
    return true
  }

  /** Montre autre chose (demandé de l'extérieur) : un écran du rail, ou directement la fiche d'un jeu, le profil d'un ami. */
  const show = (next: CarnetOpen): void => {
    void flushDraft()
    const screen = screenToOpen(next)
    direct.current = !!screen
    if (next.tab) {
      setViewState(viewOfTab(next.tab))
      if (next.tab === 'diary') setProfileTab('diary')
    }
    setModals([])
    setReacting(null)
    setScreens(screen ? [{ ...screen, from: null, n: counter.current++ }] : [])
    if (screen) focusNext.current = 'main'
  }

  /** Revient d'un cran. Renvoie false s'il n'y a plus rien à refermer (on est sur le Fil). */
  const back = (): boolean => {
    if (modals.length > 0) return closeModal()
    if (reacting) {
      const id = reacting
      setReacting(null)
      carnetSounds.close()
      focusNext.current = `[data-react="${CSS.escape(id)}"]`
      return true
    }
    if (screens.length > 0) {
      if (screens.length === 1 && direct.current) {
        void flushDraft()
        onExit()
        return true
      }
      const leaving = screens[screens.length - 1]
      const rest = screens.slice(0, -1)
      setScreens(rest)
      if (leaving.kind === 'game' && !rest.some((s) => s.kind === 'game' && s.game.key === leaving.game.key)) void flushDraft()
      focusNext.current = leaving.from ?? 'main'
      return true
    }
    if (view !== 'feed') {
      setView('feed')
      focusNext.current = '[data-rail="feed"]'
      return true
    }
    return false
  }

  // ---------- Le carnet public ----------
  /** Lit quelque chose sur les relais (le résultat arrive dans l'état : publicSeen), et retient où on en est. */
  const loadPublic = (what: string, run: () => Promise<boolean>): void => {
    setPublicLoad((map) => (map[what] === 'loading' ? map : { ...map, [what]: 'loading' }))
    run()
      .then((ok) => setPublicLoad((map) => ({ ...map, [what]: ok ? 'done' : 'offline' })))
      .catch(() => setPublicLoad((map) => ({ ...map, [what]: 'offline' })))
  }
  const loadDiscover = (): void => loadPublic('discover', () => window.api.carnetDiscover())
  const loadGamePublic = (key: string): void => loadPublic(`game:${key}`, () => window.api.carnetPublicGame(key))
  const loadPerson = (id: string): void => loadPublic(`person:${id}`, () => window.api.carnetPublicPerson(id))
  const setFeedSource = (next: FeedSource): void => {
    setFeedSourceState(next)
    if (next === 'everyone') loadDiscover()
  }
  /** Rend notre carnet public (après « Rendre mon carnet public ? ») ou le reprend. */
  const setPublic = (on: boolean): void => {
    void window.api.setCarnetPublic(on).then((next) => {
      applyCarnetState(next)
      say(on ? t('Ton carnet est public · tout le monde peut lire tes avis') : t('Ton carnet n’est plus public · il est effacé des relais'))
    })
  }
  /** Masque quelqu'un qui n'est pas notre ami (on ne voit plus rien de lui), ou le réaffiche. */
  const mute = (id: string, muted: boolean, silent = false): void => {
    const name = personOf(id).name
    // (son profil, s'il est ouvert, se referme : il n'y a plus rien à y voir)
    if (muted && screensRef.current.some((screen) => screen.kind === 'friend' && screen.id === id)) {
      setScreens((list) => list.filter((screen) => !(screen.kind === 'friend' && screen.id === id)))
      focusNext.current = 'main'
    }
    void window.api.muteCarnetPerson(id, muted).then((next) => {
      applyCarnetState(next)
      if (!silent) say(muted ? t('Tu ne verras plus rien de {}') : t('Tu revois les avis de {}'), name)
    })
  }
  /** Demande en ami quelqu'un vu dans le carnet public. */
  const askFriend = (id: string): void => {
    const name = personOf(id).name
    void window.api.addCarnetFriend(id).then((error) => (error ? say(error) : say(t('Demande envoyée à {}'), name)))
  }
  /**
   * Peut-on réagir à l'avis de cette personne ? Un ami : oui. Quelqu'un d'autre : notre carnet doit être public (le
   * J'aime part à la vue de tous) ; sinon on le propose.
   */
  const mayReactTo = (owner: string): boolean => {
    if (owner === 'me' || isFriend(owner) || stateRef.current?.public) return true
    say(t('Pour réagir aux avis de tout le monde, rends ton carnet public'))
    openModal({ kind: 'public' })
    return false
  }

  // ---------- Les gestes ----------
  /** J'aime (ou plus) l'avis ou le clip d'un ami. `button` : le bouton touché (son cœur éclate). */
  const like = (owner: string, key: string, liked: boolean, button: Element | null): void => {
    if (!mayReactTo(owner)) return
    if (liked) carnetSounds.unlike()
    else {
      carnetSounds.like()
      if (button) heartFx(button)
    }
    void window.api.toggleCarnetCheer(owner, key).then(applyCarnetState)
  }

  const reactId = (owner: string, key: string): string => `${owner} ${key}`
  /** Ouvre le choix des réactions sous une publication (la manette va sur la réaction déjà choisie, ou la 1re). */
  const openReact = (owner: string, key: string): void => {
    if (!mayReactTo(owner)) return
    const id = reactId(owner, key)
    setReacting(id)
    focusNext.current = () => {
      const row = stageRef.current?.querySelector(`[data-react-row="${CSS.escape(id)}"]`)
      return row?.querySelector<HTMLElement>('.ck-react-pick.is-on') ?? row?.querySelector<HTMLElement>('.ck-react-pick') ?? null
    }
  }
  /** Pose une réaction (la même encore : retirée). */
  const pickReaction = (owner: string, key: string, r: ReactionId, current: ReactionId | null): void => {
    const id = reactId(owner, key)
    setReacting(null)
    focusNext.current = `[data-react="${CSS.escape(id)}"]`
    if (current === r) carnetSounds.unlike()
    else carnetSounds.react()
    void window.api.setCarnetReaction(owner, key, r).then((next) => {
      applyCarnetState(next)
      if (current !== r) requestAnimationFrame(() => popFx(stageRef.current?.querySelector(`[data-rx="${CSS.escape(`${id} ${r}`)}"]`)))
    })
  }

  /** Met un jeu dans la pile « À jouer » (il y est déjà, sans rien d'autre : il en sort). */
  const togglePile = (game: Pick<CarnetGameRef, 'key' | 'name' | 'steamAppId'>, button: Element | null): void => {
    const entry = stateRef.current?.mine.find((e) => e.key === game.key)
    if (entry?.status === 'wishlist' && !entry.rating && !entry.review) {
      void window.api.removeCarnetEntry(game.key).then(applyCarnetState)
      carnetSounds.unlike()
      say(t('Retiré de ta pile'))
      return
    }
    if (entry) return
    carnetSounds.react()
    popFx(button)
    void window.api
      .saveCarnetEntry({ ...game, rating: null, liked: false, status: 'wishlist', moods: [], review: '', spoiler: false, playtimeMinutes: null })
      .then(applyCarnetState)
    say(t('{} est dans ta pile'), game.name)
  }

  /** Une note donnée d'un coup, sans ouvrir la fiche (« Tu en as pensé quoi ? »). */
  const rateQuick = (game: CarnetGameRef, rating: number | null): void => {
    if (!rating) return
    const before = stateRef.current?.mine.find((e) => e.key === game.key)
    const value: Draft = { ...draftFor(game), rating }
    if (!value.status || value.status === 'wishlist') value.status = 'playing'
    void window.api.saveCarnetEntry(toInput(game, value, before)).then(applyCarnetState)
    say(t('{} est dans ton carnet'), game.name)
  }

  /** Met un jeu dans nos jeux de chevet, ou l'en retire (il doit être dans le carnet : coup de cœur sinon). */
  const toggleFavorite = async (game: CarnetGameRef): Promise<void> => {
    const isFavorite = stateRef.current?.favorites.includes(game.key) ?? false
    if (!isFavorite && isEmptyEntry(draftFor(game))) edit(game, { liked: true })
    const saved = await flushDraft()
    // (un coup de cœur tout neuf entre déjà seul dans les jeux de chevet, s'il reste de la place : sinon on l'en
    // retirait aussitôt)
    if (!isFavorite && saved?.favorites.includes(game.key)) {
      say(t('Dans tes jeux de chevet'))
      return
    }
    const result = await window.api.toggleCarnetFavorite(game.key)
    applyCarnetState(result.state)
    if (!result.ok) say(t("Tes {MAX_FAVORITES} jeux de chevet sont déjà choisis : retires-en un d'abord", { MAX_FAVORITES }))
    else say(isFavorite ? t('Retiré de tes jeux de chevet') : t('Dans tes jeux de chevet'))
  }

  /** « Publier » dans « Ton avis » : la fiche part tout de suite, et le calque se referme. */
  const publish = (game: CarnetGameRef): void => {
    carnetSounds.publish()
    edit(game, {})
    void flushDraft(true)
    closeModal(undefined, true)
  }

  /** Conseille un jeu à des amis (le calque est déjà reparti). */
  const sendReco = (game: CarnetGameRef, to: string[], word: string): void => {
    void window.api.sendCarnetReco(to, { key: game.key, name: game.name, steamAppId: game.steamAppId }, word).then(applyCarnetState)
    say(`${t('Conseillé à {amis}', { amis: listText(to.map((id) => personOf(id).name)) })}${word ? ` · ${t('« {texte} »', { texte: t(word) })}` : ''}`)
  }

  /** « Merci ! » pour un conseil reçu. */
  const thank = (reco: RecoCard, button: Element | null): void => {
    if (reco.thanked) return
    carnetSounds.react()
    popFx(button)
    void window.api.thankCarnetReco(reco.from, reco.id).then(applyCarnetState)
    say(t('{} verra ton merci'), reco.fromName)
  }

  /** Pioche un jeu au hasard dans la pile (« Un autre » : un autre que celui déjà pioché). */
  const pioche = (): void => {
    const pile = (stateRef.current?.mine ?? []).filter((e) => e.status === 'wishlist')
    if (pile.length === 0) return
    const current = modals.find((m): m is Modal & { kind: 'pioche' } => m.kind === 'pioche')
    const options = pile.length > 1 ? pile.filter((e) => e.key !== current?.key) : pile
    const key = options[Math.floor(Math.random() * options.length)].key
    carnetSounds.react()
    if (current) setModals((list) => list.map((m) => (m.n === current.n ? { ...m, key } : m)))
    else openModal({ kind: 'pioche', key })
  }

  const setSharing = (on: boolean): void => {
    void window.api.setCarnetSharing(on).then(applyCarnetState)
  }

  // ---------- Les clips ----------
  const screen = screens[screens.length - 1] ?? null
  const clips = state ? clipItems(state) : []
  /** Le clip affiché en grand (null : aucun, ou il n'existe plus). */
  const clip: ClipItem | null = screen?.kind === 'clip' ? (clips.find((item) => sameClip(item, screen.owner, screen.id)) ?? null) : null
  const openClip = (item: ClipItem): void => pushScreen({ kind: 'clip', owner: item.owner?.id ?? null, id: item.id })
  /** Clip suivant (1) ou précédent (-1), comme on fait défiler des vidéos. Renvoie false au bout de la liste. */
  const stepClip = (step: 1 | -1): boolean => {
    if (!clip) return false
    const next = clips[clips.indexOf(clip) + step]
    if (!next) return false
    setScreens((list) => [...list.slice(0, -1), { kind: 'clip', owner: next.owner?.id ?? null, id: next.id, from: list[list.length - 1]?.from ?? null, n: counter.current++ }])
    return true
  }
  const publishClip = (id: string, caption: string): void => {
    carnetSounds.publish()
    void window.api.publishClip(id, caption).then((next) => {
      applyCarnetState(next)
      say(next.share ? t('Clip publié : tes amis le verront dans leur fil') : t('Clip publié dans ton carnet'))
    })
  }
  const unpublishClip = (id: string): void => {
    void window.api.unpublishClip(id).then((next) => {
      applyCarnetState(next)
      say(t('Clip retiré du carnet (il reste dans tes clips)'))
    })
  }
  const deleteClip = (id: string): void => {
    void window.api.removeClip(id).then((next) => {
      applyCarnetState(next)
      say(t('Clip effacé'))
    })
  }
  const captionClip = (id: string, caption: string): void => {
    void window.api.setPostCaption(id, caption).then(applyCarnetState)
  }
  /** « J'aime » le clip d'un ami. */
  const likeClip = (item: ClipItem, liked: boolean, button: Element | null): void => {
    if (item.owner) like(item.owner.id, postCheerKey(item.id), liked, button)
  }

  // ---------- Les touches (manette, clavier) ----------
  /** Où la manette se déplace : le calque du dessus, sinon toute la scène (rail et écran). */
  const navRoot = (): HTMLElement | null => {
    const stage = stageRef.current
    return stage?.querySelector<HTMLElement>('.ck-modal.is-top') ?? stage ?? null
  }
  /**
   * Une touche. Renvoie false quand le carnet n'en fait rien : B sur le Fil (la page revient aux jeux, la fenêtre se
   * ferme), Haut tout en haut (la page allume le bandeau).
   */
  const handleAction = (action: NavAction, key?: string): boolean => {
    const root = navRoot()
    if (!state || !root) return false
    if (closing.current) return true
    if (action === 'back') return back()
    // Clic du stick gauche / Ctrl+F : « Noter un jeu »
    if (action === 'search') {
      if (modals.length === 0) openModal({ kind: 'picker', purpose: 'rate' })
      return true
    }
    // LB / RB (Page↑ / Page↓) : l'écran du rail précédent / suivant. (Tab garde son effet : champ suivant.)
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      if (key === 'Tab') return false
      if (screens.length > 0 || modals.length > 0) return true
      const index = CARNET_VIEWS.indexOf(view)
      const next = CARNET_VIEWS[(index + (action === 'nextLibrary' ? 1 : -1) + CARNET_VIEWS.length) % CARNET_VIEWS.length]
      setView(next)
      focusNext.current = `[data-rail="${next}"]`
      return true
    }
    // Un clip en grand : haut / bas passent au clip voisin, comme on fait défiler des vidéos
    if (screen?.kind === 'clip' && modals.length === 0 && (action === 'up' || action === 'down') && !(document.activeElement instanceof HTMLInputElement)) {
      if (stepClip(action === 'down' ? 1 : -1) || action === 'down') return true
    }
    const focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null
    if ((action === 'up' || action === 'down') && focused) {
      // Haut / bas restent dans la colonne (menu de gauche, fil, colonne de droite : `data-nav-zone`) : sinon, depuis
      // les ronds des amis, Bas allait dans le menu de gauche (plus proche) au lieu du premier post
      const zone = focused.closest<HTMLElement>('[data-nav-zone]')
      if (moveFocus(zone && root.contains(zone) ? zone : root, focused, action, false)) {
        // Arrivé d'en haut / d'en bas sur une rangée de boutons : son PREMIER (J'aime), pas celui du milieu
        const arrived = document.activeElement
        const row = arrived instanceof HTMLElement ? arrived.closest<HTMLElement>('.ck-actions') : null
        const first = row && !row.contains(focused) ? row.querySelector<HTMLElement>('button:not([disabled])') : null
        if (first && first !== arrived) focusElement(first)
        return true
      }
      // (rien au-dessus : la page allume le bandeau ; jamais depuis un calque)
      return action === 'down' || modals.length > 0
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'confirm') {
      handleModalNav(root, action)
      return true
    }
    return false
  }

  return {
    state,
    games,
    me,
    personOf,
    carnetOf,
    isFriend,
    friendStatus,
    okFriends,
    view,
    setView,
    profileTab,
    setProfileTab,
    friendTab,
    setFriendTab,
    feedSource,
    setFeedSource,
    // carnet public
    publicLoad,
    loadDiscover,
    loadGamePublic,
    loadPerson,
    setPublic,
    mute,
    askFriend,
    screens,
    screen,
    modals,
    reacting,
    reactId,
    toast,
    stageRef,
    say,
    focusLater: (target: FocusTarget) => {
      focusNext.current = target
    },
    // fiche en cours
    draftFor,
    edit,
    flushDraft,
    // écrans et calques
    show,
    back,
    pushScreen,
    openGame,
    openCard,
    openFriend,
    openModal,
    swapModal,
    closeModal,
    // gestes
    like,
    openReact,
    pickReaction,
    togglePile,
    rateQuick,
    toggleFavorite,
    publish,
    sendReco,
    thank,
    pioche,
    setSharing,
    // clips
    clips,
    clip,
    openClip,
    stepClip,
    publishClip,
    unpublishClip,
    deleteClip,
    captionClip,
    likeClip,
    // touches
    handleAction,
    freshActivity: state ? freshActivity(state) : 0
  }
}

export type CarnetBook = ReturnType<typeof useCarnetBook>
