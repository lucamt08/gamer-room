// Clavier virtuel de la manette pour les fenêtres des AUTRES programmes montrées dans le panneau
// (launcherEmbed.ts) : la page de connexion d'un launcher, un code à taper, une recherche…
//
// Le clavier virtuel du hub (renderer/input/virtualKeyboard.ts) écrit dans les champs de Gamer Room. Ici, le
// champ est dans la fenêtre d'un autre programme : Gamer Room ne peut pas y écrire « de l'intérieur ». Il fait
// donc comme si le joueur tapait sur un vrai clavier (wm.typeText, SendInput) : Windows envoie les lettres à la
// fenêtre qui a la main, dans la zone où le joueur a cliqué.
//
//  - Le joueur vise la zone de texte au stick, clique (A), puis ouvre le clavier avec Y (panelGamepad.ts).
//  - Mêmes boutons que le clavier du hub : A = taper · B = fermer · X = effacer · Y = espace · RT = majuscule ·
//    LT = symboles · LB / RB = déplacer le curseur de texte · Menu = Entrée. Une touche « Tab » passe à la zone
//    suivante (identifiant → mot de passe).
//  - Le clavier est une petite fenêtre à part (« #panel-keyboard », components/PanelKeyboard.tsx), posée
//    par-dessus tout, en bas de l'écran (en haut si la zone visée est en bas). Elle ne prend JAMAIS la main
//    (`focusable: false`) : sinon les lettres iraient à elle, pas à la fenêtre du programme.
//
// ⚠️ Ce qui est tapé peut être un mot de passe : chaque lettre est envoyée tout de suite à Windows, Gamer Room
// ne la garde nulle part, ne l'affiche pas et ne l'écrit JAMAIS dans le journal.
// ⚠️ Windows refuse ces frappes vers un programme lancé en administrateur (comme les clics de la manette).

import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import { keyAt, keyboardRows, keyCenter, nextKeyboardPage, upperKey, type KeyboardKey, type PanelKeyboardState } from '@shared/keyboardLayout'
import * as wm from './windowManager'
import { watchRenderer } from './rendererWatch'

/** Taille de la fenêtre du clavier (pixels « 100 % ») : la même place que le clavier du hub */
const WIDTH = 900
const HEIGHT = 392
/** Espace entre le clavier et le bord de l'écran */
const EDGE = 10
/** Durée de l'animation de sortie (styles.css : .vkb-window.leaving) */
const LEAVE_MS = 180
/** Stick ou croix maintenu : premier délai avant de répéter, puis délai entre deux répétitions (ms) */
const REPEAT_DELAY = 360
const REPEAT_RATE = 95
/** Le stick doit être poussé au moins de ça pour compter comme une direction */
const STICK_PUSH = 0.55
/** Le clavier est remis au-dessus de la fenêtre du panneau au moins toutes les TOPMOST_EVERY ms */
const TOPMOST_EVERY = 1_000

type Direction = 'up' | 'down' | 'left' | 'right'

let win: BrowserWindow | null = null
/** La page du clavier a dit qu'elle était prête à dessiner */
let pageReady = false
let ipcReady = false

/** Clavier ouvert : la fenêtre dans laquelle on tape, et ce que le clavier montre */
let open: { target: wm.Hwnd; state: PanelKeyboardState } | null = null
const nextRepeat = new Map<string, number>()
let topmostAt = 0
let hideTimer: NodeJS.Timeout | null = null

export function isPanelKeyboardOpen(): boolean {
  return open !== null
}

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false, // ne prend jamais la main : les lettres vont à la fenêtre du programme
    width: WIDTH,
    height: HEIGHT,
    title: 'Gamer Room · Clavier', // pas-a-traduire
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  })
  window.setAlwaysOnTop(true, 'screen-saver')
  pageReady = false
  window.on('closed', () => {
    if (win !== window) return
    win = null
    pageReady = false
  })
  watchRenderer(window, 'clavier du panneau') // pas-a-traduire
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#panel-keyboard`)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'panel-keyboard' })
  }
  return window
}

/** Branche les messages de la page du clavier (une seule fois). */
function initIpc(): void {
  if (ipcReady) return
  ipcReady = true
  // La page est prête : on lui envoie ce qu'elle doit dessiner, puis on la montre
  ipcMain.on(IPC.panelKeyboardReady, (event) => {
    if (!win || event.sender !== win.webContents) return
    pageReady = true
    show()
  })
  // Clic de souris sur une touche
  ipcMain.on(IPC.panelKeyboardPress, (event, row: unknown, col: unknown) => {
    if (!win || event.sender !== win.webContents || !open) return
    const key = rows()[Number(row)]?.[Number(col)]
    if (!key) return
    open.state = { ...open.state, row: Number(row), col: Number(col) }
    press(key)
    send()
  })
}

/**
 * Où poser le clavier : en bas de l'écran de la fenêtre, ou en haut si `aim` (là où le joueur a cliqué, pixels
 * réels) serait caché dessous.
 */
