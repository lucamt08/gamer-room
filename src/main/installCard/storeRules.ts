// Ce que la carte « Installer » (storeCard.ts) doit savoir de chaque magasin : où regarder dans ses fenêtres, comment comprendre sa boîte,
// et à quoi voir que l'installation a commencé.

import type { Game } from '@shared/types'
import { riotHasStarted } from '../downloads/riotDownloads'
import { battleNetHasStarted } from '../pcGames/battleNetGames'
import { epicGameManager, epicStartedAt } from '../pcGames/epicSources'
import { steamHasStarted } from '../steamLibrary'
import type { BoxKind, WindowNode } from '../windowReader/windowNodes'
import { readBattleNetBox } from './battleNetBox'
import type { FolderStore } from './places'
import { readRiotBox } from './riotBox'
import { readEpicBox, readSteamBox, type BusyBox, type StoreBox } from './storeBoxes'

export type CardStore = 'Steam' | FolderStore

interface StoreRules {
  /** Les boîtes à regarder dans ses fenêtres (voir BoxKind) */
  kind: BoxKind
  /** Comprendre sa boîte. `roots` : les dossiers où l'on sait qu'il installe */
  understand: (nodes: WindowNode[], roots: string[]) => StoreBox | BusyBox | null
  /** L'installation de ce jeu a-t-elle commencé ? (`since` : quand « Installer » a été validé) */
  hasStarted: (game: Game, since: number) => boolean
  /** Les cases qu'il va sûrement proposer, dans son ordre : leur place est gardée dans la carte (InstallCard.expected) */
  options: string[]
}

export const RULES: Record<CardStore, StoreRules> = {
  Steam: { kind: 'any', understand: readSteamBox, hasStarted: (game) => steamHasStarted(game.steamAppId ?? 0), options: ['desktop', 'menu'] },
  'Epic Games': { kind: 'blocking', understand: readEpicBox, hasStarted: (game, since) => epicStartedAt(game.storeId ?? '', since) !== null, options: ['desktop'] },
  'Riot Client': { kind: 'blocking', understand: readRiotBox, hasStarted: (game) => riotHasStarted(game.storeId ?? ''), options: ['desktop', 'updates'] },
  'Battle.net': { kind: 'window', understand: readBattleNetBox, hasStarted: (game) => battleNetHasStarted(game.storeId ?? ''), options: ['updates', 'desktop'] }
}

/** Magasins dont la boîte n'a pas été comprise, et combien de fois de suite : à la 2e, on n'essaie plus (jusqu'au redémarrage) */
const misread = new Map<string, number>()

/** La boîte de ce magasin n'a pas été comprise alors qu'elle était ouverte (il l'a peut-être changée). */
export function noteMisread(store: string): void {
  misread.set(store, (misread.get(store) ?? 0) + 1)
}

/** Elle vient d'être comprise. */
export function noteRead(store: string): void {
  misread.delete(store)
}

/**
 * Gamer Room peut-il montrer sa carte pour ce jeu ? Pas pour un jeu qu'Epic confie au launcher de son éditeur (For Honor →
 * Ubisoft Connect) : Epic n'ouvre alors aucune boîte. Ni si le magasin a changé la sienne, et qu'on ne la comprend plus.
 */
export function hasInstallCard(store: string, game: Game): store is CardStore {
  if (!(store in RULES) || (misread.get(store) ?? 0) >= 2) return false
  return store !== 'Epic Games' || !epicGameManager(game.storeId ?? '')
}
