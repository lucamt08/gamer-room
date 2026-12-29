// Le MENU EN JEU de la DA principale (appui long sur le bouton Xbox / PS) : ce qu'on peut mettre dedans, dans quel
// ordre et sous quelle forme. Commun au main (qui range le choix du joueur dans settings.json) et à l'interface
// (renderer gamemenu/). Page de la doc : docs/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md.
//
// Deux menus au choix (Paramètres › Menus) :
//  - « Le volet » ('volet', celui de départ) : un panneau à gauche, de vrais boutons, chaque chose a sa page ;
//  - « Un seul trait » ('trait') : des mots, un seul trait lumineux, rien d'autre. Plus minimaliste.
// Chacun a sa propre liste de choses, que le joueur change avec « Personnaliser » (gamemenu/customize/).

export type GameMenuKind = 'volet' | 'trait'

/** Tout ce qui peut aller dans le menu. */
export type MenuItemId =
  | 'resume' // Reprendre le jeu (toujours là, en premier)
  | 'music' // Ce qui joue, et ses boutons
  | 'playlists' // Lancer une playlist
  | 'friends' // Les amis, et la partie vocale
  | 'volume' // Le son du PC
  | 'output' // Casque, enceintes…
  | 'clip' // Les 30 dernières secondes
  | 'trophies' // Les succès du jeu
  | 'note' // Les étoiles du carnet
  | 'save' // Copier les sauvegardes du jeu
  | 'download' // Ce qui s'installe
  | 'settings' // Les réglages qu'on change à la volée (et derrière, tous les autres)
  | 'full' // Remettre en plein écran
  | 'hub' // Retour au hub (le jeu attend derrière)
  | 'quit' // Quitter le jeu (toujours là, en dernier) ; par-dessus le hub : quitter Gamer Room

/** La taille d'une chose dans « Le volet » : une petite tuile, une ligne, ou une grande carte. */
export type MenuForm = 'mini' | 'row' | 'big'

/** Les tailles possibles de chaque chose ; la première est celle de départ. */
export const ITEM_FORMS: Record<MenuItemId, readonly MenuForm[]> = {
  resume: ['row'],
  music: ['big', 'row', 'mini'],
  playlists: ['big', 'row', 'mini'],
  friends: ['row', 'big', 'mini'],
  volume: ['row', 'mini'],
  output: ['row', 'big', 'mini'],
  clip: ['mini', 'row'],
  trophies: ['row', 'big', 'mini'],
  note: ['row', 'big', 'mini'],
  save: ['mini', 'row'],
  download: ['row', 'big', 'mini'],
  settings: ['row', 'mini'],
  full: ['mini', 'row'],
  hub: ['mini', 'row'],
  quit: ['row']
}

export const MENU_ITEMS = Object.keys(ITEM_FORMS) as MenuItemId[]

/** Ce que le joueur a mis dans ses menus, dans l'ordre. */
export interface GameMenuLayout {
  volet: MenuItemId[]
  trait: MenuItemId[]
  /** Les tailles changées dans « Le volet » (les autres choses gardent leur taille de départ). */
  forms: Partial<Record<MenuItemId, MenuForm>>
  /** Rangé par quelle version de cette liste (voir cleanItems : un menu plus ancien est converti une seule fois). */
  version: number
}

/**
 * 2 : « Partie vocale » et « Amis » sont la même page, donc la même ligne ('friends', avant : 'voice' et 'friends'), et
 * « Paramètres » arrive.
 */
const LAYOUT_VERSION = 2

// (dans « Le volet », la sortie du son est écrite sous « Son » et se choisit dans sa page : une seule ligne pour les
// deux. Dans « Un seul trait », ce sont deux lignes bien différentes : une jauge, et un choix)
export const DEFAULT_LAYOUT: GameMenuLayout = {
  volet: ['resume', 'music', 'friends', 'volume', 'trophies', 'settings', 'clip', 'full', 'hub', 'quit'],
  trait: ['resume', 'music', 'friends', 'volume', 'output', 'clip', 'trophies', 'settings', 'quit'],
  forms: {},
  version: LAYOUT_VERSION
}

