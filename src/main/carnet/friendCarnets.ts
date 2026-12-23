// Le carnet de nos AMIS : on garde une copie du carnet de chacun (userData/carnet-amis.json), pour l'afficher même
// quand il n'a pas Gamer Room ouverte. Il voyage par les mêmes messages chiffrés que la présence des amis
// (social/nostrLink.ts), donc sans serveur à nous (docs/decisions/0041-carnet-partage-par-les-amis.md).
//
// Comment ça marche :
//  1. Dans sa présence (toutes les minutes, social/friends.ts), chaque ami dit la VERSION de son carnet (`cv`) :
//     le moment de son dernier changement, ou -1 s'il ne le partage pas.
//  2. Sa version est plus récente que notre copie : on lui demande son carnet (« carnet-get »).
//  3. Il l'envoie en plusieurs MORCEAUX (« carnet-data ») : un message chiffré ne peut pas dépasser 64 Ko. Quand
//     tous les morceaux sont arrivés, sa copie est remplacée en entier (rien à fusionner : c'est toujours à jour).
//  Les messages sont « éphémères » (les relais ne les gardent pas) : les deux PC doivent être allumés en même temps.
//  C'est pour ça qu'on garde la copie, et qu'on redemande à chaque présence tant qu'on n'a pas la bonne version.
//
// Chacun reçoit la même chose (fiches, J'aime, réactions, clips), SAUF nos conseils et nos « Merci ! » : un ami ne
// reçoit que ceux qui lui sont adressés (le conseil d'un jeu à Noa ne part que vers Noa).
//
// On n'accepte que des amis confirmés (friends.ts vérifie) et on vérifie TOUT ce qui arrive (sanitizeEntry…).

import { randomUUID } from 'node:crypto'
import { readJson, writeJson } from '../jsonStore'
import {
  MAX_FAVORITES,
  MAX_SHARED_POSTS,
  carnetKey,
  postCheerKey,
  reactionLabel,
  sanitizeEntry,
  sanitizePost,
  sanitizeReaction,
  sanitizeReco,
  sanitizeThanks,
  starsText,
  type CarnetEntry,
  type CarnetPost,
  type CarnetReco,
  type Cheer,
  type Reaction,
  type RecoThanks
} from '@shared/carnet'
import { t, tn } from '@shared/i18n'
import * as mine from './carnetStore'

const FILE = 'carnet-amis.json'
/** Taille d'un morceau (en caractères de JSON) : bien en dessous des 64 Ko d'un message chiffré, accents compris. */
const CHUNK_CHARS = 22_000
/** Pause entre deux morceaux (les relais n'aiment pas les rafales). */
const CHUNK_GAP_MS = 350
/** On ne redemande pas son carnet à un ami plus souvent que ça (un morceau perdu : on redemande plus tard). */
const ASK_AGAIN_MS = 30_000
/** On ne renvoie pas tout notre carnet au même ami plus souvent que ça. */
const SEND_AGAIN_MS = 15_000
/** Morceaux d'un envoi pas tous arrivés après ce temps : on les jette. */
const PARTS_TIMEOUT_MS = 60_000
/** Garde-fous sur ce qu'on garde d'un ami. */
const MAX_ENTRIES = 1500
const MAX_CHEERS = 3000
const MAX_REACTIONS = 3000
const MAX_RECOS = 200
const MAX_PARTS = 200

export interface StoredFriendCarnet {
  id: string
  name: string
  entries: CarnetEntry[]
  favorites: string[]
  cheers: Cheer[]
  /** Ses publications (clips : l'image et la légende, pas la vidéo). Absent : copie d'avant les clips. */
  posts?: CarnetPost[]
  /** Ses réactions rapides (sur nos avis et sur ceux de ses autres amis). Absent : copie d'avant les réactions. */
  reactions?: Reaction[]
  /** Les jeux qu'il NOUS conseille (seulement ceux-là : il ne nous envoie pas ceux des autres). */
  recos?: CarnetReco[]
  /** Ses « Merci ! » pour NOS conseils. */
  thanks?: RecoThanks[]
  /** Version de son carnet qu'on a (voir 1. plus haut). */
  version: number
  syncedAt: number
}

