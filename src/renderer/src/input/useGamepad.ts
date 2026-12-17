// Lit les manettes (Xbox, PlayStation…) avec la Gamepad API de Chromium (+ les manettes PlayStation relayées
// par le processus principal, voir relayedPads.ts) et transforme les boutons en actions de navigation.
//
// La Gamepad API ne prévient pas quand on appuie sur un bouton : il faut
// "interroger" la manette en boucle (≈ 60 fois par seconde) et détecter
// nous-mêmes les changements.
//
// Disposition "standard" (identique Xbox / PlayStation dans Chromium) :
//   boutons 0 = A / Croix, 1 = B / Rond, 2 = X / Carré, 3 = Y / Triangle,
//           4 = LB / L1, 5 = RB / R1, 8 = Select (View) / Share, 9 = Start / Options, 10 = clic du stick gauche,
//           12 = haut, 13 = bas, 14 = gauche, 15 = droite (croix directionnelle)
//   axes    0 = stick gauche horizontal, 1 = stick gauche vertical

import { useEffect, useRef } from 'react'
import type { NavAction } from './actions'
import { hidePointerForGamepad } from './pointerVisibility'
import { readGamepads, type PadReading } from './relayedPads'
import { actionFor, setCurrentFamily } from './padRemap'
import { familyOf } from '../controllers/identify'

// Le rôle de chaque bouton (Croix = valider, Rond = retour…) et les touches changées par le joueur dans le menu
// « Mes manettes » : voir padRemap.ts (DEFAULT_BUTTON_ACTIONS).

/** Actions qui se répètent quand on maintient le bouton (directions, lettres du mur de jaquettes). */
const DIRECTIONS: NavAction[] = ['up', 'down', 'left', 'right', 'prevLetter', 'nextLetter']
const STICK_DEADZONE = 0.5 // le stick doit être poussé à plus de 50 %
/**
 * Gâchettes LT / RT : elles sont progressives (0 à 1). Chromium les dit « enfoncées » dès 12 % environ :
 * une gâchette à moitié appuyée tremblait autour de ce seuil, et comptait comme des dizaines d'appuis.
 * On demande 60 % pour un appui, et on attend qu'elle redescende sous 30 % pour la relâcher.
 */
const TRIGGERS = new Set([6, 7])
const TRIGGER_PRESS = 0.6
const TRIGGER_RELEASE = 0.3
const REPEAT_DELAY = 350 // ms avant que la direction se répète quand on la maintient
/** Accélération : à chaque répétition, le délai est multiplié par ce nombre (plus petit = accélère plus vite). */
const ACCELERATION_FACTOR = 0.85
/** Accélération : délai minimum entre deux répétitions (ms). */
const MIN_REPEAT_RATE = 50

/** Réglages venant des Paramètres (onglet Manette). */
export interface GamepadOptions {
  /** Vitesse de 1 (lent) à 9 (rapide), 5 = moyen. */
  speed: number
  /** Accélérer quand on maintient la direction ? */
  acceleration: boolean
}

/**
 * Délai (ms) entre deux répétitions selon la vitesse : 1 = 400 ms, 5 = 200 ms (moyen), 9 = 100 ms.
 * Chaque cran de réglage multiplie la vitesse par le même facteur : les écarts se sentent pareil
 * en bas et en haut. (Avant : 1 = 200 ms, 9 = 40 ms, beaucoup trop rapide depuis l'étagère WebGL.)
 */
function repeatRateFor(speed: number): number {
  return Math.round(200 * 2 ** ((5 - Math.min(9, Math.max(1, speed))) / 4))
}

/** Direction actuellement indiquée par le stick gauche, ou null. */
function stickDirection(pad: PadReading): NavAction | null {
  const [x = 0, y = 0] = pad.axes
  if (Math.abs(x) < STICK_DEADZONE && Math.abs(y) < STICK_DEADZONE) return null
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
}

/** Stick droit vers le haut / le bas : lettre précédente / suivante (mur de jaquettes), ou null. */
function rightStickLetter(pad: PadReading): NavAction | null {
  const [, , x = 0, y = 0] = pad.axes
  if (Math.abs(y) < STICK_DEADZONE || Math.abs(y) < Math.abs(x)) return null
  return y > 0 ? 'nextLetter' : 'prevLetter'
}

