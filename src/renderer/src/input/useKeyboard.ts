// Transforme les touches du clavier en actions de navigation.
import { useEffect, useRef } from 'react'
import type { NavAction } from './actions'
import { isTextField } from './virtualKeyboard'

const KEYS: Record<string, NavAction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'confirm',
  Escape: 'back',
  e: 'edit',
  c: 'cover',
  p: 'settings',
  a: 'add',
  i: 'details',
  PageUp: 'prevLibrary',
  PageDown: 'nextLibrary',
  z: 'zoom'
}

/**
 * La lettre d'une touche. Avec un clavier russe (ou tout alphabet non latin), la touche E donne « у » : on lit alors la
 * PLACE de la touche (`event.code` = « KeyE »), sinon aucun raccourci à lettre ne marcherait.
 */
function keyOf(event: KeyboardEvent): string {
  if (event.key.length !== 1) return event.key
  const key = event.key.toLowerCase()
  const place = /^Key([A-Z])$/.exec(event.code)?.[1]
  return place && /\p{L}/u.test(key) && !/\p{Script=Latin}/u.test(key) ? place.toLowerCase() : key
}

/**
 * L'action d'une touche. Tab = bibliothèque suivante, Maj+Tab = précédente.
 * Une autre lettre ou un chiffre = 'letter' (dans le mur de jaquettes : aller aux jeux qui commencent par elle).
 */
function actionFor(event: KeyboardEvent): NavAction | undefined {
  if (event.key === 'Tab') return event.shiftKey ? 'prevLibrary' : 'nextLibrary'
  const key = keyOf(event)
  return KEYS[key] ?? (/^[a-z0-9]$/.test(key) ? 'letter' : undefined)
}

/**
 * Vrai si l'utilisateur est en train d'écrire dans un champ texte. (Une jauge ou une case à cocher n'est pas un champ
 * texte : ses flèches passent par la navigation des fenêtres, comme à la manette, et Page↑ / Page↓ changent de
 * rubrique au lieu de faire sauter la jauge.)
 */
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement || isTextField(target instanceof Element ? target : null)
}

/**
 * `onAction` peut renvoyer `false` : « je n'en fais rien », la touche garde alors son effet normal
 * (ex. Tab dans une fenêtre Paramètres passe au champ suivant au lieu de changer de bibliothèque).
 */
export function useKeyboard(
  onAction: (action: NavAction, key: string) => boolean | void,
  enabled: boolean
): void {
  // On garde la dernière version de la fonction sans réabonner l'écouteur
  const handler = useRef(onAction)
  handler.current = onAction

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent): void => {
      // (japonais, chinois : pendant qu'on choisit ses caractères, Entrée, Échap et les flèches vont à Windows)
      if (event.isComposing) return
      // Ctrl+F : Rechercher un jeu (même depuis un champ de texte)
      if (event.ctrlKey && !event.altKey && keyOf(event) === 'f') {
        if (handler.current('search', event.key) !== false) event.preventDefault()
        return
      }
      // Ctrl+← / Ctrl+→ : page de gauche / de droite du hub (pages/hubPages.ts), comme LT / RT à la manette.
      // (Pas dans un champ de texte : Ctrl+flèche y saute d'un mot.)
      if (event.ctrlKey && !event.altKey && !event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        if (isTyping(event.target)) return
        if (handler.current(event.key === 'ArrowLeft' ? 'pagePrev' : 'pageNext', event.key) !== false) event.preventDefault()
        return
      }
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const action = actionFor(event)
      if (!action) return

      // Dans un champ texte, on laisse les touches normales fonctionner
      // (sauf Échap pour fermer, et haut/bas pour changer de champ).
      if (isTyping(event.target)) {
        if (!['back', 'up', 'down'].includes(action)) return
      }
      // Entrée gardée enfoncée : Windows la répète. Un seul « valider » (sinon l'avant-lancement, LaunchStage.tsx,
      // s'ouvrait puis lançait le jeu tout seul). La touche M aussi : le menu sur le côté s'ouvrait et se refermait sans fin.
      if (event.repeat && (action === 'confirm' || (action === 'letter' && keyOf(event) === 'm'))) {
        event.preventDefault()
        return
      }
      if (handler.current(action, keyOf(event)) !== false) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
