// Les ÉTAGES du hub (DA principale, celle de l'étagère en carrousel) : ce qu'il y a sous le carrousel.
// Un coup de stick (ou de croix) vers le bas et le carrousel remonte en petit : en dessous apparaissent des
// rangées de tuiles, une par étage. On passe d'un étage à l'autre avec haut / bas, d'une tuile à l'autre avec
// gauche / droite (navigation dans App.tsx, affichage dans HubFloors.tsx).
//
//  0. Jeux          : le carrousel (il n'a pas de tuiles ici : c'est l'étagère en 3D) ;
//  -  Jeu en cours  : pendant une partie (hub ouvert avec le bouton Xbox / PS) : Reprendre, Forcer la fermeture ;
//  1. Raccourcis    : de grands boutons ronds (ce qu'il y avait dans l'ancien menu rapide), avec ce qu'il y a de
//                     neuf dessus (jeux gratuits, amis en ligne…) ;
//  2. Le jeu choisi : sa fiche (succès, extraits, actus ; aussi au bouton View), Modifier, Jaquette ;
//  3. Nouveautés    : jeux gratuits Epic, actus, promos Steam, en images ;
//  4. Bibliothèques : une tuile par bibliothèque (ses jaquettes en éventail), jeux de ce PC, ajouter, gérer ;
//  5. Musique       : applis de musique et de vocal, radios, YouTube Music, sortie du son ;
//  6. Paramètres    : un onglet des Paramètres par tuile.
//
// Le contenu des étages 3 à 6 est celui des sections de la « Nouvelle DA » (home/sections.ts) : une seule liste
// pour les deux accueils, rien à recopier quand on y ajoute une tuile.
// Une tuile avec une image est une carte (Nouveautés) ; avec des jaquettes, un éventail ; sinon, un bouton rond
// (HubFloors.tsx) : jamais de grand carré vide avec une petite icône dans un coin.

import { useMemo, type MutableRefObject } from 'react'
import type { TileIconName } from '../home/TileIcon'
import { useHomeSections, type LibrarySummary, type SectionActions, type Tile } from '../home/sections'

/** Une tuile d'un étage : celle des sections, avec en plus une petite pastille (« 3 en ligne »). */
export interface FloorTile extends Tile {
  badge?: string
}

export interface Floor {
  id: string
  label: string
  /** Icône de l'étage (rail sur le côté, titre de la rangée). */
  icon: TileIconName
  /** `carousel` : l'étagère (étage 0) ; `dock` : grands boutons ronds ; `cards` : cartes (avec image ou icône). */
  kind: 'carousel' | 'dock' | 'cards'
  tiles: FloorTile[]
  /** Quelques mots à côté du titre (« 2 jeux gratuits · 6 promos »). */
  summary?: string
  /** Texte à la place des tuiles quand il n'y en a pas encore (Nouveautés qui chargent…). */
  emptyText?: string
}

/** Ce que savent faire les tuiles : celles des sections, plus le mur de jaquettes. */
export interface FloorActions extends SectionActions {
  /** « Vue d'ensemble » : le mur de jaquettes (on remonte sur l'étagère). */
  showGrid: () => void
  /** Étage du jeu choisi : sa fiche (on remonte sur l'étagère), Modifier, Jaquette. */
  openGamePage: () => void
  editGame: () => void
  changeCover: () => void
}

/** Le jeu choisi dans le carrousel (son étage). */
export interface FloorGame {
  name: string
  /** Adresse de sa jaquette (cover://), s'il en a une. */
  cover: string | null
}

/** Ce que les raccourcis affichent en direct. */
export interface FloorLiveInfo {
  /** Nombre de jeux de la bibliothèque affichée. */
  gamesCount: number
  /** Amis connectés en ce moment (partie vocale). */
  friendsOnline: number
  /** Un ami nous invite en partie vocale. */
  invited: boolean
}

/** Icône de chaque section reprise de home/sections.ts. */
const SECTION_ICONS: Record<string, TileIconName> = {
  playing: 'resume',
  news: 'news',
  library: 'shelves',
  media: 'note',
  settings: 'gear'
}

