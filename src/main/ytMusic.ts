// YouTube Music DANS Gamer Room (menu « Musique et vocal »), sans rien installer : le site
// music.youtube.com est affiché dans le hub, comme le lecteur d'articles des Nouveautés (news/newsReader.ts).
//
// Différence avec le lecteur d'articles : la page n'est PAS détruite quand on ferme la fenêtre. Elle est juste
// retirée du hub (invisible) et continue de jouer. On la retrouve telle quelle en rouvrant le menu.
//
//  - Isolée de Gamer Room : pas de Node, pas de window.api, bac à sable, et ses propres cookies
//    (partition « persist:youtube-music » : réglages et historique d'écoute retenus).
//  - PAS de connexion au compte Google : Google la refuse dans les navigateurs intégrés aux applis (« Ce
//    navigateur ou cette application ne sont peut-être pas sécurisés », protection contre le vol de mots de
//    passe). On ne la contourne pas : la page de connexion n'est jamais ouverte (isSignInUrl), un message
//    l'explique à la place (YtMusicView.tsx). YouTube Music marche sans compte.
//  - Seules les adresses https s'ouvrent dedans ; un lien « nouvel onglet » s'ouvre dans la même page.
//  - Spotify, Deezer, Apple Music ne marchent PAS comme ça : leur musique est protégée (DRM « Widevine »), que
//    le navigateur de Gamer Room (Electron) n'a pas. Voir docs/fonctionnalites/musique-et-vocal.md.

import { WebContentsView } from 'electron'
import type { PanelSlot } from '@shared/types'
import { IPC } from '@shared/ipc'
import { getHub, onHubClosed, sendToHub } from './hub'
import { readMergedPad } from './gamepads'

const HOME = 'https://music.youtube.com/'

let view: WebContentsView | null = null
/** La page est-elle posée dans le hub en ce moment ? */
let attached = false
let padWatch: ReturnType<typeof setInterval> | null = null
/** Appelé quand YouTube Music commence à jouer (radio.ts arrête alors la radio). */
let onYtMusicStart: (() => void) | null = null

export function setOnYtMusicStart(listener: () => void): void {
  onYtMusicStart = listener
}

// Le hub peut être fermé puis recréé (hub.ts) : la page part avec lui
onHubClosed(() => {
  stopPadWatch()
  view = null
  attached = false
})

/** Page de connexion à un compte Google (refusée par Google ici : on ne l'ouvre pas). */
function isSignInUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'accounts.google.com' || host.endsWith('.accounts.google.com')
  } catch {
    return false
  }
}

/** Le joueur a voulu se connecter : on reste sur YouTube Music et l'interface l'explique. */
function refuseSignIn(contents: Electron.WebContents): void {
  console.log('[yt-music] Connexion Google refusée (impossible dans un navigateur intégré)')
  sendToHub(IPC.ytMusicSignInBlocked, null)
  if (isSignInUrl(contents.getURL())) void contents.loadURL(HOME).catch(() => {})
}

function isAllowedUrl(url: string): boolean {
  return /^https:\/\//i.test(url)
}

/** La page a la main (clic dedans) : le premier bouton de la manette la redonne au hub (B pour fermer…). */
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

function createView(): WebContentsView {
  const created = new WebContentsView({
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: 'persist:youtube-music',
      // Retirée du hub, la page doit continuer à jouer normalement
      backgroundThrottling: false
    }
  })
  created.setBorderRadius(12)
  created.setBackgroundColor('#030303')
  const contents = created.webContents
  contents.setWindowOpenHandler(({ url }) => {
    if (isSignInUrl(url)) refuseSignIn(contents)
    else if (isAllowedUrl(url)) void contents.loadURL(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (!isAllowedUrl(url)) event.preventDefault()
    else if (isSignInUrl(url)) {
      event.preventDefault()
      refuseSignIn(contents)
    }
  })
  // Le site peut aussi y envoyer par une redirection (lien « Se connecter » qui passe par youtube.com)
  contents.on('will-redirect', (event, url) => {
    if (isSignInUrl(url)) {
      event.preventDefault()
      refuseSignIn(contents)
    }
  })
  // Échap dans la page = fermer (la musique continue)
  contents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      event.preventDefault()
      hideYtMusic()
      sendToHub(IPC.ytMusicClosed, null)
    }
  })
  contents.on('focus', watchPadWhileFocused)
  contents.on('blur', stopPadWatch)
  // Un morceau démarre : la radio s'arrête (une seule musique à la fois)
  contents.on('media-started-playing', () => {
    onYtMusicStart?.()
    reapplyYtMusicVolume()
  })
  void contents.loadURL(HOME).catch(() => {}) // pas d'Internet : l'erreur s'affiche dans la page
  return created
}

/** Pose YouTube Music dans le hub (la crée la première fois). Invisible tant qu'elle n'a pas sa place. */
export function openYtMusic(): void {
  const hub = getHub()
  if (!hub) return
  if (!view) view = createView()
  if (!attached) {
    view.setVisible(false)
    hub.contentView.addChildView(view)
    attached = true
  }
}

/** Place de la page (pixels CSS du hub), envoyée par l'interface. La montre la première fois. */
export function setYtMusicSlot(slot: PanelSlot): void {
  if (!view || !attached) return
  view.setBounds({
    x: Math.round(slot.x),
    y: Math.round(slot.y),
    width: Math.round(slot.width),
    height: Math.round(slot.height)
  })
  view.setVisible(true)
}

/** Retire la page du hub SANS la fermer : la musique continue. */
export function hideYtMusic(): void {
  stopPadWatch()
  if (!view || !attached) return
  view.setVisible(false)
  getHub()?.contentView.removeChildView(view)
  attached = false
  getHub()?.webContents.focus()
}

/** Met YouTube Music en pause (une radio démarre : une seule musique à la fois). */
export function pauseYtMusic(): void {
  if (!view) return
  void view.webContents
    .executeJavaScript(`document.querySelectorAll('video, audio').forEach((m) => m.pause())`)
    .catch(() => {})
}

/**
 * Volume de YouTube Music (0 à 1), réglé par musicVolume.ts. Le site remet SON volume à chaque morceau : on
 * réapplique le nôtre au démarrage d'un morceau et régulièrement (reapplyYtMusicVolume).
 */
let ytVolume = 1

export function setYtMusicVolume(level: number): void {
  ytVolume = Math.max(0, Math.min(1, level))
  reapplyYtMusicVolume()
}

export function reapplyYtMusicVolume(): void {
  if (!view) return
  void view.webContents
    .executeJavaScript(`document.querySelectorAll('video, audio').forEach((m) => { m.volume = ${ytVolume.toFixed(3)} })`)
    .catch(() => {})
}
