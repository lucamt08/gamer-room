// « Hollow Knight est installé » : la petite notification quand un jeu finit de s'installer (ou de se mettre à jour, quand c'est le
// joueur qui l'a demandé depuis Gamer Room), montrée là où il regarde :
//  - dans le hub s'il est devant (renderer/src/downloads/InstalledToast.tsx) ;
//  - sinon par-dessus le jeu, ou l'autre programme (toastWindow.ts). Un clic dessus ouvre le hub sur ce jeu.
// Pendant le lancement d'un jeu, elle attend : l'écran de chargement la cacherait.

import type { ReadyNotice } from '@shared/downloads'
import { IPC } from '@shared/ipc'
import { getPlayingGame, isGameRunning, openHubDuringGame } from '../gameLauncher'
import { getHub, sendToHub, showHub } from '../hub'
import { initToastWindow, showToast } from '../toastWindow'

const SHOWN_MS = 6_500
/** Jeu en cours de lancement : on réessaie toutes les … (ms) */
const RETRY_MS = 1_000

export function announceReady(notice: ReadyNotice): void {
  const { game, update } = notice
  const what = update ? 'à jour' : 'installé' // pas-a-traduire
  const hub = getHub()
  if (hub?.isVisible() && hub.isFocused()) {
    console.log(`[telechargements] "${game.name}" : ${what}, annoncé dans le hub`) // pas-a-traduire
    return sendToHub(IPC.gameReady, notice)
  }
  if (isGameRunning() && !getPlayingGame()) {
    setTimeout(() => announceReady(notice), RETRY_MS)
    return
  }
  if (getPlayingGame()?.game.id === game.id) return // (il y joue déjà : il a vu qu'il était prêt)
  console.log(`[telechargements] "${game.name}" : ${what}, annoncé par-dessus le reste`) // pas-a-traduire
  initToastWindow()
  showToast({ kind: 'ready', ...notice }, SHOWN_MS, {
    queue: true,
    onClick: () => {
      if (getPlayingGame()) openHubDuringGame()
      else showHub()
      sendToHub(IPC.goToGame, game.id)
    }
  })
}
