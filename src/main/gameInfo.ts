// La fiche d'un jeu pour le panneau de détails (GameDetails.tsx), au même format pour tous les jeux.
//
// On cherche dans cet ordre, et on s'arrête dès qu'on trouve :
//  1. jeu Steam            → sa page Steam + ses succès (lus sur le PC, voir steamAchievements.ts) ;
//  2. autre jeu (Epic, GOG, Battle.net, Riot, local) → sa page Steam trouvée par son NOM, sans les succès
//     (ex. Stray installé sans Steam : la page Steam de Stray) ;
//  3. jeu absent de Steam  → résumé Wikipédia + infos Wikidata (ex. VALORANT, Fortnite), voir wikiInfo.ts.
// Les infos du PC (origine, temps de jeu, taille…) sont affichées par l'interface dans tous les cas :
// une fiche n'est donc jamais complètement vide, même hors ligne ou pour un petit jeu inconnu.
//
// Les « extras » (avis, joueurs en ligne, âge, actualités : steamExtras.ts) suivent la même règle : ceux de la
// page Steam du jeu, même pour un jeu Epic qui existe sur Steam. Rien pour un jeu absent de Steam.

import type { Game, GameExtras, GameInfo } from '@shared/types'
import { readSteamAchievements } from './steamAchievements'
import { findSteamAppIdByName, getSteamSheet } from './steamStore'
import { getPlayersNow, getSteamExtras } from './steamExtras'
import { getWikiSheet } from './wikiInfo'

/** Le numéro Steam d'un jeu : le sien (jeu Steam), ou celui du jeu de même nom sur Steam (Epic, GOG…). */
export async function steamAppIdOf(game: Game): Promise<number | null> {
  if (game.steamAppId) return game.steamAppId
  return (await findSteamAppIdByName(game.name)) ?? null
}

/** La fiche et les succès d'un jeu. Ne lance jamais d'erreur. */
export async function getGameInfo(game: Game): Promise<GameInfo> {
  // 1. Jeu Steam : page Steam + succès
  if (game.steamAppId) {
    const achievements = readSteamAchievements(game.steamAppId)
    const { sheet, percents } = await getSteamSheet(game.steamAppId)
    return {
      // (jeu retiré du magasin Steam : on tente Wikipédia)
      sheet: sheet ?? (await getWikiSheet(game.name)),
      achievements: achievements?.map((a) => ({ ...a, globalPercent: percents[a.id] ?? null })) ?? null
    }
  }

  // 2. Autre jeu : sa page Steam, si le jeu existe sur Steam sous le même nom
  const appId = await steamAppIdOf(game)
  if (appId) {
    const { sheet } = await getSteamSheet(appId)
    if (sheet) return { sheet, achievements: null }
  }

  // 3. Pas sur Steam : Wikipédia + Wikidata
  return { sheet: await getWikiSheet(game.name), achievements: null }
}

/** Avis, joueurs en ligne, âge et actualités (de la page Steam du jeu). Ne lance jamais d'erreur. */
export async function getGameExtras(game: Game): Promise<GameExtras> {
  const appId = await steamAppIdOf(game)
  if (!appId) return { reviews: null, playersNow: null, ageRating: null, news: [], fromSteamCopy: false }
  const [extras, playersNow] = await Promise.all([getSteamExtras(appId), getPlayersNow(appId)])
  return { ...extras, playersNow, fromSteamCopy: !game.steamAppId }
}