/** Ce que friends.ts nous prête (envoyer un message, prévenir le joueur, redessiner). */
export interface SharingDeps {
  send: (friendId: string, message: Record<string, unknown> & { t: string }) => void
  /** Notre identité (pour reconnaître les « J'aime » sur NOS avis). */
  myId: () => string
  /** Quelque chose a changé : l'interface redemande l'état. */
  changed: () => void
  /** Un petit message pour le joueur (« Luca a noté Hades ★★★★½ »). */
  notice: (text: string) => void
}

let deps: SharingDeps | null = null
let data: StoredFriendCarnet[] | null = null
const lastAsk = new Map<string, number>()
const lastSend = new Map<string, number>()
/** Morceaux en cours d'arrivée, par ami. */
const incoming = new Map<string, { sync: string; parts: number; version: number; got: Map<number, Record<string, unknown>>; at: number }>()

function load(): StoredFriendCarnet[] {
  if (!data) {
    const read = readJson<{ friends?: StoredFriendCarnet[] }>(FILE, {})
    data = Array.isArray(read.friends) ? read.friends.filter((f) => f && /^[0-9a-f]{64}$/.test(f.id ?? '')) : []
  }
  return data
}

function save(): void {
  writeJson(FILE, { friends: load() })
}

export function initCarnetSharing(dependencies: SharingDeps): void {
  deps = dependencies
}

export function listFriendCarnets(): StoredFriendCarnet[] {
  return load()
}

/** Ce qu'on met dans notre présence : la version de notre carnet, ou -1 si on ne le partage pas. */
export function myPresenceVersion(): number {
  return mine.isSharing() ? mine.getVersion() : -1
}

/** Un ami n'en est plus un : on oublie son carnet (et nos « J'aime » sur ses avis). */
export function forgetFriendCarnet(id: string): void {
  data = load().filter((f) => f.id !== id)
  incoming.delete(id)
  save()
  mine.forgetCheersFor(id)
}

/** La présence d'un ami est arrivée, avec la version de son carnet (`cv`). */
export function onFriendPresence(friendId: string, friendName: string, cv: unknown): void {
  if (!deps || typeof cv !== 'number' || !Number.isFinite(cv)) return // (ancienne version de Gamer Room : rien)
  const copy = load().find((f) => f.id === friendId)
  if (copy && copy.name !== friendName) {
    copy.name = friendName
    save()
  }
  // Il ne partage plus son carnet : on oublie notre copie
  if (cv < 0) {
    if (copy) {
      data = load().filter((f) => f.id !== friendId)
      save()
      deps.changed()
    }
    return
  }
  if (cv === 0 || (copy && copy.version >= cv)) return
  const now = Date.now()
  if (now - (lastAsk.get(friendId) ?? 0) < ASK_AGAIN_MS) return
  lastAsk.set(friendId, now)
  deps.send(friendId, { t: 'carnet-get' })
}

/** Un message du carnet d'un ami (friends.ts a vérifié que c'est un ami confirmé). Renvoie true s'il est pour nous. */
export function onCarnetMessage(friendId: string, friendName: string, message: Record<string, unknown>): boolean {
  switch (message.t) {
    case 'carnet-get':
      sendMyCarnet(friendId)
      return true
    case 'carnet-off':
      if (load().some((f) => f.id === friendId)) {
        data = load().filter((f) => f.id !== friendId)
        save()
        deps?.changed()
      }
      return true
    case 'carnet-data':
      receivePart(friendId, friendName, message)
      return true
  }
  return false
}

// ---------- Envoi de notre carnet ----------

/** Coupe notre carnet en morceaux qui tiennent dans un message. */
interface Chunk {
  entries: CarnetEntry[]
  cheers: Cheer[]
  posts: CarnetPost[]
  reactions: Reaction[]
  recos: CarnetReco[]
  thanks: RecoThanks[]
}
type ChunkItem = CarnetEntry | Cheer | CarnetPost | Reaction | CarnetReco | RecoThanks

