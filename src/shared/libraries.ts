// Les BIBLIOTHÈQUES : des étagères qui ne montrent qu'une partie des jeux (« Joués récemment », « Steam »…).
// On passe de l'une à l'autre avec LB / RB à la manette, Tab / Maj+Tab au clavier, ou en cliquant sur leur nom.
// Le joueur choisit lesquelles afficher (et leur ordre) dans Paramètres → Bibliothèques (`Settings.libraries`).
//
// Toutes se remplissent toutes seules, à partir de ce que Gamer Room sait déjà sur chaque jeu.
// Deux sortes de bibliothèques :
//  - par EXEMPLAIRE (origine, installé, taille) : on garde les exemplaires qui correspondent, PUIS on regroupe
//    les doublons. Ex. Rocket League sur Steam et Epic : la bibliothèque « Epic Games » montre l'exemplaire Epic ;
//  - par JEU (dernière partie, temps de jeu, date d'ajout) : on regroupe d'abord les doublons (une boîte par jeu,
//    voir duplicates.ts), puis on regarde tous les exemplaires ensemble (joué sur Steam OU sur Epic = joué).

import type { Game } from './types'
import { gameOrigin, groupDuplicates } from './duplicates'
import { totalPlaytimeSeconds } from './playtime'
import { t } from './i18n'

/** Ce qu'affiche une bibliothèque : comme groupDuplicates (une boîte par jeu, et ses autres exemplaires cachés). */
export interface LibraryContent {
  visible: Game[]
  otherCopies: Map<string, Game[]>
}

export interface LibraryDef {
  /** Identifiant stable (écrit dans settings.json), ex. 'recent', 'origin-steam'. */
  id: string
  /** Nom affiché dans les onglets. */
  label: string
  /** Explication (Paramètres, bulle au survol). */
  description: string
  /**
   * Bibliothèque rangée dans un ordre qui a un sens (dernière partie, temps de jeu…) : le mur de jaquettes garde
   * cet ordre. Sinon, il range les jeux de A à Z, avec la colonne des lettres (voir GridLetters.tsx).
   */
  keepOrder?: boolean
  /** Les jeux de la bibliothèque, dans l'ordre de l'étagère. */
  build: (games: Game[]) => LibraryContent
}

const DAY = 86_400_000
const GB = 1024 ** 3

/** Date en millisecondes (0 si absente ou illisible). */
const time = (iso: string | null | undefined): number => (iso ? new Date(iso).getTime() || 0 : 0)

/** Dernière partie d'un jeu, tous exemplaires confondus (0 = jamais lancé depuis Gamer Room). */
const lastPlayed = (copies: Game[]): number => Math.max(...copies.map((g) => time(g.lastPlayedAt)))
/** Temps de jeu d'un jeu : celui de l'exemplaire le plus joué (on n'additionne pas, voir playtime.ts). */
const playtime = (copies: Game[]): number => Math.max(...copies.map(totalPlaytimeSeconds))
/** Date d'ajout d'un jeu : celle de son premier exemplaire. */
const addedAt = (copies: Game[]): number => Math.min(...copies.map((g) => time(g.addedAt)))

/** Bibliothèque « par exemplaire » : on garde les exemplaires qui correspondent, puis on regroupe les doublons. */
function byCopy(keep: (game: Game) => boolean): (games: Game[]) => LibraryContent {
  return (games) => groupDuplicates(games.filter(keep))
}

/**
 * Bibliothèque « par jeu » : on regroupe d'abord les doublons, puis on garde les jeux qui correspondent
 * (`keep` reçoit tous les exemplaires du jeu), triés par `sortKey` (du plus grand au plus petit) si donné.
 */
function byGame(
  keep: (copies: Game[], now: number) => boolean,
  sortKey?: (copies: Game[]) => number,
  limit?: number
): (games: Game[]) => LibraryContent {
  return (games) => {
    const { visible, otherCopies } = groupDuplicates(games)
    const now = Date.now()
    const copiesOf = (game: Game): Game[] => [game, ...(otherCopies.get(game.id) ?? [])]
    let list = visible.filter((game) => keep(copiesOf(game), now))
    if (sortKey) list = list.sort((a, b) => sortKey(copiesOf(b)) - sortKey(copiesOf(a)))
    if (limit) list = list.slice(0, limit)
    return { visible: list, otherCopies }
  }
}

