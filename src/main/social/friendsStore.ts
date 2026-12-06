// La liste d'amis, rangée dans userData/friends.json (sur ce PC seulement).
// On n'y garde que ce qui doit survivre à une fermeture : qui sont nos amis (identité + pseudo + confirmé ou non)
// et les demandes reçues pas encore répondues. « En ligne » et « joue à » ne sont jamais enregistrés.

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
}

let data: StoredFriends | null = null

function load(): StoredFriends {
  if (!data) {
    const read = readJson<Partial<StoredFriends>>(FILE, {})
    data = {
      friends: Array.isArray(read.friends) ? read.friends.filter((f) => /^[0-9a-f]{64}$/.test(f?.id ?? '')) : [],
      requests: Array.isArray(read.requests) ? read.requests.filter((r) => /^[0-9a-f]{64}$/.test(r?.id ?? '')) : []
    }
  }
  return data
}

function save(): void {
  writeJson(FILE, load())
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