function place(window: BrowserWindow, target: wm.Hwnd, aim: { x: number; y: number } | null): void {
  const rect = wm.getWindowScreenRect(target)
  const display = screen.getDisplayNearestPoint(
    screen.screenToDipPoint({ x: Math.round((rect.left + rect.right) / 2), y: Math.round((rect.top + rect.bottom) / 2) })
  )
  const area = display.bounds
  const width = Math.min(WIDTH, area.width - 2 * EDGE)
  const x = Math.round(area.x + (area.width - width) / 2)
  const bottomY = area.y + area.height - HEIGHT - EDGE
  // (`aim` est en pixels réels, l'écran d'Electron en pixels « 100 % »)
  const aimY = aim ? screen.screenToDipPoint(aim).y : null
  const hidden = aimY !== null && aimY > bottomY - 40
  window.setBounds({ x, y: hidden ? area.y + EDGE : bottomY, width, height: HEIGHT })
}

/** Les touches de la page affichée. */
function rows(): KeyboardKey[][] {
  return keyboardRows(open?.state.page ?? 'letters', 'window')
}

function send(leaving = false): void {
  if (!win || win.isDestroyed() || !pageReady || !open) return
  win.webContents.send(IPC.panelKeyboard, { ...open.state, leaving })
}

/** Montre la fenêtre du clavier (une fois sa page prête), sans jamais lui donner la main. */
function show(): void {
  if (!win || win.isDestroyed() || !pageReady || !open) return
  send()
  if (!win.isVisible()) win.showInactive()
  wm.setTopmost(wm.hwndFromBuffer(win.getNativeWindowHandle()), true)
  topmostAt = Date.now()
}

/**
 * Ouvre le clavier pour taper dans `target` (la fenêtre montrée dans le panneau). `store` : le nom de son
 * programme, `aim` : là où le joueur a cliqué (le clavier ne se pose pas dessus).
 */
export function openPanelKeyboard(target: wm.Hwnd, store: string, aim: { x: number; y: number } | null): void {
  initIpc()
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = null
  open = { target, state: { page: 'letters', shift: 'off', row: 1, col: 0, store, leaving: false } }
  nextRepeat.clear()
  console.log('[clavier-panneau] Clavier ouvert')
  if (!win || win.isDestroyed()) win = createWindow()
  place(win, target, aim)
  show() // (page pas encore prête : elle le dira, voir initIpc)
}

/** Ferme le clavier (animation de sortie, puis la fenêtre est cachée : elle resservira). */
export function closePanelKeyboard(): void {
  if (!open) return
  send(true)
  open = null
  nextRepeat.clear()
  console.log('[clavier-panneau] Clavier fermé')
  const window = win
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    hideTimer = null
    if (!open && window && !window.isDestroyed()) window.hide()
  }, LEAVE_MS)
}

/** Détruit la fenêtre du clavier (le panneau est fermé : rien ne reste ouvert pour rien). */
export function destroyPanelKeyboard(): void {
  closePanelKeyboard()
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = null
  const window = win
  win = null
  pageReady = false
  if (window && !window.isDestroyed()) window.destroy()
}

// ---------------------------------------------------------------------------------------------------------
//  Taper
// ---------------------------------------------------------------------------------------------------------

/** Les frappes vont à la fenêtre qui a la main : on la donne à celle du panneau si elle ne l'a plus. */
function focusTarget(): void {
  if (!open) return
  const foreground = wm.getForegroundWindow()
  if (foreground !== null && BigInt(foreground) === BigInt(open.target)) return
  wm.bringToFront(open.target)
}

/** Tape un texte dans la fenêtre du programme. ⚠️ Jamais gardé, jamais écrit dans le journal. */
function type(text: string): void {
  focusTarget()
  wm.typeText(text)
}

function tap(vk: number): void {
  focusTarget()
  wm.tapKey(vk)
}

/** Appui sur une touche du clavier (A à la manette, ou clic). */
function press(key: KeyboardKey): void {
  if (!open) return
  const state = open.state
  if (key.text) {
    type(state.shift === 'off' ? key.text : upperKey(key.text))
    if (state.shift === 'once') open.state = { ...state, shift: 'off' }
    return
  }
  switch (key.action) {
    case 'shift':
      // Un appui = la prochaine lettre en majuscule, deux = verrouillée, trois = normal
      open.state = { ...state, shift: state.shift === 'off' ? 'once' : state.shift === 'once' ? 'locked' : 'off' }
      break
    case 'page':
      open.state = { ...state, page: nextKeyboardPage(state.page) }
      break
    case 'backspace':
      tap(wm.VK.backspace)
      break
    case 'space':
      type(' ')
      break
    case 'left':
      tap(wm.VK.left)
      break
    case 'right':
      tap(wm.VK.right)
      break
    case 'tab':
      tap(wm.VK.tab)
      break
    case 'enter':
      tap(wm.VK.enter)
      break
  }
}