const emptyChunk = (): Chunk => ({ entries: [], cheers: [], posts: [], reactions: [], recos: [], thanks: [] })

/** Notre carnet en morceaux, pour CET ami (nos conseils et nos merci : seulement ceux qui le concernent). */
function chunks(friendId: string): Chunk[] {
  const { entries, cheers, posts, reactions } = mine.publicCarnet()
  const { recos, thanks } = mine.privateFor(friendId)
  const list: Chunk[] = []
  let current = emptyChunk()
  let size = 0
  const push = (kind: keyof Chunk, item: ChunkItem): void => {
    const length = JSON.stringify(item).length + 1
    if (size + length > CHUNK_CHARS && Object.values(current).some((items) => items.length > 0)) {
      list.push(current)
      current = emptyChunk()
      size = 0
    }
    ;(current[kind] as ChunkItem[]).push(item)
    size += length
  }
  for (const entry of entries) push('entries', entry)
  for (const cheer of cheers) push('cheers', cheer)
  for (const reaction of reactions) push('reactions', reaction)
  for (const reco of recos) push('recos', reco)
  for (const item of thanks) push('thanks', item)
  // (une publication porte son image : elle pèse lourd, souvent un morceau à elle seule)
  for (const post of posts) push('posts', post)
  list.push(current)
  return list.slice(0, MAX_PARTS)
}

function sendMyCarnet(friendId: string): void {
  if (!deps) return
  if (!mine.isSharing()) {
    deps.send(friendId, { t: 'carnet-off' })
    return
  }
  const now = Date.now()
  if (now - (lastSend.get(friendId) ?? 0) < SEND_AGAIN_MS) return
  lastSend.set(friendId, now)
  const parts = chunks(friendId)
  const sync = randomUUID()
  const version = mine.getVersion()
  parts.forEach((part, index) => {
    setTimeout(() => {
      deps?.send(friendId, {
        t: 'carnet-data',
        sync,
        part: index,
        parts: parts.length,
        version,
        entries: part.entries,
        cheers: part.cheers,
        posts: part.posts,
        reactions: part.reactions,
        recos: part.recos,
        thanks: part.thanks,
        ...(index === 0 ? { favorites: mine.getFavorites() } : {})
      })
    }, index * CHUNK_GAP_MS)
  })
}

// ---------- Réception du carnet d'un ami ----------

