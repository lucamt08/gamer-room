// NOTRE carnet de jeux, rangé dans userData/carnet.json (sur ce PC seulement ; nos amis en reçoivent une copie, voir
// friendCarnets.ts). On y garde :
//  - une FICHE par jeu (note, coup de cœur, où on en est, humeurs, avis : shared/carnet.ts) ;
//  - le JOURNAL : une ligne par jour et par jeu, écrite toute seule quand on change une fiche (« Terminé ★★★★ ») ;
//  - nos 4 JEUX DE CHEVET (en haut du profil) ;
//  - les avis d'amis qu'on a aimés (« J'aime ») ;
//  - nos PUBLICATIONS : les clips qu'on a choisi de montrer (la vidéo, elle, est dans clips/clipStore.ts) ;
//  - « je partage mon carnet avec mes amis » (oui par défaut) et quand on a regardé leur fil pour la dernière fois.

import { randomUUID } from 'node:crypto'
import { readJson, writeJson } from '../jsonStore'
import {
  MAX_FAVORITES,
  MAX_SHARED_POSTS,
  isEmptyEntry,
  ratingNumber,
  sanitizeEntry,
  sanitizePost,
  statusLabel,
  type CarnetEntry,
  type CarnetEntryInput,
  type CarnetPost,
  type Cheer,
  type DiaryItem,
  type PublicCarnet
} from '@shared/carnet'

const FILE = 'carnet.json'
/** Garde-fous : au plus tant de lignes de journal et de « J'aime » gardés (les plus anciens partent). */
const MAX_DIARY = 2000
const MAX_CHEERS = 2000
const MAX_POSTS = 200

interface StoredCarnet {
  entries: CarnetEntry[]
  diary: DiaryItem[]
  favorites: string[]
  cheers: Cheer[]
  /** Nos publications, les plus récentes d'abord. */
  posts: CarnetPost[]
  share: boolean
  feedSeenAt: number
  /** Dernier changement de ce qu'on partage (nos amis redemandent notre carnet quand il change). */
  version: number
}

let data: StoredCarnet | null = null

function load(): StoredCarnet {
  if (data) return data
  const read = readJson<Partial<StoredCarnet>>(FILE, {})
  const entries = (Array.isArray(read.entries) ? read.entries : [])
    .map((e) => sanitizeEntry(e))
    .filter((e): e is CarnetEntry => !!e)
  data = {
    entries,
    diary: Array.isArray(read.diary) ? read.diary.filter((d) => d && typeof d.key === 'string' && typeof d.at === 'number') : [],
    favorites: Array.isArray(read.favorites) ? read.favorites.filter((f) => typeof f === 'string').slice(0, MAX_FAVORITES) : [],
    cheers: Array.isArray(read.cheers) ? read.cheers.filter((c) => c && typeof c.owner === 'string' && typeof c.key === 'string') : [],
    posts: (Array.isArray(read.posts) ? read.posts : []).map((p) => sanitizePost(p)).filter((p): p is CarnetPost => !!p),
    share: read.share !== false,
    feedSeenAt: typeof read.feedSeenAt === 'number' ? read.feedSeenAt : 0,
    version: typeof read.version === 'number' ? read.version : 0
  }
  return data
}

function save(changedShared: boolean): void {
  const store = load()
  // (la version ne recule jamais, même si l'horloge du PC a reculé)
  if (changedShared) store.version = Math.max(Date.now(), store.version + 1)
  writeJson(FILE, store)
}

export function listEntries(): CarnetEntry[] {
  return load().entries
}

export function getEntry(key: string): CarnetEntry | undefined {
  return load().entries.find((e) => e.key === key)
}

export function listDiary(): DiaryItem[] {
  return load().diary
}

export function getFavorites(): string[] {
  return load().favorites
}

export function listCheers(): Cheer[] {
  return load().cheers
}

export function isSharing(): boolean {
  return load().share
}

export function getFeedSeenAt(): number {
  return load().feedSeenAt
}

/** Numéro de version de ce qu'on partage (change à chaque modification). */
export function getVersion(): number {
  return load().version
}

/** Ce que nos amis reçoivent de nous. */
export function publicCarnet(): PublicCarnet {
  const store = load()
  return { entries: store.entries, favorites: store.favorites, cheers: store.cheers, posts: store.posts.slice(0, MAX_SHARED_POSTS) }
}

// ---------- Publications (clips) ----------

export function listPosts(): CarnetPost[] {
  return load().posts
}

export function getPost(id: string): CarnetPost | undefined {
  return load().posts.find((p) => p.id === id)
}

/** Publie (ou republie) : la publication passe en tête, et le journal en garde une ligne. */
export function addPost(raw: CarnetPost): CarnetPost | null {
  const post = sanitizePost(raw)
  if (!post) return null
  const store = load()
  store.posts = [post, ...store.posts.filter((p) => p.id !== post.id)].slice(0, MAX_POSTS)
  writeDiary({ key: post.key, name: post.name, steamAppId: post.steamAppId, rating: getEntry(post.key)?.rating ?? null, liked: false }, 'Clip publié')
  save(true)
  return post
}

export function setPostCaption(id: string, caption: string): void {
  const store = load()
  const index = store.posts.findIndex((p) => p.id === id)
  if (index < 0) return
  const next = sanitizePost({ ...store.posts[index], caption })
  if (!next) return
  store.posts[index] = next
  save(true)
}

