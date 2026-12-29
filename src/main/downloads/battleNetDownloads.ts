// Les téléchargements de Battle.net : il note lui-même combien il reste à télécharger pour chaque jeu, dans product.db
// (pcGames/battleNetGames.ts). Il n'y a qu'à lire.

import { readBattleNetStates } from '../pcGames/battleNetGames'
import { runningPids } from './storeProcess'
import type { DownloadReader, StoreDownload } from './storeDownload'

/** Le programme de Battle.net qui télécharge */
const AGENT = 'agent.exe'

export const readBattleNetDownloads: DownloadReader = (games) => {
  const mine = games.filter((g) => g.source === 'battlenet' && g.storeId)
  if (mine.length === 0) return []
  const states = readBattleNetStates()
  const found: StoreDownload[] = []
  let working: boolean | null = null
  for (const game of mine) {
    const state = states.get(game.storeId!)
    if (!state || (state.ready && state.left === 0)) continue
    working ??= runningPids(AGENT).length > 0
    found.push({
      gameId: game.id,
      state: !working || state.paused ? 'paused' : state.total === 0 ? 'preparing' : state.left === 0 ? 'finishing' : 'downloading',
      done: state.total ? state.total - state.left : null,
      total: state.total || null,
      update: state.ready,
      playable: state.ready
    })
  }
  return found
}
