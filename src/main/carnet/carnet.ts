// Le carnet de jeux côté main : ce que l'interface affiche (getCarnetState) et ce qu'elle peut y faire (noter un
// jeu, aimer l'avis d'un ami…). Le rangement est dans carnetStore.ts (le nôtre) et friendCarnets.ts (ceux des amis) ;
// le carnet PUBLIC (sur les relais Nostr, lisible par tous) dans publicCarnet.ts (le nôtre) et publicReader.ts (celui
// des autres). Les carnets de nos amis mêlent les deux : leur copie, et leur carnet public s'il est plus récent.
//
// L'interface reçoit les fiches « prêtes à montrer » : avec la jaquette déjà trouvée (celle de notre bibliothèque si
// on a le jeu, sinon celle de Steam), et pour les amis le nombre de « J'aime » de chaque avis.

import { IPC } from '@shared/ipc'
import { t } from '@shared/i18n'
import { gameKey } from '@shared/duplicates'
import type { Game } from '@shared/types'
import {
  REACTIONS,
  RECO_WORDS,
  reactionLabel,
  postCheerKey,
  steamHero,
  type ActivityItem,
  type CarnetCard,
  type CarnetEntry,
  type CarnetEntryInput,
  type CarnetPost,
  type CarnetState,
  type FriendCarnetView,
  type PersonLite,
  type PostCard,
  type PublicReview,
  type PublicSeen,
  type ReactionId,
  type ReactionView,
  type ReceivedCheer,
  type RecoCard,
  type SentReco
} from '@shared/carnet'
import { clipView, getClip, listClips, pruneClips, removeClip } from '../clips/clipStore'
import { getHub, sendToHub } from '../hub'
import { sendToHubAndMenu } from '../toWindows'
import { getGames } from '../library'
import { getIdentity } from '../social/identity'
import { listFriends } from '../social/friendsStore'
import * as store from './carnetStore'
import { listFriendCarnets, type StoredFriendCarnet } from './friendCarnets'
import { GivenIndex, type GivenSource } from './givenIndex'
import { publicCarnetChanged, repairPublic, syncPublic } from './publicCarnet'
import {
  authorEntries,
  fetchAuthor,
  fetchAuthors,
  fetchDiscover,
  fetchGame,
  fetchReactsOnAuthor,
  fetchReactsTo,
  forgetPerson,
  isPublicPerson,
  listPublicReacts,
  publicAuthor,
  type Author,
  type FoundEntry
} from './publicReader'

/** Nombre de « J'aime » reçus qu'on montre (les plus récents). */
const RECEIVED_SHOWN = 40
/** Nombre de lignes de l'Activité qu'on montre (les plus récentes). */
const ACTIVITY_SHOWN = 60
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
  return { ...entry, cover, hero: steamHero(entry.steamAppId ?? game?.steamAppId ?? null), gameId: game?.id ?? null }
}

/** Une publication prête à montrer. `mine` : la vidéo est sur ce PC (si le clip n'a pas été effacé). */
function toPostCard(post: CarnetPost, index: ReturnType<typeof libraryIndex>, mine: boolean): PostCard {
  const { game, cover } = findGame(post.key, post.steamAppId, index)
  const clip = mine ? getClip(post.id) : undefined
  return {
    ...post,
    cover,
    gameId: game?.id ?? null,
    poster: clip ? `cover://clip/${clip.id}.jpg` : post.thumb || null,
    video: clip ? { url: `cover://clip/${clip.id}.webm`, start: clip.start, end: clip.end } : null
  }
}

// ---------- État pour l'interface ----------

/** Tout ce qu'il faut pour fabriquer l'état : nos jeux, nos amis, leurs copies, qui a aimé quoi. */
interface Context {
  index: ReturnType<typeof libraryIndex>
  me: string
  muted: Set<string>
  okFriends: Map<string, string>
  copies: Map<string, StoredFriendCarnet>
  given: GivenIndex
}