/** Toutes les bibliothèques possibles, dans l'ordre proposé par défaut dans les Paramètres. */
export const LIBRARIES: LibraryDef[] = [
  {
    id: 'all',
    get label() { return t('Tous les jeux') },
    get description() { return t('Toute la bibliothèque, comme avant') },
    build: (games) => groupDuplicates(games)
  },
  {
    id: 'recent',
    keepOrder: true,
    get label() { return t('Joués récemment') },
    get description() { return t('Les 20 derniers jeux lancés, du plus récent au plus ancien') },
    build: byGame((copies) => lastPlayed(copies) > 0, lastPlayed, 20)
  },
  {
    id: 'added',
    keepOrder: true,
    get label() { return t('Ajoutés récemment') },
    get description() { return t('Jeux ajoutés à Gamer Room ces 30 derniers jours, du plus récent au plus ancien') },
    build: byGame((copies, now) => addedAt(copies) >= now - 30 * DAY, addedAt)
  },
  {
    id: 'most-played',
    keepOrder: true,
    get label() { return t('Les plus joués') },
    get description() { return t('Jeux rangés par temps de jeu, du plus joué au moins joué') },
    build: byGame((copies) => playtime(copies) >= 60, playtime)
  },
  {
    id: 'never-played',
    get label() { return t('Jamais lancés') },
    get description() { return t('Jeux jamais lancés et sans temps de jeu : ceux qui attendent leur tour') },
    build: byGame((copies) => lastPlayed(copies) === 0 && playtime(copies) < 60)
  },
  {
    id: 'forgotten',
    keepOrder: true,
    get label() { return t('Oubliés') },
    get description() { return t('Jeux déjà joués, mais pas lancés depuis plus de 6 mois') },
    build: byGame((copies, now) => {
      const last = lastPlayed(copies)
      return last > 0 && last < now - 182 * DAY
    }, lastPlayed)
  },
  {
    id: 'installed',
    get label() { return t('Installés') },
    get description() { return t('Jeux installés sur ce PC, prêts à jouer') },
    build: byCopy((g) => g.installed !== false)
  },
  {
    id: 'not-installed',
    get label() { return t('Non installés') },
    get description() { return t('Jeux de tes magasins (Steam, Epic…) qui ne sont pas installés sur ce PC') },
    build: byCopy((g) => g.installed === false)
  },
  {
    id: 'small',
    get label() { return t('Petits jeux') },
    get description() { return t('Jeux de moins de 10 Go (taille connue seulement)') },
    build: byCopy((g) => !!g.sizeBytes && g.sizeBytes < 10 * GB)
  },
  {
    id: 'big',
    get label() { return t('Gros jeux') },
    get description() { return t('Jeux de plus de 100 Go (taille connue seulement)') },
    build: byCopy((g) => !!g.sizeBytes && g.sizeBytes > 100 * GB)
  },
  { id: 'origin-steam', label: 'Steam', get description() { return t('Jeux de Steam') }, build: byCopy((g) => gameOrigin(g) === 'steam') },
  { id: 'origin-epic', label: 'Epic Games', get description() { return t("Jeux d'Epic Games") }, build: byCopy((g) => gameOrigin(g) === 'epic') },
  {
    id: 'origin-battlenet',
    label: 'Battle.net',
    get description() { return t('Jeux de Battle.net') },
    build: byCopy((g) => gameOrigin(g) === 'battlenet')
  },
  { id: 'origin-riot', label: 'Riot Games', get description() { return t('Jeux de Riot Games') }, build: byCopy((g) => gameOrigin(g) === 'riot') },
  { id: 'origin-gog', label: 'GOG', get description() { return t('Jeux de GOG') }, build: byCopy((g) => gameOrigin(g) === 'gog') },
  {
    id: 'origin-pc',
    get label() { return t('Sans launcher') },
    get description() { return t('Jeux ajoutés à la main ou trouvés sur le PC, lancés sans launcher') },
    build: byCopy((g) => gameOrigin(g) === 'pc')
  }
]

/** Bibliothèques cochées par défaut (nouvelle installation), dans cet ordre. */
export const DEFAULT_LIBRARIES: string[] = [
  'all',
  'recent',
  'installed',
  'origin-steam',
  'origin-epic',
  'origin-battlenet',
  'origin-riot',
  'origin-gog',
  'origin-pc'
]

/**
 * Les bibliothèques à afficher en onglets : celles cochées (dans l'ordre choisi), sans les vides
 * (ex. « Riot Games » si on n'a aucun jeu Riot). « Tous les jeux » est toujours là s'il ne reste rien.
 */
export function visibleLibraries(enabledIds: string[], games: Game[]): { def: LibraryDef; content: LibraryContent }[] {
  const shown = enabledIds
    .map((id) => LIBRARIES.find((def) => def.id === id))
    .filter((def): def is LibraryDef => !!def)
    .map((def) => ({ def, content: def.build(games) }))
    .filter(({ def, content }) => def.id === 'all' || content.visible.length > 0)
  if (shown.length > 0) return shown
  const all = LIBRARIES[0]
  return [{ def: all, content: all.build(games) }]
}
