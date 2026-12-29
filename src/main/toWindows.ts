// Envoyer la même nouvelle au hub ET au menu en jeu : ce qui joue, le carnet, un téléchargement… Le menu en jeu est
// une autre fenêtre (gameOverlay.ts) : ce qu'on n'envoie qu'au hub n'y arrive jamais.
//
// Et partager une écoute (ce que dit Windows de la musique) entre ces deux fenêtres : elle tourne tant que l'une des
// deux en a besoin. Avant, le menu qui se fermait l'arrêtait aussi pour le hub.
//
// Et dire qu'un réglage vient de changer : ce qu'une fenêtre (ou le processus principal) change, toutes le montrent.

import { BrowserWindow, type WebContents } from 'electron'
import { IPC } from '@shared/ipc'
import type { Settings } from '@shared/types'
import { sendToHub } from './hub'
import { saveSettings } from './settings'

type Send = (channel: string, payload: unknown) => void

/** L'envoi vers le menu en jeu, donné par gameOverlay.ts au démarrage (l'importer d'ici ferait tourner les fichiers en rond). */
let sendToMenu: Send | null = null

export function setMenuSender(send: Send): void {
  sendToMenu = send
}

export function sendToHubAndMenu(channel: string, payload: unknown): void {
  sendToHub(channel, payload)
  sendToMenu?.(channel, payload)
}

/** Un réglage vient de changer. `except` : la fenêtre qui l'a changé, elle le sait déjà. */
export function tellSettings(saved: Settings, except?: WebContents): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && win.webContents !== except) win.webContents.send(IPC.settingsChanged, saved)
  }
}

/** Un réglage changé hors des Paramètres (les clips allumés dans le menu en jeu, la langue près de l'horloge, un dossier choisi…). */
export function saveAndTell(patch: Partial<Settings>): Settings {
  const saved = saveSettings(patch)
  tellSettings(saved)
  return saved
}

/**
 * Une écoute demandée par plusieurs fenêtres. `watch(suite)` la démarre et donne chaque nouveauté, `watch(null)`
 * l'arrête. Renvoie de quoi dire, pour une fenêtre, « j'en ai besoin » (true) ou « plus maintenant » (false).
 */
export function sharedWatch<T>(
  channel: string,
  watch: (onChange: ((state: T) => void) | null) => void
): (window: WebContents, on: boolean) => void {
  const watching = new Set<WebContents>()
  /** Les fenêtres dont on attend déjà la fermeture (une fois chacune, pas à chaque ouverture du menu). */
  const known = new WeakSet<WebContents>()
  const follow = (): void => {
    if (watching.size === 0) return watch(null)
    watch((state) => {
      for (const window of watching) if (!window.isDestroyed()) window.send(channel, state)
    })
  }
  return (window, on) => {
    if (!on) {
      if (watching.delete(window)) follow()
      return
    }
    watching.add(window)
    if (!known.has(window)) {
      known.add(window)
      // (fenêtre fermée sans prévenir : on n'écoute plus pour elle)
      window.once('destroyed', () => watching.delete(window) && follow())
    }
    follow() // (même déjà inscrite : l'état actuel lui est renvoyé tout de suite)
  }
}