function context(): Context {
  const me = getIdentity().publicKey
  const muted = new Set(store.listMuted())
  const okFriends = new Map(listFriends().filter((f) => f.status === 'ok').map((f) => [f.id, f.name]))
  const copies = new Map(listFriendCarnets().filter((copy) => okFriends.has(copy.id)).map((copy) => [copy.id, copy]))
  // (nous : tout fait foi ; un ami : sa copie fait foi jusqu'à sa version)
  const sources: GivenSource[] = [
    { from: me, cheers: store.listCheers(), reactions: store.listReactions(), version: Infinity },
    ...[...copies.values()].map((copy) => ({ from: copy.id, cheers: copy.cheers, reactions: copy.reactions ?? [], version: copy.version }))
  ]
  // (une réaction publique ne compte que sur un carnet public : le nôtre s'il l'est, ou celui de son auteur. Sinon,
  // personne n'a pu lire l'avis : c'est du bruit, ou quelqu'un qui cherche à nous écrire)
  const meIsPublic = store.isPublic()
  const publicReacts = listPublicReacts().filter((item) => (item.owner === me ? meIsPublic : isPublicPerson(item.owner)))
  return { index: libraryIndex(), me, muted, okFriends, copies, given: new GivenIndex(sources, publicReacts, muted) }
}

/** Le pseudo de quelqu'un : celui de notre liste d'amis, sinon celui qu'il s'est donné. */
function nameOf(ctx: Context, id: string): string {
  return ctx.okFriends.get(id) ?? ctx.copies.get(id)?.name ?? publicAuthor(id)?.name ?? t('Quelqu’un')
}

/** Quelqu'un, prêt à afficher (pseudo, visage). */
function personLite(ctx: Context, id: string): PersonLite {
  const author = publicAuthor(id)
  const copy = ctx.copies.get(id)
  let face: string | null = null
  for (const fav of author?.favorites ?? []) {
    face = findGame(fav.key, fav.steamAppId, ctx.index).cover
    if (face) break
  }
  if (!face) {
    const entries = copy?.entries ?? (author ? authorEntries(author) : [])
    const best = entries.filter((e) => e.rating).sort((a, b) => Number(b.liked) - Number(a.liked) || (b.rating ?? 0) - (a.rating ?? 0))[0]
    face = best ? findGame(best.key, best.steamAppId, ctx.index).cover : null
  }
  return { id, name: nameOf(ctx, id), face, friend: ctx.okFriends.has(id) }
}

/**
 * Les fiches d'une personne : la copie reçue par les messages des amis, et son carnet public, mêlés. La copie fait foi
 * jusqu'à sa version ; ce qui est plus récent sur les relais (une fiche changée, ou effacée) passe devant.
 */
function mergedEntries(copy: StoredFriendCarnet | undefined, author: Author | null): CarnetEntry[] {
  if (!author) return copy?.entries ?? []
  const version = copy?.version ?? -1
  const result = new Map((copy?.entries ?? []).map((entry) => [entry.key, entry]))
  for (const [key, item] of Object.entries(author.entries)) {
    const at = item.entry ? item.entry.updatedAt : item.createdAt * 1000
    if (at <= version) continue
    if (item.entry) result.set(key, item.entry)
    else result.delete(key)
  }
  return [...result.values()]
}

