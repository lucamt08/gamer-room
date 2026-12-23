// Le masque du panneau des fenêtres : une fenêtre de Gamer Room transparente, posée JUSTE AU-DESSUS de la
// fenêtre d'un autre programme montrée dans le panneau (launcherEmbed.ts). Elle « habille » cette fenêtre :
//  - sa bande du haut CACHE la barre de titre de la fenêtre (son nom, ses boutons réduire / agrandir / croix),
//    et montre à la place l'icône du programme, le titre du panneau et « Fermer » ;
//  - son cadre cache les coins carrés de la fenêtre : on la voit avec des coins arrondis ;
//  - si besoin, il ne laisse voir qu'une PARTIE de la fenêtre (`area`), le reste est caché : la boîte « Installer »
//    d'Epic, dessinée au milieu de sa grande fenêtre (epicInstallBox.ts).
//
// Pourquoi une fenêtre PAR-DESSUS, et pas couper la fenêtre de l'autre programme (SetWindowRgn) ? Essayé :
// Windows 11 enregistre bien la découpe, mais continue d'afficher la barre de titre et peint en noir la partie
// coupée. Une fenêtre ne peut être découpée à l'écran que par son propre programme (docs/decisions/0016-…).
//
// Le masque :
//  - ne prend jamais la main (focusable: false) ; il n'existe que là où il dessine (setShape) : la bande du
//    haut, le cadre et les quatre coins. Partout ailleurs, les clics vont à la fenêtre du dessous ;
//  - la bande du haut ARRÊTE les clics : on ne peut plus attraper la barre ni cliquer sur sa croix sans la voir ;
//  - n'apparaît pas sur les photos de l'écran (setContentProtection) : la croix de la manette (snapTargets.ts)
//    et le bouton « Annuler » d'Epic (epicCancelButton.ts) regardent la VRAIE fenêtre ;
//  - suit la fenêtre dans la pile des fenêtres (wm.placeJustAbove) : jamais par-dessus un autre programme.
// L'interface du masque est components/PanelMask.tsx (même interface que le hub, adresse « #panel-mask »).

import { app, BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { IPC } from '@shared/ipc'
import type { PanelMaskState } from '@shared/types'
import * as wm from './windowManager'

// Tailles en pixels « à 100 % » (agrandies selon l'échelle de Windows)
/** Hauteur de la bande du haut (elle commence au-dessus de la fenêtre si sa barre de titre est plus petite) */
const HEADER = 50
/** Épaisseur du cadre autour de la fenêtre */
const BEZEL = 10
/** Le trou rentre d'autant dans la fenêtre : il cache sa fine bordure grise de Windows 11 */
const INSET = 2
/** Arrondi des coins du trou */
const RADIUS = 14
/** Une « barre de titre » plus haute que ça n'en est pas une (une fenêtre qui répondrait « barre » partout) */
const MAX_TITLE_BAR = 80
/** Durée du fondu de sortie (ms), comme dans PanelMask.tsx */
const FADE_MS = 220
/** Durées (ms) des fondus de PanelMask.tsx, avec un peu de marge : apparition du masque, milieu qui s'efface */
const APPEAR_MS = 220
const UNCOVER_MS = 320

/** Ce qu'il faut savoir de la fenêtre habillée */
export interface MaskTarget {
  hwnd: wm.Hwnd
  title: string
  /** Le .exe du programme (pour son icône), ou null */
  exePath: string | null
  canClose: boolean
  /** La seule partie à laisser voir (pixels réels, depuis le coin en haut à gauche de la fenêtre) ; null = tout */
  area: wm.Rect | null
}

let win: BrowserWindow | null = null
let loaded = false
let pending: PanelMaskState | null = null
let hideTimer: NodeJS.Timeout | null = null
/** La fenêtre habillée, et où était tout à la dernière mise à jour (pour ne rien refaire si rien n'a bougé) */
let current: { hwnd: bigint; visible: wm.Rect; bar: number; bounds: wm.Rect; key: string; cover: boolean; area: wm.Rect | null } | null = null
/**
 * Milieu du masque PLEIN (de la couleur du cadre vide du panneau) : la fenêtre du dessous est cachée. Sert à la
 * faire apparaître et disparaître en fondu (voir revealWindow et recover dans launcherEmbed.ts), au lieu d'un
 * coup : une fenêtre d'un autre programme ne sait pas faire de fondu, le masque le fait pour elle.
 */
let cover = false
/** La dernière fenêtre habillée et la fenêtre sous laquelle le masque se range (pour le refaire après un fondu) */
let last: { target: MaskTarget; reference: wm.Hwnd } | null = null
/** La dernière barre de titre mesurée (on ne la remesure que pour une autre fenêtre, ou une autre taille) */
let barCache: { hwnd: bigint; width: number; height: number; bar: number } | null = null
/** Icônes des programmes (data:…), lues une seule fois */
const icons = new Map<string, string | null>()

function getWindow(): BrowserWindow {
  if (win && !win.isDestroyed()) return win
  const w = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false, // ne prend jamais la main
    skipTaskbar: true,
    hasShadow: false,
    thickFrame: false,
    title: 'Gamer Room — cadre du panneau', // pas-a-traduire
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  })
  w.setContentProtection(true) // pas sur les photos de l'écran (voir en haut)
  w.webContents.once('did-finish-load', () => {
    loaded = true
    if (pending) w.webContents.send(IPC.panelMaskState, pending)
  })
  w.on('closed', () => {
    win = null
    loaded = false
    current = null
  })
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void w.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#panel-mask`)
  } else {
    void w.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'panel-mask' })
  }
  win = w
  return w
}

