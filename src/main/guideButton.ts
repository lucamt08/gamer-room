// Bouton « maison » de la manette : Guide (logo Xbox) ou PS (PlayStation).
//
// On le surveille en permanence, même quand le hub est caché (en jeu) ou fermé (près de l'horloge) :
//  - appui COURT : onShortPress (au moment où on relâche) ;
//  - appui LONG (maintenu LONG_PRESS ms) : onLongPress, dès que la durée est atteinte (sans attendre qu'on relâche).
// La lecture des manettes elle-même est dans gamepads.ts (et windowManager.ts, section 10).

import { readGuideButton, startGamepads } from './gamepads'

const POLL_INTERVAL = 50 // ms entre deux lectures des manettes
const LONG_PRESS = 600 // ms : au-delà, c'est un appui long

export interface GuideButtonHandlers {
  onShortPress: () => void
  onLongPress: () => void
}

let started = false

/** Démarre la surveillance (une seule fois, au démarrage de l'appli). */
export function startGuideButton(handlers: GuideButtonHandlers): void {
  if (started) return
  started = true
  startGamepads()

  let pressedSince = 0 // 0 = bouton relâché
  let longFired = false
  let source = '' // d'où vient l'appui (pour le journal) : « Xbox » (XInput) ou « PlayStation » (HID)

  // Toutes les 50 ms : Xbox (lu tout de suite) + PlayStation (dernier état reçu)
  setInterval(() => {
    const { xbox, sony } = readGuideButton()
    const pressed = xbox || sony

    const now = Date.now()
    if (pressed && pressedSince === 0) {
      pressedSince = now // début de l'appui
      longFired = false
      source = [xbox && 'Xbox', sony && 'PlayStation'].filter(Boolean).join(' + ')
    } else if (pressed && !longFired && now - pressedSince >= LONG_PRESS) {
      longFired = true
      console.log(`[manette] Appui long (${source})`)
      handlers.onLongPress()
    } else if (!pressed && pressedSince !== 0) {
      console.log(`[manette] Bouton relâché après ${now - pressedSince} ms (${source})`)
      if (!longFired) handlers.onShortPress() // relâché avant la durée d'un appui long
      pressedSince = 0
    }
  }, POLL_INTERVAL)
}
