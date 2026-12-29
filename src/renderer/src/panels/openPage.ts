// Ouvrir une page par son nom, d'où qu'on soit, et savoir où ramène « Retour ». Chaque fenêtre de Gamer Room a son « hôte »,
// qui montre les pages à sa façon : en plein écran dans le hub (fullpage/), dans le menu sur le côté (gamemenu/). Les pages
// ne savent pas où elles sont : elles disent « ouvre le son », ou « que le hub fasse ça ».
import type { HubOrder, PageDetail, PageId, PageRequest } from '@shared/pages'

export interface PageHost {
  show: (page: PageRequest) => void
  /** Ce que seul le hub sait faire (une de ses fenêtres, le carnet…). */
  askHub: (order: HubOrder) => void
}

let host: PageHost | null = null
/** Les pages traversées : « Retour » les remonte une à une. */
let trail: PageRequest[] = []

export function registerPageHost(next: PageHost): () => void {
  host = next
  trail = []
  return () => {
    if (host === next) host = null
  }
}

/** `from` : la page d'où l'on part, et sa ligne (`aim`) : « Retour » y ramène. Sans lui, c'est un nouveau départ. */
export function openPage(id: PageId, detail: PageDetail = {}, from?: PageRequest): void {
  trail = from ? [...trail, from] : []
  // (pas de pages ici, dans les DA de test : le menu sur le côté l'ouvre)
  if (host) host.show({ id, detail })
  else void window.api.openSideMenu({ id, detail })
}

/** « Retour » : la page d'avant. Faux : il n'y en a pas, on quitte les pages. */
export function goBackPage(): boolean {
  const before = trail[trail.length - 1]
  if (!before) return false
  trail = trail.slice(0, -1)
  host?.show(before)
  return true
}

/** La page où « Retour » ramènerait. */
export const cameFrom = (): PageId | null => trail[trail.length - 1]?.id ?? null

export function forgetTrail(): void {
  trail = []
}

export const askHub = (order: HubOrder): void => host?.askHub(order)

/** Le menu sur le côté, par-dessus le hub (☰, la touche M). Un ami appelle : tout de suite sur ses amis, pour lui répondre. */
export const openVolet = (called: boolean): void =>
  void window.api.openSideMenu(called ? { id: 'friends', detail: { voice: true } } : undefined)
