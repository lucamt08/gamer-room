// Comprend la fenêtre « Installation de Hearthstone » de Battle.net : une fenêtre à part (pas une page web), lue ENTIÈRE par
// windowReader/. Que des règles, comme storeBoxes.ts.
//
// De haut en bas : le dossier du jeu et « Changer de répertoire » ; les langues ; deux cases (mises à jour automatiques, raccourci) ;
// la place qu'il faut (« Calcul de la taille », puis « 16,10 Go requis ») ; et « Commencer l'installation »… ou « Continuer », s'il
// reste une page (le contenu du jeu) : celle-là est pour le joueur. Pas de bouton « Annuler » : seulement la croix de la fenêtre.
//
// Battle.net donne un nom à chacun de ces éléments (WindowNode.key), le même dans toutes les langues : ils sont reconnus à la fin de
// ce nom (« ….installLocationFrame.buttonChange »). Si une mise à jour les change, à leurs mots (storeWords.ts). Au moindre doute :
// null, et Gamer Room montre la vraie fenêtre.

import { basename, dirname, normalize } from 'node:path'
import type { WindowNode } from '../windowReader/windowNodes'
import { samePath } from './places'
import { findSize, isButton, isSwitch, type BusyBox, type StoreBox, type StoreOption } from './storeBoxes'
import { isChangeFolderWord, isStartWord } from './storeWords'

/** Les noms que Battle.net donne à ses éléments */
const FOLDER = 'editInstallDir'
const CHANGE_FOLDER = 'buttonChange'
const START = 'buttonConfirm'
/** Le rond qui tourne : elle vient de s'ouvrir, le reste arrive (une demi-seconde) */
const SPINNER = 'spinnerButton'
const KNOWN_CHECKS: Record<string, string> = { chkAutoUpdate: 'updates', chkDesktopShortcut: 'desktop' }

/** « InstallDialog.….checkboxFrame.chkAutoUpdate » → « chkAutoUpdate » */
const keyOf = (node: WindowNode): string => node.key?.split('.').at(-1) ?? ''

/** L'élément qui porte ce nom. Aucun : ceux que ses mots désignent. */
function named(nodes: WindowNode[], key: string, isIt: (node: WindowNode) => boolean): WindowNode[] {
  const found = nodes.filter((n) => keyOf(n) === key)
  return found.length > 0 ? found : nodes.filter(isIt)
}

/** Le chemin écrit ici (un texte, ou une zone en lecture seule), ou null. « D:\Hearthstone\ » → « D:\Hearthstone » */
function pathOn(node: WindowNode): string | null {
  const path = [node.value, node.name].find((text) => text && /^[a-z]:[\\/]/i.test(text))
  if (!path) return null
  const plain = normalize(path)
  return plain.length > 3 ? plain.replace(/\\+$/, '') : plain
}

/**
 * Le dossier à lui redonner. Il écrit d'habitude celui DU JEU (« D:\Hearthstone ») : c'est alors celui d'au-dessus (« D:\ »).
 * `roots` : les dossiers où l'on sait qu'il installe.
 */
function rootOf(path: string, title: string, roots: string[]): string {
  const isRoot = (folder: string): boolean => roots.some((root) => samePath(root, folder))
  if (isRoot(path)) return path
  const [firstWord] = basename(path).toLowerCase().split(' ')
  return isRoot(dirname(path)) || title.toLowerCase().includes(firstWord) ? dirname(path) : path
}

/** Ses cases. Celles que Gamer Room ne connaît pas gardent les mots de Battle.net. */
function readChecks(nodes: WindowNode[]): StoreOption[] {
  return nodes.filter(isSwitch).map((n, i) => {
    const known = KNOWN_CHECKS[keyOf(n)]
    return { node: n.id, id: known ?? `option-${i}`, label: known ? null : n.name, checked: n.checked === true }
  })
}

export function readBattleNetBox(nodes: WindowNode[], roots: string[] = []): StoreBox | BusyBox | null {
  const title = nodes[0]?.name ?? ''
  if (!title || nodes.some((n) => n.kind === 'radio' || n.kind === 'progress' || n.password)) return null
  const install = named(nodes, START, (n) => isButton(n) && isStartWord(n.name))
  const browse = named(nodes, CHANGE_FOLDER, (n) => isButton(n) && isChangeFolderWord(n.name))
  const shown = named(nodes, FOLDER, (n) => pathOn(n) !== null).map(pathOn).find((path) => path !== null)
  if (!shown && install.length === 1 && nodes.some((n) => keyOf(n) === SPINNER)) return { busy: title }
  if (install.length !== 1 || browse.length !== 1 || !shown) return null
  const size = nodes.filter((n) => n.kind === 'text').map((n) => findSize(n.name)).find((bytes) => bytes !== null)
  return {
    game: title,
    drives: [],
    folder: { path: rootOf(shown, title, roots), shown, browse: browse[0].id },
    options: readChecks(nodes),
    downloadBytes: null,
    diskBytes: size ?? null,
    install: { node: install[0].id, enabled: install[0].enabled },
    cancel: null
  }
}
