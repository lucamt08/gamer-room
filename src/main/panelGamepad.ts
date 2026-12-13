// La manette dans les fenêtres des autres programmes (Steam, Epic, une question pendant un lancement…),
// quand elles sont montrées dans le panneau de Gamer Room (launcherEmbed.ts). Ces fenêtres ne savent pas
// lire une manette : Gamer Room fait trois choses à la fois, le joueur prend ce qui lui va le mieux.
//
//  1. SOURIS : stick gauche = le curseur bouge (doucement si on pousse un peu, vite si on pousse fort),
//     A = clic (on peut maintenir pour glisser), X = clic droit, stick droit = molette. Pendant ce temps, le
//     curseur de Windows est invisible (padCursor.ts) : un cadre lumineux entoure l'élément visé, ou devient
//     un petit point entre deux éléments (highlight.ts, updatePointerHighlight).
//  2. BOUTONS DE LA FENÊTRE : Gamer Room lit les boutons (« Oui », « Installer »…, voir windowButtons.ts) et
//     les affiche en gros sous la fenêtre. La croix en choisit un, A appuie dessus.
//  3. Pas de boutons lisibles (la fenêtre « Installer » de Steam ne se laisse pas lire, et ignore le clavier :
//     ni Tab ni les flèches) : la croix fait sauter le curseur par petits pas, pour viser précisément.
// A clique ou appuie sur le gros bouton choisi selon le dernier utilisé (stick ou croix) : l'aide le dit.
//
// B ferme le panneau (comme Échap) ; quand on ne peut pas le fermer (question qui bloque un lancement),
// B = Échap dans la fenêtre (en général « Annuler »).
// Y ouvre le clavier virtuel, pour écrire dans la fenêtre (identifiant, code…) : tant qu'il est ouvert, la
// manette ne pilote que lui (panelKeyboard.ts).
// Menu ☰ ouvre la boîte mail du joueur (« Mes mails », panelMail.ts), pour lire un code reçu par mail.
// Gamer Room peut aussi poser une question (« Où sont tes mails ? ») : ses réponses s'affichent en grosses tuiles
// à la place des boutons de la fenêtre (startPanelChoice) ; la croix choisit, A valide, B annule.
//
// Seulement pendant que le panneau montre une fenêtre et que le joueur est dans Gamer Room : jamais en jeu,
// jamais quand il est allé dans un autre programme. Le code Windows est dans windowManager.ts (section 11).

import type { PanelPadState } from '@shared/types'
import * as wm from './windowManager'
import { isPadConnected, readMergedPad, readSonyLeftStick, startGamepads } from './gamepads'
import { cursorMovedRecently, setCursorMoverTarget, setSonyStick, startCursorMover } from './cursorMover'
import { dismissLauncherPanel, getPanelTarget, sendPanelPadState, setDismissGuard } from './launcherEmbed'
import { listWindowButtons, pressWindowButton, type WindowButton } from './windowButtons'
import { hidePadCursor, showPadCursor } from './padCursor'
import { hideHighlight, showHighlight, showPointDot } from './highlight'
import { findSnapTargets, pickInDirection, type SnapRect } from './snapTargets'
import { maskedTopOf } from './panelMask'
import { closePanelKeyboard, isPanelKeyboardOpen, openPanelKeyboard, panelKeyboardPad } from './panelKeyboard'
import { openPanelMail } from './panelMail'
import { screen } from 'electron'

const TICK = 16 // ms (boutons, croix, molette ; le curseur, lui, a son propre fil plus rapide : cursorWorker.ts)
/** Le stick doit être poussé au moins de ça pour compter (une manette au repos ne revient jamais pile à 0) */
const STICK_DEADZONE = 0.18
/** Molette : crans par seconde, stick droit poussé à fond */
const WHEEL_NOTCHES_PER_SECOND = 14
/** Croix maintenue : premier délai avant de répéter, puis délai entre deux répétitions (ms) */
const REPEAT_DELAY = 380
const REPEAT_RATE = 110
/** Croix sans gros boutons : un pas du curseur = cette part de la fenêtre (au moins CURSOR_STEP_MIN pixels) */
const CURSOR_STEP_FRACTION = 1 / 12
const CURSOR_STEP_MIN = 24
/** Les boutons de la fenêtre sont relus régulièrement (ils changent : page suivante, bouton activé…) */
const BUTTONS_REFRESH = 2_500
/** Juste après un clic ou un appui, on les relit plus vite */
const BUTTONS_REFRESH_AFTER_ACTION = 700

