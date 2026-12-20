// Petites choses communes aux écrans du carnet : ce qu'on peut ouvrir de l'extérieur, le jeu qu'on note, et quelques
// façons d'écrire les dates.
import type { Game } from '@shared/types'
import { carnetKey, type CarnetCard } from '@shared/carnet'
import { totalPlaytimeSeconds } from '@shared/playtime'

/**
 * Ce que le reste du hub peut demander d'ouvrir (tuiles des étages, bandeau) : « friends » = le Fil, « diary » = notre
 * profil sur son Journal, « activity » = ce que nos amis ont fait de nos avis et conseils.
 */
export type CarnetTab = 'friends' | 'profile' | 'diary' | 'pile' | 'activity'

/** Les 4 écrans du rail, à gauche (LB / RB passent de l'un à l'autre). Le FIL d'abord : c'est ce qui change. */
export type CarnetView = 'feed' | 'profile' | 'pile' | 'activity'
export const CARNET_VIEWS: CarnetView[] = ['feed', 'profile', 'pile', 'activity']

/** L'écran du rail pour une demande de l'extérieur. */
export function viewOfTab(tab: CarnetTab | undefined): CarnetView {
  if (tab === 'profile' || tab === 'diary') return 'profile'
  if (tab === 'pile' || tab === 'activity') return tab
  return 'feed'
}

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

/** Un jeu vu dans un carnet (le nôtre, celui d'un ami, un conseil). Notre temps de jeu vient de notre bibliothèque. */
export function refFromCard(card: Pick<CarnetCard, 'key' | 'name' | 'steamAppId' | 'cover' | 'gameId'>, games: Game[]): CarnetGameRef {
  const game = card.gameId ? games.find((g) => g.id === card.gameId) : undefined
  return game ? { ...refFromGame(game), key: card.key, name: game.name, cover: coverOf(game) ?? card.cover } : {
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

const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** Le moment, en très court, comme sur les réseaux sociaux : « 12 min », « 3 h », « hier », « 4 j », « 12 déc. ». */
export function when(at: number): string {
  const minutes = (Date.now() - at) / 60_000
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h`
  if (minutes < 48 * 60) return 'hier'
  if (minutes < 7 * 24 * 60) return `${Math.round(minutes / 1440)} j`
  const date = new Date(at)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}${sameYear ? '' : ` ${date.getFullYear()}`}`
}

/** « Tom », « Tom et Léa », « Tom, Léa et Max ». */
export function andList(parts: string[]): string {
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`
}

/** « 3,5 » : une moyenne en étoiles, à la française. */
export function oneDecimal(value: number): string {
  return value.toFixed(1).replace('.', ',')
}

/** « 0:30 » : la durée d'un clip. */
export function clipLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
}

/** « 1 jeu », « 3 jeux » (et les autres mots qui prennent un s). */
export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count.toLocaleString('fr-FR')} ${count > 1 ? many : word}`
}