/** Le carnet d'une personne (ami ou pas) tel que l'interface l'affiche ; null : on n'en a rien. */
function personView(ctx: Context, id: string): FriendCarnetView | null {
  const copy = ctx.copies.get(id)
  const author = ctx.muted.has(id) && !ctx.okFriends.has(id) ? null : publicAuthor(id)
  if (!copy && !author) return null
  const entries = mergedEntries(copy, author)
  const favorites = author && author.profileAt * 1000 > (copy?.version ?? -1) ? author.favorites.map((f) => f.key) : (copy?.favorites ?? [])
  // Qui a aimé ses avis et ses clips, et qui y a réagi (nous, nos amis, et tout le monde s'il est public)
  const cheers: FriendCarnetView['cheers'] = {}
  const reactions: Record<string, ReactionView[]> = {}
  for (const item of ctx.given.allOn(id)) {
    if (item.cheer) {
      const current = cheers[item.key] ?? { count: 0, mine: false }
      cheers[item.key] = { count: current.count + 1, mine: current.mine || item.from === ctx.me }
    }
    if (item.r) (reactions[item.key] ??= []).push({ who: item.from === ctx.me ? 'me' : item.from, r: item.r })
  }
  return {
    id,
    name: nameOf(ctx, id),
    entries: entries.map((entry) => toCard(entry, ctx.index)),
    favorites,
    posts: (copy?.posts ?? []).map((post) => toPostCard(post, ctx.index, false)),
    cheers,
    reactions,
    syncedAt: copy?.syncedAt ?? author?.fetchedAt ?? 0,
    isPublic: !!author
  }
}

/** Les personnes (pas nous) qui apparaissent quelque part, prêtes à afficher. */
function peopleOf(ctx: Context, ids: Iterable<string>): PersonLite[] {
  const seen = new Set<string>()
  const list: PersonLite[] = []
  for (const id of ids) {
    if (id === ctx.me || id === 'me' || seen.has(id)) continue
    seen.add(id)
    list.push(personLite(ctx, id))
  }
  return list
}

