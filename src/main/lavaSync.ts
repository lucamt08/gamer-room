// Une SEULE lampe à lave pour l'œil, même si le hub et le rideau en dessinent chacun une (deux fenêtres).
// Au lancement d'un jeu, à sa reprise, à l'ouverture du menu pendant la partie : on lit l'état de la lave d'une
// fenêtre (son temps et son énergie) et on le donne à l'autre AVANT que le rideau apparaisse ou disparaisse.
// Ainsi les gouttes sont exactement au même endroit des deux côtés : le fondu entre les deux ne se voit pas.
import { BrowserWindow, ipcMain } from 'electron'
import { IPC } from '../shared/ipc'
import type { LavaState } from '../shared/types'

let nextId = 1

/** État de la lave de cette fenêtre (null si elle ne répond pas assez vite, ou n'a pas de lave). */
function readLava(win: BrowserWindow, withCard: boolean): Promise<LavaState | null> {
  return new Promise((resolve) => {
    const id = nextId++
    const finish = (state: LavaState | null): void => {
      clearTimeout(timer)
      ipcMain.removeListener(IPC.lavaState, onState)
      resolve(state)
    }
    const onState = (_event: Electron.IpcMainEvent, message: { id: number; state: LavaState | null }): void => {
      if (message.id === id) finish(message.state)
    }
    const timer = setTimeout(() => finish(null), 250)
    ipcMain.on(IPC.lavaState, onState)
    win.webContents.send(IPC.lavaRequest, { id, withCard })
  })
}

/**
 * Donne à la lave de `to` l'état de celle de `from` (rien ne se passe si l'une des fenêtres manque).
 * `withCard` : joint l'image de la carte du jeu (lourde : on l'envoie tôt, pendant l'animation, pas au dernier moment).
 */
export async function transferLava(from: BrowserWindow | null, to: BrowserWindow | null, withCard = false): Promise<void> {
  if (!from || !to || from.isDestroyed() || to.isDestroyed()) return
  const state = await readLava(from, withCard)
  if (state && !to.isDestroyed()) to.webContents.send(IPC.lavaApply, state)
}