/**
 * Les manettes à écouter. Une même manette peut apparaître DEUX fois : par exemple une manette PlayStation
 * lue directement (disposition « non standard » : ses numéros de boutons ne sont pas ceux d'une Xbox,
 * la croix y est le bouton 1 = « retour ») ET la manette Xbox virtuelle que Steam Input crée pour elle.
 * Chaque appui arrivait alors deux fois, avec deux sens différents (la croix validait ET fermait le menu).
 * Règle : si au moins une manette est en disposition standard, on n'écoute que celles-là (ça écarte aussi les
 * récepteurs de clavier sans fil qui se disent « manette », ex. Keychron Link). Sert aussi à « Mes manettes ».
 */
export function usablePads(): PadReading[] {
  const pads = readGamepads()
  const standard = pads.filter((pad) => pad.mapping === 'standard')
  return standard.length > 0 ? standard : pads
}

export function useGamepad(
  onAction: (action: NavAction) => void,
  enabled: boolean,
  options: GamepadOptions
): void {
  const handler = useRef(onAction)
  handler.current = onAction
  // Les réglages sont relus à chaque image : pas besoin de relancer la boucle quand ils changent
  const settings = useRef(options)
  settings.current = options

  useEffect(() => {
    if (!enabled) return
    let frame = 0
    // Actions "enfoncées" à l'image précédente, et moment du prochain déclenchement pour les directions
    let previous = new Set<NavAction>()
    // La page vient de (re)prendre la main : un bouton DÉJÀ enfoncé à ce moment-là ne compte pas, il faut le
    // relâcher d'abord. Sinon le bouton qui a fermé le menu en jeu, ou celui qu'on tenait dans le jeu, comptait
    // comme un nouvel appui à l'ouverture suivante (le menu se refermait tout seul).
    let fresh = true
    const nextRepeat = new Map<NavAction, number>()
    // Délai actuel entre deux répétitions, par direction (il diminue avec l'accélération)
    const currentRate = new Map<NavAction, number>()

    const loop = (): void => {
      frame = requestAnimationFrame(loop)
      // On ignore la manette si la fenêtre n'a pas le focus (ex. un jeu est lancé)
      if (!document.hasFocus()) {
        previous = new Set()
        fresh = true
        return
      }

      const pressed = new Set<NavAction>()
      for (const pad of usablePads()) {
        const family = familyOf(pad)
        pad.buttons.forEach((button, index) => {
          const action = actionFor(family, index)
          if (!action) return
          const down = TRIGGERS.has(index)
            ? button.value >= (previous.has(action) ? TRIGGER_RELEASE : TRIGGER_PRESS)
            : button.pressed
          if (down) {
            pressed.add(action)
            setCurrentFamily(family) // (les légendes montrent les boutons de cette manette)
          }
        })
        const stick = stickDirection(pad)
        if (stick) pressed.add(stick)
        // (seulement en disposition standard : ailleurs, les axes 2 et 3 peuvent être les gâchettes)
        const letter = pad.mapping === 'standard' ? rightStickLetter(pad) : null
        if (letter) pressed.add(letter)
      }

      // On joue à la manette : la flèche de la souris disparaît (elle revient si on bouge la souris)
      if (pressed.size > 0) hidePointerForGamepad()

      if (fresh) {
        fresh = false
        previous = pressed
        return
      }

      const now = performance.now()
      for (const action of pressed) {
        if (!previous.has(action)) {
          // Nouvel appui
          handler.current(action)
          if (DIRECTIONS.includes(action)) {
            nextRepeat.set(action, now + REPEAT_DELAY)
            currentRate.set(action, repeatRateFor(settings.current.speed))
          }
        } else if (DIRECTIONS.includes(action) && now >= (nextRepeat.get(action) ?? Infinity)) {
          // Direction maintenue : répétition
          handler.current(action)
          let rate = currentRate.get(action) ?? repeatRateFor(settings.current.speed)
          if (settings.current.acceleration) {
            rate = Math.max(MIN_REPEAT_RATE, rate * ACCELERATION_FACTOR) // de plus en plus vite
            currentRate.set(action, rate)
          }
          nextRepeat.set(action, now + rate)
        }
      }
      previous = pressed
    }

    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [enabled])
}