export function getCarnetState(): CarnetState {
  const ctx = context()
  const { index, me, okFriends, copies } = ctx
  const mentioned = new Set<string>()

  const friends = [...okFriends.keys()].map((id) => personView(ctx, id)).filter((view): view is FriendCarnetView => !!view)
  for (const friend of friends) {
    for (const list of Object.values(friend.reactions)) for (const item of list) if (item.who !== 'me' && !okFriends.has(item.who)) mentioned.add(item.who)
  }

  // Ce qu'on a posé sur NOS avis et NOS clips : nos amis, et tout le monde si notre carnet est public
  const myPosts = store.listPosts()
  const postByCheerKey = new Map(myPosts.map((post) => [postCheerKey(post.id), post]))
  const postCheers: Record<string, number> = {}
  const received: ReceivedCheer[] = []
  const myReactions: Record<string, ReactionView[]> = {}
  const activity: ActivityItem[] = []
  for (const item of ctx.given.allOn(me)) {
    const post = postByCheerKey.get(item.key)
    const entry = post ? undefined : store.getEntry(item.key)
    if (!post && !entry) continue
    if (!okFriends.has(item.from)) mentioned.add(item.from)
    const friendName = nameOf(ctx, item.from)
    const key = post?.key ?? item.key
    const gameName = post?.name ?? entry!.name
    const cover = findGame(key, post?.steamAppId ?? entry?.steamAppId ?? null, index).cover
    const caption = post ? { caption: post.caption } : {}
    if (item.cheer) {
      if (post) postCheers[post.id] = (postCheers[post.id] ?? 0) + 1
      received.push({ friendId: item.from, friendName, key: item.key, gameName, at: item.at, ...(post ? { clip: true } : {}) })
      activity.push({ kind: post ? 'clip' : 'cheer', friendId: item.from, friendName, key, gameName, cover, at: item.at, ...caption })
    }
    if (item.r) {
      ;(myReactions[item.key] ??= []).push({ who: item.from, r: item.r })
      activity.push({ kind: 'react', friendId: item.from, friendName, key, gameName, cover, at: item.at, r: item.r, ...caption })
    }
  }
  received.sort((a, b) => b.at - a.at)
  const published = new Set(myPosts.map((post) => post.id))
  const reviewCheers: Record<string, number> = {}
  for (const cheer of received) if (!cheer.clip) reviewCheers[cheer.key] = (reviewCheers[cheer.key] ?? 0) + 1

  // Nos conseils : ce que chaque ami en a fait (d'après son carnet), et ses « Merci ! »
  const friendById = new Map(friends.map((friend) => [friend.id, friend]))
  const recosOut: SentReco[] = store
    .listRecos()
    .filter((reco) => okFriends.has(reco.to))
    .map((reco) => {
      const copy = copies.get(reco.to)
      const entry = friendById.get(reco.to)?.entries.find((e) => e.key === reco.key && e.updatedAt >= reco.at)
      const followed: SentReco['followed'] =
        entry && ((entry.status && entry.status !== 'wishlist') || entry.rating) ? 'started' : entry?.status === 'wishlist' ? 'pile' : null
      const thanks = copy?.thanks?.find((item) => item.id === reco.id)
      const toName = nameOf(ctx, reco.to)
      const cover = findGame(reco.key, reco.steamAppId, index).cover
      if (followed && entry) {
        activity.push({ kind: followed === 'started' ? 'followed' : 'pile', friendId: reco.to, friendName: toName, key: reco.key, gameName: reco.name, cover, at: entry.updatedAt })
      }
      if (thanks) activity.push({ kind: 'thanks', friendId: reco.to, friendName: toName, key: reco.key, gameName: reco.name, cover, at: thanks.at })
      return {
        id: reco.id,
        to: reco.to,
        toName,
        key: reco.key,
        name: reco.name,
        word: reco.word,
        at: reco.at,
        followed,
        followedAt: followed && entry ? entry.updatedAt : 0,
        thankedAt: thanks?.at ?? 0
      }
    })
  activity.sort((a, b) => b.at - a.at)

  // Les jeux que nos amis NOUS conseillent
  const thanked = new Set(store.listThanks().map((item) => `${item.from} ${item.id}`))
  const recosIn: RecoCard[] = [...copies.values()]
    .flatMap((copy) =>
      (copy.recos ?? []).map((reco) => {
        const { game, cover } = findGame(reco.key, reco.steamAppId, index)
        return {
          id: reco.id,
          from: copy.id,
          fromName: nameOf(ctx, copy.id),
          key: reco.key,
          name: reco.name,
          steamAppId: reco.steamAppId,
          word: reco.word,
          at: reco.at,
          cover,
          gameId: game?.id ?? null,
          thanked: thanked.has(`${copy.id} ${reco.id}`)
        }
      })
    )
    .sort((a, b) => b.at - a.at)

  return {
    mine: store.listEntries().map((entry) => toCard(entry, index)),
    diary: store.listDiary().map((item) => ({ ...item, cover: findGame(item.key, item.steamAppId, index).cover })),
    favorites: store.getFavorites(),
    share: store.isSharing(),
    public: store.isPublic(),
    myName: getIdentity().name,
    muted: store.listMuted(),
    // (avant « people » : ce qu'on a regardé y ajoute des personnes)
    publicSeen: publicSeen(ctx, mentioned),
    people: peopleOf(ctx, mentioned),
    posts: myPosts.map((post) => toPostCard(post, index, true)),
    postCheers,
    drafts: listClips()
      .filter((clip) => !published.has(clip.id))
      .map((clip) => clipView(clip, null)),
    friends,
    received: received.slice(0, RECEIVED_SHOWN),
    reviewCheers,
    myReactions,
    recosIn,
    recosOut,
    activity: activity.slice(0, ACTIVITY_SHOWN),
    feedSeenAt: store.getFeedSeenAt(),
    activitySeenAt: store.getActivitySeenAt()
  }
}

// ---------- Le carnet public : à la demande de l'interface ----------

/** Une fiche publique regardée : qui, et quel jeu (on la retrouve dans le cache de publicReader.ts). */
interface SeenRef {
  owner: string
  key: string
}

/** Ce qu'on a regardé du carnet public (pas enregistré) : de quoi remplir `publicSeen` à chaque état. */
const seen = {
  discover: [] as SeenRef[],
  /** Les 6 derniers jeux regardés. */
  games: new Map<string, SeenRef[]>(),
  /** Les 6 dernières personnes regardées. */
  persons: [] as string[]
}
const SEEN_KEEP = 6