interface Target {
  hwnd: wm.Hwnd
  /** Le nom du programme de la fenêtre (« Steam », « Epic Games »…) */
  store: string
  canClose: boolean
  /** Fenêtre d'un autre programme, appelée par le launcher (navigateur…) : B ramène au launcher */
  summoned: boolean
  /** Fenêtre empruntée à un autre programme (même en train d'être rendue) : on n'y lit jamais les boutons */
  borrowed: boolean
}

let target: Target | null = null
let previous = wm.emptyPadState()
let mode: PanelPadState['mode'] = 'mouse'
let lastTick = Date.now()
/** Morceaux de crans de molette pas encore envoyés */
let carry = { wheel: 0, hwheel: 0 }
/** Croix maintenue : prochaine répétition, par direction */
const nextRepeat = new Map<'up' | 'down' | 'left' | 'right', number>()
/** Bouton de souris enfoncé par A (relâché quand on relâche A) */
let leftHeld = false

let buttons: WindowButton[] = []
let selected = 0
let buttonsDueAt = 0
let buttonsLoading = false
/** Dernier état envoyé à l'interface (pour n'envoyer que les changements) */
let lastSent = ''

/** Question posée par Gamer Room (ses réponses remplacent les boutons de la fenêtre), ou null */
let choice: { title: string; names: string[]; pick: (index: number) => void } | null = null

/**
 * Pose une question au joueur dans le panneau : `names` s'affichent en grosses tuiles sous la fenêtre. `pick`
 * reçoit le numéro de la réponse choisie (manette ou clic). Sans fenêtre dans le panneau, rien n'est demandé.
 */
export function startPanelChoice(title: string, names: string[], pick: (index: number) => void): void {
  if (!target) return
  closePanelKeyboard()
  releaseHeld()
  choice = { title, names, pick }
  selected = 0
  sendState()
}

/** Abandonne la question en cours (B, panneau fermé, autre fenêtre). */
function endChoice(): void {
  if (!choice) return
  choice = null
  selected = 0
}

// Échap (ou « Fermer ») pendant une question : elle est annulée, le panneau reste ouvert
setDismissGuard(() => {
  if (!choice) return false
  endChoice()
  sendState()
  return true
})

let started = false

/** Démarre la surveillance (une seule fois, au démarrage de l'appli). */
export function startPanelGamepad(): void {
  if (started) return
  started = true
  startGamepads()
  startCursorMover()
  setInterval(() => {
    try {
      tick()
    } catch (error) {
      console.error('[manette-panneau] Erreur', error)
    }
  }, TICK)
}

/** Appuie sur un bouton de la fenêtre (numéro dans la liste affichée) : manette (Y) ou clic dans l'interface. */
export async function pressPanelButton(index: number): Promise<void> {
  // Une question de Gamer Room : la tuile est une réponse, pas un bouton de la fenêtre
  if (choice) {
    const asked = choice
    if (!asked.names[index]) return
    endChoice()
    asked.pick(index)
    sendState()
    return
  }
  const t = target
  const button = buttons[index]
  if (!t || !button) return
  selected = index
  console.log(`[manette-panneau] Bouton « ${button.name} » de la fenêtre`)
  // (Une boîte de dialogue Windows doit avoir la main, sinon elle ignore parfois le clic)
  focusTarget(t)
  const result = await pressWindowButton(t.hwnd, button.key)
  if (result === 'pressed') hideCursor() // (le joueur a appuyé sur un gros bouton : plus de curseur à suivre)
  if (result === 'needEnter') {
    // Le bouton a la main au clavier, mais ne sait pas être « appuyé » directement : on tape Entrée
    focusTarget(t)
    wm.tapKey(wm.VK.enter)
  } else if (result === 'failed') {
    console.log('[manette-panneau] Bouton introuvable : liste relue')
  }
  buttonsDueAt = Date.now() + BUTTONS_REFRESH_AFTER_ACTION
  sendState()
}

