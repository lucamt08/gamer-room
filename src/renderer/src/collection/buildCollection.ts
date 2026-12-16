// Fabrique la liste des boîtes de la Collection : les jeux de Gamer Room (tous des jeux PC) + les jeux
// PlayStation lus sur le compte du joueur (main/psn/).
//
// Un même jeu sur plusieurs plateformes = UNE seule boîte (reconnu par son nom, shared/collection.ts) :
//  - son format est celui de la plateforme où il a été le PLUS joué ;
//  - la fiche détaille chaque plateforme (heures, sessions…), et les heures s'additionnent.
// Les doublons du PC (même jeu sur Steam et Epic) ne comptent qu'une fois, comme sur l'étagère du hub.

import type { AgeRating, CollectionPlatform, Game, PsnGame } from '@shared/types'
import { cleanPsnName, collectionKey } from '@shared/collection'
import { groupDuplicates, originLabel } from '@shared/duplicates'
import { coverUrl } from '../shelf3d/textures'

/** Une plateforme d'un jeu de la Collection. */
export interface CollectionEntry {
  platform: CollectionPlatform
  /** D'où il vient : « Steam », « Epic Games »… ou « PlayStation ». */
  origin: string
  minutes: number
  lastPlayed: string | null
  firstPlayed: string | null
  /** Nombre de sessions (PlayStation seulement). */
  playCount: number | null
  pcGame?: Game
  psn?: PsnGame
}

/** Une boîte de la Collection. */
export interface CollectionItem {
  key: string
  name: string
  /** Format de la boîte. */
  box: CollectionPlatform
  platforms: CollectionPlatform[]
  entries: CollectionEntry[]
  minutes: number
  lastPlayed: string | null
  coverUrl: string | null
  /** La jaquette est une icône carrée (dessinée au milieu d'un fond flou). */
  coverIsSquare: boolean
  /** Classification d'âge (PEGI…) lue sur Steam, imprimée sur la boîte ; absente tant qu'elle n'est pas connue. */
  rating?: AgeRating | null
}

/** Temps de jeu d'un jeu du PC, en minutes : celui de Steam s'il est connu, sinon celui compté par Gamer Room. */
function pcMinutes(game: Game): number {
  return game.steamPlaytimeMinutes ?? Math.round((game.playtimeSeconds ?? 0) / 60)
}

const ORDER: CollectionPlatform[] = ['pc', 'ps5', 'ps4']

export function buildCollection(games: Game[], psnGames: PsnGame[]): CollectionItem[] {
  const groups = new Map<string, CollectionEntry[]>()
  const add = (name: string, entry: CollectionEntry): void => {
    const key = collectionKey(name) || name
    const group = groups.get(key)
    if (group) group.push(entry)
    else groups.set(key, [entry])
  }

  for (const game of groupDuplicates(games).visible) {
    add(game.name, {
      platform: 'pc',
      origin: originLabel(game),
      minutes: pcMinutes(game),
      lastPlayed: game.lastPlayedAt,
      firstPlayed: null,
      playCount: null,
      pcGame: game
    })
  }
  for (const psn of psnGames) {
    add(psn.name, {
      platform: psn.platform,
      origin: 'PlayStation',
      minutes: psn.playMinutes,
      lastPlayed: psn.lastPlayed,
      firstPlayed: psn.firstPlayed,
      playCount: psn.playCount,
      psn
    })
  }

  const items: CollectionItem[] = []
  for (const [key, entries] of groups) {
    // La plateforme la plus jouée d'abord (à égalité : PC, puis PS5, puis PS4)
    entries.sort((a, b) => b.minutes - a.minutes || ORDER.indexOf(a.platform) - ORDER.indexOf(b.platform))
    const main = entries[0]
    const withCover = [main, ...entries].find((e) => (e.pcGame ? coverUrl(e.pcGame) : e.psn?.coverFile))
    const pcGame = entries.find((e) => e.pcGame)?.pcGame
    const lastPlayed = entries.map((e) => e.lastPlayed).filter((d): d is string => !!d).sort().pop() ?? null
    items.push({
      key,
      name: pcGame?.name ?? cleanPsnName(main.psn?.name ?? key),
      box: main.platform,
      platforms: ORDER.filter((p) => entries.some((e) => e.platform === p)),
      entries,
      minutes: entries.reduce((sum, e) => sum + e.minutes, 0),
      lastPlayed,
      coverUrl: withCover?.pcGame
        ? coverUrl(withCover.pcGame)
        : withCover?.psn?.coverFile
          ? `cover://img/${encodeURIComponent(withCover.psn.coverFile)}`
          : null,
      coverIsSquare: !withCover?.pcGame && !!withCover?.psn?.coverIsSquare
    })
  }
  return items.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
}

/** « 12 h 30 », « 45 min », « — » */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '—'
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}
