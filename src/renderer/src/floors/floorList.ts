// Les ÉTAGES du hub (DA principale, celle de l'étagère en carrousel) : ce qu'il y a SOUS le carrousel.
// Le hub est une croix (fiche docs/decisions/0035-hub-en-croix.md) : au milieu le carrousel, en haut le bandeau
// (bandList.ts : Rechercher, Amis, Son, Paramètres), en bas ces étages, ce qu'il y a à voir et à jouer.
// Un coup de stick (ou de croix) vers le bas et le carrousel remonte en petit : en dessous apparaissent des rangées de
// tuiles, une par étage. Haut / bas changent d'étage, TOUJOURS (bas ne s'arrête jamais dans un tiroir : demandé par
// Isaac, ça cassait la fluidité), gauche / droite changent de tuile (navigation dans App.tsx, affichage dans
// HubFloors.tsx).
//
//  0. Jeux          : le carrousel (il n'a pas de tuiles ici : c'est l'étagère en 3D) ;
//  -  Jeu en cours  : pendant une partie (hub ouvert avec le bouton Xbox / PS) : Reprendre, Forcer la fermeture ;
//  1. Ce jeu        : sa fiche (succès, extraits, actus ; aussi au bouton View), Mon avis (le carnet), Modifier,
//                    Jaquette ;
//  2. Nouveautés    : trois TIROIRS (jeux gratuits, actus, promos Steam), puis « Toutes les nouveautés » ;
//  3. Bibliothèques : une tuile par bibliothèque (ses jaquettes en éventail), et le tiroir « Ajouter des jeux » ;
//  4. Musique       : le lecteur (Musique et vocal : en écoute, playlists Spotify), le tiroir « Mes applis »
//                    (Spotify, Discord…), les radios, YouTube Music.
// Le Magasin et le Carnet n'ont PLUS d'étage : ils ont chacun leur page en plein écran, à côté des jeux (gâchettes
// LT / RT, pages/hubPages.ts). Leurs sections (home/sections.ts) restent, pour les DA de test.
//
// Un TIROIR = une tuile qui en range plusieurs (elle a des `items`). Quand on s'arrête dessus, son contenu se devine
// juste en dessous ; A (ou un clic) y entre, gauche / droite y choisissent, haut ou B en ressortent, bas passe à
// l'étage suivant. Ainsi chaque rangée reste courte : 3 à 5 tuiles au lieu d'une longue file d'icônes.
//
// Le contenu vient des sections de la « Nouvelle DA » (home/sections.ts) : une seule liste pour les deux accueils,
// rien à recopier quand on y ajoute une tuile. Ce fichier ne fait que la RANGER en étages et en tiroirs.
// Une tuile avec une image est une carte ; avec des jaquettes, un éventail ; sinon, un bouton rond (HubFloors.tsx) :
// jamais de grand carré vide avec une petite icône dans un coin.

import { useMemo, type MutableRefObject } from 'react'
import type { TileIconName } from '../home/TileIcon'
import type { Section, SectionActions, Tile } from '../home/sections'
import { t, tn } from '@shared/i18n'
import { useLanguage } from '../i18n/language'

/** Une tuile d'un étage (ou d'un tiroir) : celle des sections, avec en plus une pastille et, peut-être, un tiroir. */
export interface FloorTile extends Tile {
  /** Petite pastille (« 2 gratuits », « Invitation »). */
  badge?: string
  /** Ce que range ce tiroir : la tuile n'a alors pas de `run` à elle, A ouvre le tiroir. */
  items?: FloorTile[]
  /** Choix en cours (sortie du son par laquelle le son sort…) : une coche dans le tiroir. */
  checked?: boolean
  /** Un jeu qui se télécharge (0 à 100) : sa jauge, sous son nom (tiroir du bandeau, downloads/downloadsBand.ts). */
  progress?: number
}

export interface Floor {
  id: string
  label: string
  /** Icône de l'étage (rail sur le côté, titre de la rangée). */
  icon: TileIconName
  /** `carousel` : l'étagère (étage 0) ; `dock` : grands boutons ronds ; `cards` : cartes, éventails, tiroirs. */
  kind: 'carousel' | 'dock' | 'cards'
  tiles: FloorTile[]
  /** Quelques mots à côté du titre (« 2 jeux gratuits · 6 promos »). */
  summary?: string
  /** Texte à la place des tuiles quand il n'y en a pas encore (Nouveautés qui chargent…). */
  emptyText?: string
}

/** Ce que savent faire les tuiles : celles des sections, plus le jeu choisi. */
export interface FloorActions extends SectionActions {
  /** « Vue d'ensemble » : le mur de jaquettes (on remonte sur l'étagère). */
  showGrid: () => void
  /** Étage du jeu choisi : sa fiche (on remonte sur l'étagère), Modifier, Jaquette. */
  openGamePage: () => void
  editGame: () => void
  changeCover: () => void
  /** « Mon avis » : la fiche du jeu choisi dans le carnet (carnet/GameView.tsx). */
  reviewGame: () => void
}

/** Le jeu choisi dans le carrousel (son étage). */
export interface FloorGame {
  name: string
  /** Adresse de sa jaquette (cover://), s'il en a une. */
  cover: string | null
  /** Ce qu'on en pense dans le carnet (« ★★★★ · Terminé »), absent : pas encore noté. */
  review?: string
}

/** Les tiroirs des Nouveautés, dans l'ordre (famille `group` des tuiles de home/sections.ts). */
const NEWS_DRAWERS: { group: string; id: string; label: string; icon: TileIconName; count: (n: number) => string }[] = [
  { group: 'free', id: 'free', get label() { return t('Jeux gratuits') }, icon: 'gift', count: (n) => tn(n, '{n} jeu sur Epic', '{n} jeux sur Epic') },
  { group: 'articles', id: 'articles', get label() { return t('Actus') }, icon: 'news', count: (n) => tn(n, '{n} article', '{n} articles') },
  { group: 'deals', id: 'deals', get label() { return t('Promos Steam') }, icon: 'tag', count: (n) => tn(n, '{n} promo', '{n} promos') }
]

