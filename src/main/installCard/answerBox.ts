// pas-a-traduire: tout le fichier (ce qui coince va seulement dans le journal)
// Fait les choix du joueur dans la boîte « Installer » du magasin, cachée derrière Gamer Room, AU MOMENT où il les fait dans la carte
// (storeCard.ts). Toujours pareil : lire la boîte, changer une chose, la relire, et ne dire « c'est fait » que si elle a changé.
//
//  - un disque (Steam) : on appuie dessus. Ses mots ne disent pas lequel est choisi : un appui accepté suffit (chosenDrive.ts) ;
//  - un dossier (Epic, Riot, Battle.net) : « Parcourir » ouvre la fenêtre de Windows pour choisir un dossier. On y écrit le dossier et
//    on la valide, invisible du début à la fin (folderWindow.ts) : le joueur, lui, l'a choisi chez nous ;
//  - une case : on appuie dessus, si elle n'est pas déjà comme le joueur la veut ;
//  - « Installer » : seulement si la boîte dit la même chose que la carte (c'est storeCard.ts qui compare).
//
// Chaque fonction renvoie ce qui a coincé (pour le journal), ou null : c'est fait.

import { FolderAsk } from '../folderWindow'
import { isWindowExeOfStore } from '../knownLaunchers'
import { neverInstall } from '../testProfile'
import { pressNode, toggleNode, whenReaderRests } from '../windowReader'
import * as wm from '../windowManager'
import type { CreatedFolders } from './createdFolders'
import { isInside, samePath } from './places'
import type { StoreBox } from './storeBoxes'

/** Temps laissé à la page du magasin pour se redessiner après un appui (ms) */
const REDRAW_MS = 150
/** … et pour qu'une case change vraiment (ms) */
const OPTION_MS = 1_200
/** Temps laissé à la fenêtre de dossier pour s'ouvrir, puis au dossier pour changer dans la boîte (ms) */
const FOLDER_OPEN_MS = 4_000
const FOLDER_SHOWN_MS = 4_000
/** Le dossier choisi est celui qui était déjà écrit : rien ne va changer, on n'attend pas plus (ms) */
const SAME_FOLDER_MS = 500
/** « Installer » est encore grisé (le magasin calcule la place…) : on lui laisse ce temps (ms) */
const GREY_MS = 4_000

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Attend que `look` donne quelque chose (null : rien, au bout de `maxMs`). */
export async function until<T>(look: () => T | null | Promise<T | null>, maxMs: number, every = 60): Promise<T | null> {
  const end = Date.now() + maxMs
  for (;;) {
    const found = await look()
    if (found !== null || Date.now() > end) return found
    await wait(every)
  }
}

/** Annule cette boîte : son bouton « Annuler », ou sa fenêtre entière si elle n'en a pas. */
export async function dismissBox(hwnd: bigint, cancel: number | null): Promise<boolean> {
  if (cancel !== null) return pressNode(hwnd, cancel)
  await whenReaderRests()
  wm.requestCloseWindow(hwnd)
  return true
}

export interface BoxToAnswer {
  store: string
  /** La fenêtre où se trouve la boîte */
  hwnd: bigint
  /** Relit la boîte (null : elle n'est plus là, ou on ne la comprend plus) */
  read: () => Promise<StoreBox | null>
  /** Le joueur a annulé entre-temps : ne plus toucher à rien */
  stopped: () => boolean
  /** La fenêtre de dossier a pris la main, même invisible : Gamer Room la reprend (sinon « Entrée » irait dedans) */
  keepFocus: () => void
}

/** Steam : ce disque-là. */
export async function chooseDrive(target: BoxToAnswer, letter: string): Promise<string | null> {
  // (Deux essais : la page s'est peut-être redessinée entre la lecture et l'appui)
  for (let tries = 0; tries < 2 && !target.stopped(); tries++) {
    const drive = (await target.read())?.drives.find((d) => d.letter === letter)
    if (!drive) return `le disque ${letter} n'est pas dans la boîte`
    if (await pressNode(target.hwnd, drive.node)) {
      await wait(REDRAW_MS)
      return null
    }
  }
  return "le disque n'a pas répondu"
}