function receivePart(friendId: string, friendName: string, message: Record<string, unknown>): void {
  const { sync, part, parts, version } = message
  if (typeof sync !== 'string' || sync.length > 64) return
  if (!Number.isInteger(part) || !Number.isInteger(parts) || typeof version !== 'number') return
  if ((parts as number) < 1 || (parts as number) > MAX_PARTS || (part as number) < 0 || (part as number) >= (parts as number)) return
  let pending = incoming.get(friendId)
  if (!pending || pending.sync !== sync || Date.now() - pending.at > PARTS_TIMEOUT_MS) {
    pending = { sync, parts: parts as number, version, got: new Map(), at: Date.now() }
    incoming.set(friendId, pending)
  }
  pending.got.set(part as number, message)
  if (pending.got.size < pending.parts) return
  incoming.delete(friendId)

  // Tous les morceaux sont là : on assemble et on vérifie tout
  const entries = new Map<string, CarnetEntry>()
  const cheers: Cheer[] = []
  const posts = new Map<string, CarnetPost>()
  const reactions = new Map<string, Reaction>()
  const recos = new Map<string, CarnetReco>()
  const thanks = new Map<string, RecoThanks>()
  let favorites: string[] = []
  const me = deps?.myId() ?? ''
  for (let index = 0; index < pending.parts; index++) {
    const piece = pending.got.get(index)!
    if (Array.isArray(piece.entries)) {
      for (const raw of piece.entries) {
        const entry = sanitizeEntry(raw)
        if (entry && entries.size < MAX_ENTRIES) entries.set(entry.key, entry)
      }
    }
    if (Array.isArray(piece.cheers)) {
      for (const raw of piece.cheers as Partial<Cheer>[]) {
        if (cheers.length >= MAX_CHEERS) break
        if (!raw || typeof raw.owner !== 'string' || !/^[0-9a-f]{64}$/.test(raw.owner)) continue
        if (typeof raw.key !== 'string' || raw.key.length > 200 || typeof raw.at !== 'number') continue
        cheers.push({ owner: raw.owner, key: carnetKey(raw.key) || raw.key, at: raw.at })
      }
    }
    if (Array.isArray(piece.posts)) {
      for (const raw of piece.posts) {
        const post = sanitizePost(raw)
        if (post && posts.size < MAX_SHARED_POSTS) posts.set(post.id, post)
      }
    }
    if (Array.isArray(piece.reactions)) {
      for (const raw of piece.reactions) {
        const reaction = sanitizeReaction(raw)
        // (une seule réaction par avis : la dernière reçue)
        if (reaction && reactions.size < MAX_REACTIONS) reactions.set(`${reaction.owner} ${reaction.key}`, reaction)
      }
    }
    // Ses conseils et ses merci : seulement ceux qui NOUS sont adressés (il ne devrait pas envoyer les autres)
    if (Array.isArray(piece.recos)) {
      for (const raw of piece.recos) {
        const reco = sanitizeReco(raw)
        if (reco && reco.to === me && recos.size < MAX_RECOS) recos.set(reco.id, reco)
      }
    }
    if (Array.isArray(piece.thanks)) {
      for (const raw of piece.thanks) {
        const item = sanitizeThanks(raw)
        if (item && item.from === me && thanks.size < MAX_RECOS) thanks.set(item.id, item)
      }
    }
    if (index === 0 && Array.isArray(piece.favorites)) {
      favorites = piece.favorites.filter((f): f is string => typeof f === 'string' && f.length <= 200).slice(0, MAX_FAVORITES)
    }
  }

  const list = load()
  const previous = list.find((f) => f.id === friendId)
  const copy: StoredFriendCarnet = {
    id: friendId,
    name: friendName,
    entries: [...entries.values()],
    favorites,
    cheers,
    posts: [...posts.values()].sort((a, b) => b.at - a.at),
    reactions: [...reactions.values()],
    recos: [...recos.values()].sort((a, b) => b.at - a.at),
    thanks: [...thanks.values()],
    version: pending.version,
    syncedAt: Date.now()
  }
  data = [...list.filter((f) => f.id !== friendId), copy]
  save()
  if (previous) announceNews(previous, copy)
  deps?.changed()
}

/** Au plus tant de petits messages pour un carnet reçu (les plus importants d'abord). */
const NOTICES_MAX = 3

