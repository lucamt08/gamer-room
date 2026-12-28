// pas-a-traduire: tout le fichier (ce qui coince va seulement dans le journal)
// Riot et Battle.net : leur boîte « Installer » ne s'ouvre qu'après un appui sur le bouton « Installer » de la PAGE du jeu. Gamer
// Room appuie dessus pour le joueur, sa fenêtre cachée. (Cet appui n'installe rien : il ouvre la boîte où l'on choisit le dossier.)
//
//  - Riot : il se trouve à sa « sorte » (le nom que lui donne le code de la page), la même dans toutes les langues. Il n'écrit pas
//    le nom du jeu : si sa fenêtre était restée sur un autre, c'est sa boîte qui le dira, et elle est refermée (openedWrongBox).
//  - Battle.net : il se trouve au jeu dont il parle, « Installer: Hearthstone ». (Sa page ne dit pas la sorte de ses boutons à
//    Windows. Avant de l'avoir vu, le 24/12/2026, Gamer Room cherchait pour rien, et le joueur devait cliquer lui-même.)
//  - Le MÊME bouton sert à « Jouer », « Mettre à jour », « Réparer »… : on n'appuie dessus que s'il dit « Installer »… ou « Jouez
//    gratuitement », pour un jeu gratuit de Battle.net jamais installé (à son numéro : ailleurs, ces mots peuvent lancer le jeu).
//  - Il est là ? Alors le joueur est connecté, et la page est prête : la carte peut rester, ou revenir (StoreCard.understood).

import type { Game } from '@shared/types'
import { findInWindow, pressNode } from '../windowReader'
import type { NodeSearch, WindowNode } from '../windowReader/windowNodes'
import { isExactlyGame, namesOf } from './boxGame'
import { isInstallWord, isStartFreeWord } from './storeWords'

/** Le bouton est là depuis ce temps : la page a fini de se dessiner (ms) */
const STILL_MS = 400
/** Riot n'écrit pas le nom du jeu : on lui laisse ce temps, après le clic, pour aller sur la bonne page (ms) */
const RIOT_PAGE_MS = 1_500
/** La boîte d'un autre jeu s'est ouverte : la page n'avait pas encore changé, on lui laisse ce temps (ms) */
const WRONG_PAGE_MS = 1_500
/** La page dit autre chose (« Jouer », « Mettre à jour »…) depuis ce temps : c'est au joueur de voir (ms) */
const OTHER_MS = 4_000
/** Appuyé, et toujours pas de boîte après ce temps : on réessaie (ms), TRIES fois au plus */
const RETRY_MS = 2_500
const TRIES = 3

export type DoorStore = 'Riot Client' | 'Battle.net'

/** Comment trouver ce bouton dans leur page */
const RIOT_BUTTON = 'cta-button-resting-state-button'
const searchFor = (store: DoorStore, game: Game): NodeSearch => (store === 'Riot Client' ? { className: RIOT_BUTTON } : { buttonOf: namesOf(game) })
/** Battle.net : le début du numéro du bouton d'un jeu gratuit jamais installé (« starter-btn-07d995d1… ») */
const STARTER = 'starter-btn'

/** Ce bouton ouvre-t-il la boîte « Installer » de CE jeu ? */
function opensBoxOf(store: DoorStore, game: Game, [button, ...inside]: WindowNode[]): boolean {
  if (store === 'Riot Client') return [button, ...inside].some((n) => isInstallWord(n.name))
  const colon = button.name.indexOf(':')
  if (colon < 0 || !isExactlyGame(game, button.name.slice(colon + 1))) return false
  const word = button.name.slice(0, colon)
  return isInstallWord(word) || (!!button.key?.startsWith(STARTER) && isStartFreeWord(word))
}

export class StoreDoor {
  private readonly openedAt = Date.now()
  /** Depuis quand le bouton « Installer » de ce jeu est là (0 : il n'y est pas) */
  private seenAt = 0
  /** Depuis quand la page dit autre chose (0 : rien d'autre) */
  private otherSince = 0
  private pressedAt = 0
  private presses = 0
  /** Quand la boîte d'un autre jeu s'est ouverte à la place, et combien de fois */
  private wrongAt = 0
  private wrongs = 0

