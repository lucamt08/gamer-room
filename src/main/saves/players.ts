// Les JOUEURS de ce PC (« Qui joue ? », comme sur une console) : chacun a ses propres parties de chaque jeu.
// Rangés dans userData\sauvegardes-joueurs.json : { players: [{ id, name }], current }.
//
// L'identifiant d'un joueur (« compte-1 », « compte-2 »…) est le nom du dossier de ses points
// (Documents\Gamer Room\Sauvegardes\<jeu>\<identifiant>) : il ne change jamais, même quand on renomme le joueur.
// Le premier joueur (compte-1) est celui des parties qui étaient déjà sur le PC. On ne retire pas un joueur (ses
// points restent sur le disque) : on peut seulement en ajouter et les renommer.

import { userInfo } from 'node:os'
import { FIRST_PLAYER, MAX_PLAYERS, type SavePlayer, type SavePlayers } from '@shared/saves'
import { readJson, writeJson } from '../jsonStore'

const FILE = 'sauvegardes-joueurs.json'
const NAME_MAX = 24

const listeners = new Set<() => void>()

/** Le nom du premier joueur : celui de la session Windows (« isaac » → « Isaac »), sinon « Joueur 1 ». */
function firstName(): string {
  try {
    const name = userInfo().username.trim()
    if (name) return (name[0].toUpperCase() + name.slice(1)).slice(0, NAME_MAX)
  } catch {
    // (pas de nom de session)
  }
  return 'Joueur 1'
}

/** Un nom propre : sans espaces autour, pas trop long, jamais vide. */
function cleanName(name: string, fallback: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)
  return clean || fallback
}

export function getPlayers(): SavePlayers {
  const stored = readJson<Partial<SavePlayers>>(FILE, {})
  const players = (Array.isArray(stored.players) ? stored.players : []).filter(
    (p): p is SavePlayer => !!p && typeof p.id === 'string' && /^compte-\d+$/.test(p.id) && typeof p.name === 'string'
  )
  if (!players.some((p) => p.id === FIRST_PLAYER)) players.unshift({ id: FIRST_PLAYER, name: firstName() })
  const current = players.some((p) => p.id === stored.current) ? (stored.current as string) : FIRST_PLAYER
  return { players, current }
}

function save(state: SavePlayers): SavePlayers {
  writeJson(FILE, state)
  listeners.forEach((listener) => listener())
  return state
}

/** Le joueur choisi en ce moment (son identifiant). */
export function currentPlayer(): string {
  return getPlayers().current
}

export function playerName(id: string): string {
  return getPlayers().players.find((p) => p.id === id)?.name ?? 'un autre joueur'
}

/** Prévenir quand la liste des joueurs ou le joueur choisi change. */
export function onPlayersChanged(listener: () => void): void {
  listeners.add(listener)
}

export function setCurrentPlayer(id: string): SavePlayers {
  const state = getPlayers()
  if (!state.players.some((p) => p.id === id) || state.current === id) return state
  return save({ ...state, current: id })
}

/** Ajoute un joueur (et le choisit). */
export function addPlayer(name: string): SavePlayers {
  const state = getPlayers()
  if (state.players.length >= MAX_PLAYERS) return state
  const used = new Set(state.players.map((p) => Number(p.id.slice('compte-'.length))))
  let n = 1
  while (used.has(n)) n++
  const id = `compte-${n}`
  return save({ players: [...state.players, { id, name: cleanName(name, `Joueur ${n}`) }], current: id })
}

export function renamePlayer(id: string, name: string): SavePlayers {
  const state = getPlayers()
  const players = state.players.map((p) => (p.id === id ? { ...p, name: cleanName(name, p.name) } : p))
  return save({ ...state, players })
}