function tick(): void {
  const now = Date.now()
  const dt = Math.min(0.1, (now - lastTick) / 1000) // (secondes depuis la dernière fois, jamais un grand saut)
  lastTick = now

  const next = getPanelTarget()
  if (!next || !wm.windowExists(next.hwnd)) {
    if (target) stop()
    return
  }
  if (!target || BigInt(target.hwnd) !== BigInt(next.hwnd)) start(next)
  target = next

  // La vraie souris a bougé (le curseur n'est plus là où on l'a mis) : on rend son curseur à Windows.
  // (Pas juste après un déplacement fait par le fil du curseur : c'est lui qui l'a bougé)
  if (cursorShownAt) {
    const cursor = wm.getCursorPos()
    if (cursorMovedRecently(150)) cursorShownAt = cursor
    else if (cursor.x !== cursorShownAt.x || cursor.y !== cursorShownAt.y) hideCursor()
  }

  const pad = readMergedPad()
  if (choice) {
    // Question de Gamer Room : la manette ne fait que choisir une réponse (le stick ne bouge plus le curseur)
    setCursorMoverTarget(null)
    setSonyStick(0, 0)
    handleChoice(pad, now)
  } else if (isPanelKeyboardOpen()) {
    // Clavier virtuel ouvert : la manette n'écrit que dedans (le stick ne bouge plus le curseur)
    setCursorMoverTarget(null)
    setSonyStick(0, 0)
    releaseHeld()
    panelKeyboardPad(pad, previous, now)
    // (le clavier vient d'être fermé : la fenêtre a sans doute changé, nouvelle photo pour la croix)
    if (!isPanelKeyboardOpen()) snapDirtyAt = now + AFTER_CLICK_MS
  } else {
    handleMouse(pad)
    handleWheel(pad, dt)
    handleButtons(pad, now)
    handleDirections(pad, now)
  }
  previous = pad

  // Curseur piloté à la manette : le cadre lumineux le suit (sauf quand on choisit parmi les gros boutons)
  if (cursorShownAt && mode === 'mouse') updatePointerHighlight(next)
  else clearHighlight()

  // (Pas dans une fenêtre empruntée : un navigateur a des dizaines de boutons, onglets, menus, extensions… sans
  // intérêt ici, et leurs noms n'ont rien à faire dans le journal)
  if (now >= buttonsDueAt && !next.borrowed) void refreshButtons(next.hwnd)
  sendState()
}

/** Une nouvelle fenêtre dans le panneau. */
function start(next: Target): void {
  console.log('[manette-panneau] Fenêtre pilotable à la manette')
  closePanelKeyboard() // (il écrivait dans la fenêtre d'avant)
  endChoice()
  releaseHeld()
  target = next
  buttons = []
  selected = 0
  buttonsDueAt = 0 // (lus tout de suite)
  carry = { wheel: 0, hwheel: 0 }
  // Les boutons DÉJÀ enfoncés ne comptent pas comme un nouvel appui : le A qui a ouvert le panneau (« Afficher le
  // launcher ») est souvent encore enfoncé quand la fenêtre arrive. Il cliquait alors au milieu de la fenêtre,
  // où le curseur venait d'être mis (ex. lien vers le site du jeu au milieu du launcher Larian).
  previous = readMergedPad()
  // Nouvelle fenêtre : pas de visée. Le curseur n'est plus mis tout seul au milieu (A y cliquait sans que le
  // joueur ait visé, voir handleButtons) : il apparaît au milieu au premier mouvement du stick (handleMouse).
  hideCursor()
}

/** Plus de fenêtre à piloter (panneau fermé, joueur parti ailleurs). */
function stop(): void {
  closePanelKeyboard()
  endChoice()
  setCursorMoverTarget(null)
  releaseHeld()
  hideCursor()
  target = null
  buttons = []
  previous = wm.emptyPadState()
  nextRepeat.clear()
  lastSent = ''
  sendPanelPadState(null)
}

// ---------------------------------------------------------------------------------------------------------
//  1. Souris
// ---------------------------------------------------------------------------------------------------------

/** Force du stick après la zone morte, de 0 à 1. */
function strength(x: number, y: number, deadzone = STICK_DEADZONE): number {
  const magnitude = Math.min(1, Math.hypot(x, y))
  return magnitude <= deadzone ? 0 : (magnitude - deadzone) / (1 - deadzone)
}

/**
 * Stick gauche : le curseur est bougé par son propre fil (cursorWorker.ts, ≈ 250 fois par seconde, fluide).
 * Ici : on lui dit dans quelle fenêtre, on met le curseur au milieu s'il est ailleurs, et on affiche le
 * curseur façon console.
 */
