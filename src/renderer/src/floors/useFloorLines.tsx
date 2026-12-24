// CE QU'IL Y A dans le menu sous le carrousel : ses lignes, dans l'ordre choisi par Isaac (maquette « Ton mélange »).
//  -  Jeu en cours  : seulement pendant une partie, devant les autres (playingLine.tsx) ;
//  1. Ce jeu        : le jeu choisi dans le carrousel (gameLine.tsx) ;
//  2. Nouveautés    : jeux gratuits, promos, actus, sorties (newsLine.tsx) ;
//  3. Amis          : où ils sont, la partie vocale, leurs avis (friendsLine.tsx) ;
//  4. Musique       : ce qui joue, playlists, radios, applis (musicLine.tsx) ;
//  5. Bibliothèques : les éventails de jaquettes (libraryLine.tsx) ;
//  6. Ce PC         : téléchargements, disques, manettes, son (pcLine.tsx).
// (Le Magasin et le Carnet n'y sont pas : ils ont leur page à côté des jeux, gâchettes LT / RT, pages/hubPages.ts.)
//
// Chaque ligne n'est refaite que quand ce qu'elle montre a changé : les autres ne sont pas redessinées.
import { useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import type { Game, SocialState } from '@shared/types'
import type { CarnetState } from '@shared/carnet'
import { useLanguage } from '../i18n/language'
import type { LibrarySummary } from '../home/sections'
import type { FloorActions, FloorLineData } from './floorTypes'
import { friendsLine } from './friendsLine'
import { copyMessage, gameLine } from './gameLine'
import { libraryLine } from './libraryLine'
import { musicLine } from './musicLine'
import { newsLine, useFloorNews } from './newsLine'
import { pcLine } from './pcLine'
import { playingLine } from './playingLine'
import { useGameData, useSettledGame } from './useGameData'
import { MusicWatch, type FloorMusic } from './useFloorMusic'
import { usePcData } from './usePcData'

/** Ce que le menu a besoin de connaître (App.tsx). */
export interface FloorContent {
  /** Le jeu choisi dans le carrousel (aucun : bibliothèque vide). */
  game: Game | undefined
  /** Le jeu auquel on joue en ce moment. */
  playing: Game | undefined
  games: Game[]
  libraries: LibrarySummary[]
  carnet: CarnetState | null
  social: SocialState | null
  /** Les téléchargements en cours : numéro du jeu → %. */
  progress: Record<string, number>
  /** Ce que font les éléments (toujours la dernière version). */
  actions: MutableRefObject<FloorActions>
}

interface FloorLines {
  lines: FloorLineData[]
  /** Le jeu dont parlent les lignes du jeu, et son logo. */
  game: Game | undefined
  logo: string | null
  /** À poser quelque part dans le menu : ce qui suit la musique. */
  watch: ReactNode
}

/** Combien de temps le menu garde ce qui se passe loin de l'écran : on suit la musique à une ligne près. */
const NEAR = 1

export function useFloorLines(content: FloorContent, floor: number): FloorLines {
  const { playing, games, libraries, carnet, social, progress, actions } = content
  const open = floor > 0
  const lang = useLanguage()

  // Le jeu choisi, et (pendant une partie) le jeu en cours
  const game = useSettledGame(content.game, open)
  const chosen = useGameData(game, open)
  const running = useGameData(playing, open)
  const [copying, setCopying] = useState<string | null>(null)
  const latest = useRef({ chosen, running, copying })
  latest.current = { chosen, running, copying }
  /** « Faire une copie maintenant » : une seule à la fois, puis la pile est relue (la nouvelle arrive devant). */
  const copyOf = (of: Game): (() => void) => () => {
    if (latest.current.copying) return
    setCopying(of.id)
    void window.api
      .makeSavePoint(of.id)
      .catch(() => 'failed' as const)
      .then(async (result) => {
        const { text, error } = copyMessage(result, of.name)
        actions.current.say(text, error)
        await Promise.all([latest.current.chosen.readSaves(), latest.current.running.readSaves()])
        setCopying(null)
      })
  }

  const news = useFloorNews(open)
  // La place des lignes : celle du jeu en cours et celle du jeu ne sont pas toujours là
  const before = (playing ? 1 : 0) + (game ? 1 : 0)
  const musicAt = before + 3
  const pcAt = before + 5
  const [music, setMusic] = useState<FloorMusic | null>(null)
  // (dès qu'on s'en est approché, on la suit jusqu'à la fermeture du menu)
  const followed = useRef(false)
  if (!open) followed.current = false
  else if (Math.abs(floor - musicAt) <= NEAR) followed.current = true
  const { pc, readSound } = usePcData(open, open && Math.abs(floor - pcAt) <= NEAR)

  const lines: (FloorLineData | null)[] = [
    useMemo(() => (playing ? playingLine(playing, running.data, copyOf(playing), actions) : null), [playing, running.data, lang]),
    useMemo(() => (game ? gameLine({ game, data: chosen.data, carnet, social, actions, copy: copyOf(game) }) : null), [game, chosen.data, carnet, social, lang]),
    useMemo(() => newsLine(news, actions), [news, lang]),
    useMemo(() => friendsLine(social, carnet, games, actions), [social, carnet, games, lang]),
    useMemo(() => musicLine(music, actions), [music, lang]),
    useMemo(() => libraryLine(libraries, games, actions), [libraries, games, lang]),
    useMemo(() => pcLine({ pc, games, progress, actions, readSound }), [pc, games, progress, lang])
  ]
  return {
    lines: lines.filter((line): line is FloorLineData => !!line && line.pieces.length > 0),
    game: playing && floor === 1 ? playing : game,
    logo: (playing && floor === 1 ? running : chosen).data.art?.logo ?? null,
    watch: followed.current ? <MusicWatch onMusic={setMusic} /> : null
  }
}