  constructor(
    private readonly store: DoorStore,
    private readonly game: Game
  ) {}

  get isThere(): boolean {
    return this.seenAt !== 0
  }

  /** Gamer Room a déjà appuyé dessus : une boîte qui s'ouvre est sûrement la réponse du magasin */
  get wasPressed(): boolean {
    return this.presses > 0
  }

  /** Le joueur annule : une boîte peut-elle encore s'ouvrir ? Combien de temps l'attendre (ms, 0 : non) */
  get mayStillOpenFor(): number {
    return this.pressedAt ? Math.max(0, this.pressedAt + RETRY_MS - Date.now()) : 0
  }

  /**
   * Une boîte « Installer » vient de s'ouvrir pour un AUTRE jeu. Est-ce à cause de nous (la page de Riot n'avait pas encore
   * changé) ? Alors elle est à refermer, et on réessaiera un peu plus tard.
   */
  openedWrongBox(): boolean {
    if (this.mayStillOpenFor === 0 || this.wrongs >= 2) return false
    this.wrongs++
    this.wrongAt = Date.now()
    this.pressedAt = 0
    console.log(`[installer] ${this.store} a ouvert la boîte d'un autre jeu : refermée, on réessaie`)
    return true
  }

  /**
   * Cherche le bouton dans ces fenêtres, et appuie dessus. `mayPress` : pas tant que la vraie fenêtre est à l'écran (la carte revient d'abord).
   * Renvoie ce qui coince (c'est alors au joueur de voir, dans la vraie fenêtre), ou null.
   */
  async knock(windows: bigint[], mayPress: boolean): Promise<string | null> {
    const found = await this.find(windows)
    if (!found) {
      this.seenAt = this.otherSince = 0
      return null
    }
    if (!found.opens) {
      this.seenAt = 0
      this.otherSince ||= Date.now()
      return Date.now() - this.otherSince >= OTHER_MS ? 'sa page ne propose pas « Installer »' : null
    }
    this.otherSince = 0
    if (!this.seenAt) {
      this.seenAt = Date.now()
      if (this.presses === 0) console.log(`[installer] Bouton « Installer » de ${this.store} trouvé, ${this.seenAt - this.openedAt} ms après le clic`)
    }
    const readyAt = Math.max(this.seenAt + STILL_MS, this.store === 'Riot Client' ? this.openedAt + RIOT_PAGE_MS : 0, this.wrongAt + WRONG_PAGE_MS)
    if (!mayPress || !found.enabled || Date.now() < Math.max(readyAt, this.pressedAt ? this.pressedAt + RETRY_MS : 0)) return null
    if (this.presses >= TRIES) return "son bouton « Installer » n'ouvre rien"
    this.presses++
    this.pressedAt = Date.now()
    await pressNode(found.hwnd, found.node)
    return null
  }

  /** Le bouton de la page, ou null. (Riot l'y met deux fois, en petit et en grand : l'un, puis l'autre si rien ne s'ouvre.) */
  private async find(windows: bigint[]): Promise<{ hwnd: bigint; node: number; opens: boolean; enabled: boolean } | null> {
    const found: { hwnd: bigint; node: number; opens: boolean; enabled: boolean }[] = []
    for (const hwnd of windows) {
      const boxes = (await findInWindow(hwnd, searchFor(this.store, this.game)))?.boxes ?? []
      const buttons = boxes.map((nodes) => ({ hwnd, node: nodes[0].id, opens: opensBoxOf(this.store, this.game, nodes), enabled: nodes[0].enabled }))
      const good = buttons.filter((b) => b.opens && b.enabled)
      if (good.length > 0) return good[this.presses % good.length]
      found.push(...buttons)
    }
    return found.find((b) => b.opens) ?? found[0] ?? null
  }
}
