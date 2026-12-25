// Comprend la boîte « Installer » du Riot Client (une page web), lue par windowReader/. Que des règles, comme storeBoxes.ts.
//
// De haut en bas : la croix ; la taille (elle arrive après le reste) et le dossier (un bouton : appuyer dessus ouvre la fenêtre de
// Windows) ; le raccourci ; la langue du jeu ; les mises à jour automatiques ; ce que Riot tient à dire (son anti-triche s'installe
// avec le jeu, TFT avec League of Legends) ; « Installer » ; « Déjà installé ? ».
//
// Riot écrit le dossier DU JEU (« D:\Riot Games\VALORANT\live »). Celui à lui donner est au-dessus (« D:\Riot Games »).

import { normalize } from 'node:path'
import type { WindowNode } from '../windowReader/windowNodes'
import { insideOf, isButton, isSwitch, parseSize, type StoreBox, type StoreOption } from './storeBoxes'
import { isInstallWord } from './storeWords'

/** Riot range tous ses jeux dans un dossier « Riot Games » : il l'ajoute à celui qu'on choisit, s'il n'y est pas déjà */
const RIOT_FOLDER = 'Riot Games' // pas-a-traduire

/** Le joueur choisit « D:\Jeux » : le jeu ira dans « D:\Jeux\Riot Games ». */
export function riotFolderIn(folder: string): string {
  if (folder.toLowerCase().includes(RIOT_FOLDER.toLowerCase())) return folder
  return `${folder.replace(/[\\/]+$/, '')}\\${RIOT_FOLDER}`
}

/** Entre le dossier et « Installer » : la langue, et parfois une bulle d'aide. On n'y touche pas. Plus : sa boîte a changé */
const MAX_OTHER_BUTTONS = 2

/** Le chemin écrit sur ce bouton. (Il est raccourci à l'écran : le vrai est dans sa bulle d'aide.) */
function pathOn(node: WindowNode): string | null {
  const path = node.help || node.name
  return /^[a-z]:[\\/]/i.test(path) ? normalize(path).replace(/\\+$/, '') : null
}

/**
 * « D:\Riot Games\VALORANT\live » → « D:\Riot Games » et « VALORANT ». `roots` : les dossiers où l'on sait que Riot installe (le
 * plus long gagne) ; sinon, on s'arrête à « Riot Games ». null : ce chemin ne ressemble à rien de connu.
 */
export function splitRiotPath(path: string, roots: string[]): { root: string; gameFolder: string } | null {
  const parts = path.split('\\')
  const lengths = roots
    .map((root) => normalize(root).replace(/\\+$/, '').split('\\'))
    .filter((root) => root.every((part, i) => part.toLowerCase() === parts[i]?.toLowerCase()))
    .map((root) => root.length)
  const length = Math.max(0, ...lengths) || parts.findLastIndex((part) => part.toLowerCase().includes(RIOT_FOLDER.toLowerCase())) + 1
  if (length === 0) return null
  const root = parts.slice(0, length).join('\\')
  return { root: length === 1 ? `${root}\\` : root, gameFolder: parts[length] ?? '' }
}

/** Les cases que Gamer Room connaît, par le nom que leur donne le code de la page */
const KNOWN_CHECKS: Record<string, string> = {
  'shortcut-checkbox': 'desktop',
  'install-advanced-options-auto-update-checkbox': 'updates'
}

/**
 * Tout ce qui est écrit à côté d'une case. Son propre nom ne suffit pas : Riot écrit d'abord « Créer un raccourci de bureau pour »,
 * le nom du jeu arrive après, et la case garde parfois l'ancien. La phrase, elle, est toujours à jour.
 */
function labelOf(nodes: WindowNode[], check: WindowNode): string {
  const next = nodes[nodes.indexOf(check) + 1]
  const isItsLabel = next?.kind === 'text' && check.name.split(' ').every((word) => next.name.includes(word))
  return isItsLabel ? next.name : check.name
}

/** Ses cases. Celles que Gamer Room ne connaît pas gardent les mots de Riot. */
function readRiotOptions(nodes: WindowNode[]): StoreOption[] {
  const checks = nodes.filter(isSwitch)
  // (Riot a changé leurs noms ? La 1re est toujours le raccourci du bureau)
  const isRenamed = !checks.some((n) => KNOWN_CHECKS[n.key ?? ''])
  return checks.map((n, i) => {
    const known = KNOWN_CHECKS[n.key ?? ''] ?? (isRenamed && i === 0 ? 'desktop' : null)
    return { node: n.id, id: known ?? `option-${i}`, label: known ? null : labelOf(nodes, n), checked: n.checked === true }
  })
}

/** Ce que Riot tient à dire : un titre, puis une phrase. (« Vanguard », « Vanguard est le système anti-triche de Riot… ») */
function readNotes(texts: string[]): string[] {
  if (texts.length % 2 !== 0) return texts
  return texts.flatMap((title, i) => {
    if (i % 2 !== 0) return []
    const sentence = texts[i + 1]
    return [sentence.toLowerCase().includes(title.toLowerCase()) ? sentence : `${title} · ${sentence}`]
  })
}

export function readRiotBox(nodes: WindowNode[], roots: string[] = []): StoreBox | null {
  if (nodes.some((n) => ['edit', 'list', 'radio', 'link', 'progress'].includes(n.kind))) return null
  const buttons = nodes.filter(isButton)
  const [cross, folder] = buttons
  const install = buttons.at(-2)
  const path = folder ? pathOn(folder) : null
  if (!install || !path || buttons.length < 4 || buttons.length > 4 + MAX_OTHER_BUTTONS || pathOn(cross)) return null
  // (Une fois validée, elle reste un instant : tout est grisé, et un rond tourne à la place du mot « Installer »)
  if (install.enabled && !isInstallWord(install.name)) return null
  const split = splitRiotPath(path, roots)
  if (!split) return null

  const checks = nodes.filter(isSwitch).flatMap((n) => [labelOf(nodes, n), n.name])
  const size = nodes.find((n) => n.kind === 'text' && parseSize(n.name) !== null)
  // Ses phrases : ce qui est écrit entre la langue (le dernier bouton avant « Installer ») et « Installer », sans les mots des cases
  const language = buttons.at(-3)!
  const onLanguage = insideOf(nodes, nodes.indexOf(language))
  const texts = nodes
    .slice(nodes.indexOf(language) + 1 + onLanguage.length, nodes.indexOf(install))
    .filter((n) => n.kind === 'text' && n.name && !checks.includes(n.name))
    .map((n) => n.name)
  return {
    // Le raccourci porte le nom du jeu : « Créer un raccourci de bureau pour VALORANT »
    game: checks[0] ?? '',
    gameFolder: split.gameFolder,
    drives: [],
    folder: { path: split.root, shown: path, browse: folder.id },
    options: readRiotOptions(nodes),
    notes: language === folder ? [] : readNotes(texts),
    downloadBytes: null,
    diskBytes: size ? parseSize(size.name) : null,
    install: { node: install.id, enabled: install.enabled },
    cancel: cross.id
  }
}
