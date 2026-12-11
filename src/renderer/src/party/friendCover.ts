// La jaquette du jeu auquel joue un ami (menu « Partie vocale ») :
//  1. le même jeu dans NOTRE bibliothèque (même numéro Steam, ou même nom) : notre jaquette ;
//  2. sinon, un jeu Steam : sa jaquette chez Steam (on n'a pas besoin d'avoir le jeu) ;
//  3. sinon : rien.
import type { Friend, Game } from '@shared/types'
import { gameKey } from '@shared/duplicates'

export function friendCover(friend: Friend, games: Game[]): string | null {
  if (!friend.playing) return null
  const key = gameKey(friend.playing)
  const mine =
    games.find((g) => g.coverFile && friend.playingSteamAppId && g.steamAppId === friend.playingSteamAppId) ??
    games.find((g) => g.coverFile && gameKey(g.name) === key)
  if (mine?.coverFile) return `cover://img/${encodeURIComponent(mine.coverFile)}`
  if (friend.playingSteamAppId) {
    return `https://cdn.cloudflare.steamstatic.com/steam/apps/${friend.playingSteamAppId}/library_600x900.jpg`
  }
  return null
}