/** Une case. */
export async function setOption(target: BoxToAnswer, id: string, checked: boolean): Promise<string | null> {
  const find = async (): Promise<StoreBox['options'][number] | null> => (await target.read())?.options.find((o) => o.id === id) ?? null
  for (let tries = 0; tries < 2 && !target.stopped(); tries++) {
    const option = await find()
    if (!option) return "cette case n'est plus dans la boîte"
    if (option.checked === checked) return null
    if (!(await toggleNode(target.hwnd, option.node))) continue
    if (await until(async () => ((await find())?.checked === checked ? true : null), OPTION_MS)) return null
  }
  return "la case n'a pas changé"
}

/** Epic, Riot, Battle.net : ce dossier-là, par la fenêtre « Choisir un dossier » de Windows. Créé s'il n'existe pas. */
export async function chooseFolder(target: BoxToAnswer, folder: string, created: CreatedFolders): Promise<string | null> {
  const before = (await target.read())?.folder
  if (!before) return "le dossier n'est plus dans la boîte"
  if (samePath(before.path, folder)) return null
  if (!(await created.make(folder))) return 'ce dossier ne peut pas être créé'
  if (target.stopped()) return 'annulé'
  // (Windows garde parfois sa fenêtre d'avant, cachée : c'est la nouvelle qu'il nous faut, ou celle-là si elle ressert)
  const old = folderWindowsOf(target.store, true).map(BigInt)
  const isNew = (hwnd: wm.Hwnd): boolean => !old.includes(BigInt(hwnd)) || wm.isWindowShown(hwnd)
  // (Sans attendre qu'il réponde : certains programmes ne rendent la main qu'une fois leur fenêtre de dossier refermée)
  void pressNode(target.hwnd, before.browse)
  // (Même annulé entre-temps, on l'attend : elle vient, et il faut la refermer)
  const window = await until(() => folderWindowsOf(target.store, true).find(isNew) ?? null, FOLDER_OPEN_MS, 15)
  if (window === null) return "la fenêtre de dossier ne s'est pas ouverte"
  const ask = new FolderAsk(window)
  const guard = setInterval(target.keepFocus, 30)
  try {
    await ask.answer(target.stopped() ? null : folder)
    // (Toujours là : elle a refusé ce dossier)
    if (wm.isWindowShown(window)) {
      await ask.close()
      return 'la fenêtre de dossier a refusé ce dossier'
    }
  } finally {
    clearInterval(guard)
    target.keepFocus()
  }
  const answeredAt = Date.now()
  const changed = await until(async () => {
    if (target.stopped()) return false
    const now = (await target.read())?.folder
    if (!now || !isInside(now.shown, folder)) return null
    return !samePath(now.shown, before.shown) || Date.now() - answeredAt >= SAME_FOLDER_MS ? true : null
  }, FOLDER_SHOWN_MS)
  return changed ? null : "le dossier n'a pas changé dans la boîte"
}

/** « Installer », dès qu'il n'est plus grisé. (Pendant les essais du robot, jamais : « Annuler », la suite est la même.) */
export async function pressInstall(target: BoxToAnswer): Promise<string | null> {
  const box = await until(async () => {
    const now = await target.read()
    return !now || target.stopped() || now.install.enabled ? { now } : null
  }, GREY_MS)
  if (!box) return '« Installer » est grisé (pas assez de place ?)'
  if (!box.now || target.stopped()) return 'la boîte a changé'
  if (neverInstall) console.log('[installer] Essai : « Annuler » à la place de « Installer »')
  const pressed = await (neverInstall ? dismissBox(target.hwnd, box.now.cancel) : pressNode(target.hwnd, box.now.install.node))
  return pressed ? null : "« Installer » n'a pas répondu"
}

function folderWindowsOf(store: string, soon = false): wm.Hwnd[] {
  return wm.listFolderWindows((pid) => isWindowExeOfStore(store, wm.getProcessPath(pid)), soon)
}

/** Ferme une fenêtre « Choisir un dossier » restée ouverte. */
export function closeFolderWindows(store: string): void {
  for (const window of folderWindowsOf(store)) wm.cancelFolderWindow(window)
}