/** Ce qui est nouveau chez un ami depuis notre dernière copie : de petits messages (pas la toute 1re fois). */
function announceNews(before: StoredFriendCarnet, after: StoredFriendCarnet): void {
  if (!deps) return
  const notices: string[] = []
  const me = deps.myId()
  const who = after.name
  /** Le jeu d'un de nos avis ou de nos clips, d'après la clé de son « J'aime » ou de sa réaction. */
  const ours = (key: string): { clip: boolean; game: string | undefined } => {
    const clip = mine.listPosts().find((post) => postCheerKey(post.id) === key)
    return { clip: !!clip, game: clip?.name ?? mine.getEntry(key)?.name }
  }

  // 1. Il nous conseille un jeu
  const knownRecos = new Set((before.recos ?? []).map((reco) => reco.id))
  const newRecos = (after.recos ?? []).filter((reco) => !knownRecos.has(reco.id))
  if (newRecos.length > 0) {
    notices.push(
      newRecos.length === 1
        ? t('{who} te conseille {game}.', { who, game: newRecos[0].name })
        : tn(newRecos.length, '{who} te conseille {n} jeu.', '{who} te conseille {n} jeux.', { who })
    )
  }

  // 2. Il a suivi un de nos conseils (commencé, ou mis dans sa pile, depuis notre dernière copie)
  for (const reco of mine.listRecos().filter((r) => r.to === after.id)) {
    const entry = after.entries.find((e) => e.key === reco.key)
    if (!entry || entry.updatedAt <= before.version || entry.updatedAt < reco.at) continue
    const was = before.entries.find((e) => e.key === reco.key)
    if (entry.status && entry.status !== 'wishlist' && (!was?.status || was.status === 'wishlist')) {
      notices.push(t('{who} a commencé {game}, sur ton conseil.', { who, game: entry.name }))
    } else if (entry.status === 'wishlist' && !was) {
      notices.push(t('{who} a mis {game} dans sa pile, sur ton conseil.', { who, game: entry.name }))
    }
  }

  // 3. Ses « J'aime » et ses réactions sur nos avis et nos clips
  const newCheers = after.cheers.filter((c) => c.owner === me && c.at > before.version)
  if (newCheers.length > 0) {
    const { clip, game } = ours(newCheers[0].key)
    notices.push(
      newCheers.length === 1 && game
        ? clip
          ? t('{who} aime ton clip sur {game}.', { who, game })
          : t('{who} aime ton avis sur {game}.', { who, game })
        : tn(newCheers.length, '{who} a aimé {n} chose de ton carnet.', '{who} a aimé {n} choses de ton carnet.', { who })
    )
  }
  const newReactions = (after.reactions ?? []).filter((r) => r.owner === me && r.at > before.version)
  if (newReactions.length > 0) {
    const { clip, game } = ours(newReactions[0].key)
    const reaction = reactionLabel(newReactions[0].r)
    notices.push(
      newReactions.length === 1 && game
        ? clip
          ? t('{who} a réagi « {reaction} » à ton clip sur {game}.', { who, reaction, game })
          : t('{who} a réagi « {reaction} » à ton avis sur {game}.', { who, reaction, game })
        : tn(newReactions.length, '{who} a réagi à {n} chose de ton carnet.', '{who} a réagi à {n} choses de ton carnet.', { who })
    )
  }

  // 4. Il nous dit merci pour un conseil
  const knownThanks = new Set((before.thanks ?? []).map((item) => item.id))
  const newThanks = (after.thanks ?? []).filter((item) => !knownThanks.has(item.id))
  if (newThanks.length > 0) {
    const reco = mine.listRecos().find((r) => r.id === newThanks[0].id)
    notices.push(
      reco
        ? t('{who} te dit merci pour ton conseil : {game}.', { who, game: reco.name })
        : t('{who} te dit merci pour tes conseils.', { who })
    )
  }

  // 5. Ses nouveaux clips, ses nouvelles notes
  const known = new Set((before.posts ?? []).map((post) => post.id))
  const newPosts = (after.posts ?? []).filter((post) => !known.has(post.id))
  if (newPosts.length > 0) {
    notices.push(
      newPosts.length === 1
        ? t('{who} a publié un clip de {game}.', { who, game: newPosts[0].name })
        : tn(newPosts.length, '{who} a publié {n} clip.', '{who} a publié {n} clips.', { who })
    )
  }
  const fresh = after.entries.filter((e) => e.updatedAt > before.version && (e.rating || e.review))
  if (fresh.length === 1) {
    const entry = fresh[0]
    notices.push(
      entry.rating
        ? t('{who} a noté {game} {stars}.', { who, game: entry.name, stars: starsText(entry.rating) })
        : t('{who} a donné son avis sur {game}.', { who, game: entry.name })
    )
  } else if (fresh.length > 1) {
    notices.push(tn(fresh.length, '{who} a {n} nouveauté dans son carnet.', '{who} a {n} nouveautés dans son carnet.', { who }))
  }

  for (const text of notices.slice(0, NOTICES_MAX)) deps.notice(text)
}