/** Les listes de départ de la version 1 : un joueur qui ne les a jamais changées reçoit les nouvelles. */
const OLD_DEFAULTS: Record<GameMenuKind, string> = {
  volet: 'resume,music,voice,volume,output,trophies,clip,full,hub,quit',
  trait: 'resume,music,voice,volume,output,clip,trophies,quit'
}

/**
 * Par-dessus le hub : toujours « Le volet », avec la même liste qu'en jeu, dans le même ordre (elle est fixe : pas de
 * succès à voir ni de clip à garder). Tout en haut, « Revenir au hub » ; ou « Reprendre » si une partie attend derrière :
 * « Revenir au hub » (les jeux) a alors sa propre ligne. Tout en bas, « Quitter Gamer Room ».
 */
export function hubItems(paused: boolean): MenuItemId[] {
  return ['resume', 'music', 'friends', 'volume', 'download', ...(paused ? (['hub'] as const) : []), 'settings', 'quit']
}

/** Toujours dans le menu : on doit pouvoir revenir au jeu, et le quitter. */
export function isFixed(id: MenuItemId): boolean {
  return id === 'resume' || id === 'quit'
}

/** Les ensembles tout prêts de « Personnaliser ». `null` : tout ce qui existe. */
export const MENU_PRESETS: { id: 'minimum' | 'essential' | 'music' | 'friends' | 'all'; items: Record<GameMenuKind, MenuItemId[]> }[] = [
  { id: 'minimum', items: both(['resume', 'music', 'volume', 'quit']) },
  { id: 'essential', items: { volet: DEFAULT_LAYOUT.volet, trait: DEFAULT_LAYOUT.trait } },
  { id: 'music', items: both(['resume', 'music', 'playlists', 'volume', 'output', 'quit']) },
  { id: 'friends', items: both(['resume', 'friends', 'clip', 'volume', 'music', 'quit']) },
  { id: 'all', items: both(MENU_ITEMS) }
]

function both(items: MenuItemId[]): Record<GameMenuKind, MenuItemId[]> {
  return { volet: onePerPlace(items, 'volet'), trait: onePerPlace(items, 'trait') }
}

/** Jamais deux lignes qui mènent au même endroit : dans « Le volet », « Son » et « Sortie du son » sont la même page. */
export function onePerPlace(items: readonly MenuItemId[], kind: GameMenuKind): MenuItemId[] {
  return items.filter((id) => !(id === 'output' && kind === 'volet' && items.includes('volume')))
}

/** Remet une liste en ordre : choses connues seulement, sans doublon, « Reprendre » en premier et « Quitter » en dernier. */
function cleanItems(value: unknown, kind: GameMenuKind, old: boolean): MenuItemId[] {
  if (!Array.isArray(value) || (old && value.join() === OLD_DEFAULTS[kind])) return [...DEFAULT_LAYOUT[kind]]
  const known = new Set<string>(MENU_ITEMS)
  const ids = old ? [...value.map((id) => (id === 'voice' ? 'friends' : id)), 'settings'] : value
  const middle = [...new Set(ids.filter((id): id is MenuItemId => typeof id === 'string' && known.has(id)))]
  return onePerPlace(['resume', ...middle.filter((id) => !isFixed(id)), 'quit'], kind)
}

/** Le choix du joueur relu dans settings.json (il peut dater d'une autre version de Gamer Room) : toujours utilisable. */
export function cleanLayout(value: unknown): GameMenuLayout {
  const stored = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof GameMenuLayout, unknown>>
  const forms: GameMenuLayout['forms'] = {}
  if (stored.forms && typeof stored.forms === 'object') {
    for (const [id, form] of Object.entries(stored.forms)) {
      const allowed = ITEM_FORMS[id as MenuItemId]
      if (allowed?.includes(form as MenuForm)) forms[id as MenuItemId] = form as MenuForm
    }
  }
  const old = stored.version !== LAYOUT_VERSION
  return { volet: cleanItems(stored.volet, 'volet', old), trait: cleanItems(stored.trait, 'trait', old), forms, version: LAYOUT_VERSION }
}

/** La taille d'une chose dans « Le volet ». */
export function formOf(layout: GameMenuLayout, id: MenuItemId): MenuForm {
  return layout.forms[id] ?? ITEM_FORMS[id][0]
}