/**
 * Robot testeur seulement (testBridge.ts) : le masque apparaît sur les photos de l'écran, le temps d'une photo. Sans
 * ça, elles montrent ce qu'il cache (la bibliothèque d'Epic derrière « Installer ») : pas ce que voit le joueur.
 */
export function showMaskOnPhotos(on: boolean): void {
  if (win && !win.isDestroyed()) win.setContentProtection(!on)
}

function send(state: PanelMaskState): void {
  pending = state
  if (win && !win.isDestroyed() && loaded) win.webContents.send(IPC.panelMaskState, state)
}

/** L'icône du programme, lue en arrière-plan (la première fois, le masque s'affiche sans, puis avec). */
function iconOf(exePath: string | null): string | null {
  if (!exePath) return null
  if (icons.has(exePath)) return icons.get(exePath) ?? null
  icons.set(exePath, null)
  app
    .getFileIcon(exePath, { size: 'large' })
    .then((image) => {
      icons.set(exePath, image.isEmpty() ? null : image.toDataURL())
      if (current) current.key = '' // (redessiné avec l'icône à la prochaine mise à jour)
    })
    .catch(() => undefined)
  return null
}

/**
 * Place à laisser au-dessus de la fenêtre (pixels réels) pour la bande du masque : le panneau la réserve
 * (LauncherPanelState.frameTop). Mesure la barre de titre si besoin.
 */
export function maskFrameTop(hwnd: wm.Hwnd): number {
  const { visible, bar, scale } = measure(hwnd)
  const rect = wm.getWindowScreenRect(hwnd)
  return Math.round(headerAbove(bar, scale) * scale) + (visible.top - rect.top)
}

/** Hauteur de la barre de titre de la fenêtre (pixels réels), que la bande du masque cache */
export function maskTitleBar(hwnd: wm.Hwnd): number {
  return measure(hwnd).bar
}

/**
 * Le trou du masque, là où on voit la fenêtre (pixels réels de l'écran) : la fenêtre sans sa barre de titre ni
 * sa fine bordure, ou seulement sa partie `area` (voir MaskTarget). Sert à la photographier (snapshotOf).
 */
export function maskHole(hwnd: wm.Hwnd, area: wm.Rect | null = null): wm.Rect {
  if (area) {
    const rect = wm.getWindowScreenRect(hwnd)
    return { left: rect.left + area.left, top: rect.top + area.top, right: rect.left + area.right, bottom: rect.top + area.bottom }
  }
  const { visible, bar, scale } = measure(hwnd)
  const inset = Math.round(INSET * scale)
  return { left: visible.left + inset, top: visible.top + bar, right: visible.right - inset, bottom: visible.bottom - inset }
}

/** Ce que la bande du masque dépasse au-dessus de la fenêtre (pixels « à 100 % ») */
function headerAbove(bar: number, scale: number): number {
  return Math.max(BEZEL, HEADER - bar / scale)
}

