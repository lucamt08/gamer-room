// Surveillance de l'interface d'une fenêtre (hub, menu en jeu).
//
// Chaque fenêtre Electron dessine son interface dans un programme à part (le « renderer »). S'il s'arrête
// (plantage, manque de mémoire…), la fenêtre reste ouverte mais FIGÉE sur sa dernière image : par exemple
// « Retour à Gamer Room… » à l'infini. Ici on le note dans les logs (pour comprendre pourquoi) et on
// recharge l'interface, qui repart toute seule.

import type { BrowserWindow } from 'electron'

export function watchRenderer(window: BrowserWindow, name: string): void {
  const contents = window.webContents
  contents.on('render-process-gone', (_event, details) => {
    console.error(`[${name}] L'interface s'est arrêtée (raison : ${details.reason}, code ${details.exitCode}) : on la recharge`)
    // (« clean-exit » : arrêt normal demandé par Electron, rien à recharger)
    if (details.reason !== 'clean-exit' && !window.isDestroyed()) contents.reload()
  })
  window.on('unresponsive', () => console.warn(`[${name}] L'interface ne répond plus`))
  window.on('responsive', () => console.log(`[${name}] L'interface répond de nouveau`))
}