/** Tuiles de la Bibliothèque qui vont dans le tiroir « Ajouter des jeux » (Rechercher est dans le bandeau). */
const ADD_GAMES = ['pc', 'add', 'manage']
/** Tuiles de la section Musique qui gardent leur place dans l'étage (les autres sont des applis : « Mes applis »).
 *  Le lecteur (« media ») passe en premier. Partie vocale et Sortie du son sont dans le bandeau (Amis, Son) :
 *  pas deux fois. */
const MUSIC_KEPT = ['radios', 'youtube']
const MUSIC_ELSEWHERE = new Set(['party', 'media', 'sound'])

/**
 * Range une liste en tiroir. Un tiroir d'UNE seule tuile n'en est pas un : on montre la tuile elle-même.
 * (La 1re image de la liste devient celle du tiroir : il ressemble à une pile de cartes.)
 */
function drawer(id: string, label: string, icon: TileIconName, sub: string, items: FloorTile[]): FloorTile | null {
  if (items.length === 0) return null
  if (items.length === 1) return items[0]
  const image = items.find((item) => item.image)?.image
  return { id, label, sub, icon, image, items, run: () => {} }
}

/** Les étages du hub, à partir des sections (home/sections.ts, remplies par App.tsx). */
export function useHubFloors(
  sections: Section[],
  /** Le jeu choisi dans le carrousel (null : bibliothèque vide). */
  game: FloorGame | null,
  /** Ce que font les tuiles (toujours la dernière version, fournie par App.tsx). */
  actions: MutableRefObject<FloorActions>
): Floor[] {
  const lang = useLanguage()
  return useMemo(() => {
    const find = (id: string): Section | undefined => sections.find((section) => section.id === id)
    const floors: Floor[] = [{ id: 'games', label: t('Jeux'), icon: 'pad', kind: 'carousel', tiles: [] }]

    const playing = find('playing')
    if (playing) floors.push({ id: 'playing', label: playing.label, icon: 'resume', kind: 'dock', tiles: playing.tiles })

    if (game) {
      floors.push({
        id: 'game',
        label: game.name,
        icon: 'pad',
        kind: 'dock',
        tiles: [
          {
            id: 'page',
            label: t('Fiche du jeu'),
            sub: t('Succès, extraits, actus'),
            icon: 'info',
            covers: game.cover ? [game.cover] : undefined,
            run: () => actions.current.openGamePage()
          },
          {
            id: 'review',
            label: t('Mon avis'),
            sub: game.review ?? t('Noter ce jeu'),
            icon: 'star',
            run: () => actions.current.reviewGame()
          },
          { id: 'edit', label: t('Modifier'), sub: t('Nom, options du lancement'), icon: 'pencil', run: () => actions.current.editGame() },
          { id: 'cover', label: t('Jaquette'), sub: t("Changer l'image"), icon: 'image', run: () => actions.current.changeCover() }
        ]
      })
    }

    // Nouveautés : un tiroir par famille, puis « Toutes les nouveautés »
    const news = find('news')
    if (news) {
      const tiles: FloorTile[] = []
      for (const family of NEWS_DRAWERS) {
        const items = news.tiles.filter((tile) => tile.group === family.group)
        const tile = drawer(family.id, family.label, family.icon, family.count(items.length), items)
        if (tile) tiles.push(tile)
      }
      tiles.push(...news.tiles.filter((tile) => !tile.group))
      floors.push({ id: 'news', label: news.label, icon: 'news', kind: 'cards', tiles, summary: news.summary, emptyText: news.emptyText })
    }

    // (Magasin et Carnet : plus d'étage, ils ont leur page à côté des jeux : pages/)

    // Bibliothèques : une tuile par bibliothèque, puis le tiroir « Ajouter des jeux »
    const library = find('library')
    if (library) {
      const shelves = library.tiles.filter((tile) => tile.id.startsWith('library-'))
      const add = drawer(
        'add-games',
        t('Ajouter des jeux'),
        'plus',
        t('Jeux de ce PC, .exe, gérer'),
        ADD_GAMES.map((id) => library.tiles.find((tile) => tile.id === id)).filter((tile): tile is Tile => !!tile)
      )
      floors.push({ id: 'library', label: t('Bibliothèques'), icon: 'shelves', kind: 'cards', tiles: add ? [...shelves, add] : shelves })
    }

    // Musique : le lecteur, le tiroir « Mes applis », puis les radios et YouTube Music
    const media = find('media')
    if (media) {
      const playerTile = media.tiles.find((tile) => tile.id === 'media')
      const player = playerTile ? { ...playerTile, label: t('Lecteur'), sub: t('En écoute, playlists') } : null
      const apps = media.tiles.filter((tile) => !MUSIC_KEPT.includes(tile.id) && !MUSIC_ELSEWHERE.has(tile.id))
      const installed = apps.filter((tile) => !tile.muted).length
      const mine = drawer('apps', t('Mes applis'), 'note', tn(installed, '{n} installée', '{n} installées'), apps)
      const kept = MUSIC_KEPT.map((id) => media.tiles.find((tile) => tile.id === id)).filter((tile): tile is Tile => !!tile)
      const tiles = [player, mine, ...kept].filter((tile): tile is Tile => !!tile)
      floors.push({ id: 'media', label: t('Musique'), icon: 'note', kind: 'cards', tiles })
    }

    return floors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, game?.name, game?.cover, game?.review, lang])
}