/** Bords visibles, hauteur de la barre de titre (mesurée une fois par fenêtre et par taille), échelle */
function measure(hwnd: wm.Hwnd): { visible: wm.Rect; bar: number; scale: number } {
  const visible = wm.getVisibleWindowRect(hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: visible.left, y: visible.top })).scaleFactor || 1
  const width = visible.right - visible.left
  const height = visible.bottom - visible.top
  const c = barCache
  if (c && c.hwnd === BigInt(hwnd) && c.width === width && c.height === height) return { visible, bar: c.bar, scale }
  const bar = wm.getTitleBarHeight(hwnd, Math.round(MAX_TITLE_BAR * scale))
  barCache = { hwnd: BigInt(hwnd), width, height, bar }
  return { visible, bar, scale }
}

/**
 * Pose (ou remet en place) le masque sur la fenêtre du panneau. Appelé à chaque vérification du panneau
 * (300 ms) et dès que la fenêtre bouge : ne refait que ce qui a changé.
 */
export function showPanelMask(target: MaskTarget, reference: wm.Hwnd = target.hwnd): void {
  last = { target, reference }
  try {
    if (!wm.isWindowShown(target.hwnd)) return hidePanelMask()
    if (hideTimer) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
    const w = getWindow()
    const { visible, bar, scale } = measure(target.hwnd)
    const above = headerAbove(bar, scale)
    // La fenêtre du masque (pixels réels) : la fenêtre + le cadre autour + la bande au-dessus
    const bounds = {
      left: visible.left - Math.round(BEZEL * scale),
      top: visible.top - Math.round(above * scale),
      right: visible.right + Math.round(BEZEL * scale),
      bottom: visible.bottom + Math.round(BEZEL * scale)
    }
    const icon = iconOf(target.exePath)
    const key = `${target.title}|${target.canClose}|${icon ? icon.length : 0}`
    const moved =
      !current ||
      current.cover !== cover ||
      current.bounds.left !== bounds.left ||
      current.bounds.top !== bounds.top ||
      current.bounds.right !== bounds.right ||
      current.bounds.bottom !== bounds.bottom ||
      !sameArea(current.area, target.area)
    const header = Math.round(above + bar / scale)
    const hole = holeIn(bounds, target, header, scale)
    if (moved) {
      const dip = screen.screenToDipRect(null, {
        x: bounds.left,
        y: bounds.top,
        width: bounds.right - bounds.left,
        height: bounds.bottom - bounds.top
      })
      w.setBounds(dip)
      // Le masque n'existe que là où il dessine : ailleurs, les clics vont à la fenêtre du dessous
      const width = dip.width
      const height = dip.height
      const r = RADIUS
      const right = width - hole.right // (bords du trou, depuis le coin en haut à gauche du masque)
      const bottom = height - hole.bottom
      w.setShape(
        cover
          ? [{ x: 0, y: 0, width, height }] // (milieu plein : tout le masque)
          : [
        { x: 0, y: 0, width, height: hole.top }, // la bande du haut
        { x: 0, y: 0, width: hole.left, height }, // le cadre : gauche, droite, bas
        { x: right, y: 0, width: hole.right, height },
        { x: 0, y: bottom, width, height: hole.bottom },
        { x: hole.left, y: hole.top, width: r, height: r }, // les quatre coins (là où l'arrondi cache la fenêtre)
        { x: right - r, y: hole.top, width: r, height: r },
        { x: hole.left, y: bottom - r, width: r, height: r },
        { x: right - r, y: bottom - r, width: r, height: r }
            ]
      )
    }
    if (moved || !current || current.key !== key || !w.isVisible()) {
      send({
        visible: true,
        title: target.title,
        icon,
        canClose: target.canClose,
        header,
        edge: BEZEL + INSET,
        hole,
        partial: !!target.area,
        radius: RADIUS,
        cover
      })
    }
    current = { hwnd: BigInt(target.hwnd), visible, bar, bounds, key, cover, area: target.area }
    if (!w.isVisible()) w.showInactive()
    wm.placeJustAbove(maskHwnd(w), reference)
  } catch (error) {
    console.warn('[masque] Impossible de poser le masque', error)
  }
}

/**
 * Le trou du masque : sa distance à chaque bord du masque (pixels « à 100 % »). Toute la fenêtre sous sa barre de
 * titre, ou seulement sa partie `area`.
 */
function holeIn(bounds: wm.Rect, target: MaskTarget, header: number, scale: number): PanelMaskState['hole'] {
  const edge = BEZEL + INSET
  if (!target.area) return { left: edge, top: header, right: edge, bottom: edge }
  const seen = maskHole(target.hwnd, target.area)
  // (Arrondi vers l'intérieur : jamais une ligne de ce qui doit rester caché)
  return {
    left: Math.max(edge, Math.ceil((seen.left - bounds.left) / scale)),
    top: Math.max(header, Math.ceil((seen.top - bounds.top) / scale)),
    right: Math.max(edge, Math.ceil((bounds.right - seen.right) / scale)),
    bottom: Math.max(edge, Math.ceil((bounds.bottom - seen.bottom) / scale))
  }
}

