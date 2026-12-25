// Comprend la boîte « Installer » de Steam et d'Epic, lue par windowReader/ : où sont les disques, le dossier, les cases à
// cocher, « Installer » et « Annuler ». Rien d'autre ici que des règles : pas de Windows, pas de fenêtre. (Riot : riotBox.ts,
// Battle.net : battleNetBox.ts.)
//
// Les règles ne dépendent JAMAIS de la langue du magasin (Steam existe en 30 langues) :
//  - le bouton qui installe porte le même nom que la boîte (« Installer » / « Installer », « Install » / « Install ») ;
//    chez Epic, la boîte s'appelle « Installer Limbo » (« Limbo installieren » en allemand) : son nom est dedans ;
//  - le nom du jeu est le premier texte de la boîte de Steam ; chez Epic, c'est ce qui reste de son titre ;
//  - « Annuler » est à côté de lui ;
//  - un disque a sa lettre entre parenthèses (« Disque local (C:) ») ; celui que Steam préfère a une étoile (une image en plus).
//
// Et surtout : s'il y a dans la boîte UN bouton qu'on ne connaît pas, on ne la comprend pas (null). Gamer Room montre alors la
// vraie fenêtre, comme avant. Il n'appuie jamais sur un bouton dont il n'est pas sûr.

import type { WindowNode } from '../windowReader/windowNodes'

export interface StoreDrive {
  node: number
  /** « C: » */
  letter: string
  name: string | null
  /** Sa place libre, écrite par Steam (octets) */
  freeBytes: number | null
  /** Le disque préféré du joueur dans Steam (son étoile) */
  starred: boolean
  /** Où il est à l'écran (chosenDrive.ts : est-ce lui qui est choisi ?) */
  rect: WindowNode['rect']
}

export interface StoreOption {
  node: number
  id: string
  /** Le texte du magasin, ou null si Gamer Room sait ce que c'est (il l'écrit alors dans SA langue) */
  label: string | null
  checked: boolean
}

/** Une boîte « Installer » comprise. Les `node` sont les numéros à donner au lecteur pour appuyer. */
export interface StoreBox {
  /** Le nom du jeu, écrit par le magasin (parfois au milieu d'une phrase, voir boxGame.ts) */
  game: string
  /** Riot : le nom du dossier du jeu, toujours en anglais (celui du jeu peut être en chinois) */
  gameFolder?: string
  drives: StoreDrive[]
  /**
   * Epic, Riot, Battle.net : le dossier d'installation. `shown` : comme il est écrit, souvent celui DU JEU (« D:\Riot Games\VALORANT\live ») ;
   * `path` : celui à leur redonner pour retomber au même endroit (« D:\Riot Games ») ; `browse` : leur bouton « Parcourir ».
   */
  folder: { path: string; shown: string; browse: number } | null
  options: StoreOption[]
  /** Ce que le magasin tient à dire (Riot : son anti-triche s'installe avec le jeu), dans SA langue */
  notes?: string[]
  downloadBytes: number | null
  diskBytes: number | null
  install: { node: number; enabled: boolean }
  /** « Annuler », ou la croix. null : il n'y en a pas, c'est sa fenêtre qui se ferme (Battle.net) */
  cancel: number | null
}

/** Sa boîte est ouverte, mais encore vide : elle se remplit (Battle.net). `busy` : le nom du jeu */
export interface BusyBox {
  busy: string
}

const UNITS: Record<string, number> = { k: 1, м: 2, m: 2, к: 1, g: 3, г: 3, t: 4, т: 4 }

/** « 1,48 GO », « 84 Mo », « 1 234.5 MB », « 560,0 ГБ » → octets. null : ce n'est pas une taille. */
export function parseSize(text: string): number | null {
  const match = /^([\d.,\s]*\d)\s*([kmgtкмгт])\p{L}{0,2}$/iu.exec(text.trim())
  if (!match) return null
  const digits = match[1].replace(/\s/g, '')
  // Le dernier signe est la virgule des décimales, sauf s'il est suivi de 3 chiffres (« 1.234 Mo » : des milliers)
  const last = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'))
  const decimals = last >= 0 ? digits.slice(last + 1) : ''
  const whole = (last >= 0 && decimals.length !== 3 ? digits.slice(0, last) : digits).replace(/[.,]/g, '')
  const value = Number(decimals && decimals.length !== 3 ? `${whole || '0'}.${decimals}` : whole)
  return Number.isFinite(value) ? Math.round(value * 1024 ** UNITS[match[2].toLowerCase()]) : null
}

