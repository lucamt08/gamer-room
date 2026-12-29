// La boîte « Installer » ouverte chez le magasin est-elle bien celle de CE jeu ? Le magasin y écrit le nom du jeu. Sans cette
// vérification, une boîte restée ouverte pour un autre jeu (Epic les empile) aurait été remplie à la place de la bonne.

import type { Game } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import { battleNetNames } from '../pcGames/battleNetGames'
import { readEpicCatalog } from '../pcGames/epicSources'
import { namesRiotGame, riotNames } from '../pcGames/riotGames'
import { readAppInfo } from '../steamAppInfo'
import { findSteamFolder } from '../steamLibrary'
import type { StoreBox } from './storeBoxes'

/** « Final Fantasy VII » = « Final Fantasy 7 » : II → 2, III → 3… */
const ROMAN = ['ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']

function wordsOf(name: string): string[] {
  // (gameKey transforme « ™ » en « tm », collé au dernier mot : « honortm »)
  return gameKey(name.replace(/[™®©℠]/g, ' '))
    .split(' ')
    .filter(Boolean)
    .map((word) => (ROMAN.includes(word) ? String(ROMAN.indexOf(word) + 2) : word))
}

/**
 * Ces deux noms désignent-ils le même jeu ? Tous les mots du plus court sont dans l'autre, et ce que l'autre a en plus n'est pas
 * un numéro : « The Witcher 3 » et « The Witcher 3: Wild Hunt », oui ; « Hades » et « Hades II », non.
 */
export function isSameGame(a: string, b: string): boolean {
  const [short, long] = [wordsOf(a), wordsOf(b)].sort((x, y) => x.length - y.length)
  if (short.length === 0) return false
  if (short.every((word) => long.includes(word))) return !long.some((word) => !short.includes(word) && /^\d+$/.test(word))
  // Le japonais, le chinois… n'ont pas d'espaces : « Limboを » (de « Limboをインストール ») est bien Limbo
  const [less, more] = [short.join(''), long.join('')].sort((x, y) => x.length - y.length)
  return more.includes(less) && !/[a-z0-9]/.test(more.replace(less, ''))
}

/** Ses noms : celui de Gamer Room, et ceux du magasin. */
export function namesOf(game: Game): string[] {
  return [game.name, ...storeNames(game)]
}

/** Les noms que le magasin donne au jeu (le joueur a pu le renommer dans Gamer Room). Rien : il ne se lit pas. */
function storeNames(game: Game): string[] {
  try {
    if (game.source === 'riot') return riotNames(game.storeId ?? '')
    if (game.source === 'battlenet') return battleNetNames(game.storeId ?? '')
    const steam = game.steamAppId ? findSteamFolder() : null
    const name = game.steamAppId
      ? steam && readAppInfo(steam).get(game.steamAppId)?.name
      : readEpicCatalog().find((item) => item.appName === game.storeId)?.title
    return name ? [name] : []
  } catch {
    return []
  }
}

/** Cette boîte est-elle celle de ce jeu ? */
export function isBoxOf(game: Game, box: Pick<StoreBox, 'game' | 'gameFolder'>): boolean {
  if (isSameGame(game.name, box.game)) return true
  const names = storeNames(game)
  if (names.some((name) => isSameGame(name, box.game))) return true
  // (Riot écrit parfois le nom du jeu dans la langue du joueur : « 英雄联盟 ». Celui de son dossier, lui, ne change pas)
  return !!box.gameFolder && !namesRiotGame(box.game) && names.some((name) => isSameGame(name, box.gameFolder!))
}

/** Ce nom, écrit sur un BOUTON du magasin, est-il exactement celui du jeu ? (« StarCraft » n'est pas « StarCraft II ».) */
export function isExactlyGame(game: Game, written: string): boolean {
  const words = wordsOf(written).join(' ')
  return words !== '' && namesOf(game).some((name) => wordsOf(name).join(' ') === words)
}
