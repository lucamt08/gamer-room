// LIRE le carnet public des autres (publicCarnet.ts publie le nôtre) : ce que les relais Nostr gardent, signé par
// son auteur. N'importe qui peut écrire sur Nostr : TOUT ce qui arrive est vérifié (signature par le pool,
// sanitizeEntry, sanitizePublicProfile…) et borné, et les personnes masquées sont ignorées.
//
// On garde ici une copie de ce qu'on a lu (carnet-public-cache.json, pour l'afficher sans Internet) :
//  - les AUTEURS : leur profil (pseudo, jeux de chevet) et leurs fiches ;
//  - les J'AIME et RÉACTIONS publics (qui, sur l'avis de qui, quoi).
// Une personne sans profil public (ou qui l'a effacé) n'est jamais montrée : son carnet n'est plus public.
//
// Ce qu'on demande aux relais, et quand :
//  - nos amis : leurs fiches et leur profil, toutes les 10 min (seulement ce qui a changé : `since`) ; ainsi leur
//    carnet arrive même s'ils ne sont jamais en ligne en même temps que nous ;
//  - les réactions sur NOS avis et sur ceux de nos amis (même rythme) ;
//  - à la demande : « Tout le monde » (les derniers avis publiés), la fiche d'un jeu, le profil de quelqu'un.

import type { Event } from 'nostr-tools/pure'
import {
  MAX_FAVORITES,
  PUBLIC_KINDS,
  PUBLIC_PROFILE_D,
  carnetKey,
  parsePublicReactD,
  sanitizeEntry,
  sanitizePublicProfile,
  sanitizePublicReact,
  type CarnetEntry,
  type PublicFavorite,
  type ReactionId
} from '@shared/carnet'
import { readJson, writeJson } from '../jsonStore'
import { queryEvents } from '../social/nostrLink'

const FILE = 'carnet-public-cache.json'
/** Garde-fous sur ce qu'on garde. */
const MAX_AUTHORS = 300
const MAX_ENTRIES_PER_AUTHOR = 1500
const MAX_REACTS = 5000
/** Un message daté de plus loin que ça dans le futur est ignoré (horloge trafiquée). */
const FUTURE_S = 15 * 60
/** « Tout le monde » : au plus tant d'avis demandés, et au plus tant par personne (pas une seule personne partout). */
const DISCOVER_LIMIT = 250
const DISCOVER_PER_AUTHOR = 3
/**
 * « Seulement le neuf » (`since`) recule de cette marge : une rafale de fiches est datée dans le passé proche
 * (publicCarnet.ts : une seconde par fiche). Et toutes les 6 h, on redemande tout (on ne rate jamais rien longtemps).
 */
const SINCE_MARGIN_S = 30 * 60
const FULL_EVERY_MS = 6 * 3600 * 1000
/** Le profil d'une personne est redemandé au plus toutes les 15 min. */
const PROFILE_EVERY_MS = 15 * 60_000

/** Une fiche publique d'un auteur (ou sa pierre tombale : `entry` null). */
interface PubEntry {
  entry: CarnetEntry | null
  createdAt: number
}

export interface Author {
  id: string
  name: string
  favorites: PublicFavorite[]
  /** Date (secondes) de son profil ; 0 : pas encore vu. */
  profileAt: number
  /** Il a effacé son profil : son carnet n'est plus public. */
  gone: boolean
  entries: Record<string, PubEntry>
  /** Dernière fois qu'on lui a TOUT demandé, et dernière date vue (pour ne demander ensuite que le neuf). */
  fetchedAt: number
  sinceS: number
  /** Dernière fois qu'on l'a regardé (on oublie d'abord ceux qu'on ne regarde plus). */
  usedAt: number
}

/** Un J'aime / une réaction publique : `from` sur l'avis de `owner` (jeu ou clip `key`). */
export interface PubReact {
  from: string
  owner: string
  key: string
  r: ReactionId | null
  cheer: boolean
  /** Millisecondes. */
  at: number
}

interface Stored {
  authors: Record<string, Author>
  reacts: Record<string, PubReact>
}

let data: Stored | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

function load(): Stored {
  if (!data) {
    const read = readJson<Partial<Stored>>(FILE, {})
    data = {
      authors: read.authors && typeof read.authors === 'object' ? read.authors : {},
      reacts: read.reacts && typeof read.reacts === 'object' ? read.reacts : {}
    }
  }
  return data
}

/** Enregistre un peu plus tard (plusieurs lectures d'affilée = une seule écriture). */
function saveSoon(): void {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    trim()
    writeJson(FILE, load())
  }, 2000)
}