/** Déplace la touche choisie. Gauche / droite font le tour de la rangée ; haut / bas gardent la colonne. */
function move(direction: Direction): void {
  if (!open) return
  const all = rows()
  const { row, col } = open.state
  const current = all[row]
  const at = Math.min(col, current.length - 1)
  if (direction === 'left' || direction === 'right') {
    const step = direction === 'right' ? 1 : -1
    open.state = { ...open.state, col: (at + step + current.length) % current.length }
    return
  }
  const nextRow = row + (direction === 'down' ? 1 : -1)
  if (nextRow < 0 || nextRow >= all.length) return
  open.state = { ...open.state, row: nextRow, col: keyAt(all[nextRow], keyCenter(current, at)) }
}

// ---------------------------------------------------------------------------------------------------------
//  La manette (appelé par panelGamepad.ts à chaque vérification, tant que le clavier est ouvert)
// ---------------------------------------------------------------------------------------------------------

/** Une direction est-elle demandée (croix, ou stick gauche poussé franchement) ? */
function wants(pad: wm.PadState, direction: Direction): boolean {
  if (pad[direction]) return true
  // (le stick ne compte que dans sa direction principale : pas de diagonale qui saute deux fois)
  const horizontal = Math.abs(pad.lx) >= Math.abs(pad.ly)
  if (direction === 'left') return horizontal && pad.lx < -STICK_PUSH
  if (direction === 'right') return horizontal && pad.lx > STICK_PUSH
  if (direction === 'up') return !horizontal && pad.ly > STICK_PUSH
  return !horizontal && pad.ly < -STICK_PUSH
}

/** Appui tout neuf, ou bouton maintenu dont c'est l'heure de répéter. */
function repeats(name: string, down: boolean, wasDown: boolean, now: number): boolean {
  if (!down) {
    nextRepeat.delete(name)
    return false
  }
  const due = nextRepeat.get(name)
  if (wasDown && (due === undefined || now < due)) return false
  nextRepeat.set(name, now + (wasDown ? REPEAT_RATE : REPEAT_DELAY))
  return true
}

/**
 * La manette pendant que le clavier est ouvert. `previous` : son état à la vérification d'avant (pour ne
 * compter qu'une fois un bouton enfoncé).
 */
export function panelKeyboardPad(pad: wm.PadState, previous: wm.PadState, now: number): void {
  if (!open) return
  const before = JSON.stringify(open.state)
  const pressed = (button: wm.PadButton): boolean => pad[button] && !previous[button]

  for (const direction of ['up', 'down', 'left', 'right'] as const) {
    if (repeats(direction, wants(pad, direction), wants(previous, direction), now)) move(direction)
  }
  if (pressed('a')) {
    const row = rows()[open.state.row]
    press(row[Math.min(open.state.col, row.length - 1)])
  }
  // X : effacer (maintenu = efface en continu)
  if (repeats('x', pad.x, previous.x, now)) tap(wm.VK.backspace)
  if (pressed('y')) type(' ')
  if (pressed('rt')) press({ label: '⇧', action: 'shift', width: 1 })
  if (pressed('lt')) press({ label: '', action: 'page', width: 1 })
  if (repeats('lb', pad.lb, previous.lb, now)) tap(wm.VK.left)
  if (repeats('rb', pad.rb, previous.rb, now)) tap(wm.VK.right)
  if (pressed('start')) tap(wm.VK.enter)
  if (pressed('b')) return closePanelKeyboard()

  if (JSON.stringify(open.state) !== before) send()
  // Au-dessus de la fenêtre du panneau (elle-même « toujours au-dessus ») : remis tout en haut de temps en temps
  if (win && !win.isDestroyed() && win.isVisible() && now - topmostAt > TOPMOST_EVERY) {
    wm.setTopmost(wm.hwndFromBuffer(win.getNativeWindowHandle()), true)
    topmostAt = now
  }
}

/** Pour le robot testeur (testBridge.ts) : le clavier est-il ouvert, et sur quelle touche ? */
export function describePanelKeyboard(): { ouvert: boolean; visible: boolean; touche: string | null } {
  const row = open ? rows()[open.state.row] : null
  return {
    ouvert: open !== null,
    visible: !!win && !win.isDestroyed() && win.isVisible(),
    touche: open && row ? row[Math.min(open.state.col, row.length - 1)].label : null
  }
}

/**
 * Pour le robot testeur seulement : fait comme si la manette avait fait ça (le robot n'a pas de manette).
 * `key` : le texte d'une touche (« a », « ⌫ », « Entrée »…) sur laquelle appuyer.
 */
export function testPanelKeyboard(key: string): boolean {
  if (!open) return false
  for (const page of ['letters', 'symbols'] as const) {
    const all = keyboardRows(page, 'window')
    for (let r = 0; r < all.length; r++) {
      const c = all[r].findIndex((k) => k.label === key)
      if (c < 0) continue
      if (open.state.page !== page) open.state = { ...open.state, page }
      open.state = { ...open.state, row: r, col: c }
      press(all[r][c])
      send()
      return true
    }
  }
  return false
}
