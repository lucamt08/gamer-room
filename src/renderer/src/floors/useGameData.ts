// Ce que Gamer Room sait du jeu choisi, pour sa ligne du menu sous le carrousel (gameLine.tsx) : ses grandes images, ses
// succès, ses actus, ses copies de sauvegarde. Gardé en mémoire : redescendre sur le même jeu montre tout, tout de suite,
// et ce qui a changé (une partie vient de finir) est relu derrière.
import { useEffect, useReducer, useState } from 'react'
import type { Game, GameArt, GameNews, SteamAchievement } from '@shared/types'
import type { GameSaves } from '@shared/saves'
import { language } from '@shared/i18n'
import { loadArt } from '../home/useShowcase'
import { useLanguage } from '../i18n/language'

export interface GameData {
  art?: GameArt
  achievements?: SteamAchievement[]
  news?: GameNews[]
  saves?: GameSaves
}
interface Known extends GameData {
  /** Quand les succès ont été demandés, et les actus. */
  askedAt?: number
  newsAskedAt?: number
}
const memory = new Map<string, Known>()
const NOTHING: GameData = {}

/** Le jeu choisi s'est arrêté : on prépare sa ligne sans attendre que le joueur descende (elle arrive toute prête). */
const REST_MS = 900
/** Succès et actus relus au bout de ce temps. */
const FRESH_MS = 60_000

export function useGameData(game: Game | undefined, open: boolean): { data: GameData; readSaves: () => Promise<void> } {
  const id = game?.id
  const lang = useLanguage()
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const key = `${language()} ${id}`
  const put = (to: string, patch: GameData): void => {
    const known = memory.get(to)
    // (rien de neuf : la ligne n'est pas redessinée)
    if (known && Object.entries(patch).every(([name, value]) => JSON.stringify(known[name as keyof GameData]) === JSON.stringify(value))) return
    memory.set(to, { ...known, ...patch })
    redraw()
  }
  useEffect(() => {
    if (!id) return
    if (!memory.get(key)?.art) void loadArt(id).then((art) => put(key, { art }))
    const timer = setTimeout(
      () => {
        void readSaves()
        const now = Date.now()
        const old = (at: number | undefined): boolean => now - (at ?? 0) > FRESH_MS
        if (old(memory.get(key)?.askedAt)) {
          memory.set(key, { ...memory.get(key), askedAt: now })
          window.api.gameInfo(id).then(
            (info) => put(key, { achievements: info.achievements ?? [] }),
            () => undefined
          )
        }
        // (les actus viennent d'Internet : seulement quand on descend vraiment dans le menu)
        if (open && old(memory.get(key)?.newsAskedAt)) {
          memory.set(key, { ...memory.get(key), newsAskedAt: now })
          window.api.gameExtras(id).then(
            (extras) => put(key, { news: extras.news }),
            () => undefined
          )
        }
      },
      open ? 0 : REST_MS
    )
    return () => clearTimeout(timer)
  }, [id, open, lang])

  const readSaves = async (): Promise<void> => {
    if (!id) return
    const saves = await window.api.gameSaves(id).catch(() => null)
    if (saves) put(key, { saves })
  }
  return { data: memory.get(key) ?? NOTHING, readSaves }
}

/** Le jeu dont parle le menu : celui du carrousel une fois arrêté (en défilant, on ne refait pas sa ligne à chaque jeu),
 *  et tout de suite quand le menu s'ouvre. */
export function useSettledGame(game: Game | undefined, open: boolean): Game | undefined {
  const [settled, setSettled] = useState(game)
  const now = open || settled?.id === game?.id
  useEffect(() => {
    if (now) return setSettled(game)
    const timer = setTimeout(() => setSettled(game), 500)
    return () => clearTimeout(timer)
  }, [game, now])
  return now ? game : settled
}