/** Une fiche publique regardée, prête à montrer (avec ses J'aime et réactions, de tout le monde). */
function publicReview(ctx: Context, ref: SeenRef, mentioned: Set<string>): PublicReview | null {
  if (ctx.muted.has(ref.owner)) return null
  const author = publicAuthor(ref.owner)
  const entry = author?.entries[ref.key]?.entry
  if (!entry) return null
  mentioned.add(ref.owner)
  const reactions: ReactionView[] = []
  let count = 0
  let mine = false
  for (const item of ctx.given.on(ref.owner, entry.key)) {
    if (item.cheer) {
      count++
      mine ||= item.from === ctx.me
    }
    if (item.r) reactions.push({ who: item.from === ctx.me ? 'me' : item.from, r: item.r })
    if (item.from !== ctx.me) mentioned.add(item.from)
  }
  return { owner: ref.owner, card: toCard(entry, ctx.index), cheers: { count, mine }, reactions }
}

function publicSeen(ctx: Context, mentioned: Set<string>): PublicSeen {
  const reviews = (refs: SeenRef[]): PublicReview[] =>
    refs
      .map((ref) => publicReview(ctx, ref, mentioned))
      .filter((review): review is PublicReview => !!review)
      .sort((a, b) => b.card.updatedAt - a.card.updatedAt)
  const games: Record<string, PublicReview[]> = {}
  for (const [key, refs] of seen.games) games[key] = reviews(refs)
  const persons: FriendCarnetView[] = []
  for (const id of seen.persons) {
    if (ctx.okFriends.has(id) || ctx.muted.has(id)) continue
    const view = personView(ctx, id)
    if (!view) continue
    persons.push(view)
    mentioned.add(id)
    for (const list of Object.values(view.reactions)) for (const item of list) if (item.who !== 'me') mentioned.add(item.who)
  }
  return { discover: reviews(seen.discover), games, persons }
}

const refsOf = (found: FoundEntry[]): SeenRef[] => found.map(({ owner, entry }) => ({ owner, key: entry.key }))

/** « Tout le monde » : les derniers avis publics des gens qui ne sont pas nos amis. Renvoie false hors ligne. */
export async function carnetDiscover(): Promise<boolean> {
  const ctx = context()
  const { ok, found } = await fetchDiscover(new Set([ctx.me, ...ctx.okFriends.keys()]), ctx.muted)
  if (ok) seen.discover = refsOf(found)
  broadcastCarnet()
  return ok
}

/** Les avis publics sur un jeu, des gens qui ne sont pas nos amis (les amis sont déjà dans « Tes amis »). */
export async function carnetPublicGame(key: string): Promise<boolean> {
  const ctx = context()
  const gameKey = key.slice(0, 200)
  const { ok, found } = await fetchGame(gameKey, ctx.muted)
  if (ok) {
    seen.games.delete(gameKey)
    seen.games.set(gameKey, refsOf(found.filter((item) => item.owner !== ctx.me && !ctx.okFriends.has(item.owner))))
    while (seen.games.size > SEEN_KEEP) seen.games.delete(seen.games.keys().next().value!)
  }
  broadcastCarnet()
  return ok
}

/** Le carnet public de quelqu'un (ami ou pas), lu sur les relais. */
export async function carnetPublicPerson(id: string): Promise<boolean> {
  const ctx = context()
  if (!/^[0-9a-f]{64}$/.test(id) || id === ctx.me || ctx.muted.has(id)) return true
  const ok = await fetchAuthor(id, ctx.muted)
  const author = publicAuthor(id)
  if (author) await fetchReactsOnAuthor(author, ctx.muted)
  seen.persons = [id, ...seen.persons.filter((other) => other !== id)].slice(0, SEEN_KEEP)
  broadcastCarnet()
  return ok
}

/** Renvoie l'état à l'interface (après un changement chez nous ou chez un ami). */
export function broadcastCarnet(): void {
  sendToHubAndMenu(IPC.carnetState, getCarnetState())
}