export function removePost(id: string): void {
  const store = load()
  if (!store.posts.some((p) => p.id === id)) return
  store.posts = store.posts.filter((p) => p.id !== id)
  save(true)
}

/** Ce qui a changé entre l'ancienne fiche et la nouvelle, en quelques mots, pour le journal (null : rien d'important). */
function diaryWhat(before: CarnetEntry | undefined, after: CarnetEntry): string | null {
  if (after.status !== (before?.status ?? null) && after.status) {
    const label = statusLabel(after.status)
    return after.status === 'wishlist' ? 'Ajouté à la pile « À jouer »' : after.status === 'playing' ? 'Commencé' : label
  }
  if (after.rating && after.rating !== before?.rating) return before?.rating ? `Note changée (${ratingNumber(after.rating)})` : 'Noté'
  if (after.review && after.review !== before?.review) return before?.review ? 'Avis modifié' : 'Avis écrit'
  if (after.liked && !before?.liked) return 'Coup de cœur'
  return null
}

/** Écrit (ou met à jour) la ligne du journal du jour pour ce jeu. */
function writeDiary(entry: Pick<CarnetEntry, 'key' | 'name' | 'steamAppId' | 'rating' | 'liked'>, what: string): void {
  const store = load()
  const today = new Date().toDateString()
  const existing = store.diary.find((d) => d.key === entry.key && new Date(d.at).toDateString() === today)
  const line: DiaryItem = {
    id: existing?.id ?? randomUUID(),
    key: entry.key,
    name: entry.name,
    steamAppId: entry.steamAppId,
    at: Date.now(),
    // (le même jour, « Terminé » reste même si on retouche la note juste après)
    what: existing && /Terminé|Fini|Abandonné|Commencé/.test(existing.what) && !/Terminé|Fini|Abandonné|Commencé/.test(what) ? existing.what : what,
    // (un clip publié le jour où l'on a déjà noté le jeu : la ligne garde la note)
    rating: entry.rating,
    liked: entry.liked
  }
  store.diary = [line, ...store.diary.filter((d) => d.id !== line.id)].slice(0, MAX_DIARY)
}

/**
 * Enregistre la fiche d'un jeu (créée si elle n'existe pas). Une fiche vidée de tout est retirée du carnet.
 * Renvoie la fiche enregistrée (null : retirée, ou fiche illisible).
 */
export function saveEntry(input: CarnetEntryInput): CarnetEntry | null {
  const store = load()
  const now = Date.now()
  const clean = sanitizeEntry({ ...input, createdAt: now, updatedAt: now }, now)
  if (!clean) return null
  const index = store.entries.findIndex((e) => e.key === clean.key)
  const before = index >= 0 ? store.entries[index] : undefined
  if (isEmptyEntry(clean)) {
    if (before) removeEntry(clean.key)
    return null
  }
  const entry: CarnetEntry = { ...clean, createdAt: before?.createdAt ?? now }
  if (index >= 0) store.entries[index] = entry
  else store.entries.push(entry)
  const what = diaryWhat(before, entry)
  if (what) writeDiary(entry, what)
  // Nouveau coup de cœur et pas encore 4 jeux de chevet : il y va tout seul
  if (entry.liked && !before?.liked && store.favorites.length < MAX_FAVORITES && !store.favorites.includes(entry.key)) {
    store.favorites.push(entry.key)
  }
  save(true)
  return entry
}

/** Retire un jeu du carnet (sa fiche ; les lignes du journal restent : c'est un souvenir). */
export function removeEntry(key: string): void {
  const store = load()
  store.entries = store.entries.filter((e) => e.key !== key)
  store.favorites = store.favorites.filter((f) => f !== key)
  save(true)
}

/** Met un jeu dans nos 4 jeux de chevet, ou l'en retire. Renvoie false si la place manque (4 déjà). */
export function toggleFavorite(key: string): boolean {
  const store = load()
  if (store.favorites.includes(key)) {
    store.favorites = store.favorites.filter((f) => f !== key)
  } else {
    if (store.favorites.length >= MAX_FAVORITES) return false
    store.favorites.push(key)
  }
  save(true)
  return true
}

/** « J'aime » l'avis d'un ami sur un jeu (ou on ne l'aime plus). Renvoie true si on l'aime maintenant. */
export function toggleCheer(owner: string, key: string): boolean {
  const store = load()
  const had = store.cheers.some((c) => c.owner === owner && c.key === key)
  store.cheers = had
    ? store.cheers.filter((c) => !(c.owner === owner && c.key === key))
    : [...store.cheers, { owner, key, at: Date.now() }].slice(-MAX_CHEERS)
  save(true)
  return !had
}

/** Oublie nos « J'aime » sur les avis d'un ancien ami. */
export function forgetCheersFor(owner: string): void {
  const store = load()
  if (!store.cheers.some((c) => c.owner === owner)) return
  store.cheers = store.cheers.filter((c) => c.owner !== owner)
  save(true)
}

export function setSharing(on: boolean): void {
  const store = load()
  if (store.share === on) return
  store.share = on
  save(true)
}

/** On vient de regarder le fil des amis. */
export function markFeedSeen(): void {
  const store = load()
  store.feedSeenAt = Date.now()
  save(false)
}
