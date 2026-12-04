// Lecteur d'articles du menu Nouveautés : la page web d'un article (ou d'un jeu sur le magasin Epic) est
// affichée DANS le hub, au milieu de la fenêtre Nouveautés, sans ouvrir de navigateur par-dessus Gamer Room.
//
// Comment ça marche :
//  - la page est une « WebContentsView » : un petit navigateur posé dans la fenêtre du hub, à la place
//    réservée par l'interface (components/NewsReader.tsx nous envoie sa position, comme le panneau des fenêtres) ;
//  - elle est isolée de Gamer Room : pas de Node, pas de window.api, bac à sable (sandbox), et ses propres
//    cookies (partition « nouveautes ») ;
//  - seules les adresses http(s) s'ouvrent ; un lien « nouvel onglet » s'ouvre dans le même lecteur ;
//  - la manette est lue par le hub (haut / bas font défiler, B revient à la liste). Mais si on clique dans la
//    page à la souris, c'est elle qui a la main, et le hub ne lit plus la manette : dès qu'un bouton de la
//    manette bouge, on redonne la main au hub (watchPadWhileFocused). Échap dans la page = retour à la liste.

import { WebContentsView } from 'electron'
import type { NewsReaderState, PanelSlot } from '@shared/types'
import { IPC } from '@shared/ipc'
import { getHub, onHubClosed, sendToHub } from '../hub'
import { readMergedPad } from '../gamepads'

let view: WebContentsView | null = null
let padWatch: ReturnType<typeof setInterval> | null = null

// Le hub peut être fermé puis recréé (hub.ts) : le lecteur part avec lui
onHubClosed(() => {
  stopPadWatch()
  view = null
})

function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

/** Envoie l'état du lecteur à l'interface (titre, chargement…). */
function sendState(): void {
  const contents = view?.webContents
  const state: NewsReaderState = contents
    ? {
        open: true,
        title: contents.getTitle(),
        loading: contents.isLoading(),
        canGoBack: contents.navigationHistory.canGoBack()
      }
    : { open: false, title: '', loading: false, canGoBack: false }
  sendToHub(IPC.newsReaderState, state)
}

/** La page a la main (clic dedans) : le premier mouvement de manette la redonne au hub. */
function watchPadWhileFocused(): void {
  stopPadWatch()
  padWatch = setInterval(() => {
    const pad = readMergedPad()
    const pressed = Object.values(pad).some((value) => (typeof value === 'boolean' ? value : Math.abs(value) > 0.5))
    if (pressed) {
      stopPadWatch()
      getHub()?.webContents.focus()
    }
  }, 100)
}

function stopPadWatch(): void {
  if (padWatch) clearInterval(padWatch)
  padWatch = null
}

/** Ouvre une page dans le lecteur (le remplace s'il est déjà ouvert). Invisible tant qu'il n'a pas sa place. */
export function openNewsReader(url: string): void {
  const hub = getHub()
  if (!hub || !isWebUrl(url)) return
  closeNewsReader(false)

  const created = new WebContentsView({
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'persist:nouveautes' }
  })
  view = created
  created.setVisible(false)
  created.setBorderRadius(12)
  created.setBackgroundColor('#ffffff')
  hub.contentView.addChildView(created)

  const contents = created.webContents
  // « Ouvrir dans un nouvel onglet » : dans le même lecteur
  contents.setWindowOpenHandler(({ url: next }) => {
    if (isWebUrl(next)) void contents.loadURL(next)
    return { action: 'deny' }
  })
  // Pas d'adresses de programmes (steam://, mailto:…) ni de fichiers
  contents.on('will-navigate', (event, next) => {
    if (!isWebUrl(next)) event.preventDefault()
  })
  // Échap = retour à la liste ; Alt + ← / Retour arrière = page précédente
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.key === 'Escape') {
      event.preventDefault()
      closeNewsReader()
    } else if (input.alt && input.key === 'ArrowLeft') {
      event.preventDefault()
      newsReaderBack()
    }
  })
  contents.on('focus', watchPadWhileFocused)
  contents.on('blur', stopPadWatch)
  contents.on('page-title-updated', sendState)
  contents.on('did-start-loading', sendState)
  contents.on('did-stop-loading', sendState)
  contents.on('did-navigate', sendState)

  void contents.loadURL(url).catch(() => {}) // page qui ne charge pas : l'erreur s'affiche dans le lecteur
  sendState()
}

/** Place du lecteur (pixels CSS de la fenêtre du hub), envoyée par l'interface. Le montre la première fois. */
export function setNewsReaderSlot(slot: PanelSlot): void {
  if (!view) return
  view.setBounds({
    x: Math.round(slot.x),
    y: Math.round(slot.y),
    width: Math.round(slot.width),
    height: Math.round(slot.height)
  })
  view.setVisible(true)
}

/** Fait défiler la page (manette : haut / bas). `delta` en pixels, positif = vers le bas. */
export function scrollNewsReader(delta: number): void {
  if (!view) return
  const { width, height } = view.getBounds()
  view.webContents.sendInputEvent({
    type: 'mouseWheel',
    x: Math.round(width / 2),
    y: Math.round(height / 2),
    deltaX: 0,
    deltaY: -delta,
    canScroll: true
  })
}

/** Page précédente dans le lecteur (si on a suivi un lien). */
export function newsReaderBack(): void {
  const history = view?.webContents.navigationHistory
  if (history?.canGoBack()) history.goBack()
}

/** Ferme le lecteur. `notify` : prévenir l'interface (sauf quand on le remplace par un autre). */
export function closeNewsReader(notify = true): void {
  stopPadWatch()
  if (view) {
    const closing = view
    view = null
    getHub()?.contentView.removeChildView(closing)
    closing.webContents.close()
    getHub()?.webContents.focus()
  }
  if (notify) sendState()
}
