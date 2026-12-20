// Le CARNET de jeux : comme Letterboxd pour les films, mais pour nos jeux. On y note les jeux (étoiles, demi-étoiles
// comprises), on met un coup de cœur, on écrit un avis, on choisit des « humeurs », on suit où on en est (à jouer,
// en cours, terminé…) ; et nos amis voient tout ça (main/carnet/, docs/fonctionnalites/carnet.md).
//
// Ce fichier : les types et les règles communes au main et à l'interface (rien qui touche au disque ou au réseau).

import { gameKey } from './duplicates'

/** Où on en est avec un jeu (null : rien de dit). */
export type CarnetStatus = 'wishlist' | 'playing' | 'finished' | 'completed' | 'dropped'

export const STATUSES: { id: CarnetStatus; label: string }[] = [
  { id: 'wishlist', label: 'À jouer' },
  { id: 'playing', label: 'En cours' },
  { id: 'finished', label: 'Terminé' },
  { id: 'completed', label: 'Fini à 100 %' },
  { id: 'dropped', label: 'Abandonné' }
]

export function statusLabel(status: CarnetStatus | null): string {
  return STATUSES.find((s) => s.id === status)?.label ?? ''
}

/** Les « humeurs » qu'on peut coller sur un jeu (comme des étiquettes). */
export const MOODS: { id: string; label: string }[] = [
  { id: 'masterpiece', label: "Chef-d'œuvre" },
  { id: 'cosy', label: 'Cosy' },
  { id: 'adrenaline', label: 'Adrénaline' },
  { id: 'story', label: 'Belle histoire' },
  { id: 'gorgeous', label: 'Magnifique' },
  { id: 'friends', label: 'Entre amis' },
  { id: 'addictive', label: 'Addictif' },
  { id: 'nostalgia', label: 'Nostalgie' },
  { id: 'hard', label: 'Exigeant' },
  { id: 'chill', label: 'Détente' },
  { id: 'soundtrack', label: 'Bande-son' },
  { id: 'rage', label: 'Rage de manette' },
  { id: 'surprise', label: 'Bonne surprise' },
  { id: 'letdown', label: 'Déçu' }
]
const MOOD_IDS = new Set(MOODS.map((m) => m.id))

export function moodLabel(id: string): string {
  return MOODS.find((m) => m.id === id)?.label ?? id
}

/** Longueurs maximales (aussi le garde-fou pour ce qui arrive des amis). */
export const MAX_REVIEW = 1000
export const MAX_NAME = 120
export const MAX_FAVORITES = 4

/**
 * Ce qu'on pense d'un jeu : une fiche par jeu. Le jeu est reconnu à son NOM simplifié (`key`, voir gameKey) : c'est
 * ce qui marche d'un PC à l'autre (le numéro d'un jeu dans library.json n'existe que sur notre PC), et le même jeu
 * sur Steam et sur Epic n'a qu'une fiche.
 */
export interface CarnetEntry {
  key: string
  name: string
  /** Numéro Steam (pour la jaquette chez les amis qui n'ont pas le jeu). */
  steamAppId: number | null
  /** Note de 1 à 10 en demi-étoiles (7 = ★★★½), null : pas noté. */
  rating: number | null
  /** Coup de cœur. */
  liked: boolean
  status: CarnetStatus | null
  /** Humeurs choisies (identifiants de MOODS). */
  moods: string[]
  /** Avis écrit ('' : aucun). */
  review: string
  /** L'avis dévoile la fin, un secret… : il est caché tant qu'on ne demande pas à le lire. */
  spoiler: boolean
  /** Temps de jeu au moment de l'avis, en minutes (« noté après 42 h »). */
  playtimeMinutes: number | null
  createdAt: number
  updatedAt: number
}

/** Ce que l'interface envoie pour enregistrer une fiche (le main ajoute les dates). */
export type CarnetEntryInput = Omit<CarnetEntry, 'createdAt' | 'updatedAt'>