function handleMouse(pad: wm.PadState): void {
  const t = target
  if (!t) return
  setCursorMoverTarget(wm.getWindowScreenRect(t.hwnd))
  const stick = readSonyLeftStick()
  setSonyStick(stick.x, stick.y)
  if (strength(pad.lx, pad.ly) === 0) return
  const rect = wm.getWindowScreenRect(t.hwnd)
  const cursor = wm.getCursorPos()
  // La souris est ailleurs (sur le fond du hub…) : elle saute d'abord au milieu de la fenêtre. Le curseur
  // est invisible : c'est le cadre lumineux qui montre où l'on vise (updatePointerHighlight)
  if (!inside(rect, cursor.x, cursor.y)) centerCursor(t.hwnd)
  else showPadCursor('invisible')
  cursorShownAt = wm.getCursorPos()
  noteUse('mouse')
}

function handleWheel(pad: wm.PadState, dt: number): void {
  const vertical = strength(0, pad.ry, 0.25)
  const horizontal = strength(pad.rx, 0, 0.25)
  if (!vertical && !horizontal) {
    carry.wheel = 0
    carry.hwheel = 0
    return
  }
  // 120 = un cran de molette ; on envoie par petits bouts (défilement doux dans les pages web)
  carry.wheel += Math.sign(pad.ry) * vertical ** 1.5 * WHEEL_NOTCHES_PER_SECOND * 120 * dt
  carry.hwheel += Math.sign(pad.rx) * horizontal ** 1.5 * WHEEL_NOTCHES_PER_SECOND * 120 * dt
  for (const [key, horizontalWheel] of [['wheel', false], ['hwheel', true]] as const) {
    if (Math.abs(carry[key]) < 30) continue
    const amount = Math.trunc(carry[key])
    carry[key] -= amount
    wm.mouseWheel(amount, horizontalWheel)
  }
  noteUse()
}

/** Où on a mis le curseur la dernière fois, avec le curseur façon console affiché (null = curseur normal) */
let cursorShownAt: { x: number; y: number } | null = null

/**
 * Déplace le curseur pour la manette. Il devient invisible (padCursor.ts) : c'est le cadre lumineux qui
 * montre où l'on est (voir updatePointerHighlight).
 */
function moveCursor(x: number, y: number): void {
  wm.setCursorPos(x, y)
  showPadCursor('invisible')
  cursorShownAt = wm.getCursorPos() // (Windows peut arrondir ou bloquer au bord de l'écran)
}

/** Remet le curseur normal de Windows (et cache le cadre lumineux). */
function hideCursor(): void {
  clearHighlight()
  if (!cursorShownAt) return
  cursorShownAt = null
  hidePadCursor()
}

