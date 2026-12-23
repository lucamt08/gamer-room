// Le CARNET de jeux : comme Letterboxd pour les films, mais pour nos jeux. On y note les jeux (étoiles, demi-étoiles
// comprises), on met un coup de cœur, on écrit un avis, on choisit des « humeurs », on suit où on en est (à jouer,
// en cours, terminé…) ; et nos amis voient tout ça (main/carnet/, docs/fonctionnalites/carnet.md).
//
// Ce fichier : les types et les règles communes au main et à l'interface (rien qui touche au disque ou au réseau).

import { gameKey } from './duplicates'
import { later, locale, t } from './i18n'

/** Où on en est avec un jeu (null : rien de dit). */
export type CarnetStatus = 'wishlist' | 'playing' | 'finished' | 'completed' | 'dropped'

export const STATUSES: { id: CarnetStatus; label: string }[] = [
  { id: 'wishlist', get label() { return t('À jouer') } },
  { id: 'playing', get label() { return t('En cours') } },
  { id: 'finished', get label() { return t('Terminé') } },
  { id: 'completed', get label() { return t('Fini à 100 %') } },
  { id: 'dropped', get label() { return t('Abandonné') } }
]

/** Le même nom, toujours en français : pour ce qui est enregistré dans le journal ou envoyé à un ami. */
const FRENCH_STATUSES: Record<CarnetStatus, string> = {
  wishlist: later('À jouer'),
  playing: later('En cours'),
  finished: later('Terminé'),
  completed: later('Fini à 100 %'),
  dropped: later('Abandonné')
}
export const frenchStatus = (status: CarnetStatus): string => FRENCH_STATUSES[status]

/** Une ligne du journal (« Terminé », « Note changée (3,5) »…, gardée en français) dans la langue du joueur. */
export function diaryText(what: string): string {
  const changed = /^Note changée \(([\d,]+)\)$/.exec(what)
  if (!changed) return t(what)
  return t('Note changée ({note})', { note: ratingNumber(Number(changed[1].replace(',', '.')) * 2) })
}

export function statusLabel(status: CarnetStatus | null): string {
  return STATUSES.find((s) => s.id === status)?.label ?? ''
}

