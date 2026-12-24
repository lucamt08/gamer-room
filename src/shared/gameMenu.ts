// Le MENU EN JEU de la DA principale (appui long sur le bouton Xbox / PS) : ce qu'on peut mettre dedans, dans quel
// ordre et sous quelle forme. Commun au main (qui range le choix du joueur dans settings.json) et à l'interface
// (renderer gamemenu/). Page de la doc : docs/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md.
//
// Deux menus au choix (Paramètres › Apparence) :
//  - « Le volet » ('volet', celui de départ) : un panneau à gauche, de vrais boutons, chaque chose a sa page ;
//  - « Un seul trait » ('trait') : des mots, un seul trait lumineux, rien d'autre. Plus minimaliste.
// Chacun a sa propre liste de choses, que le joueur change avec « Personnaliser » (gamemenu/customize/).

export type GameMenuKind = 'volet' | 'trait'

/** Tout ce qui peut aller dans le menu. */
export type MenuItemId =
  | 'resume' // Reprendre le jeu (toujours là, en premier)
  | 'music' // Ce qui joue, et ses boutons
  | 'playlists' // Lancer une playlist
  | 'voice' // La partie vocale
  | 'friends' // Les amis en ligne
  | 'volume' // Le son du PC
  | 'output' // Casque, enceintes…
  | 'clip' // Les 30 dernières secondes
  | 'trophies' // Les succès du jeu
  | 'note' // Les étoiles du carnet
  | 'save' // Copier les sauvegardes du jeu
  | 'download' // Ce qui s'installe
  | 'full' // Remettre en plein écran
  | 'hub' // Retour au hub (le jeu attend derrière)
  | 'quit' // Quitter le jeu (toujours là, en dernier)

/** La taille d'une chose dans « Le volet » : une petite tuile, une ligne, ou une grande carte. */
export type MenuForm = 'mini' | 'row' | 'big'

/** Les tailles possibles de chaque chose ; la première est celle de départ. */
export const ITEM_FORMS: Record<MenuItemId, readonly MenuForm[]> = {
  resume: ['row'],
  music: ['big', 'row', 'mini'],
  playlists: ['big', 'row', 'mini'],
  voice: ['row', 'big', 'mini'],
  friends: ['row', 'big', 'mini'],
  volume: ['row', 'mini'],
  output: ['row', 'big', 'mini'],
  clip: ['mini', 'row'],
  trophies: ['row', 'big', 'mini'],
  note: ['row', 'big', 'mini'],
  save: ['mini', 'row'],
  download: ['row', 'big', 'mini'],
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
}

export const DEFAULT_LAYOUT: GameMenuLayout = {
  volet: ['resume', 'music', 'voice', 'volume', 'output', 'trophies', 'clip', 'full', 'hub', 'quit'],
  trait: ['resume', 'music', 'voice', 'volume', 'output', 'clip', 'trophies', 'quit'],
  forms: {}
}

/**
 * Par-dessus le hub (appui long hors d'un jeu) : pas de jeu à quitter ni de succès à voir, la liste est fixe.
 * Là, « resume » veut dire « Fermer le menu ».
 */
export const HUB_ITEMS: readonly MenuItemId[] = ['resume', 'music', 'voice', 'friends', 'volume', 'output', 'download']

/** Toujours dans le menu : on doit pouvoir revenir au jeu, et le quitter. */
export function isFixed(id: MenuItemId): boolean {
  return id === 'resume' || id === 'quit'
}

/** Les ensembles tout prêts de « Personnaliser ». `null` : tout ce qui existe. */
export const MENU_PRESETS: { id: 'minimum' | 'essential' | 'music' | 'friends' | 'all'; items: Record<GameMenuKind, MenuItemId[]> }[] = [
  { id: 'minimum', items: both(['resume', 'music', 'volume', 'quit']) },
  { id: 'essential', items: { volet: DEFAULT_LAYOUT.volet, trait: DEFAULT_LAYOUT.trait } },
  { id: 'music', items: both(['resume', 'music', 'playlists', 'volume', 'output', 'quit']) },
  { id: 'friends', items: both(['resume', 'voice', 'friends', 'clip', 'volume', 'music', 'quit']) },
  { id: 'all', items: both(MENU_ITEMS) }
]

function both(items: MenuItemId[]): Record<GameMenuKind, MenuItemId[]> {
  return { volet: items, trait: items }
}

/** Remet une liste en ordre : choses connues seulement, sans doublon, « Reprendre » en premier et « Quitter » en dernier. */
function cleanItems(value: unknown, fallback: MenuItemId[]): MenuItemId[] {
  if (!Array.isArray(value)) return [...fallback]
  const known = new Set<string>(MENU_ITEMS)
  const middle = [...new Set(value.filter((id): id is MenuItemId => typeof id === 'string' && known.has(id)))]
  return ['resume', ...middle.filter((id) => !isFixed(id)), 'quit']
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
  return { volet: cleanItems(stored.volet, DEFAULT_LAYOUT.volet), trait: cleanItems(stored.trait, DEFAULT_LAYOUT.trait), forms }
}

/** La taille d'une chose dans « Le volet ». */
export function formOf(layout: GameMenuLayout, id: MenuItemId): MenuForm {
  return layout.forms[id] ?? ITEM_FORMS[id][0]
}