/** Petit message du carnet (« Luca a noté Hades ») : seulement si le joueur regarde le hub, jamais par-dessus un jeu. */
export function carnetNotice(text: string): void {
  const hub = getHub()
  if (hub && hub.isVisible() && hub.isFocused()) sendToHub(IPC.socialNotice, text)
}

// ---------- Actions de l'interface ----------

/** Après un changement de notre carnet : l'interface se redessine, nos amis l'apprennent (et les relais, s'il est public). */
function changed(): CarnetState {
  broadcastCarnet()
  announceSoon()
  publicCarnetChanged()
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

/** Cet identifiant est-il celui d'un ami confirmé ? */
function isFriend(id: string): boolean {
  return listFriends().some((f) => f.id === id && f.status === 'ok')
}

/**
 * Peut-on aimer l'avis de cette personne, ou y réagir ? Un ami : toujours. Quelqu'un d'autre : seulement si son carnet
 * et le nôtre sont publics (notre J'aime part alors sur les relais, à la vue de tous), et s'il n'est pas masqué.
 */
function canReactTo(owner: string): boolean {
  if (isFriend(owner)) return true
  return store.isPublic() && isPublicPerson(owner) && !store.listMuted().includes(owner)
}

export function toggleCarnetCheer(owner: string, key: string): CarnetState {
  if (!canReactTo(owner) || key.length > 200) return getCarnetState()
  store.toggleCheer(owner, key)
  return changed()
}

/** Réaction rapide sur l'avis (ou le clip) d'un ami : la pose, la change, ou la retire (`r` null, ou la même). */
export function setCarnetReaction(owner: string, key: string, r: string | null): CarnetState {
  if (!canReactTo(owner) || key.length > 200) return getCarnetState()
  const wanted = REACTIONS.find((x) => x.id === r)?.id ?? null
  const current = store.listReactions().find((x) => x.owner === owner && x.key === key)?.r ?? null
  store.setReaction(owner, key, wanted === current ? null : wanted)
  return changed()
}

/** Conseille un jeu à des amis (seulement des amis confirmés), avec un des petits mots tout prêts (ou aucun). */
export function sendCarnetReco(to: string[], game: { key: string; name: string; steamAppId: number | null }, word: string): CarnetState {
  const friends = to.filter(isFriend)
  const cleanWord = (RECO_WORDS as readonly string[]).includes(word) ? word : ''
  if (friends.length === 0 || store.addRecos(friends, game, cleanWord).length === 0) return getCarnetState()
  return changed()
}

/** « Merci ! » pour un conseil reçu (seulement un conseil qu'on a vraiment reçu de cet ami). */
export function thankCarnetReco(from: string, id: string): CarnetState {
  const copy = listFriendCarnets().find((c) => c.id === from)
  if (!isFriend(from) || !copy?.recos?.some((reco) => reco.id === id)) return getCarnetState()
  if (!store.addThanks(from, id)) return getCarnetState()
  return changed()
}

// ---------- Publications (clips) ----------

/** Publie un de nos clips dans notre carnet, avec quelques mots. Nos amis en reçoivent l'image, pas la vidéo. */
export function publishClip(clipId: string, caption: string): CarnetState {
  const clip = getClip(clipId)
  if (!clip) return getCarnetState()
  store.addPost({
    id: clip.id,
    key: clip.key,
    name: clip.name,
    steamAppId: clip.steamAppId,
    at: Date.now(),
    caption,
    seconds: Math.max(1, Math.round(clip.end - clip.start)),
    thumb: clip.thumb
  })
  return changed()
}

export function setPostCaption(postId: string, caption: string): CarnetState {
  store.setPostCaption(postId, caption)
  return changed()
}

/** Retire une publication (le clip reste sur le PC, dans « Mes clips »). */
export function unpublishClip(postId: string): CarnetState {
  store.removePost(postId)
  return changed()
}

/** Efface un clip de ce PC, et sa publication s'il était publié. */
export function removeClipEverywhere(clipId: string): CarnetState {
  const wasPublished = !!store.getPost(clipId)
  store.removePost(clipId)
  removeClip(clipId)
  if (!wasPublished) {
    broadcastCarnet()
    return getCarnetState()
  }
  return changed()
}

/** Un clip vient d'être enregistré : l'interface le montre dans « Mes clips », et les plus vieux font de la place. */
export function clipAdded(): void {
  pruneClips(new Set(store.listPosts().map((post) => post.id)))
  broadcastCarnet()
}

export function setCarnetSharing(on: boolean): CarnetState {
  store.setSharing(on)
  return changed()
}

/** Carnet public (tout le monde le voit, sur les relais) ou non. Non : tout ce qu'on y avait mis y est effacé. */
export function setCarnetPublic(on: boolean): CarnetState {
  store.setPublic(on)
  return changed()
}

/** Masque (ou réaffiche) quelqu'un qui n'est pas notre ami : on ne voit plus rien de lui. */
export function muteCarnetPerson(id: string, muted: boolean): CarnetState {
  if (!/^[0-9a-f]{64}$/.test(id) || isFriend(id)) return getCarnetState()
  store.setMuted(id, muted)
  if (muted) forgetPerson(id)
  broadcastCarnet()
  return getCarnetState()
}

/** Notre pseudo a changé : notre profil public aussi. */
export function carnetNameChanged(): void {
  publicCarnetChanged()
  broadcastCarnet()
}

// ---------- Le carnet public : ce qui tourne tout seul ----------

/** Relit les carnets publics de nos amis et les réactions sur nos avis (toutes les 10 min). */
const PUBLIC_REFRESH_MS = 10 * 60_000
/** Au plus tant de petits messages pour des réactions de gens qui ne sont pas nos amis, à chaque lecture. */
const STRANGER_NOTICES_MAX = 2

async function refreshPublic(): Promise<void> {
  const ctx = context()
  const friendIds = [...ctx.okFriends.keys()]
  if (friendIds.length > 0) await fetchAuthors(friendIds, ctx.muted)
  const { first, fresh } = await fetchReactsTo([ctx.me, ...friendIds], ctx.muted)
  // Petits messages : ce que des gens qui ne sont PAS nos amis ont fait de nos avis (ceux des amis : leur copie le dit)
  // (seulement si notre carnet est public : sinon personne n'a pu lire nos avis)
  if (!first && store.isPublic()) {
    const after = context()
    const news = fresh.filter((item) => item.owner === ctx.me && !ctx.okFriends.has(item.from) && (item.cheer || item.r) && store.getEntry(item.key))
    for (const item of news.slice(0, STRANGER_NOTICES_MAX)) {
      const who = nameOf(after, item.from)
      const game = store.getEntry(item.key)!.name
      carnetNotice(item.r ? t('{who} a réagi « {reaction} » à ton avis sur {game}.', { who, reaction: reactionLabel(item.r), game }) : t('{who} aime ton avis sur {game}.', { who, game }))
    }
  }
  broadcastCarnet()
}

/** Démarre le carnet public : publie ce qui doit l'être, répare chaque jour, relit celui des amis (social/friends.ts). */
export function startPublicCarnet(): void {
  setTimeout(() => {
    void syncPublic().then(() => repairPublic())
    void refreshPublic()
  }, 6000)
  setInterval(() => void refreshPublic(), PUBLIC_REFRESH_MS)
  // (toutes les heures : ce qui n'a pas pu partir, puis la réparation si c'est le moment : une fois par jour, ou
  // tout de suite quand un relais est en retard)
  setInterval(() => void syncPublic().then(() => repairPublic()), 3600_000)
}

export function markCarnetFeedSeen(): void {
  store.markFeedSeen()
  broadcastCarnet()
}

export function markCarnetActivitySeen(): void {
  store.markActivitySeen()
  broadcastCarnet()
}