/** Les « humeurs » qu'on peut coller sur un jeu (comme des étiquettes). */
export const MOODS: { id: string; label: string }[] = [
  { id: 'masterpiece', get label() { return t("Chef-d'œuvre") } },
  { id: 'cosy', get label() { return t('Cosy') } },
  { id: 'adrenaline', get label() { return t('Adrénaline') } },
  { id: 'story', get label() { return t('Belle histoire') } },
  { id: 'gorgeous', get label() { return t('Magnifique') } },
  { id: 'friends', get label() { return t('Entre amis') } },
  { id: 'addictive', get label() { return t('Addictif') } },
  { id: 'nostalgia', get label() { return t('Nostalgie') } },
  { id: 'hard', get label() { return t('Exigeant') } },
  { id: 'chill', get label() { return t('Détente') } },
  { id: 'soundtrack', get label() { return t('Bande-son') } },
  { id: 'rage', get label() { return t('Rage de manette') } },
  { id: 'surprise', get label() { return t('Bonne surprise') } },
  { id: 'letdown', get label() { return t('Déçu') } }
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

/**
 * Les RÉACTIONS RAPIDES : un mot en un geste, sans rien écrire, sur l'avis ou le clip d'un ami (« GG », « Pareil ! »).
 * Comme un « J'aime » (Cheer), mais avec le mot choisi. Une seule réaction par personne et par avis.
 */
export const REACTIONS = [
  { id: 'same', get label() { return t('Pareil !') } },
  { id: 'try', get label() { return t('Faut que j’essaie') } },
  { id: 'gg', label: 'GG' },
  { id: 'lol', get label() { return t('Mdr') } },
  { id: 'nope', get label() { return t('Pas d’accord') } }
] as const
export type ReactionId = (typeof REACTIONS)[number]['id']
const REACTION_IDS = new Set<string>(REACTIONS.map((r) => r.id))

export function reactionLabel(id: string): string {
  return REACTIONS.find((r) => r.id === id)?.label ?? id
}

/** Une réaction posée par nous : sur l'avis (ou le clip, postCheerKey) d'un ami (owner) sur un jeu (key). */
export interface Reaction {
  owner: string
  key: string
  r: ReactionId
  at: number
}

/**
 * Les petits mots tout prêts d'un conseil (on n'écrit rien : on en choisit un, ou aucun). Ils voyagent en français
 * d'un ami à l'autre, et s'affichent dans la langue de chacun : `t(word)`.
 */
export const RECO_WORDS: readonly string[] = [
  later('Tu vas adorer'),
  later('Joue-le avec moi'),
  later('Fais-moi confiance'),
  later('Pense à moi au boss final')
]

/**
 * Un CONSEIL : un jeu qu'on conseille à UN ami (« Joue-le avec moi »). Il ne voyage que vers cet ami
 * (friendCarnets.ts : chacun ne reçoit que ce qui lui est adressé), pas vers nos autres amis.
 */
export interface CarnetReco {
  /** 12 lettres et chiffres. */
  id: string
  /** L'ami à qui on le conseille (sa clé publique). */
  to: string
  key: string
  name: string
  steamAppId: number | null
  /** Un des RECO_WORDS, ou '' (aucun mot). */
  word: string
  at: number
}

/** « Merci ! » pour un conseil reçu. Il ne voyage que vers l'ami qui nous avait conseillé le jeu (`from`). */
export interface RecoThanks {
  /** L'ami qui nous a conseillé le jeu. */
  from: string
  /** Le numéro de son conseil. */
  id: string
  at: number
}

/** Ce qu'on partage avec nos amis (et qu'on reçoit d'eux). `recos` et `thanks` : seulement ce qui est adressé à l'ami. */
export interface PublicCarnet {
  entries: CarnetEntry[]
  favorites: string[]
  cheers: Cheer[]
  posts: CarnetPost[]
  reactions: Reaction[]
}

// ---------- Le carnet PUBLIC : sur les relais Nostr, lisible par TOUT LE MONDE (main/carnet/publicCarnet.ts) ----------

/**
 * Les sortes de messages DURABLES du carnet public (les relais les gardent). Ils sont « remplaçables » : pour un même
 * auteur, une même sorte et un même repère `d`, le relais ne garde que le plus récent. Donc une fiche = un message
 * (d = la clé du jeu), notre profil = un message (d = 'profil'), notre J'aime / réaction sur un avis = un message
 * (d = « auteur de l'avis » + espace + clé). Rien d'autre sur Nostr n'utilise ces numéros, a priori.
 */
export const PUBLIC_KINDS = { entry: 31418, profile: 31419, react: 31420 } as const
/** Le repère `d` de notre profil public. */
export const PUBLIC_PROFILE_D = 'profil'

/** Un jeu de chevet tel que le profil public le donne (de quoi trouver sa jaquette chez quelqu'un qui ne l'a pas). */
export interface PublicFavorite {
  key: string
  name: string
  steamAppId: number | null
}

/** Ce qu'une personne dit d'elle publiquement : son pseudo et ses jeux de chevet. */
export interface PublicProfile {
  name: string
  favorites: PublicFavorite[]
}

/** Quelqu'un vu dans le carnet public, ami ou pas : de quoi l'afficher (pseudo, visage). */
export interface PersonLite {
  id: string
  name: string
  /** La jaquette de son visage (son 1er jeu de chevet), null : l'initiale. */
  face: string | null
  /** C'est un ami confirmé. */
  friend: boolean
}

/** Un avis PUBLIC prêt à montrer : son auteur (`owner`, ami ou pas), la fiche, ses J'aime et ses réactions. */
export interface PublicReview {
  owner: string
  card: CarnetCard
  cheers: { count: number; mine: boolean }
  reactions: ReactionView[]
}

/**
 * Ce qu'on a regardé du carnet public (rempli à la demande, puis gardé à jour dans l'état : nos J'aime et nos
 * réactions s'y voient tout de suite).
 */
export interface PublicSeen {
  /** « Tout le monde » : les derniers avis publics des gens qui ne sont pas nos amis. */
  discover: PublicReview[]
  /** Les avis publics sur un jeu (clé du jeu), des gens qui ne sont pas nos amis. */
  games: Record<string, PublicReview[]>
  /** Le carnet public de quelqu'un qui n'est pas notre ami (ouvert depuis un avis). */
  persons: FriendCarnetView[]
}

/** Un profil public propre (pseudo borné, au plus 4 jeux de chevet), ou null. */
export function sanitizePublicProfile(raw: unknown): PublicProfile | null {
  const value = raw as Partial<PublicProfile> | null
  if (!value || typeof value !== 'object') return null
  const name = cleanText(value.name, 40).replace(/\s+/g, ' ').trim()
  if (!name) return null
  const favorites: PublicFavorite[] = []
  for (const item of Array.isArray(value.favorites) ? value.favorites : []) {
    const fav = item as Partial<PublicFavorite> | null
    const favName = fav && typeof fav === 'object' ? cleanText(fav.name, MAX_NAME).replace(/\s+/g, ' ').trim() : ''
    const key = favName ? carnetKey(favName) : ''
    if (!key || favorites.some((f) => f.key === key)) continue
    const steamAppId = cleanNumber(fav!.steamAppId)
    favorites.push({ key, name: favName, steamAppId: steamAppId && Number.isInteger(steamAppId) && steamAppId > 0 ? steamAppId : null })
    if (favorites.length >= MAX_FAVORITES) break
  }
  return { name, favorites }
}

/** Ce que dit un message « J'aime / réaction » public : sur l'avis de `owner` (clé `key`). */
export interface PublicReact {
  r: ReactionId | null
  cheer: boolean
}

/** Le contenu d'un message « J'aime / réaction » public, propre, ou null. */
export function sanitizePublicReact(raw: unknown): PublicReact | null {
  const value = raw as Partial<PublicReact> | null
  if (!value || typeof value !== 'object') return null
  const r = typeof value.r === 'string' && REACTION_IDS.has(value.r) ? (value.r as ReactionId) : null
  return { r, cheer: value.cheer === true }
}

/** Le repère `d` d'un « J'aime / réaction » public sur l'avis de `owner` : « clé publique + espace + clé ». */
export function publicReactD(owner: string, key: string): string {
  return `${owner} ${key}`
}

/** L'inverse de publicReactD (null : repère abîmé). */
export function parsePublicReactD(d: string): { owner: string; key: string } | null {
  const owner = d.slice(0, 64)
  const key = d.slice(65)
  if (!PUBLIC_KEY.test(owner) || d[64] !== ' ' || !key || key.length > 200) return null
  return { owner, key: carnetKey(key) || key }
}

/** Qui a réagi, et comment (`who` : 'me' pour nous, sinon la clé publique de l'ami). */
export interface ReactionView {
  who: string
  r: ReactionId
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
  /** La grande image du jeu en largeur (Steam : « library_hero »), null : inconnue. Pour les longs avis du fil. */
  hero: string | null
  /** Le jeu est dans notre bibliothèque (son numéro chez nous) : on peut aller dessus. */
  gameId: string | null
}

/** Un conseil REÇU d'un ami, prêt à montrer. */
export interface RecoCard {
  id: string
  /** L'ami qui nous le conseille. */
  from: string
  fromName: string
  key: string
  name: string
  steamAppId: number | null
  word: string
  at: number
  cover: string | null
  gameId: string | null
  /** On lui a déjà dit merci. */
  thanked: boolean
}

/** Un conseil qu'on a ENVOYÉ, et ce que l'ami en a fait (d'après son carnet). */
export interface SentReco {
  id: string
  to: string
  toName: string
  key: string
  name: string
  word: string
  at: number
  /** 'pile' : il l'a mis dans sa pile « À jouer » ; 'started' : il l'a commencé (ou noté) ; null : rien encore. */
  followed: 'pile' | 'started' | null
  /** Quand il l'a suivi (le moment de sa fiche), 0 : pas encore. */
  followedAt: number
  /** Il nous a dit merci (le moment, 0 : pas encore). */
  thankedAt: number
}

/**
 * Une ligne de l'ACTIVITÉ : ce que nos amis ont fait de NOS avis, clips et conseils.
 *  - cheer : il aime notre avis ; clip : il aime notre clip ; react : il a réagi (`r`) ;
 *  - followed : il a commencé un jeu qu'on lui avait conseillé ; pile : il l'a mis dans sa pile ;
 *  - thanks : il nous dit merci pour un conseil.
 */
export interface ActivityItem {
  kind: 'cheer' | 'clip' | 'react' | 'followed' | 'pile' | 'thanks'
  friendId: string
  friendName: string
  /** Le jeu (sa clé), et pour un clip la clé de son « J'aime » (postCheerKey). */
  key: string
  gameName: string
  cover: string | null
  at: number
  r?: ReactionId
  /** Seulement pour un clip (même vide : '' = un clip sans mots) : ses quelques mots. Absent : c'était un avis. */
  caption?: string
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
  /** Les réactions sur ses avis et ses clips (clé du jeu, ou postCheerKey → qui, et quoi) : les nôtres et celles de nos amis. */
  reactions: Record<string, ReactionView[]>
  /** Dernière fois qu'on a reçu son carnet (millisecondes). */
  syncedAt: number
  /** Son carnet est public (sur les relais) : on peut le lire même s'il n'a jamais été en ligne en même temps que nous. */
  isPublic: boolean
}

/** Une réaction reçue : quelqu'un (un ami, ou pas) a aimé un de NOS avis, ou un de nos clips (`clip`). */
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
  /** Notre carnet est PUBLIC : tout le monde peut le lire sur les relais (réglable dans le carnet, non par défaut). */
  public: boolean
  /** Notre pseudo, tel que tout le monde le voit si le carnet est public. */
  myName: string
  /** Les personnes qu'on a masquées (on ne voit plus rien d'elles dans « Tout le monde »). */
  muted: string[]
  /** Les gens qui ne sont pas nos amis et qui apparaissent dans notre carnet (ils ont réagi à nos avis…). */
  people: PersonLite[]
  /** Ce qu'on a regardé du carnet public. */
  publicSeen: PublicSeen
  friends: FriendCarnetView[]
  /** Nos publications (clips publiés), les plus récentes d'abord, et combien d'amis ont aimé chacune (numéro → nombre). */
  posts: PostCard[]
  postCheers: Record<string, number>
  /** Nos clips pas (encore) publiés, les plus récents d'abord. */
  drafts: import('./clips').ClipView[]
  /** Les amis qui ont aimé nos avis et nos clips (les plus récents d'abord). */
  received: ReceivedCheer[]
  /** Combien d'amis aiment chacun de NOS avis (clé du jeu → nombre). */
  reviewCheers: Record<string, number>
  /** Les réactions de nos amis sur NOS avis et NOS clips (clé du jeu, ou postCheerKey → qui, et quoi). */
  myReactions: Record<string, ReactionView[]>
  /** Les jeux que nos amis NOUS conseillent (les plus récents d'abord). */
  recosIn: RecoCard[]
  /** Ceux qu'on a conseillés, et ce que nos amis en ont fait (les plus récents d'abord). */
  recosOut: SentReco[]
  /** Ce que nos amis ont fait de nos avis, clips et conseils (les plus récents d'abord). */
  activity: ActivityItem[]
  /** Dernière fois qu'on a regardé le fil des amis : ce qui est plus récent est « nouveau ». */
  feedSeenAt: number
  /** Dernière fois qu'on a regardé l'Activité (même idée). */
  activitySeenAt: number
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

/** La même, toujours écrite à la française : pour le journal (voir diaryText). */
export const frenchRating = (rating: number): string => String(rating / 2).replace('.', ',')

/** Note en chiffres : 7 → « 3,5 ». */
export function ratingNumber(rating: number): string {
  return (rating / 2).toLocaleString(locale(), { maximumFractionDigits: 1 })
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

const PUBLIC_KEY = /^[0-9a-f]{64}$/
const SHORT_ID = /^[0-9a-z]{6,24}$/

/** Une clé de jeu (ou de clip) reçue : bornée, et simplifiée comme les nôtres (postCheerKey reste telle quelle). */
function cleanKey(value: unknown): string | null {
  if (typeof value !== 'string' || !value || value.length > 200) return null
  return carnetKey(value) || value
}

/** Une réaction propre (un ami, une clé, un mot connu), ou null. */
export function sanitizeReaction(raw: unknown): Reaction | null {
  const value = raw as Partial<Reaction> | null
  if (!value || typeof value !== 'object') return null
  if (typeof value.owner !== 'string' || !PUBLIC_KEY.test(value.owner)) return null
  const key = cleanKey(value.key)
  if (!key || typeof value.r !== 'string' || !REACTION_IDS.has(value.r)) return null
  const at = cleanNumber(value.at)
  if (at === null) return null
  return { owner: value.owner, key, r: value.r as ReactionId, at }
}

/** Un conseil propre, ou null. `now` : un conseil « du futur » (horloge d'un PC en avance) est ramené à maintenant. */
export function sanitizeReco(raw: unknown, now = Date.now()): CarnetReco | null {
  const value = raw as Partial<CarnetReco> | null
  if (!value || typeof value !== 'object') return null
  if (typeof value.id !== 'string' || !SHORT_ID.test(value.id)) return null
  if (typeof value.to !== 'string' || !PUBLIC_KEY.test(value.to)) return null
  const name = cleanText(value.name, MAX_NAME).replace(/\s+/g, ' ').trim()
  const key = name ? carnetKey(name) : ''
  if (!key) return null
  const steamAppId = cleanNumber(value.steamAppId)
  const at = cleanNumber(value.at)
  if (at === null) return null
  return {
    id: value.id,
    to: value.to,
    key,
    name,
    steamAppId: steamAppId && Number.isInteger(steamAppId) && steamAppId > 0 ? steamAppId : null,
    // (seulement un des mots tout prêts : un conseil n'apporte jamais de texte libre)
    word: (RECO_WORDS as readonly string[]).includes(value.word as string) ? (value.word as string) : '',
    at: Math.min(at, now)
  }
}

/** Un « Merci ! » propre, ou null. */
export function sanitizeThanks(raw: unknown): RecoThanks | null {
  const value = raw as Partial<RecoThanks> | null
  if (!value || typeof value !== 'object') return null
  if (typeof value.from !== 'string' || !PUBLIC_KEY.test(value.from)) return null
  if (typeof value.id !== 'string' || !SHORT_ID.test(value.id)) return null
  const at = cleanNumber(value.at)
  if (at === null) return null
  return { from: value.from, id: value.id, at }
}

/** La grande image d'un jeu en largeur, sur Steam (comme main/gameArt.ts), d'après son numéro Steam. */
export function steamHero(steamAppId: number | null): string | null {
  return steamAppId ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${steamAppId}/library_hero.jpg` : null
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