/** Nom de l'étage, quand il diffère de celui de la section. */
const SECTION_LABELS: Record<string, string> = {
  library: 'Bibliothèques',
  media: 'Musique et vocal'
}

/**
 * Les étages du hub. `ready` : on remplit les étages seulement une fois qu'on y est descendu (les Nouveautés
 * demandent Internet : pas au démarrage de l'appli, pendant que tout se charge).
 */
export function useHubFloors(
  ready: boolean,
  libraries: LibrarySummary[],
  playing: string | null,
  live: FloorLiveInfo,
  /** Le jeu choisi dans le carrousel (null : bibliothèque vide). */
  game: FloorGame | null,
  /** Ce que font les tuiles (toujours la dernière version, fournie par App.tsx). */
  actions: MutableRefObject<FloorActions>
): Floor[] {
  const sections = useHomeSections(ready, libraries, playing, actions)
  const { gamesCount, friendsOnline, invited } = live

  return useMemo(() => {
    const news = sections.find((section) => section.id === 'news')
    const shortcuts: FloorTile[] = [
      { id: 'search', label: 'Rechercher', sub: 'Dans tous tes jeux', icon: 'search', run: () => actions.current.openSearch() },
      { id: 'news', label: 'Nouveautés', sub: 'Promos, jeux gratuits, actus', icon: 'news', badge: news?.badge, run: () => actions.current.openNews() },
      {
        id: 'party',
        label: 'Partie vocale',
        sub: 'Jouer avec tes amis',
        icon: 'headset',
        badge: invited ? 'Invitation' : friendsOnline > 0 ? `${friendsOnline} en ligne` : undefined,
        run: () => actions.current.openParty()
      },
      { id: 'media', label: 'Musique', sub: 'Spotify, radios, Discord…', icon: 'note', run: () => actions.current.openMedia('home') },
      { id: 'pc', label: 'Jeux de ce PC', sub: 'Epic, Battle.net, Riot, GOG…', icon: 'pc', run: () => actions.current.openPcImport() },
      {
        id: 'grid',
        label: "Vue d'ensemble",
        sub: `${gamesCount} jeu${gamesCount > 1 ? 'x' : ''}`,
        icon: 'grid',
        run: () => actions.current.showGrid()
      },
      { id: 'sound', label: 'Son', sub: 'Casque, enceintes…', icon: 'speaker', run: () => actions.current.openSound() },
      { id: 'settings', label: 'Paramètres', sub: 'Apparence, manette…', icon: 'gear', run: () => actions.current.openSettings('general') }
    ]

    const floors: Floor[] = [{ id: 'games', label: 'Jeux', icon: 'pad', kind: 'carousel', tiles: [] }]
    const fromSection = (id: string, kind: Floor['kind']): void => {
      const section = sections.find((s) => s.id === id)
      if (!section) return
      floors.push({
        id: section.id,
        label: SECTION_LABELS[section.id] ?? section.label,
        icon: SECTION_ICONS[section.id] ?? 'grid',
        kind,
        tiles: section.tiles,
        summary: section.summary,
        emptyText: section.emptyText
      })
    }
    fromSection('playing', 'dock')
    floors.push({ id: 'shortcuts', label: 'Raccourcis', icon: 'spark', kind: 'dock', tiles: shortcuts })
    if (game) {
      floors.push({
        id: 'game',
        label: game.name,
        icon: 'pad',
        kind: 'dock',
        tiles: [
          {
            id: 'page',
            label: 'Fiche du jeu',
            sub: 'Succès, extraits, actus',
            icon: 'info',
            covers: game.cover ? [game.cover] : undefined,
            run: () => actions.current.openGamePage()
          },
          { id: 'edit', label: 'Modifier', sub: 'Nom, options du lancement', icon: 'pencil', run: () => actions.current.editGame() },
          { id: 'cover', label: 'Jaquette', sub: "Changer l'image", icon: 'image', run: () => actions.current.changeCover() }
        ]
      })
    }
    fromSection('news', 'cards')
    fromSection('library', 'cards')
    fromSection('media', 'cards')
    fromSection('settings', 'cards')
    return floors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, gamesCount, friendsOnline, invited, game?.name, game?.cover])
}
