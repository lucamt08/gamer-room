// Petites choses communes aux écrans du carnet (CarnetPanel.tsx et ses onglets) : quel écran est ouvert, le jeu
// qu'on note, et quelques façons d'écrire les dates.
import type { Game } from '@shared/types'
import { carnetKey, type CarnetCard } from '@shared/carnet'
import { totalPlaytimeSeconds } from '@shared/playtime'

/** Les onglets du carnet (LB / RB à la manette). */
export type CarnetTab = 'profile' | 'diary' | 'friends' | 'pile'

/**
 * Le FIL vient en premier (« friends » : ce que font nos amis, nos clips, les « J'aime » reçus) : c'est ce qui change
 * d'une visite à l'autre, donc ce qu'on vient voir. Le reste (profil, journal, pile) est à nous et bouge moins.
 */
export const CARNET_TABS: { id: CarnetTab; label: string }[] = [
  { id: 'friends', label: 'Fil' },
  { id: 'profile', label: 'Mon profil' },
  { id: 'diary', label: 'Journal' },
  { id: 'pile', label: 'À jouer' }
]

/** Un jeu qu'on peut noter : de notre bibliothèque, ou vu dans le carnet d'un ami. */
export interface CarnetGameRef {
  key: string
  name: string
  steamAppId: number | null
  cover: string | null
  /** Son numéro dans NOTRE bibliothèque (null : on ne l'a pas). */
  gameId: string | null
  /** Notre temps de jeu, en minutes (null : inconnu, on ne l'a pas). */
  playtimeMinutes: number | null
}

/** Ce qui s'ouvre dans la fenêtre du carnet (App.tsx) : un onglet, ou directement la fiche d'un jeu. */
export interface CarnetOpen {
  tab?: CarnetTab
  game?: CarnetGameRef
}

export function coverOf(game: Game): string | null {
  return game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
}

/** Un jeu de notre bibliothèque, prêt à être noté. */
export function refFromGame(game: Game): CarnetGameRef {
  const seconds = totalPlaytimeSeconds(game)
  return {
    key: carnetKey(game.name),
    name: game.name,
    steamAppId: game.steamAppId ?? null,
    cover: coverOf(game),
    gameId: game.id,
    playtimeMinutes: seconds > 0 ? Math.round(seconds / 60) : null
  }
}

/** Un jeu vu dans un carnet (le nôtre ou celui d'un ami). Notre temps de jeu vient de notre bibliothèque. */
export function refFromCard(card: CarnetCard, games: Game[]): CarnetGameRef {
  const game = card.gameId ? games.find((g) => g.id === card.gameId) : undefined
  return game ? { ...refFromGame(game), name: game.name, cover: coverOf(game) ?? card.cover } : {
    key: card.key,
    name: card.name,
    steamAppId: card.steamAppId,
    cover: card.cover,
    gameId: null,
    playtimeMinutes: null
  }
}

/** « aujourd'hui », « hier », « il y a 3 jours », « le 12 mars ». */
export function relativeDay(at: number): string {
  const day = (time: number): number => Math.floor(new Date(time).setHours(0, 0, 0, 0) / 86_400_000)
  const days = day(Date.now()) - day(at)
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'hier'
  if (days < 7) return `il y a ${days} jours`
  const date = new Date(at)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return `le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) })}`
}

/** « 42 h », « 35 min ». */
export function hoursText(minutes: number | null): string {
  if (!minutes) return ''
  if (minutes < 60) return `${minutes} min`
  return `${Math.round(minutes / 60).toLocaleString('fr-FR')} h`
}

/** « à l'instant », « il y a 12 min », « il y a 3 h », puis comme relativeDay : pour le fil, où l'heure compte. */
export function relativeTime(at: number): string {
  const minutes = Math.floor((Date.now() - at) / 60_000)
  if (minutes < 2) return "à l'instant"
  if (minutes < 60) return `il y a ${minutes} min`
  if (minutes < 24 * 60) return `il y a ${Math.floor(minutes / 60)} h`
  return relativeDay(at)
}

/** « 0:30 » : la durée d'un clip. */
export function clipLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
}

/** « 1 jeu », « 3 jeux » (et les autres mots qui prennent un s). */
export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count.toLocaleString('fr-FR')} ${count > 1 ? many : word}`
}
