// Le FIL du carnet : tout ce qui s'est passé chez nos amis (jeux notés, avis, clips) et nos propres clips, mêlés,
// du plus récent au plus ancien. C'est la première chose qu'on voit en ouvrant le carnet : il y a du nouveau à
// chaque visite (ce que les réseaux sociaux appellent le « fil d'actualité »).
// Ici : de quoi le fabriquer à partir de l'état du carnet (shared/carnet.ts), et compter ce qui est nouveau.
import { postCheerKey, type CarnetCard, type CarnetState, type FriendCarnetView, type PostCard } from '@shared/carnet'

/** Une ligne du fil : la fiche d'un ami sur un jeu, ou un clip publié (`friend` null : le nôtre). */
export type FeedItem =
  | { kind: 'entry'; id: string; at: number; friend: FriendCarnetView; card: CarnetCard }
  | { kind: 'post'; id: string; at: number; friend: FriendCarnetView | null; post: PostCard }

/** Au plus tant de lignes dans le fil. */
const FEED_MAX = 60

export function buildFeed(state: CarnetState): FeedItem[] {
  const items: FeedItem[] = []
  for (const friend of state.friends) {
    for (const card of friend.entries) items.push({ kind: 'entry', id: `${friend.id}-${card.key}`, at: card.updatedAt, friend, card })
    for (const post of friend.posts ?? []) items.push({ kind: 'post', id: `${friend.id}-clip-${post.id}`, at: post.at, friend, post })
  }
  for (const post of state.posts ?? []) items.push({ kind: 'post', id: `moi-clip-${post.id}`, at: post.at, friend: null, post })
  return items.sort((a, b) => b.at - a.at).slice(0, FEED_MAX)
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

/** Tous les clips, dans l'ordre où on les fait défiler : nos clips pas encore publiés, puis le fil. */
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
    .filter((item): item is Extract<FeedItem, { kind: 'post' }> => item.kind === 'post')
    .map(({ friend, post }) => ({ owner: friend, ...post, draft: false }))
  return [...drafts, ...published]
}

/** Le même clip ? (un ami et nous pouvons avoir un clip du même numéro : on compare aussi l'auteur) */
export function sameClip(item: ClipItem, owner: string | null, id: string): boolean {
  return item.id === id && (item.owner?.id ?? null) === owner
}

/** Combien de nos amis ont aimé ce clip, et si on l'a aimé nous-mêmes (clip d'un ami). */
export function clipCheers(state: CarnetState, item: ClipItem): { count: number; mine: boolean } {
  if (!item.owner) return { count: state.postCheers?.[item.id] ?? 0, mine: false }
  return item.owner.cheers[postCheerKey(item.id)] ?? { count: 0, mine: false }
}

/** Cet ami a-t-il du nouveau depuis notre dernière visite du fil ? (l'anneau autour de son rond) */
export function friendHasNews(friend: FriendCarnetView, seenAt: number): boolean {
  if (!seenAt) return false
  return friend.entries.some((entry) => entry.updatedAt > seenAt) || (friend.posts ?? []).some((post) => post.at > seenAt)
}

/**
 * Le nombre de nouveautés depuis notre dernière visite du fil : ce que les amis ont noté ou publié, et les
 * « J'aime » reçus. C'est la pastille de l'onglet Fil et celle de « Carnet » dans la barre du haut.
 */
export function freshCount(state: CarnetState): number {
  if (!state.feedSeenAt) return 0
  const seen = state.feedSeenAt
  const fromFriends = state.friends.reduce(
    (sum, friend) => sum + friend.entries.filter((e) => e.updatedAt > seen).length + (friend.posts ?? []).filter((p) => p.at > seen).length,
    0
  )
  return fromFriends + state.received.filter((cheer) => cheer.at > seen).length
}
