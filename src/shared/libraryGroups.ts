// Regroupements « intelligents » de la fenêtre « Gérer la bibliothèque » (suppression en masse).
// Un clic sur un groupe coche d'un coup tous ses jeux ; on peut ensuite décocher ceux à garder.
//
// Groupes proposés (seulement ceux qui contiennent au moins un jeu) :
//  - Non installés       : jeux d'un magasin (Steam, Epic…) pas installés sur le PC ;
//  - Ajoutés aujourd'hui / cette semaine : pratique pour annuler un import raté ;
//  - Sans jaquette       : jeux qui n'ont pas trouvé de jaquette ;
//  - Doublons cachés     : les exemplaires en trop d'un même jeu (on garde celui affiché sur l'étagère) ;
//  - Par origine         : Steam, Epic Games, Battle.net, GOG, Riot Games, jeux locaux.

import type { Game } from './types'
import { gameOrigin, groupDuplicates, originLabel } from './duplicates'
import { t } from './i18n'

export interface LibraryGroup {
  /** Identifiant stable, ex. 'not-installed', 'origin-steam'. */
  id: string
  /** Nom affiché sur le bouton du groupe. */
  label: string
  /** Explication (bulle au survol). */
  hint: string
  /** Les jeux du groupe. */
  gameIds: string[]
}

const DAY = 86_400_000

/** Début de la journée (minuit) d'une date, en millisecondes. */
function startOfDay(time: number): number {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** Tous les groupes qui contiennent au moins un jeu, dans l'ordre d'affichage. */
export function buildLibraryGroups(games: Game[], now = Date.now()): LibraryGroup[] {
  const groups: LibraryGroup[] = []
  const add = (id: string, label: string, hint: string, list: Game[]): void => {
    if (list.length > 0) groups.push({ id, label, hint, gameIds: list.map((g) => g.id) })
  }
  const addedAt = (g: Game): number => new Date(g.addedAt).getTime() || 0

  add('not-installed', t('Non installés'), t("Jeux d'un magasin (Steam, Epic…) qui ne sont pas installés sur le PC"), games.filter((g) => g.installed === false))

  const today = startOfDay(now)
  add('added-today', t("Ajoutés aujourd'hui"), t("Jeux ajoutés à Gamer Room aujourd'hui"), games.filter((g) => addedAt(g) >= today))
  add('added-week', t('Ajoutés cette semaine'), t('Jeux ajoutés à Gamer Room ces 7 derniers jours'), games.filter((g) => addedAt(g) >= today - 6 * DAY))

  add('no-cover', t('Sans jaquette'), t("Jeux qui n'ont pas de jaquette (boîte de couleur unie)"), games.filter((g) => !g.coverFile))

  // Doublons : tous les exemplaires SAUF celui affiché sur l'étagère (le meilleur, voir duplicates.ts)
  const { otherCopies } = groupDuplicates(games)
  add(
    'duplicates',
    t('Doublons cachés'),
    t("Exemplaires en double d'un même jeu (ex. sur Steam ET Epic). Celui affiché sur l'étagère n'est pas coché."),
    [...otherCopies.values()].flat()
  )

  // Un groupe par origine (Steam, Epic Games…), du plus gros au plus petit
  const byOrigin = new Map<string, Game[]>()
  for (const game of games) {
    const origin = gameOrigin(game)
    byOrigin.set(origin, [...(byOrigin.get(origin) ?? []), game])
  }
  const origins = [...byOrigin.entries()].sort((a, b) => b[1].length - a[1].length)
  for (const [origin, list] of origins) {
    const label = origin === 'pc' ? t('Jeux locaux') : originLabel(list[0])
    add(`origin-${origin}`, label, t('Tous les jeux venant de : {store}', { store: originLabel(list[0]) }), list)
  }

  return groups
}