function sameArea(a: wm.Rect | null, b: wm.Rect | null): boolean {
  if (!a || !b) return a === b
  return a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom
}

function maskHwnd(w: BrowserWindow): wm.Hwnd {
  return wm.hwndFromBuffer(w.getNativeWindowHandle())
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Apparition, étape 1 : le masque se pose, milieu PLEIN, par-dessus `reference` (le hub : la fenêtre est encore
 * cachée derrière lui). Il a l'air du cadre vide du panneau : rien ne change à l'écran.
 */
export async function showPanelMaskCovering(target: MaskTarget, reference: wm.Hwnd): Promise<void> {
  cover = true
  showPanelMask(target, reference)
  await wait(APPEAR_MS)
}

/** Apparition, étape 2 : la fenêtre passe devant le hub, juste SOUS le masque (encore invisible). */
export function raiseUnderMask(hwnd: wm.Hwnd): void {
  if (!win || win.isDestroyed()) return
  const mask = maskHwnd(win)
  wm.placeBehind(hwnd, mask)
  // (Rangée sous une fenêtre « toujours au-dessus », elle l'est devenue aussi ; sinon, on l'y met)
  if (!wm.isTopmost(hwnd)) {
    wm.setTopmost(hwnd, true)
    wm.placeJustAbove(mask, hwnd)
  }
}

/** Apparition, étape 3 : le milieu du masque s'efface en fondu, la fenêtre apparaît. */
export async function uncoverPanelWindow(): Promise<void> {
  if (!current || !pending) return
  cover = false
  send({ ...pending, cover: false })
  await wait(UNCOVER_MS)
  // Puis le masque se réduit à ses bords : les clics vont de nouveau à la fenêtre
  if (current && last && !cover) showPanelMask(last.target, last.target.hwnd)
}

/** L'inverse : le milieu du masque se remplit en fondu (la fenêtre va être cachée ou fermée). */
export async function coverPanelWindow(): Promise<void> {
  if (!current || !pending || !win || win.isDestroyed()) return
  cover = true
  const w = win
  const { width, height } = w.getBounds()
  w.setShape([{ x: 0, y: 0, width, height }])
  current.cover = true
  send({ ...pending, cover: true })
  await wait(APPEAR_MS)
}

/**
 * Retire le masque (fondu court). `instant` : tout de suite, sans fondu (à la fermeture du panneau, la vitrine
 * se rétracte dans son bouton : un masque qui s'effacerait sur place, à côté, se verrait).
 */
export function hidePanelMask(instant = false): void {
  cover = false
  if (!win || win.isDestroyed() || !current) return
  const w = win
  current = null
  if (pending) send({ ...pending, visible: false })
  if (hideTimer) clearTimeout(hideTimer)
  // Tout de suite : la fenêtre du masque est réduite à 1 pixel (transparent) le temps que la page s'efface, puis
  // cachée. Pas setOpacity : sur une fenêtre transparente, Electron ne la remontrait plus ensuite (le masque
  // avait disparu, on voyait la vraie barre de titre de Steam). Pas hide() tout de suite non plus : Windows
  // remontre la DERNIÈRE image d'une fenêtre qui réapparaît, il faut qu'elle soit vide.
  if (instant) w.setShape([{ x: 0, y: 0, width: 1, height: 1 }])
  hideTimer = setTimeout(() => {
    hideTimer = null
    if (!current && !w.isDestroyed()) w.hide()
  }, FADE_MS)
}

/**
 * La partie de cette fenêtre que le joueur voit (pixels réels de l'écran) : tout, sauf ce que le masque cache (sa
 * barre de titre sous la bande du haut, ou tout ce qui est autour de `area`). La manette ne vise que là (sinon elle
 * pouvait viser la croix de la fenêtre, invisible sous la bande).
 */
export function seenPartOf(hwnd: wm.Hwnd): wm.Rect {
  const rect = wm.getWindowScreenRect(hwnd)
  if (!current || current.hwnd !== BigInt(hwnd)) return rect
  if (current.area) return maskHole(hwnd, current.area)
  const top = current.visible.top + current.bar
  return top > rect.top && top < rect.bottom ? { ...rect, top } : rect
}
