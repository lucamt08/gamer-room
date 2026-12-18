// Le carnet de jeux côté main : ce que l'interface affiche (getCarnetState) et ce qu'elle peut y faire (noter un
// jeu, aimer l'avis d'un ami…). Le rangement est dans carnetStore.ts (le nôtre) et friendCarnets.ts (ceux des amis).
//
// L'interface reçoit les fiches « prêtes à montrer » : avec la jaquette déjà trouvée (celle de notre bibliothèque si
// on a le jeu, sinon celle de Steam), et pour les amis le nombre de « J'aime » de chaque avis.

import { IPC } from '@shared/ipc'
import { gameKey } from '@shared/duplicates'
import type { Game } from '@shared/types'
import type { CarnetCard, CarnetEntry, CarnetEntryInput, CarnetState, FriendCarnetView, ReceivedCheer } from '@shared/carnet'
import { getHub, sendToHub } from '../hub'
import { getGames } from '../library'
import { getIdentity } from '../social/identity'
import { listFriends } from '../social/friendsStore'
import * as store from './carnetStore'
import { listFriendCarnets } from './friendCarnets'

/** Nombre de « J'aime » reçus qu'on montre (les plus récents). */
const RECEIVED_SHOWN = 40
/** Un changement de notre carnet est annoncé aux amis après ce temps (plusieurs retouches d'affilée = un seul envoi). */
const ANNOUNCE_DELAY_MS = 2500

/** Prévient nos amis que notre carnet a changé (fourni par social/friends.ts : il renvoie notre présence). */
let announcer: (() => void) | null = null
let announceTimer: ReturnType<typeof setTimeout> | null = null

export function setCarnetAnnouncer(announce: () => void): void {
  announcer = announce
}

function announceSoon(): void {
  if (announceTimer) clearTimeout(announceTimer)
  announceTimer = setTimeout(() => {
    announceTimer = null
    announcer?.()
  }, ANNOUNCE_DELAY_MS)
}

// ---------- Jaquettes ----------

/** Nos jeux, rangés par nom simplifié et par numéro Steam (pour retrouver la jaquette d'une fiche). */
function libraryIndex(): { byKey: Map<string, Game>; bySteam: Map<number, Game> } {
  const byKey = new Map<string, Game>()
  const bySteam = new Map<number, Game>()
  for (const game of getGames()) {
    const key = gameKey(game.name)
    const known = byKey.get(key)
    // (le même jeu deux fois, Steam et Epic : celui qui a une jaquette)
    if (!known || (!known.coverFile && game.coverFile)) byKey.set(key, game)
    if (game.steamAppId && (!bySteam.has(game.steamAppId) || game.coverFile)) bySteam.set(game.steamAppId, game)
  }
  return { byKey, bySteam }
}

/** Le jeu d'une fiche dans notre bibliothèque (s'il y est) et sa jaquette. */
function findGame(key: string, steamAppId: number | null, index: ReturnType<typeof libraryIndex>): { game: Game | undefined; cover: string | null } {
  const game = index.byKey.get(key) ?? (steamAppId ? index.bySteam.get(steamAppId) : undefined)
  const cover = game?.coverFile
    ? `cover://img/${encodeURIComponent(game.coverFile)}`
    : steamAppId
      ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_600x900.jpg`
      : null
  return { game, cover }
}

function toCard(entry: CarnetEntry, index: ReturnType<typeof libraryIndex>): CarnetCard {
  const { game, cover } = findGame(entry.key, entry.steamAppId, index)
  return { ...entry, cover, gameId: game?.id ?? null }
}

// ---------- État pour l'interface ----------

export function getCarnetState(): CarnetState {
  const index = libraryIndex()
  const me = getIdentity().publicKey
  const okFriends = new Map(listFriends().filter((f) => f.status === 'ok').map((f) => [f.id, f.name]))
  const copies = listFriendCarnets().filter((copy) => okFriends.has(copy.id))
  const myCheers = store.listCheers()

  const friends: FriendCarnetView[] = copies.map((copy) => {
    // Qui a aimé ses avis : nous, et ses autres amis qui sont aussi les nôtres (on voit leurs « J'aime »)
    const cheers: FriendCarnetView['cheers'] = {}
    const add = (key: string, isMine: boolean): void => {
      const current = cheers[key] ?? { count: 0, mine: false }
      cheers[key] = { count: current.count + 1, mine: current.mine || isMine }
    }
    for (const cheer of myCheers) if (cheer.owner === copy.id) add(cheer.key, true)
    for (const other of copies) {
      if (other.id === copy.id) continue
      for (const cheer of other.cheers) if (cheer.owner === copy.id) add(cheer.key, false)
    }
    return {
      id: copy.id,
      name: okFriends.get(copy.id) ?? copy.name,
      entries: copy.entries.map((entry) => toCard(entry, index)),
      favorites: copy.favorites,
      cheers,
      syncedAt: copy.syncedAt
    }
  })

  // Les amis qui ont aimé NOS avis
  const received: ReceivedCheer[] = []
  for (const copy of copies) {
    for (const cheer of copy.cheers) {
      if (cheer.owner !== me) continue
      const entry = store.getEntry(cheer.key)
      if (!entry) continue
      received.push({ friendId: copy.id, friendName: okFriends.get(copy.id) ?? copy.name, key: cheer.key, gameName: entry.name, at: cheer.at })
    }
  }
  received.sort((a, b) => b.at - a.at)

  return {
    mine: store.listEntries().map((entry) => toCard(entry, index)),
    diary: store.listDiary().map((item) => ({ ...item, cover: findGame(item.key, item.steamAppId, index).cover })),
    favorites: store.getFavorites(),
    share: store.isSharing(),
    friends,
    received: received.slice(0, RECEIVED_SHOWN),
    feedSeenAt: store.getFeedSeenAt()
  }
}

/** Renvoie l'état à l'interface (après un changement chez nous ou chez un ami). */
export function broadcastCarnet(): void {
  sendToHub(IPC.carnetState, getCarnetState())
}

/** Petit message du carnet (« Luca a noté Hades ») : seulement si le joueur regarde le hub, jamais par-dessus un jeu. */
export function carnetNotice(text: string): void {
  const hub = getHub()
  if (hub && hub.isVisible() && hub.isFocused()) sendToHub(IPC.socialNotice, text)
}

// ---------- Actions de l'interface ----------

/** Après un changement de notre carnet : l'interface se redessine, nos amis l'apprennent. */
function changed(): CarnetState {
  broadcastCarnet()
  announceSoon()
  return getCarnetState()
}

export function saveCarnetEntry(input: CarnetEntryInput): CarnetState {
  store.saveEntry(input)
  return changed()
}

export function removeCarnetEntry(key: string): CarnetState {
  store.removeEntry(key)
  return changed()
}

export function toggleCarnetFavorite(key: string): { ok: boolean; state: CarnetState } {
  const ok = store.toggleFavorite(key)
  return { ok, state: ok ? changed() : getCarnetState() }
}

export function toggleCarnetCheer(owner: string, key: string): CarnetState {
  if (!listFriends().some((f) => f.id === owner && f.status === 'ok')) return getCarnetState()
  store.toggleCheer(owner, key)
  return changed()
}

export function setCarnetSharing(on: boolean): CarnetState {
  store.setSharing(on)
  return changed()
}

export function markCarnetFeedSeen(): void {
  store.markFeedSeen()
  broadcastCarnet()
}
