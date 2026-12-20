// Le FIL du carnet : ce qui s'est passé chez nos amis (jeux notés, avis, clips, conseils qu'ils nous font) et nos
// propres clips, mêlés, du plus récent au plus ancien. C'est le premier écran du carnet : il y a du nouveau à chaque
// visite (ce que les réseaux sociaux appellent le « fil d'actualité »).
// Ici : de quoi le fabriquer à partir de l'état du carnet (shared/carnet.ts), et compter ce qui est nouveau.
//
// Les publications ne se ressemblent pas toutes (choix d'Isaac, maquette du Carnet) : un long avis en grand format,
// un avis court en citation, une simple note en une ligne, plusieurs notes d'un coup en rangée de jaquettes.
import { postCheerKey, type CarnetCard, type CarnetState, type FriendCarnetView, type PostCard, type PublicReview, type RecoCard } from '@shared/carnet'

/** Une publication du fil. */
export type FeedItem =
  /** Un avis écrit par un ami. */
  | { kind: 'review'; id: string; at: number; friend: FriendCarnetView; card: CarnetCard }
  /** Des notes sans avis données d'affilée par un ami (une seule : une ligne ; plusieurs : une rangée de jaquettes). */
  | { kind: 'batch'; id: string; at: number; friend: FriendCarnetView; cards: CarnetCard[] }
  /** Un clip publié (`friend` null : le nôtre). */
  | { kind: 'clip'; id: string; at: number; friend: FriendCarnetView | null; post: PostCard }
  /** Un jeu qu'un ami NOUS conseille. */
  | { kind: 'reco'; id: string; at: number; friend: FriendCarnetView | null; reco: RecoCard }

/** Au plus tant de publications dans le fil. */
const FEED_MAX = 60
/** Des notes données par un ami à moins de 6 h d'écart = une seule publication (« a noté 3 jeux »). */
const BATCH_GAP_MS = 6 * 3600 * 1000

/** Une fiche qui a sa place dans le fil : un jeu joué (pas seulement mis dans la pile « À jouer »). */
function played(card: CarnetCard): boolean {
  return (!!card.status && card.status !== 'wishlist') || !!card.rating || !!card.review
}

export function buildFeed(state: CarnetState): FeedItem[] {
  const items: FeedItem[] = []
  for (const friend of state.friends) {
    let batch: Extract<FeedItem, { kind: 'batch' }> | null = null
    for (const card of friend.entries.filter(played).sort((a, b) => b.updatedAt - a.updatedAt)) {
      if (card.review) {
        items.push({ kind: 'review', id: `r-${friend.id}-${card.key}`, at: card.updatedAt, friend, card })
        continue
      }
      const last = batch?.cards[batch.cards.length - 1]
      if (batch && last && last.updatedAt - card.updatedAt <= BATCH_GAP_MS) {
        batch.cards.push(card)
      } else {
        batch = { kind: 'batch', id: `b-${friend.id}-${card.key}`, at: card.updatedAt, friend, cards: [card] }
        items.push(batch)
      }
    }
    for (const post of friend.posts ?? []) items.push({ kind: 'clip', id: `c-${friend.id}-${post.id}`, at: post.at, friend, post })
  }
  for (const post of state.posts ?? []) items.push({ kind: 'clip', id: `c-moi-${post.id}`, at: post.at, friend: null, post })
  for (const reco of state.recosIn ?? []) {
    const friend = state.friends.find((f) => f.id === reco.from) ?? null
    items.push({ kind: 'reco', id: `k-${reco.from}-${reco.id}`, at: reco.at, friend, reco })
  }
  return items.sort((a, b) => b.at - a.at).slice(0, FEED_MAX)
}

/**
 * Un avis PUBLIC (« Tout le monde »), habillé comme une publication du fil : son auteur y est comme un ami dont le
 * carnet n'aurait que cet avis (avec ses J'aime et ses réactions). Une note sans avis : une ligne.
 */