function centerCursor(hwnd: wm.Hwnd): void {
  const rect = wm.getWindowScreenRect(hwnd)
  moveCursor((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2)
}

// ---------------------------------------------------------------------------------------------------------
//  Boutons de la manette
// ---------------------------------------------------------------------------------------------------------

function pressed(pad: wm.PadState, button: wm.PadButton): boolean {
  return pad[button] && !previous[button]
}

function released(pad: wm.PadState, button: wm.PadButton): boolean {
  return !pad[button] && previous[button]
}

function handleButtons(pad: wm.PadState, now: number): void {
  const t = target
  if (!t) return

  // A : clic (mode souris, maintenu = glisser) ou appui sur le gros bouton choisi (mode boutons)
  if (pressed(pad, 'a')) {
    snapDirtyAt = Date.now() + AFTER_CLICK_MS // (la fenêtre va sans doute changer : nouvelle photo, le cadre suit)
    noteUse()
    if (mode === 'buttons' && buttons.length > 0) {
      void pressPanelButton(selected)
    } else if (!cursorShownAt) {
      // A NE CLIQUE QUE SI LE JOUEUR A VISÉ (stick bougé dans cette fenêtre, curseur affiché). Sinon le clic
      // tombait là où était la souris, sur ce qui s'y trouvait : ex. au milieu du launcher Larian, l'image du jeu
      // = lien vers son site web, ouvert dans le navigateur. L'aide sous la fenêtre dit de viser d'abord.
      console.log('[manette-panneau] A ignoré : le joueur n\'a pas encore visé (stick gauche)')
    } else {
      // (Noté : un clic de la manette peut ouvrir quelque chose, ex. un lien de la fenêtre vers un site web)
      const cursor = wm.getCursorPos()
      console.log(`[manette-panneau] A : clic à (${cursor.x}, ${cursor.y})`)
      wm.mouseButton('left', true)
      leftHeld = true
    }
    buttonsDueAt = now + BUTTONS_REFRESH_AFTER_ACTION
  }
  if (released(pad, 'a') && leftHeld) {
    wm.mouseButton('left', false)
    leftHeld = false
  }

  // X : clic droit
  if (pressed(pad, 'x')) {
    noteUse()
    wm.mouseButton('right', true)
    wm.mouseButton('right', false)
  }

  // B : fermer le panneau, ou Échap dans la fenêtre (question à laquelle il faut répondre)
  if (pressed(pad, 'b')) {
    noteUse()
    if (t.canClose || t.summoned) {
      console.log(t.summoned ? '[manette-panneau] B : retour au launcher' : '[manette-panneau] B : panneau fermé')
      releaseHeld()
      dismissLauncherPanel()
      return
    }
    focusTarget(t)
    wm.tapKey(wm.VK.escape)
  }

  // Menu : « Mes mails », pour lire un code reçu par mail sans quitter Gamer Room
  if (pressed(pad, 'start')) {
    noteUse()
    releaseHeld()
    openPanelMail()
  }

  // Y : le clavier virtuel, pour écrire dans la fenêtre (là où le joueur a cliqué)
  if (pressed(pad, 'y')) {
    noteUse()
    releaseHeld()
    openPanelKeyboard(t.hwnd, t.store, cursorShownAt ? wm.getCursorPos() : null)
  }
}

/** La manette pendant une question de Gamer Room : croix (ou stick) = choisir, A = valider, B = annuler. */
function handleChoice(pad: wm.PadState, now: number): void {
  const asked = choice
  if (!asked) return
  const wants = {
    left: pad.left || pad.up || pad.lx < -0.6,
    right: pad.right || pad.down || pad.lx > 0.6
  }
  for (const direction of ['left', 'right'] as const) {
    if (!wants[direction]) {
      nextRepeat.delete(direction)
      continue
    }
    const due = nextRepeat.get(direction)
    if (due !== undefined && now < due) continue
    nextRepeat.set(direction, now + (due === undefined ? REPEAT_DELAY : REPEAT_RATE * 2))
    selected = (selected + (direction === 'right' ? 1 : -1) + asked.names.length) % asked.names.length
  }
  if (pressed(pad, 'a')) void pressPanelButton(selected)
  else if (pressed(pad, 'b')) endChoice()
}

// ---------------------------------------------------------------------------------------------------------
//  2. Croix directionnelle
// ---------------------------------------------------------------------------------------------------------

/**
 * Gros boutons sous la fenêtre : droite / bas = suivant, gauche / haut = précédent.
 * Sinon : le curseur saute à l'élément le plus proche dans la direction (snapCursor), ou d'un pas s'il n'en voit aucun.
 */
function handleDirections(pad: wm.PadState, now: number): void {
  const t = target
  if (!t) return
  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    if (!pad[direction]) {
      nextRepeat.delete(direction)
      continue
    }
    const first = !previous[direction]
    const due = nextRepeat.get(direction)
    if (!first && (due === undefined || now < due)) continue
    nextRepeat.set(direction, now + (first ? REPEAT_DELAY : REPEAT_RATE))
    if (buttons.length > 0) {
      const forward = direction === 'down' || direction === 'right'
      // (premier appui après la souris : on montre d'abord le bouton choisi, sans avancer)
      if (mode === 'buttons') selected = (selected + (forward ? 1 : -1) + buttons.length) % buttons.length
      noteUse('buttons')
    } else {
      if (!snapCursor(t, direction)) stepCursor(t, direction)
      noteUse('mouse')
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Le cadre lumineux (à la manette, le curseur est invisible : c'est lui qui montre où l'on est)
// ---------------------------------------------------------------------------------------------------------
//
// Les éléments de la fenêtre sont repérés sur une photo (snapTargets.ts). Le cadre :
//  - entoure l'élément sous le curseur (il « s'aimante » dessus quand le stick y arrive) ;
//  - entre deux éléments, devient un petit point lumineux, là où vise le stick ;
//  - à la croix, saute d'élément en élément (snapCursor).

/** Les éléments repérés dans la fenêtre, et quand (une photo coûte ≈ 25 ms : on la garde un moment) */
let snapCache: { hwnd: bigint; at: number; rect: wm.Rect; targets: SnapRect[] } | null = null
/** Après un clic, la fenêtre change (case cochée, page suivante…) : nouvelle photo à ce moment-là (0 = non) */
let snapDirtyAt = 0
/** Délai avant de reprendre une photo après un clic (le temps que la fenêtre se redessine) */
const AFTER_CLICK_MS = 450
/** Pendant que le stick bouge, une nouvelle photo au plus toutes les MOVING_REFRESH_MS */
const MOVING_REFRESH_MS = 700
/** Ce que le cadre montre : un élément, le point lumineux, ou rien */
let shownTarget: SnapRect | 'dot' | null = null
let lastDot: { x: number; y: number } | null = null

/** Les éléments de la fenêtre (photo gardée au plus `maxAge` ms, voir snapCache). */
function snapTargetsFor(t: Target, rect: wm.Rect, maxAge: number): SnapRect[] {
  const now = Date.now()
  const sameWindow =
    snapCache && snapCache.hwnd === BigInt(t.hwnd) && snapCache.rect.left === rect.left && snapCache.rect.top === rect.top &&
    snapCache.rect.right === rect.right && snapCache.rect.bottom === rect.bottom
  const dirty = snapDirtyAt !== 0 && now >= snapDirtyAt
  if (sameWindow && !dirty && now - snapCache!.at < maxAge) return snapCache!.targets
  // (Juste après un clic, on attend que la fenêtre ait changé avant de reprendre une photo)
  if (sameWindow && snapDirtyAt !== 0 && now < snapDirtyAt) return snapCache!.targets
  snapDirtyAt = 0
  // La bande du masque cache le haut de la fenêtre (sa barre de titre) : on n'y cherche rien (voir panelMask.ts)
  const maskedTop = maskedTopOf(t.hwnd)
  const seen = maskedTop !== null && maskedTop > rect.top && maskedTop < rect.bottom ? { ...rect, top: maskedTop } : rect
  const image = wm.captureScreenRect(seen)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const targets = image
    ? findSnapTargets(image, scale).map((r) => ({
        left: r.left + seen.left,
        top: r.top + seen.top,
        right: r.right + seen.left,
        bottom: r.bottom + seen.top
      }))
    : []
  snapCache = { hwnd: BigInt(t.hwnd), at: now, rect, targets }
  return targets
}

/**
 * Le curseur est piloté à la manette (invisible) : le cadre entoure l'élément sous lui, ou devient un point
 * lumineux entre deux éléments. Appelé à chaque vérification.
 */
function updatePointerHighlight(t: Target): void {
  const rect = wm.getWindowScreenRect(t.hwnd)
  const moving = cursorMovedRecently(200)
  const targets = snapTargetsFor(t, rect, moving ? MOVING_REFRESH_MS : Infinity)
  const cursor = wm.getCursorPos()
  const under = targets.find((r) => contains(r, cursor))
  if (under) showElement(under, rect)
  else showDot(cursor, rect)
}

function showElement(element: SnapRect, rect: wm.Rect): void {
  if (shownTarget && shownTarget !== 'dot' && sameRect(shownTarget, element)) return
  shownTarget = element
  void showHighlight(element, rect)
}

function showDot(point: { x: number; y: number }, rect: wm.Rect): void {
  if (shownTarget === 'dot' && lastDot && lastDot.x === point.x && lastDot.y === point.y) return
  shownTarget = 'dot'
  lastDot = point
  void showPointDot(point, rect)
}

function clearHighlight(): void {
  if (!shownTarget) return
  shownTarget = null
  lastDot = null
  hideHighlight()
}

/**
 * La croix « s'accroche » aux éléments de la fenêtre : le curseur (invisible) saute au plus proche dans la
 * direction, le cadre l'entoure. Renvoie false si on n'a repéré aucun élément (la croix fait alors de petits
 * pas). S'il n'y a rien dans cette direction, rien ne bouge.
 */
function snapCursor(t: Target, direction: 'up' | 'down' | 'left' | 'right'): boolean {
  const rect = wm.getWindowScreenRect(t.hwnd)
  const targets = snapTargetsFor(t, rect, 1_500)
  if (targets.length === 0) return false
  // Curseur hors de la fenêtre : on part de son milieu
  let from = wm.getCursorPos()
  if (!inside(rect, from.x, from.y)) from = { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 }
  // L'élément suivant dans cette direction ; s'il n'y en a pas et qu'aucun élément n'est encadré, on encadre
  // au moins celui où est le curseur (premier appui sur la croix)
  const onElement = shownTarget !== null && shownTarget !== 'dot'
  const next = pickInDirection(targets, from, direction) ?? (onElement ? null : targets.find((r) => contains(r, from)) ?? null)
  if (next) {
    moveCursor((next.left + next.right) / 2, (next.top + next.bottom) / 2)
    showElement(next, rect)
  }
  return true
}

function contains(r: SnapRect, p: { x: number; y: number }): boolean {
  return p.x >= r.left && p.x < r.right && p.y >= r.top && p.y < r.bottom
}

function sameRect(a: SnapRect, b: SnapRect): boolean {
  return a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom
}

/** Fait sauter le curseur d'un pas (voir CURSOR_STEP_FRACTION), sans sortir de la fenêtre. */
function stepCursor(t: Target, direction: 'up' | 'down' | 'left' | 'right'): void {
  const rect = wm.getWindowScreenRect(t.hwnd)
  const cursor = wm.getCursorPos()
  if (!inside(rect, cursor.x, cursor.y)) return centerCursor(t.hwnd)
  const step = Math.max(CURSOR_STEP_MIN, Math.round(Math.min(rect.right - rect.left, rect.bottom - rect.top) * CURSOR_STEP_FRACTION))
  const dx = direction === 'left' ? -step : direction === 'right' ? step : 0
  const dy = direction === 'up' ? -step : direction === 'down' ? step : 0
  moveCursor(clamp(cursor.x + dx, rect.left + 2, rect.right - 3), clamp(cursor.y + dy, rect.top + 2, rect.bottom - 3))
}

/** Les touches vont à la fenêtre qui a la main : on la donne à celle du panneau si besoin. */
function focusTarget(t: Target): void {
  const foreground = wm.getForegroundWindow()
  if (foreground !== null && BigInt(foreground) === BigInt(t.hwnd)) return
  wm.bringToFront(t.hwnd)
}

// ---------------------------------------------------------------------------------------------------------
//  3. Boutons de la fenêtre (UI Automation)
// ---------------------------------------------------------------------------------------------------------

async function refreshButtons(hwnd: wm.Hwnd): Promise<void> {
  if (buttonsLoading) return
  buttonsLoading = true
  buttonsDueAt = Date.now() + BUTTONS_REFRESH
  try {
    const list = await listWindowButtons(hwnd)
    if (!target || BigInt(target.hwnd) !== BigInt(hwnd)) return // (la fenêtre a changé entre-temps)
    // On garde le même bouton choisi s'il est toujours là
    const selectedName = buttons[selected]?.name
    const names = list.map((b) => b.name).join(', ')
    if (names !== buttons.map((b) => b.name).join(', ')) {
      console.log(`[manette-panneau] Boutons de la fenêtre : ${names || '(aucun lisible)'}`)
    }
    buttons = list
    const index = selectedName ? list.findIndex((b) => b.name === selectedName) : -1
    selected = index >= 0 ? index : 0
  } finally {
    buttonsLoading = false
    buttonsDueAt = Date.now() + BUTTONS_REFRESH
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Outils
// ---------------------------------------------------------------------------------------------------------

/** La manette vient de servir (et, si on le sait, de quelle façon : la souris ou la croix). */
function noteUse(newMode?: PanelPadState['mode']): void {
  if (newMode) mode = newMode
}

/** Relâche le clic maintenu (jamais un bouton de souris laissé enfoncé). */
function releaseHeld(): void {
  if (!leftHeld) return
  wm.mouseButton('left', false)
  leftHeld = false
}

function sendState(): void {
  const t = target
  if (!t) return
  const state: PanelPadState = {
    connected: isPadConnected(),
    mode: choice ? 'buttons' : mode,
    aimed: cursorShownAt !== null,
    buttons: choice ? choice.names : buttons.map((b) => b.name),
    selected,
    canClose: t.canClose || t.summoned,
    keyboard: isPanelKeyboardOpen(),
    choice: choice?.title ?? null
  }
  const text = JSON.stringify(state)
  if (text === lastSent) return
  lastSent = text
  sendPanelPadState(state)
}

function inside(rect: wm.Rect, x: number, y: number): boolean {
  return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