/** La taille écrite dans une phrase : « 31,4 Go requis », « Требуется 31,4 ГБ » → octets, ou null. */
export function findSize(text: string): number | null {
  const size = /\d[\d.,\s]*[kmgtкмгт][a-zа-я]{0,2}(?![a-zа-я])/iu.exec(text)?.[0]
  return size ? parseSize(size) : null
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Ce que le joueur peut toucher (un interrupteur est un bouton avec le rôle « switch »). */
export const isSwitch = (n: WindowNode): boolean => n.kind === 'checkbox' || n.role === 'switch'
export const isButton = (n: WindowNode): boolean => n.kind === 'button' && !isSwitch(n)
const isOther = (n: WindowNode): boolean => n.kind === 'list' || n.kind === 'radio' || n.kind === 'link' || n.kind === 'progress'

/** Tout ce qui est DANS cet élément. */
export function insideOf(nodes: WindowNode[], at: number): WindowNode[] {
  const inside: WindowNode[] = []
  for (let i = at + 1; i < nodes.length && nodes[i].depth > nodes[at].depth; i++) inside.push(nodes[i])
  return inside
}

/** Les cases que Gamer Room connaît, dans l'ordre où le magasin les met. Un autre nombre : on garde le texte du magasin. */
export function readOptions(nodes: WindowNode[], known: string[]): StoreOption[] {
  const found = nodes.filter(isSwitch)
  return found.map((n, i) => ({
    node: n.id,
    id: found.length === known.length ? known[i] : `option-${i}`,
    label: found.length === known.length ? null : n.name,
    checked: n.checked === true
  }))
}

/** La boîte de Steam : ses disques, deux raccourcis, et une taille. */
export function readSteamBox(nodes: WindowNode[]): StoreBox | null {
  const title = nodes[0]?.name ?? ''
  if (!title || nodes.some((n) => isOther(n) || n.kind === 'edit')) return null
  const buttons = nodes.filter(isButton)
  const cancel = buttons.at(-1)
  const install = buttons.at(-2)
  if (!cancel?.name || !install || !same(install.name, title)) return null
  const drives: StoreDrive[] = []
  for (const button of buttons.slice(0, -2)) {
    const letter = /\(([A-Z]:)\\?\)/i.exec(button.name)?.[1].toUpperCase()
    if (letter) {
      const inside = insideOf(nodes, nodes.indexOf(button))
      // « disque (D:) », une étoile s'il est préféré, « ESPACE DISPONIBLE : 899,89 GO »
      const [, name, others = ''] = /^(.*?)\s*\([A-Z]:\\?\)\s*(.*)$/i.exec(button.name) ?? []
      drives.push({
        node: button.id,
        letter,
        name: name?.trim() || null,
        freeBytes: findSize(others),
        starred: inside.filter((n) => n.kind === 'image').length > 1,
        rect: button.rect
      })
    } else if (button.name) return null // (un bouton qu'on ne connaît pas)
    // (Sans nom : la roue dentée, « gérer le stockage ». On n'y touche pas : « Plus d'options » montre la vraie fenêtre.)
  }
  if (drives.length === 0) return null
  const texts = nodes.filter((n) => n.kind === 'text' && n.id < drives[0].node)
  const size = texts.find((n) => parseSize(n.name) !== null)
  const game = texts.find((n) => !same(n.name, title))
  if (!game || game === size) return null
  return {
    game: game.name,
    drives,
    folder: null,
    options: readOptions(nodes, ['desktop', 'menu']),
    downloadBytes: null,
    diskBytes: size ? parseSize(size.name) : null,
    install: { node: install.id, enabled: install.enabled },
    cancel: cancel.id
  }
}

/** La boîte d'Epic : un dossier, « Parcourir », un raccourci, et trois tailles (à télécharger, requise, libre). */
export function readEpicBox(nodes: WindowNode[]): StoreBox | null {
  const title = nodes[0]?.name ?? ''
  if (!title || nodes.some(isOther)) return null
  const buttons = nodes.filter(isButton)
  const install = buttons.at(-1)
  const cancel = buttons.at(-2)
  if (!install?.name || !cancel?.name) return null
  const label = title.toLowerCase().indexOf(install.name.trim().toLowerCase())
  const game = `${title.slice(0, label)} ${title.slice(label + install.name.trim().length)}`.trim()
  if (label < 0 || !game) return null
  const fields = nodes.filter((n) => n.kind === 'edit')
  const folder = fields[0]?.value
  if (fields.length !== 1 || !folder || !/^[a-z]:[\\/]/i.test(folder)) return null
  // Les boutons : la croix de la boîte (avant le dossier), « Parcourir » (juste après), puis les deux du bas. Rien d'autre.
  const others = buttons.slice(0, -2)
  const browse = others.find((n) => n.id > fields[0].id)
  if (!browse || others.some((n) => n !== browse && n.id > fields[0].id) || others.length > 2) return null
  const sizes = nodes.filter((n) => n.kind === 'text').map((n) => parseSize(n.name)).filter((s): s is number => s !== null)
  const path = folder.replace(/\//g, '\\')
  return {
    game,
    drives: [],
    folder: { path, shown: path, browse: browse.id },
    options: readOptions(nodes, ['desktop']),
    downloadBytes: sizes.length === 3 ? sizes[0] : null,
    diskBytes: sizes.length === 3 ? sizes[1] : null,
    install: { node: install.id, enabled: install.enabled },
    cancel: cancel.id
  }
}