export function publicItem(review: PublicReview, name: string): FeedItem {
  const key = review.card.key
  const friend: FriendCarnetView = {
    id: review.owner,
    name,
    entries: [review.card],
    favorites: [],
    cheers: { [key]: review.cheers },
    posts: [],
    reactions: { [key]: review.reactions },
    syncedAt: 0,
    isPublic: true
  }
  const id = `p-${review.owner}-${key}`
  return review.card.review
    ? { kind: 'review', id, at: review.card.updatedAt, friend, card: review.card }
    : { kind: 'batch', id, at: review.card.updatedAt, friend, cards: [review.card] }
}

/** Un clip qu'on peut regarder dans le carnet : publié (par nous ou un ami) ou pas encore (`draft`, les nôtres). */
export interface ClipItem {
  /** L'ami qui l'a publié (null : c'est le nôtre). */
  owner: FriendCarnetView | null
  id: string
  key: string
  name: string
  steamAppId: number | null
  at: number
  caption: string
  seconds: number
  poster: string | null
  /** La vidéo (seulement pour les clips rangés sur ce PC : les nôtres). */
  video: { url: string; start: number; end: number } | null
  /** Pas encore publié. */
  draft: boolean
  cover: string | null
}

/** Tous les clips, dans l'ordre où on les fait défiler : nos clips pas encore publiés, puis ceux du fil. */
export function clipItems(state: CarnetState): ClipItem[] {
  const drafts: ClipItem[] = (state.drafts ?? []).map((clip) => ({
    owner: null,
    id: clip.id,
    key: clip.key,
    name: clip.name,
    steamAppId: clip.steamAppId,
    at: clip.at,
    caption: '',
    seconds: Math.max(1, Math.round(clip.end - clip.start)),
    poster: clip.poster,
    video: { url: clip.video, start: clip.start, end: clip.end },
    draft: true,
    cover: null
  }))
  const published: ClipItem[] = buildFeed(state)
    .filter((item): item is Extract<FeedItem, { kind: 'clip' }> => item.kind === 'clip')
    .map(({ friend, post }) => ({ owner: friend, ...post, draft: false }))
  return [...drafts, ...published]
}

/** Le même clip ? (un ami et nous pouvons avoir un clip du même numéro : on compare aussi l'auteur) */
export function sameClip(item: ClipItem, owner: string | null, id: string): boolean {
  return item.id === id && (item.owner?.id ?? null) === owner
}

/** Combien de nos amis ont aimé ce clip, et si on l'a aimé nous-mêmes (clip d'un ami). */
export function clipCheers(state: CarnetState, item: Pick<ClipItem, 'owner' | 'id'>): { count: number; mine: boolean } {
  if (!item.owner) return { count: state.postCheers?.[item.id] ?? 0, mine: false }
  return item.owner.cheers[postCheerKey(item.id)] ?? { count: 0, mine: false }
}

/** Cet ami a-t-il du nouveau depuis notre dernière visite du fil ? (l'anneau autour de son visage) */
export function friendHasNews(state: CarnetState, friendId: string, seenAt: number): boolean {
  if (!seenAt) return false
  const friend = state.friends.find((f) => f.id === friendId)
  if (!friend) return false
  return (
    friend.entries.some((entry) => played(entry) && entry.updatedAt > seenAt) ||
    (friend.posts ?? []).some((post) => post.at > seenAt) ||
    (state.recosIn ?? []).some((reco) => reco.from === friendId && reco.at > seenAt)
  )
}

/** Ce qui est nouveau dans l'Activité depuis notre dernière visite (le chiffre à côté de « Activité »). */
export function freshActivity(state: CarnetState): number {
  if (!state.activitySeenAt) return 0
  return (state.activity ?? []).filter((item) => item.at > state.activitySeenAt).length
}

/**
 * Le nombre de nouveautés depuis notre dernière visite : ce que les amis ont noté, publié ou conseillé (le fil), et ce
 * qu'ils ont fait de nos avis et conseils (l'Activité). C'est la pastille de « Carnet » dans la barre du haut.
 */
export function freshCount(state: CarnetState): number {
  const seen = state.feedSeenAt
  const feed = seen ? buildFeed(state).filter((item) => item.friend && item.at > seen).length : 0
  return feed + freshActivity(state)
}
