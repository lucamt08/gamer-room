// Les pages qui s'ouvrent par leur nom : Musique, Amis, Son, Paramètres… (DA principale). La même page existe à deux
// endroits, avec le même contenu (renderer panels/) :
//  - dans le menu sur le côté (gamemenu/), pour ce qui se fait à la volée, en jeu comme dans le hub ;
//  - en plein écran dans le hub (fullpage/), ouverte par les mots du bandeau et le menu sous le hub.
// Et ce que le menu sur le côté, qui est une autre fenêtre (main/gameOverlay.ts), demande au hub.

export type PageId =
  | 'music'
  | 'service' // Choisir (ou changer) le service de musique
  | 'friends' // Les amis et la partie vocale
  | 'volume' // Le son
  | 'settings'
  | 'download'
  | 'game' // Les réglages d'un jeu

export const PAGE_IDS: readonly PageId[] = ['music', 'service', 'friends', 'volume', 'settings', 'download', 'game']

/** Où aller dans la page, en y arrivant. */
export interface PageDetail {
  /** Amis : cet ami. */
  friend?: string
  /** Amis : tout de suite « Ajouter un ami ». */
  add?: boolean
  /** Amis : sur la partie vocale. */
  voice?: boolean
  /** Amis : « Toi » (son nom, son code). */
  me?: boolean
  /** Réglages du jeu : lequel. */
  game?: string
  /** Paramètres : cette rubrique (panels/settings/groups.tsx). */
  group?: string
  /** Service : sa connexion s'ouvre tout de suite. */
  service?: string
  /** Ce qui est choisi en arrivant (son `data-k`) : la ligne d'où l'on était parti. */
  aim?: string
  /** Menu sur le côté : on venait de sa liste, « Retour » y ramène (sinon, il se ferme). */
  fromList?: boolean
}

export interface PageRequest {
  id: PageId
  detail?: PageDetail
}

/**
 * Ce que le menu sur le côté demande au hub. Il se ferme d'abord ; en pleine partie, le hub revient (le jeu attend en
 * pause derrière), et c'est lui qui le fait (main/gameOverlay.ts, App.tsx).
 */
export type HubOrder =
  /** Les jeux, d'où qu'on soit dans le hub. */
  | { do: 'home' }
  /** « Reprendre » la partie en pause derrière le hub. */
  | { do: 'resume' }
  /** Une page en plein écran. */
  | { do: 'page'; page: PageRequest }
  /** Une fenêtre du hub ; `back` : la page du menu à rouvrir quand elle se ferme. */
  | { do: 'window'; window: HubWindow; gameId?: string; back?: PageRequest }
  /** « Personnaliser » le menu sous le hub. */
  | { do: 'arrange' }
  /** Le carnet, sur cet ami ; `back` : la page en plein écran où le quitter ramène. */
  | { do: 'carnet'; friend?: string; back?: PageRequest }

/** Les fenêtres du hub qu'une page peut ouvrir. */
export type HubWindow = 'controllers' | 'import' | 'remove' | 'cover' | 'exe' | 'welcome'

const WINDOWS: readonly HubWindow[] = ['controllers', 'import', 'remove', 'cover', 'exe', 'welcome']

/** Une demande venue d'une autre fenêtre : seulement ce qu'on connaît (null : on n'en fait rien). */
export function cleanPageRequest(value: unknown): PageRequest | null {
  const request = (value && typeof value === 'object' ? value : {}) as Partial<PageRequest>
  if (!PAGE_IDS.includes(request.id as PageId)) return null
  const detail = (request.detail && typeof request.detail === 'object' ? request.detail : {}) as Record<string, unknown>
  const kept: Record<string, unknown> = {}
  for (const key of ['friend', 'game', 'group', 'service', 'aim']) if (typeof detail[key] === 'string') kept[key] = detail[key]
  for (const key of ['add', 'voice', 'me', 'fromList']) if (detail[key] === true) kept[key] = true
  return { id: request.id as PageId, detail: kept as PageDetail }
}

export function cleanHubOrder(value: unknown): HubOrder | null {
  const order = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  switch (order.do) {
    case 'home':
    case 'resume':
    case 'arrange':
      return { do: order.do }
    case 'page': {
      const page = cleanPageRequest(order.page)
      return page && { do: 'page', page }
    }
    case 'window': {
      if (!WINDOWS.includes(order.window as HubWindow)) return null
      return {
        do: 'window',
        window: order.window as HubWindow,
        gameId: typeof order.gameId === 'string' ? order.gameId : undefined,
        back: cleanPageRequest(order.back) ?? undefined
      }
    }
    case 'carnet':
      return { do: 'carnet', friend: typeof order.friend === 'string' ? order.friend : undefined, back: cleanPageRequest(order.back) ?? undefined }
    default:
      return null
  }
}