/** Une ligne du JOURNAL : ce qui s'est passé un jour avec un jeu (noté, terminé, commencé…). */
export interface DiaryItem {
  id: string
  key: string
  name: string
  steamAppId: number | null
  /** Moment (millisecondes). */
  at: number
  /** Ce qui a changé ce jour-là, en quelques mots (« Terminé », « Noté », « Avis écrit »…). */
  what: string
  rating: number | null
  liked: boolean
}

/** « J'aime ton avis » : un ami (owner) a écrit un avis sur ce jeu (key), et on l'a aimé. */
export interface Cheer {
  owner: string
  key: string
  at: number
}

/**
 * Une PUBLICATION : un clip d'une partie (les 30 dernières secondes, shared/clips.ts) qu'on montre à ses amis.
 * Nos amis en reçoivent l'IMAGE et la légende ; la vidéo, trop lourde pour les messages des amis, reste sur notre PC.
 */
export interface CarnetPost {
  /** 12 lettres et chiffres : le numéro du clip sur le PC de son auteur. */
  id: string
  key: string
  name: string
  steamAppId: number | null
  at: number
  /** Quelques mots ('' : aucun). */
  caption: string
  /** Durée du clip, en secondes. */
  seconds: number
  /** Petite image du clip (JPEG en « data: », 320 px de large), '' : aucune. */
  thumb: string
}

/** Longueurs maximales d'une publication (aussi le garde-fou pour ce qui arrive des amis). */
export const MAX_CAPTION = 200
export const MAX_THUMB_CHARS = 16_000
/** Au plus tant de publications partagées avec les amis (les plus récentes). */
export const MAX_SHARED_POSTS = 20

/** La clé d'un « J'aime » posé sur une publication (elle doit rester la même après carnetKey : voir friendCarnets.ts). */
export function postCheerKey(postId: string): string {
  return `clip ${postId}`
}

/** Ce qu'on partage avec nos amis (et qu'on reçoit d'eux). */
export interface PublicCarnet {
  entries: CarnetEntry[]
  favorites: string[]
  cheers: Cheer[]
  posts: CarnetPost[]
}

/** Une publication telle que l'interface l'affiche. */
export interface PostCard extends CarnetPost {
  /** Jaquette du jeu, et son numéro dans notre bibliothèque (null : on ne l'a pas). */
  cover: string | null
  gameId: string | null
  /** L'image à montrer (la grande si le clip est sur ce PC, sinon la petite reçue de l'ami), null : aucune. */
  poster: string | null
  /** La vidéo, seulement si le clip est sur ce PC (les nôtres) : son adresse et le passage à jouer. */
  video: { url: string; start: number; end: number } | null
}

/** Une fiche telle que l'interface l'affiche : avec sa jaquette trouvée par le main. */
export interface CarnetCard extends CarnetEntry {
  /** Adresse de la jaquette (cover://… de notre bibliothèque, ou celle de Steam), null : aucune. */
  cover: string | null
  /** Le jeu est dans notre bibliothèque (son numéro chez nous) : on peut aller dessus. */
  gameId: string | null
}

/** Le carnet d'un ami, tel que l'interface l'affiche. */
export interface FriendCarnetView {
  id: string
  name: string
  entries: CarnetCard[]
  favorites: string[]
  /** Combien de nos amis ont aimé chacun de ses avis (clé du jeu → nombre), et si on l'a aimé. */
  cheers: Record<string, { count: number; mine: boolean }>
  /** Ses publications (clips), les plus récentes d'abord. */
  posts: PostCard[]
  /** Dernière fois qu'on a reçu son carnet (millisecondes). */
  syncedAt: number
}

/** Une réaction reçue : un ami a aimé un de NOS avis, ou un de nos clips (`clip`). */
export interface ReceivedCheer {
  friendId: string
  friendName: string
  key: string
  gameName: string
  at: number
  clip?: boolean
}

