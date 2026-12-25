// La fenêtre « Choisir un dossier » de Windows, ouverte par le programme montré dans le panneau (changer l'emplacement d'un
// jeu dans Battle.net, Riot, Ubisoft Connect…). Le joueur ne la voit pas : il choisit dans Gamer Room
// (components/FolderCard.tsx), à la manette aussi, et son choix est écrit dans la vraie fenêtre, qui attend derrière le hub.
//
//  1. Windows la prépare cachée, souvent une demi-seconde : le panneau la trouve à ce moment-là (launcherEmbed.ts,
//     lookForFolder), et elle devient invisible avant d'avoir été vue ;
//  2. la fenêtre du launcher s'efface, et la carte de Gamer Room prend sa place ;
//  3. le dossier choisi est écrit dedans, puis validé (wm.answerFolderWindow) ; « Retour » appuie sur son « Annuler » ;
//  4. elle se ferme : la fenêtre du launcher revient, avec son nouvel emplacement.
//
// Seulement cette fenêtre-là (la même dans toutes les langues). L'ancienne petite liste de dossiers de Windows, et les fenêtres
// pour ouvrir un FICHIER, restent les vraies, posées au milieu de celle du launcher (keepDialogsOnCurrent, launcherEmbed.ts).
// Tant qu'elle est ouverte, le launcher est bloqué : elle est donc toujours refermée avec le panneau.
// (« Installer » n'en a pas besoin : c'est sa carte qui remplit celle du magasin, installCard/answerBox.ts.)

import * as wm from './windowManager'

/** Temps laissé à Windows pour montrer sa fenêtre (ms). Jamais montrée : il n'y a rien à choisir */
const PREPARING_MS = 6_000
/** À peine montrée, elle n'écoute pas encore : on lui laisse ce temps avant de répondre (ms) */
const LISTENING_MS = 80
/** Temps laissé à la fenêtre pour se fermer après notre réponse (ms) */
const ANSWER_MS = 2_500

export class FolderAsk {
  /**
   * 'open' : le joueur choisit ; 'answering' : sa réponse est donnée ; 'done' : la fenêtre s'est fermée ; 'real' : c'est la
   * vraie fenêtre que le joueur doit voir (il l'a demandée, ou elle a refusé la réponse : dossier interdit…). Elle reste
   * invisible jusqu'à show() : le panneau la pose d'abord au bon endroit.
   */
  status: 'open' | 'answering' | 'done' | 'real' = 'open'
  /** Quand c'était fini ('done' ou 'real') ; 0 : pas encore */
  overAt = 0
  /** Quand Windows l'a montrée (0 : il la prépare encore) */
  private shownAt = 0
  private readonly openedAt = Date.now()
  /** De quoi la rendre visible à nouveau (null : elle l'est) */
  private hidden: ReturnType<typeof wm.setWindowInvisible> | null = null

  constructor(readonly hwnd: wm.Hwnd) {
    this.hide()
  }

  /** Appelé très souvent : au moment où Windows la montre, elle doit être restée invisible. */
  keepHidden(): void {
    if (this.shownAt || !wm.isWindowShown(this.hwnd)) return
    this.shownAt = Date.now()
    if (this.hidden && !wm.isWindowInvisible(this.hwnd)) this.hide() // (en la préparant, Windows l'aurait remise à neuf)
  }

  /** À chaque vérification du panneau : elle reste derrière `host` (le hub), et on remarque si elle s'est fermée toute seule. */
  follow(host: wm.Hwnd): void {
    if (this.overAt) return
    this.keepHidden()
    if (!this.shownAt) {
      if (!wm.windowExists(this.hwnd) || Date.now() - this.openedAt > PREPARING_MS) this.end('done')
      return
    }
    if (!wm.isWindowShown(this.hwnd)) this.end('done')
    else if (wm.isShownAbove(this.hwnd, host)) wm.sendToBack(this.hwnd)
    // Le hub la cache : plus besoin qu'elle soit invisible. (Si Gamer Room plantait, le joueur la retrouverait)
    else if (covers(host, this.hwnd)) this.show()
  }

  /** La réponse du joueur : le dossier choisi, ou null (« Retour » : elle est annulée). */
  async answer(folder: string | null): Promise<void> {
    if (this.status !== 'open') return
    this.status = 'answering'
    await this.listening()
    const asked = folder === null ? wm.cancelFolderWindow(this.hwnd) : await wm.answerFolderWindow(this.hwnd, folder)
    if (asked) await this.gone()
    if (!this.overAt) this.end(wm.isWindowShown(this.hwnd) ? 'real' : 'done')
  }

  /** Le joueur préfère la vraie fenêtre (créer un dossier, un endroit du réseau…). */
  showReal(): void {
    if (this.status === 'open') this.end('real')
  }

  /** Le panneau se ferme avec elle encore ouverte : elle est annulée, sinon le launcher resterait bloqué. */
  async close(): Promise<void> {
    await this.listening()
    if (wm.isWindowShown(this.hwnd)) wm.cancelFolderWindow(this.hwnd)
    await this.gone()
    this.show()
  }

  /** Attend que Windows l'ait montrée : elle peut alors recevoir une réponse. (Le joueur choisit parfois plus vite que lui) */
  private async listening(): Promise<void> {
    while (!this.shownAt && wm.windowExists(this.hwnd) && Date.now() - this.openedAt < PREPARING_MS) {
      await wait(15)
      this.keepHidden()
    }
    if (this.shownAt) await wait(this.shownAt + LISTENING_MS - Date.now())
  }

  /** Attend qu'elle se ferme (au plus ANSWER_MS). */
  private async gone(): Promise<void> {
    const until = Date.now() + ANSWER_MS
    while (Date.now() < until && wm.isWindowShown(this.hwnd)) await wait(30)
  }

  /** Elle redevient visible (et cliquable). */
  show(): void {
    this.hidden?.restore()
    this.hidden = null
  }

  private end(status: 'done' | 'real'): void {
    this.status = status
    this.overAt = Date.now()
    if (status === 'done') this.show() // (Windows la range parfois pour la fois suivante : elle doit pouvoir resservir)
  }

  /** Transparente, et les clics passent à travers elle. */
  private hide(): void {
    this.hidden = wm.setWindowInvisible(this.hwnd)
    this.hidden.clickThrough(true)
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))

/** La fenêtre `front` cache-t-elle entièrement l'autre ? (Oui quand le hub est en plein écran, pas toujours en fenêtre) */
function covers(front: wm.Hwnd, other: wm.Hwnd): boolean {
  const a = wm.getWindowScreenRect(front)
  const b = wm.getWindowScreenRect(other)
  return a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom
}
