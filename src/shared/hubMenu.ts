// Le MENU SOUS LE HUB (les lignes sous le carrousel) de la DA principale : ce que le joueur a mis dedans, et dans quel
// ordre (« Personnaliser », renderer floors/ArrangeLines.tsx). Commun au main (qui le range dans settings.json) et à
// l'interface (floors/). Page de la doc : docs/fonctionnalites/etages-du-hub.md.
//
// Au départ, trois lignes seulement : ce qui se trouve déjà ailleurs (les nouveautés sont dans le Magasin, les
// bibliothèques en haut du hub) s'ajoute si on en a envie. Une partie en cours a toujours sa ligne, tout en haut.

export type HubLineId = 'game' | 'music' | 'friends' | 'news' | 'libraries' | 'pc'

export const HUB_LINES: readonly HubLineId[] = ['game', 'music', 'friends', 'news', 'libraries', 'pc']

export const DEFAULT_HUB_MENU: HubLineId[] = ['game', 'music', 'friends']

/** Le choix du joueur relu dans settings.json : des lignes connues, sans doublon, et jamais un menu vide. */
export function cleanHubMenu(value: unknown): HubLineId[] {
  if (!Array.isArray(value)) return [...DEFAULT_HUB_MENU]
  const list = [...new Set(value)].filter((id): id is HubLineId => (HUB_LINES as readonly unknown[]).includes(id))
  return list.length > 0 ? list : [...DEFAULT_HUB_MENU]
}

/** La même liste, avec cette ligne à cette place. */
export function moveHubLine(list: readonly HubLineId[], id: HubLineId, to: number): HubLineId[] {
  const rest = list.filter((other) => other !== id)
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id)
  return rest
}
