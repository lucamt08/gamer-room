// La jaquette du jeu auquel joue un ami (page « Amis », dans le menu sur le côté et en plein écran) :
//  1. le même jeu dans NOTRE bibliothèque (même numéro Steam, ou même nom) : notre jaquette ;
//  2. sinon, un jeu Steam : sa jaquette chez Steam (on n'a pas besoin d'avoir le jeu) ;
//  3. sinon : rien.
import type { Friend, Game } from '@shared/types'
import { gameKey } from '@shared/duplicates'

/** Le même jeu, dans notre bibliothèque. */
export function friendGame(friend: Friend, games: Game[]): Game | undefined {
  if (!friend.playing) return undefined
  const key = gameKey(friend.playing)
  const same = games.filter((g) => (friend.playingSteamAppId && g.steamAppId === friend.playingSteamAppId) || gameKey(g.name) === key)
  return same.find((g) => g.coverFile && g.steamAppId === friend.playingSteamAppId) ?? same.find((g) => g.coverFile) ?? same[0]
}

export function friendCover(friend: Friend, games: Game[]): string | null {
  if (!friend.playing) return null
  const mine = friendGame(friend, games)
  if (mine?.coverFile) return `cover://img/${encodeURIComponent(mine.coverFile)}`
  if (friend.playingSteamAppId) {
    return `https://cdn.cloudflare.steamstatic.com/steam/apps/${friend.playingSteamAppId}/library_600x900.jpg`
  }
  return null
}