/** Tout ce que l'interface affiche (main → interface). */
export interface CarnetState {
  mine: CarnetCard[]
  diary: (DiaryItem & { cover: string | null })[]
  favorites: string[]
  /** On partage notre carnet avec nos amis (réglable dans le carnet). */
  share: boolean
  friends: FriendCarnetView[]
  /** Nos publications (clips publiés), les plus récentes d'abord, et combien d'amis ont aimé chacune (numéro → nombre). */
  posts: PostCard[]
  postCheers: Record<string, number>
  /** Nos clips pas (encore) publiés, les plus récents d'abord. */
  drafts: import('./clips').ClipView[]
  /** Les amis qui ont aimé nos avis et nos clips (les plus récents d'abord). */
  received: ReceivedCheer[]
  /** Dernière fois qu'on a regardé le fil des amis : ce qui est plus récent est « nouveau ». */
  feedSeenAt: number
}

/** La clé d'un jeu dans le carnet (son nom simplifié : « Batman™: Arkham Knight » → « batman arkham knight »). */
export function carnetKey(name: string): string {
  return gameKey(name)
}

/** Note en étoiles écrites : 7 → « ★★★½ ». */
export function starsText(rating: number | null): string {
  if (!rating) return ''
  return '★'.repeat(Math.floor(rating / 2)) + (rating % 2 ? '½' : '')
}

/** Note en chiffres : 7 → « 3,5 ». */
export function ratingNumber(rating: number): string {
  return (rating / 2).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

/** Une fiche n'a plus rien dedans (on peut l'oublier). */
export function isEmptyEntry(entry: Pick<CarnetEntry, 'rating' | 'liked' | 'status' | 'review' | 'moods'>): boolean {
  return !entry.rating && !entry.liked && !entry.status && !entry.review.trim() && entry.moods.length === 0
}

// ---------- Garde-fous : tout ce qui arrive d'un ami (ou de l'interface) est vérifié ----------

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').slice(0, max) : ''
}

function cleanNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Une fiche propre (types justes, tailles bornées), ou null si elle est inutilisable. */
export function sanitizeEntry(raw: unknown, now = Date.now()): CarnetEntry | null {
  const value = raw as Partial<CarnetEntry> | null
  if (!value || typeof value !== 'object') return null
  const name = cleanText(value.name, MAX_NAME).replace(/\s+/g, ' ').trim()
  if (!name) return null
  const key = carnetKey(name)
  if (!key) return null
  const rating = cleanNumber(value.rating)
  const steamAppId = cleanNumber(value.steamAppId)
  const playtime = cleanNumber(value.playtimeMinutes)
  const status = STATUSES.some((s) => s.id === value.status) ? (value.status as CarnetStatus) : null
  const createdAt = cleanNumber(value.createdAt) ?? now
  return {
    key,
    name,
    steamAppId: steamAppId && Number.isInteger(steamAppId) && steamAppId > 0 ? steamAppId : null,
    rating: rating && Number.isInteger(rating) && rating >= 1 && rating <= 10 ? rating : null,
    liked: value.liked === true,
    status,
    moods: Array.isArray(value.moods) ? [...new Set(value.moods.filter((m): m is string => typeof m === 'string' && MOOD_IDS.has(m)))].slice(0, 6) : [],
    review: cleanText(value.review, MAX_REVIEW).trim(),
    spoiler: value.spoiler === true,
    playtimeMinutes: playtime !== null && playtime >= 0 ? Math.round(playtime) : null,
    createdAt,
    updatedAt: cleanNumber(value.updatedAt) ?? createdAt
  }
}

