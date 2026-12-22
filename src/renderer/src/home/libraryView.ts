// Les choix de la page « Tous les jeux » (LibraryPage.tsx) : recherche par nom, tri et filtre, et la liste des
// jeux qui en sort. Les trois boutons de la page changent de choix à chaque appui (pratique à la manette : pas de
// liste déroulante à ouvrir).

import type { Game } from '@shared/types'
import { compareNames, t } from '@shared/i18n'
import { totalPlaytimeSeconds } from '@shared/playtime'

export type SortMode = 'az' | 'recent' | 'playtime' | 'added'
export type FilterMode = 'all' | 'installed' | 'missing' | 'never'

export interface LibraryChoices {
  query: string
  /** Les jeux installés d'abord (puis ceux à installer), dans le tri choisi. */
  installedFirst: boolean
  sort: SortMode
  filter: FilterMode
}

export const DEFAULT_CHOICES: LibraryChoices = { query: '', installedFirst: true, sort: 'az', filter: 'all' }

export const SORT_LABELS: Record<SortMode, string> = {
  az: 'A – Z',
  get recent() { return t('Joués récemment') },
  get playtime() { return t('Les plus joués') },
  get added() { return t('Ajoutés récemment') }
}
export const FILTER_LABELS: Record<FilterMode, string> = {
  get all() { return t('Tous les jeux') },
  get installed() { return t('Installés') },
  get missing() { return t('Pas installés') },
  get never() { return t('Jamais lancés') }
}
export const SORT_ORDER: SortMode[] = ['az', 'recent', 'playtime', 'added']
export const FILTER_ORDER: FilterMode[] = ['all', 'installed', 'missing', 'never']

/** Le choix suivant d'une liste (on fait le tour). */
export function nextOf<T>(list: T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length]
}

/** Un nom sans accents ni majuscules, pour chercher « pokemon » et trouver « Pokémon ». */
const simplify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const time = (iso: string | null | undefined): number => (iso ? new Date(iso).getTime() || 0 : 0)

/** Les jeux d'une bibliothèque, cherchés, filtrés et triés selon les choix de la page. */
export function applyChoices(games: Game[], choices: LibraryChoices): Game[] {
  const words = simplify(choices.query.trim()).split(/\s+/).filter(Boolean)
  const list = games.filter((game) => {
    if (words.length && !words.every((word) => simplify(game.name).includes(word))) return false
    switch (choices.filter) {
      case 'installed':
        return game.installed !== false
      case 'missing':
        return game.installed === false
      case 'never':
        return !game.lastPlayedAt
      default:
        return true
    }
  })

  const byName = (a: Game, b: Game): number => compareNames(a.name, b.name)
  const compare: Record<SortMode, (a: Game, b: Game) => number> = {
    az: byName,
    recent: (a, b) => time(b.lastPlayedAt) - time(a.lastPlayedAt) || byName(a, b),
    playtime: (a, b) => totalPlaytimeSeconds(b) - totalPlaytimeSeconds(a) || byName(a, b),
    added: (a, b) => time(b.addedAt) - time(a.addedAt) || byName(a, b)
  }
  return list.sort((a, b) => {
    if (choices.installedFirst) {
      const installed = Number(b.installed !== false) - Number(a.installed !== false)
      if (installed) return installed
    }
    return compare[choices.sort](a, b)
  })
}