/** Oublie les auteurs qu'on n'a pas regardés depuis longtemps, et les réactions les plus vieilles. */
function trim(): void {
  const store = load()
  const authors = Object.values(store.authors)
  if (authors.length > MAX_AUTHORS) {
    for (const author of authors.sort((a, b) => a.usedAt - b.usedAt).slice(0, authors.length - MAX_AUTHORS)) delete store.authors[author.id]
  }
  const reacts = Object.entries(store.reacts)
  if (reacts.length > MAX_REACTS) {
    for (const [id] of reacts.sort((a, b) => a[1].at - b[1].at).slice(0, reacts.length - MAX_REACTS)) delete store.reacts[id]
  }
}

function authorOf(id: string): Author {
  const store = load()
  let author = store.authors[id]
  if (!author) {
    author = { id, name: '', favorites: [], profileAt: 0, gone: false, entries: {}, fetchedAt: 0, sinceS: 0, usedAt: Date.now() }
    store.authors[id] = author
  }
  return author
}

const dTag = (event: Event): string | null => {
  const value = event.tags.find((tag) => tag[0] === 'd')?.[1]
  return typeof value === 'string' && value.length <= 300 ? value : null
}

function parseJson(text: string): unknown {
  if (text.length > 20_000) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const isGone = (value: unknown): boolean => !!value && typeof value === 'object' && (value as { gone?: unknown }).gone === true

/**
 * Range des messages reçus (fiches, profils, réactions), le plus récent gagnant. `muted` : personnes ignorées.
 * Renvoie true si quelque chose a changé.
 */
export function ingest(events: Event[], muted: Set<string>): boolean {
  const store = load()
  const nowS = Date.now() / 1000
  let changed = false
  for (const event of events) {
    if (muted.has(event.pubkey) || event.created_at > nowS + FUTURE_S) continue
    const d = dTag(event)
    if (d === null) continue
    const value = parseJson(event.content)

    if (event.kind === PUBLIC_KINDS.profile && d === PUBLIC_PROFILE_D) {
      const author = authorOf(event.pubkey)
      if (event.created_at <= author.profileAt) continue
      if (isGone(value)) {
        Object.assign(author, { profileAt: event.created_at, gone: true, name: '', favorites: [], entries: {} })
      } else {
        const profile = sanitizePublicProfile(value)
        if (!profile) continue
        Object.assign(author, { profileAt: event.created_at, gone: false, name: profile.name, favorites: profile.favorites })
      }
      changed = true
    } else if (event.kind === PUBLIC_KINDS.entry) {
      const author = authorOf(event.pubkey)
      const known = author.entries[d]
      if (known && known.createdAt >= event.created_at) continue
      let entry: CarnetEntry | null = null
      if (!isGone(value)) {
        entry = sanitizeEntry(value)
        // (la fiche doit bien être celle du jeu annoncé par son repère)
        if (!entry || entry.key !== d) continue
        // (dates impossibles ramenées à la date du message)
        const sentAt = event.created_at * 1000
        if (entry.updatedAt > sentAt + FUTURE_S * 1000) entry = { ...entry, updatedAt: sentAt, createdAt: Math.min(entry.createdAt, sentAt) }
      }
      if (!known && Object.keys(author.entries).length >= MAX_ENTRIES_PER_AUTHOR) continue
      author.entries[d] = { entry, createdAt: event.created_at }
      changed = true
    } else if (event.kind === PUBLIC_KINDS.react) {
      const target = parsePublicReactD(d)
      if (!target) continue
      // (le destinataire annoncé doit être l'auteur de l'avis)
      if (!event.tags.some((tag) => tag[0] === 'p' && tag[1] === target.owner)) continue
      const react = isGone(value) ? { r: null, cheer: false } : sanitizePublicReact(value)
      if (!react) continue
      const id = `${event.pubkey} ${d}`
      const at = event.created_at * 1000
      const known = store.reacts[id]
      if (known && known.at >= at) continue
      store.reacts[id] = { from: event.pubkey, owner: target.owner, key: target.key, r: react.r, cheer: react.cheer, at }
      changed = true
    }
  }
  if (changed) saveSoon()
  return changed
}

// ---------- Ce que le reste du carnet peut demander ----------

/** Cette personne a-t-elle un carnet public (un profil vu, pas effacé) ? */
export function isPublicPerson(id: string): boolean {
  const author = load().authors[id]
  return !!author && author.profileAt > 0 && !author.gone && !!author.name
}

/** Le carnet public d'une personne tel qu'on l'a (null : pas de carnet public connu). */
export function publicAuthor(id: string): Author | null {
  const author = load().authors[id]
  if (!author || !isPublicPerson(id)) return null
  author.usedAt = Date.now()
  return author
}

/** Ses fiches (sans les pierres tombales). */
export function authorEntries(author: Author): CarnetEntry[] {
  return Object.values(author.entries)
    .map((item) => item.entry)
    .filter((entry): entry is CarnetEntry => !!entry)
}

/** Toutes les réactions publiques connues (pour les mêler à celles des amis : carnet.ts). */
export function listPublicReacts(): PubReact[] {
  return Object.values(load().reacts)
}

// ---------- Questions aux relais ----------

/** Demande des messages, et les range. Renvoie false si aucun relais n'a répondu. */
async function ask(filter: Parameters<typeof queryEvents>[0], muted: Set<string>, wait = 5000): Promise<{ ok: boolean; events: Event[] }> {
  const events = await queryEvents(filter, wait)
  if (!events) return { ok: false, events: [] }
  ingest(events, muted)
  return { ok: true, events: events.filter((e) => !muted.has(e.pubkey)) }
}

/** Quand on a demandé le profil de chacun pour la dernière fois (pas enregistré). */
const profileAsked = new Map<string, number>()

/** Les profils de ces personnes (pas ceux demandés il y a moins de 15 min). */
async function askProfiles(ids: string[], muted: Set<string>): Promise<void> {
  const now = Date.now()
  const missing = [...new Set(ids)].filter((id) => !muted.has(id) && now - (profileAsked.get(id) ?? 0) > PROFILE_EVERY_MS)
  for (const id of missing) profileAsked.set(id, now)
  if (profileAsked.size > 2000) profileAsked.clear()
  for (let i = 0; i < missing.length; i += 100) {
    await ask({ kinds: [PUBLIC_KINDS.profile], authors: missing.slice(i, i + 100), '#d': [PUBLIC_PROFILE_D] }, muted)
  }
}

/** Les réactions publiques sur ces avis (repères publicReactD). */
async function askReactsOn(ds: string[], muted: Set<string>): Promise<void> {
  for (let i = 0; i < ds.length; i += 100) await ask({ kinds: [PUBLIC_KINDS.react], '#d': ds.slice(i, i + 100), limit: 1000 }, muted)
}

/** Tout le carnet public d'une personne (page après page), ou seulement ce qui a changé depuis la dernière fois. */
export async function fetchAuthor(id: string, muted: Set<string>): Promise<boolean> {
  return fetchAuthors([id], muted)
}

/** Même chose pour plusieurs personnes à la fois (nos amis). */
export async function fetchAuthors(ids: string[], muted: Set<string>): Promise<boolean> {
  const list = [...new Set(ids)].filter((id) => !muted.has(id))
  if (list.length === 0) return true
  const store = load()
  // (le neuf depuis la plus ancienne des dernières lectures, avec une marge ; tout, si l'un d'eux n'a pas été lu en
  // entier depuis 6 h)
  const full = list.some((id) => Date.now() - (store.authors[id]?.fetchedAt ?? 0) > FULL_EVERY_MS)
  const since = full ? 0 : Math.min(...list.map((id) => store.authors[id]?.sinceS ?? 0))
  const filter = { authors: list, kinds: [PUBLIC_KINDS.entry, PUBLIC_KINDS.profile], ...(since > 0 ? { since: since - SINCE_MARGIN_S } : {}) }
  let until: number | undefined
  let newest = since
  let ok = false
  const seen = new Set<string>()
  for (let page = 0; page < 12; page++) {
    const answer = await ask({ ...filter, limit: 500, ...(until ? { until } : {}) }, muted)
    if (!answer.ok) break
    ok = true
    const before = seen.size
    for (const event of answer.events) {
      seen.add(event.id)
      newest = Math.max(newest, event.created_at)
    }
    if (answer.events.length < 500 || seen.size === before) break
    until = Math.min(...answer.events.map((e) => e.created_at))
  }
  if (ok) {
    for (const id of list) {
      const author = authorOf(id)
      if (full) author.fetchedAt = Date.now()
      author.sinceS = Math.max(author.sinceS, newest)
      author.usedAt = Date.now()
    }
    saveSoon()
  }
  return ok
}

/**
 * Les réactions publiques sur les avis de ces personnes (nous, nos amis) depuis la dernière fois. `first` : c'est la
 * 1re lecture depuis le démarrage (tout semble neuf : pas de petits messages pour ça).
 */
let reactsSinceS = 0
let reactsRead = false
export async function fetchReactsTo(owners: string[], muted: Set<string>): Promise<{ ok: boolean; first: boolean; fresh: PubReact[] }> {
  const first = !reactsRead
  if (owners.length === 0) return { ok: true, first, fresh: [] }
  const before = new Map(Object.entries(load().reacts).map(([id, item]) => [id, item.at]))
  const answer = await ask(
    { kinds: [PUBLIC_KINDS.react], '#p': owners.slice(0, 200), limit: 1000, ...(reactsSinceS ? { since: reactsSinceS - SINCE_MARGIN_S } : {}) },
    muted
  )
  if (!answer.ok) return { ok: false, first, fresh: [] }
  reactsRead = true
  for (const event of answer.events) reactsSinceS = Math.max(reactsSinceS, event.created_at)
  await askProfiles(answer.events.map((e) => e.pubkey), muted)
  const fresh = Object.entries(load().reacts)
    .filter(([id, item]) => (before.get(id) ?? -1) < item.at)
    .map(([, item]) => item)
  return { ok: true, first, fresh }
}

/** Une fiche publique trouvée : qui, et quoi. */
export interface FoundEntry {
  owner: string
  entry: CarnetEntry
}

/** Les fiches publiques de ce jeu, de tout le monde (les personnes sans profil public sont écartées). */
export async function fetchGame(key: string, muted: Set<string>): Promise<{ ok: boolean; found: FoundEntry[] }> {
  const gameKey = carnetKey(key) || key
  const answer = await ask({ kinds: [PUBLIC_KINDS.entry], '#d': [gameKey], limit: 500 }, muted)
  const owners = new Set(answer.events.map((e) => e.pubkey))
  await askProfiles([...owners], muted)
  const store = load()
  const found: FoundEntry[] = []
  for (const author of Object.values(store.authors)) {
    if (muted.has(author.id) || !isPublicPerson(author.id)) continue
    const entry = author.entries[gameKey]?.entry
    if (entry) found.push({ owner: author.id, entry })
  }
  await askReactsOn(
    found.filter((f) => f.entry.review).map((f) => `${f.owner} ${f.entry.key}`),
    muted
  )
  return { ok: answer.ok, found }
}

/** « Tout le monde » : les derniers avis (et notes) publiés, d'au plus 3 par personne. */
export async function fetchDiscover(exclude: Set<string>, muted: Set<string>): Promise<{ ok: boolean; found: FoundEntry[] }> {
  const answer = await ask({ kinds: [PUBLIC_KINDS.entry], limit: DISCOVER_LIMIT }, muted, 6000)
  const latest = answer.events.filter((e) => !exclude.has(e.pubkey)).sort((a, b) => b.created_at - a.created_at)
  await askProfiles(latest.map((e) => e.pubkey), muted)
  const perAuthor = new Map<string, number>()
  const found: FoundEntry[] = []
  for (const event of latest) {
    const d = dTag(event)
    if (!d || !isPublicPerson(event.pubkey)) continue
    const entry = load().authors[event.pubkey]?.entries[d]?.entry
    // (une note ou un avis : pas une simple envie « À jouer »)
    if (!entry || (!entry.rating && !entry.review)) continue
    const count = perAuthor.get(event.pubkey) ?? 0
    if (count >= DISCOVER_PER_AUTHOR) continue
    perAuthor.set(event.pubkey, count + 1)
    found.push({ owner: event.pubkey, entry })
  }
  await askReactsOn(
    found.filter((f) => f.entry.review).map((f) => `${f.owner} ${f.entry.key}`),
    muted
  )
  return { ok: answer.ok, found }
}

/** Les réactions publiques sur les avis de cette personne (son profil vient de s'ouvrir). */
export async function fetchReactsOnAuthor(author: Author, muted: Set<string>): Promise<void> {
  await askReactsOn(
    authorEntries(author)
      .filter((entry) => entry.review)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 200)
      .map((entry) => `${author.id} ${entry.key}`),
    muted
  )
}

/** Oublie tout ce qu'on sait d'une personne (on vient de la masquer). */
export function forgetPerson(id: string): void {
  const store = load()
  delete store.authors[id]
  for (const [rid, item] of Object.entries(store.reacts)) if (item.from === id) delete store.reacts[rid]
  saveSoon()
}

/** Les jeux de chevet d'un auteur, dans l'ordre (au plus 4). */
export function authorFavorites(author: Author): PublicFavorite[] {
  return author.favorites.slice(0, MAX_FAVORITES)
}