/** Une publication propre (types justes, tailles bornées), ou null si elle est inutilisable. */
export function sanitizePost(raw: unknown, now = Date.now()): CarnetPost | null {
  const value = raw as Partial<CarnetPost> | null
  if (!value || typeof value !== 'object') return null
  if (typeof value.id !== 'string' || !/^[0-9a-z]{6,24}$/.test(value.id)) return null
  const name = cleanText(value.name, MAX_NAME).replace(/\s+/g, ' ').trim()
  const key = name ? carnetKey(name) : ''
  if (!key) return null
  const steamAppId = cleanNumber(value.steamAppId)
  const seconds = cleanNumber(value.seconds)
  // (l'image : seulement un JPEG écrit en « data: », rien d'autre ne s'affiche jamais)
  const thumb = typeof value.thumb === 'string' && value.thumb.length <= MAX_THUMB_CHARS && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value.thumb) ? value.thumb : ''
  return {
    id: value.id,
    key,
    name,
    steamAppId: steamAppId && Number.isInteger(steamAppId) && steamAppId > 0 ? steamAppId : null,
    at: Math.min(cleanNumber(value.at) ?? now, now),
    caption: cleanText(value.caption, MAX_CAPTION).replace(/\s+/g, ' ').trim(),
    seconds: seconds && seconds > 0 ? Math.min(60, Math.round(seconds)) : 30,
    thumb
  }
}

// ---------- Petits calculs pour l'affichage ----------

/** Le lundi (minuit) de la semaine de ce moment, en numéro de semaine depuis 1970 (pour compter les semaines). */
function weekNumber(time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  // (lundi = 0 … dimanche = 6)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return Math.round(date.getTime() / (7 * 86_400_000))
}

/** Les `count` dernières semaines, de la plus ancienne à celle-ci : a-t-on écrit dans le carnet cette semaine-là ? */
export function recentWeeks(times: number[], count: number, now = Date.now()): boolean[] {
  const weeks = new Set(times.map((time) => weekNumber(time)))
  const current = weekNumber(now)
  return Array.from({ length: count }, (_, index) => weeks.has(current - (count - 1 - index)))
}

/**
 * La SÉRIE : nombre de semaines d'affilée où l'on a écrit dans son carnet (une note, un avis, un clip…), en
 * comptant celle-ci. Une semaine en cours encore vide ne casse pas la série (on a jusqu'à dimanche).
 * `alive` : on a déjà écrit cette semaine.
 */
export function weekStreak(times: number[], now = Date.now()): { weeks: number; alive: boolean } {
  const weeks = new Set(times.map((time) => weekNumber(time)))
  const current = weekNumber(now)
  const alive = weeks.has(current)
  let count = 0
  for (let week = alive ? current : current - 1; weeks.has(week); week--) count++
  return { weeks: count, alive }
}

/** Nombre de notes par demi-étoile (index 0 = ½, index 9 = ★★★★★) : l'histogramme du profil. */
export function ratingHistogram(entries: CarnetEntry[]): number[] {
  const bars = new Array(10).fill(0)
  for (const entry of entries) if (entry.rating) bars[entry.rating - 1]++
  return bars
}

/** Note moyenne sur 10 (null : aucune note). */
export function averageRating(entries: CarnetEntry[]): number | null {
  const rated = entries.filter((e) => e.rating)
  if (rated.length === 0) return null
  return rated.reduce((sum, e) => sum + e.rating!, 0) / rated.length
}

/** Jeux notés par nous ET par un ami, avec les deux notes. */
export function sharedRatings(mine: CarnetEntry[], theirs: CarnetEntry[]): { key: string; name: string; me: number; them: number }[] {
  const byKey = new Map(theirs.filter((e) => e.rating).map((e) => [e.key, e]))
  const shared: { key: string; name: string; me: number; them: number }[] = []
  for (const entry of mine) {
    const other = entry.rating ? byKey.get(entry.key) : undefined
    if (other?.rating) shared.push({ key: entry.key, name: entry.name, me: entry.rating!, them: other.rating })
  }
  return shared
}

/** Jeux en commun qu'il faut au moins pour parler de « compatibilité ». */
export const MIN_SHARED = 3

/**
 * Compatibilité de goûts avec un ami, en % (null : pas assez de jeux notés en commun). 100 % = les mêmes notes ;
 * chaque étoile d'écart en moyenne enlève 25 %.
 */
export function tasteMatch(shared: { me: number; them: number }[]): number | null {
  if (shared.length < MIN_SHARED) return null
  const gap = shared.reduce((sum, s) => sum + Math.abs(s.me - s.them), 0) / shared.length / 2 // en étoiles
  return Math.max(0, Math.round(100 - gap * 25))
}
