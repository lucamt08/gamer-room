// « Hollow Knight est installé » : la petite notification quand un jeu finit de s'installer, montrée là où regarde le joueur :
//  - dans le hub s'il est devant (renderer/src/downloads/InstalledToast.tsx) ;
//  - sinon par-dessus le jeu, ou l'autre programme (toastWindow.ts). Un clic dessus ouvre le hub sur ce jeu.
// Pendant le lancement d'un jeu, elle attend : l'écran de chargement la cacherait.

import { IPC } from '@shared/ipc'
import type { Game } from '@shared/types'
import { getPlayingGame, isGameRunning, openHubDuringGame } from '../gameLauncher'
import { getHub, sendToHub, showHub } from '../hub'
import { initToastWindow, showToast } from '../toastWindow'

const SHOWN_MS = 6_500
/** Jeu en cours de lancement : on réessaie toutes les … (ms) */
const RETRY_MS = 1_000

export function announceInstalled(game: Game): void {
  const hub = getHub()
  if (hub?.isVisible() && hub.isFocused()) {
    console.log(`[telechargements] "${game.name}" : installé, annoncé dans le hub`) // pas-a-traduire
    return sendToHub(IPC.gameInstalled, game)
  }
  if (isGameRunning() && !getPlayingGame()) {
    setTimeout(() => announceInstalled(game), RETRY_MS)
    return
  }
  console.log(`[telechargements] "${game.name}" : installé, annoncé par-dessus le reste`) // pas-a-traduire
  initToastWindow()
  showToast({ kind: 'installed', game }, SHOWN_MS, {
    queue: true,
    onClick: () => {
      if (getPlayingGame()) openHubDuringGame()
      else showHub()
      sendToHub(IPC.goToGame, game.id)
    }
  })
}
