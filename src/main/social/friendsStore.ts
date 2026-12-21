// La liste d'amis, rangée dans userData/friends.json (sur ce PC seulement).
// On n'y garde que ce qui doit survivre à une fermeture : qui sont nos amis (identité + pseudo + confirmé ou non)
// et les demandes reçues pas encore répondues. « En ligne » et « joue à » ne sont jamais enregistrés.
// On y garde aussi le volume choisi pour chaque personne en partie vocale (un ami qui parle trop fort le reste
// d'une partie à l'autre).

import { readJson, writeJson } from '../jsonStore'

const FILE = 'friends.json'

export interface StoredFriend {
  id: string
  name: string
  status: 'pending' | 'ok'
}

interface StoredFriends {
  friends: StoredFriend[]
  requests: { id: string; name: string }[]
  /** Volume de chaque personne en partie vocale (identité → 0 à 100). Absent : 100. */
  volumes: Record<string, number>
}

let data: StoredFriends | null = null

function load(): StoredFriends {
  if (!data) {
    const read = readJson<Partial<StoredFriends>>(FILE, {})
    data = {
      friends: Array.isArray(read.friends) ? read.friends.filter((f) => /^[0-9a-f]{64}$/.test(f?.id ?? '')) : [],
      requests: Array.isArray(read.requests) ? read.requests.filter((r) => /^[0-9a-f]{64}$/.test(r?.id ?? '')) : [],
      volumes: read.volumes && typeof read.volumes === 'object' ? read.volumes : {}
    }
  }
  return data
}

/** Prévenus quand la liste change (le compte Gamer Room la recopie dans son coffre : main/account/). */
const listeners = new Set<() => void>()
export function onFriendsChange(listener: () => void): void {
  listeners.add(listener)
}

function save(): void {
  writeJson(FILE, load())
  for (const listener of listeners) listener()
}

/**
 * Remplace la liste d'amis par celle du coffre du compte (connexion, ou changement fait sur un autre PC). Les
 * demandes reçues et les volumes restent ceux de ce PC. `backup` : une copie de l'ancienne liste est gardée
 * (friends.avant-compte.json), quand l'identité de ce PC est remplacée.
 */
export function replaceFriends(friends: StoredFriend[], backup = false): void {
  const store = load()
  if (backup) writeJson('friends.avant-compte.json', store)
  store.friends = friends.map((f) => ({ ...f }))
  store.requests = store.requests.filter((r) => !friends.some((f) => f.id === r.id))
  save()
}

export function listFriends(): StoredFriend[] {
  return load().friends
}

export function getFriend(id: string): StoredFriend | undefined {
  return load().friends.find((f) => f.id === id)
}

/** Ajoute (ou met à jour) un ami. */
export function putFriend(friend: StoredFriend): void {
  const store = load()
  const index = store.friends.findIndex((f) => f.id === friend.id)
  if (index >= 0) store.friends[index] = friend
  else store.friends.push(friend)
  // Plus besoin de sa demande : il est dans la liste
  store.requests = store.requests.filter((r) => r.id !== friend.id)
  save()
}

export function removeFriend(id: string): void {
  const store = load()
  store.friends = store.friends.filter((f) => f.id !== id)
  store.requests = store.requests.filter((r) => r.id !== id)
  save()
}

export function listRequests(): { id: string; name: string }[] {
  return load().requests
}

/** Retient une demande d'ami reçue (une seule par personne, la plus récente). Renvoie true si elle est nouvelle. */
export function putRequest(id: string, name: string): boolean {
  const store = load()
  const existing = store.requests.find((r) => r.id === id)
  if (existing) {
    if (existing.name !== name) {
      existing.name = name
      save()
    }
    return false
  }
  // Garde-fou : au plus 20 demandes en attente (les plus anciennes partent)
  store.requests = [...store.requests, { id, name }].slice(-20)
  save()
  return true
}

export function dropRequest(id: string): void {
  const store = load()
  store.requests = store.requests.filter((r) => r.id !== id)
  save()
}

/** Volume d'une personne en partie vocale, chez nous (0 à 100 ; 100 si on n'y a jamais touché). */
export function getVolume(id: string): number {
  const level = load().volumes[id]
  return typeof level === 'number' && Number.isFinite(level) ? Math.min(100, Math.max(0, Math.round(level))) : 100
}

export function setVolume(id: string, level: number): void {
  const store = load()
  const clamped = Math.min(100, Math.max(0, Math.round(level)))
  if (clamped === 100) delete store.volumes[id]
  else store.volumes[id] = clamped
  // Garde-fou : au plus 200 réglages gardés (les plus anciens partent)
  const ids = Object.keys(store.volumes)
  for (const old of ids.slice(0, Math.max(0, ids.length - 200))) delete store.volumes[old]
  save()
}
