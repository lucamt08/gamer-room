// Donne un ordre à une fenêtre qui joue une animation de lancement (le hub ou le rideau), et attend sa réponse.
import { ipcMain, type BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'
import type { FilmAnswer, FilmOrder, FilmReply } from '@shared/film'

export const NO: FilmAnswer = { ok: false }
let nextId = 1

/** Essais seulement (main/testSmoothness.ts) : prévenu juste avant chaque ordre. */
let onOrder: ((window: BrowserWindow, order: FilmOrder) => void) | null = null
export function watchFilmOrders(cb: (window: BrowserWindow, order: FilmOrder) => void): void {
  onOrder = cb
}

/** Rend « non » si la fenêtre n'est pas là, ou ne répond pas à temps : l'animation d'origine prend alors la suite. */
export function askFilm(window: BrowserWindow | null, order: FilmOrder, timeoutMs: number): Promise<FilmAnswer> {
  if (!window || window.isDestroyed()) return Promise.resolve(NO)
  onOrder?.(window, order)
  const id = nextId++
  const { webContents } = window
  return new Promise((resolve) => {
    const finish = (answer: FilmAnswer): void => {
      clearTimeout(timer)
      ipcMain.removeListener(IPC.filmReply, onReply)
      resolve(answer)
    }
    const onReply = (event: Electron.IpcMainEvent, reply: FilmReply): void => {
      if (reply.id === id && event.sender === webContents) finish(reply)
    }
    const timer = setTimeout(() => {
      console.warn(`[animation] Pas de réponse à « ${order.do} »`)
      finish(NO)
    }, timeoutMs)
    ipcMain.on(IPC.filmReply, onReply)
    webContents.send(IPC.filmCue, { ...order, id })
  })
}
