// Ce que le menu sous le hub (HubFloors.tsx) sait : le jeu choisi, les amis, la musique… Lu une fois pour toutes ses lignes.
import { createContext, useContext, useRef, type MutableRefObject } from 'react'
import type { CarnetState } from '@shared/carnet'
import type { Game, SocialState } from '@shared/types'
import { useMusic, type MenuMusic } from '../gamemenu/data/useMusic'
import { useShelves, type Shelf } from '../gamemenu/data/useShelves'
import type { LibrarySummary } from '../home/sections'
import type { FloorActions } from './floorTypes'
import { copyMessage } from './gameLine'
import { useGameData, useSettledGame, type GameData } from './useGameData'

/** Ce qu'App.tsx lui donne. */
export interface FloorContent {
  /** Le jeu choisi dans le carrousel (aucun : bibliothèque vide). */
  game: Game | undefined
  /** Le jeu auquel on joue en ce moment. */
  playing: Game | undefined
  games: Game[]
  libraries: LibrarySummary[]
  carnet: CarnetState | null
  social: SocialState | null
  /** Ce que font les éléments (toujours la dernière version). */
  actions: MutableRefObject<FloorActions>
}

export interface MenuContent extends FloorContent {
  open: boolean
  /** Les images, les succès, les actus et les copies du jeu choisi. */
  data: GameData
  music: MenuMusic
  shelves: Shelf[]
  /** « Faire une copie maintenant » de sa sauvegarde. */
  copy: () => void
}

const Content = createContext<MenuContent | null>(null)
export const MenuContentProvider = Content.Provider
export const useMenuContent = (): MenuContent => useContext(Content)!

export function useContentOf(content: FloorContent, open: boolean): MenuContent {
  const { actions } = content
  const game = useSettledGame(content.game, open)
  const { data, readSaves } = useGameData(game, open)
  const music = useMusic((text) => actions.current.say(text), open)
  const shelves = useShelves(music.service, open)
  /** Une seule copie à la fois ; puis la pile est relue (la nouvelle arrive devant). */
  const copying = useRef(false)
  const copy = (): void => {
    if (!game || copying.current) return
    copying.current = true
    void window.api
      .makeSavePoint(game.id)
      .catch(() => 'failed' as const)
      .then(async (result) => {
        const { text, error } = copyMessage(result, game.name)
        actions.current.say(text, error)
        await readSaves()
        copying.current = false
      })
  }
  return { ...content, game, open, data, music, shelves, copy }
}
