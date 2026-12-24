// La ligne « BIBLIOTHÈQUES » du menu sous le carrousel : un éventail de jaquettes par bibliothèque affichée, puis de quoi
// retrouver un jeu oublié, un jeu jamais lancé, et ajouter des jeux.
import type { Game } from '@shared/types'
import { LIBRARIES } from '@shared/libraries'
import { t, tn } from '@shared/i18n'
import { coverOf, relativeDay } from '../carnet/carnetView'
import type { LibrarySummary } from '../home/sections'
import type { FloorActions, FloorCardItem, FloorLineData, FloorPiece } from './floorTypes'
import { Fan } from './libraryDrawings'

const CARDS = 12
const WIDE = 1.78

export function libraryLine(libraries: LibrarySummary[], games: Game[], actions: { current: FloorActions }): FloorLineData {
  const shelves = libraries.map(
    (library, index): FloorPiece => ({
      id: `library-${library.id}`,
      group: 'libraries',
      width: 22,
      form: 'object',
      role: 'nav',
      label: library.label,
      ownName: true,
      draw: () => <Fan covers={library.covers ?? []} label={library.label} sub={tn(library.count, '{n} jeu', '{n} jeux')} />,
      run: () => actions.current.openLibraryPage(index)
    })
  )
  // (déjà parmi ses bibliothèques : pas deux fois)
  const has = (id: string): boolean => libraries.some((library) => library.id === id)
  const more = [
    has('forgotten') ? null : shelf('forgotten', t('À reprendre'), games, actions, (game) => (game.lastPlayedAt ? t('Joué {quand}', { quand: relativeDay(Date.parse(game.lastPlayedAt)) }) : '')),
    has('never-played') ? null : shelf('never-played', t('Jamais lancés'), games, actions, () => t('Il attend son tour'))
  ].filter((piece): piece is FloorPiece => !!piece)
  // (une bibliothèque sans jeu n'a rien à montrer : au tout début, il ne reste que « Ajouter des jeux »)
  return { id: 'library', label: t('Bibliothèques'), pieces: [...shelves.filter((_, index) => libraries[index].count > 0), ...more, add(actions)] }
}

/** Une bibliothèque de Gamer Room (shared/libraries.ts) montrée ici : ses jeux dans le tiroir, A y va. */
function shelf(id: string, label: string, games: Game[], actions: { current: FloorActions }, fact: (game: Game) => string): FloorPiece | null {
  const list = LIBRARIES.find((library) => library.id === id)?.build(games).visible ?? []
  if (list.length === 0) return null
  // (ceux qui ont une jaquette d'abord)
  const shown = [...list].sort((a, b) => Number(!!b.coverFile) - Number(!!a.coverFile)).slice(0, CARDS)
  return {
    id,
    group: 'find',
    width: 22,
    form: 'object',
    role: 'nav',
    label,
    ownName: true,
    draw: () => <Fan covers={shown.slice(0, 3).map(coverOf)} label={label} sub={tn(list.length, '{n} jeu', '{n} jeux')} />,
    drawer: shown.map(
      (game): FloorCardItem => ({
        id: game.id,
        label: game.name,
        ratio: 2 / 3,
        look: 'image',
        image: coverOf(game),
        facts: [fact(game), game.installed === false ? t('Pas installé') : t('Prêt à jouer')],
        verb: t('Voir le jeu'),
        role: 'nav',
        run: () => actions.current.goToGame(game.id)
      })
    )
  }
}

function add(actions: { current: FloorActions }): FloorPiece {
  const card = (id: string, small: string, big: string, fact: string, verb: string, run: () => void): FloorCardItem => ({
    id,
    label: big,
    ratio: WIDE,
    look: 'text',
    small,
    big,
    facts: [fact],
    verb,
    role: 'nav',
    run
  })
  return {
    id: 'add-games',
    group: 'add',
    width: 22,
    form: 'object',
    role: 'nav',
    label: t('Ajouter des jeux'),
    ownName: true,
    draw: () => <Fan covers={[]} label={t('Ajouter des jeux')} sub={t('De ce PC, ou à la main')} plus />,
    drawer: [
      card('pc', t('Trouvés tout seuls'), t('Jeux de ce PC'), t('Steam, Epic, Battle.net, Riot, GOG, et les autres'), t('Chercher'), () => actions.current.openPcImport()),
      card('exe', t('À la main'), t('Un fichier .exe'), t('Choisis le programme du jeu, ou son raccourci'), t('Choisir'), () => actions.current.addGame()),
      card('manage', t('Ranger, cacher, retirer'), t('Gérer la bibliothèque'), t('Tous tes jeux dans une liste'), t('Ouvrir'), () => actions.current.openManage())
    ]
  }
}
