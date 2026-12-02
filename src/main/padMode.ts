// « Mode manette » partagé entre TOUTES les fenêtres de Gamer Room (hub, rideau).
//
// Pourquoi : chaque fenêtre est une page à part. Quand on jouait à la manette dans le hub, la flèche de la
// souris y était cachée (renderer/input/pointerVisibility.ts)… mais pas sur le rideau (écran de chargement,
// « Retour à Gamer Room… ») : il ne savait pas qu'on était à la manette, et la souris réapparaissait au
// milieu de l'écran pendant les chargements. Maintenant, une fenêtre qui passe en mode manette (ou en sort,
// la vraie souris a bougé) le dit ici, et toutes les autres suivent.

import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'

let padMode = false

/** On joue à la manette (true) ou à la souris (false) ? */
export function getPadMode(): boolean {
  return padMode
}

/** Une fenêtre a changé de mode : toutes les fenêtres de Gamer Room le prennent. */
export function setPadMode(on: boolean): void {
  if (padMode === on) return
  padMode = on
  // Toutes les fenêtres (hub, rideau, menu en jeu…) : celles qui n'écoutent pas ce message l'ignorent
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IPC.padMode, on)
  }
}
