// Apple Music sur le web, piloté par Gamer Room : le site music.apple.com (dans le navigateur à part de
// webPlayers.ts) contient l'outil d'Apple pour jouer la musique, « MusicKit ». Par le tuyau du navigateur (cdpPipe.ts),
// Gamer Room lui demande, DANS la page, ce que la page sait déjà : ce qui joue (titre, pochette, avancement), les
// playlists de la bibliothèque du joueur, et appuie sur ses boutons (lecture, suivant, aléatoire, jouer une playlist).
//
// Rien ne sort du PC, rien n'est gardé : pas de mot de passe, pas de jeton. Le joueur se connecte lui-même sur la
// page d'Apple. Ce n'est pas une façon « officielle » (Apple fait payer les développeurs pour la leur) : si Apple
// change son site, ces infos peuvent manquer ; la fenêtre, elle, marche toujours.

import { IPC } from '@shared/ipc'
import type { AppleWebStatus, MusicControl, MusicPlayback, MusicPlayResult, MusicPlaylist } from '@shared/types'
import { sendToHub } from './hub'
import { tintOf } from './coverTint'
import { isWebPlayerRunning, onWebPlayerChange, webPlayerPipe } from './webPlayers'

/** Le site : seules ses pages sont lues */
const SITE = 'https://music.apple.com/'
/** Lecture de ce qui joue pendant qu'un lecteur est affiché (ms) */
const POLL_MS = 1_000
/** Le joueur s'est-il connecté (ou déconnecté) dans la page ? Regardé à ce rythme tant que le navigateur tourne */
const STATUS_MS = 3_000

let status: AppleWebStatus = { state: 'closed' }
let statusTimer: NodeJS.Timeout | null = null
let pollTimer: NodeJS.Timeout | null = null
let watchers = 0

/** Une pochette d'Apple : adresse modèle avec {w}, {h} (taille voulue) */
const ARTWORK = (size: number): string =>
  `(a) => (a && a.url ? a.url.replace('{w}', '${size}').replace('{h}', '${size}').replace('{f}', 'jpg') : null)`

/** Exécute du JavaScript dans la page d'Apple Music (null : navigateur fermé, page pas encore là) */
async function inPage<T>(expression: string, timeoutMs?: number): Promise<T | null> {
  const pipe = webPlayerPipe('applemusic')
  if (!pipe) return null
  return pipe.evaluate<T>(SITE, expression, timeoutMs)
}

// ---------------------------------------------------------------------------------------------------------
//  Connecté ou pas
// ---------------------------------------------------------------------------------------------------------

export function getAppleWebStatus(): AppleWebStatus {
  return status
}

function setStatus(next: AppleWebStatus): void {
  if (next.state === status.state) return
  status = next
  console.log(`[apple-web] ${next.state === 'connected' ? 'Connecté' : next.state === 'signed-out' ? 'Pas connecté' : 'Fermé'}`)
  sendToHub(IPC.appleWebStatus, next)
}

async function readStatus(): Promise<void> {
  if (!isWebPlayerRunning('applemusic')) return setStatus({ state: 'closed' })
  try {
    // (null : la page charge encore, MusicKit pas encore là : on ne dit rien, pour ne pas afficher « Pas connecté »
    // une seconde à quelqu'un qui l'est)
    const authorized = await inPage<boolean | null>(`window.MusicKit ? MusicKit.getInstance().isAuthorized === true : null`, 4_000)
    if (authorized !== null) setStatus({ state: authorized ? 'connected' : 'signed-out' })
  } catch {
    // (page qui charge : on regarde de nouveau au tour suivant)
  }
}

onWebPlayerChange((id, running) => {
  if (id !== 'applemusic') return
  if (statusTimer) clearInterval(statusTimer)
  statusTimer = null
  if (!running) {
    setStatus({ state: 'closed' })
    return
  }
  // (l'état arrive dès que la page est chargée : on regarde souvent au début)
  for (const delay of [800, 1_600, 2_400]) setTimeout(() => void readStatus(), delay)
  statusTimer = setInterval(() => void readStatus(), STATUS_MS)
})

// ---------------------------------------------------------------------------------------------------------
//  Ce qui joue
// ---------------------------------------------------------------------------------------------------------

interface PageItem {
  title: string
  artist: string
  image: string | null
  playing: boolean
  shuffle: boolean
  position: number
  duration: number
  container: string | null
}

async function readPlayback(): Promise<MusicPlayback | null> {
  const item = await inPage<PageItem | null>(`(() => {
    if (!window.MusicKit) return null
    const m = MusicKit.getInstance()
    const i = m.nowPlayingItem
    if (!i) return null
    const art = ${ARTWORK(300)}
    return {
      title: i.title || (i.attributes && i.attributes.name) || '',
      artist: i.artistName || (i.attributes && i.attributes.artistName) || '',
      image: art(i.artwork || (i.attributes && i.attributes.artwork)),
      playing: m.isPlaying === true,
      shuffle: m.shuffleMode === 1,
      position: Number(m.currentPlaybackTime) || 0,
      duration: Number(m.currentPlaybackDuration) || (i.playbackDuration ? i.playbackDuration / 1000 : 0),
      container: (i.container && i.container.id) || null
    }
  })()`)
  if (!item || !item.title) return null
  return {
    title: item.title,
    artist: item.artist,
    image: item.image,
    playing: item.playing,
    shuffle: item.shuffle,
    volume: null, // (le volume, c'est le curseur Musique de Gamer Room : musicVolume.ts)
    progressMs: Math.round(item.position * 1000),
    durationMs: Math.round(item.duration * 1000),
    device: 'Apple Music sur le web',
    contextUri: item.container,
    tint: await tintOf(item.image ? item.image.replace(/\/\d+x\d+/, '/64x64') : null)
  }
}

let last: MusicPlayback | null = null
let lastText = ''

async function poll(): Promise<void> {
  try {
    last = await readPlayback()
  } catch {
    last = null
  }
  const text = JSON.stringify(last)
  // (envoyé à chaque tour même sans changement : l'avancement sert à recaler la barre)
  if (text !== lastText || last?.playing) sendToHub(IPC.appleWebPlayback, last)
  lastText = text
}

/** Un lecteur s'affiche (true) ou disparaît (false) : on lit ce qui joue seulement tant qu'il y en a un. */
export function watchAppleWebPlayback(on: boolean): void {
  watchers = Math.max(0, watchers + (on ? 1 : -1))
  if (watchers > 0 && !pollTimer) {
    void readStatus()
    void poll()
    pollTimer = setInterval(() => void poll(), POLL_MS)
  } else if (watchers === 0 && pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function refreshSoon(): void {
  if (pollTimer) setTimeout(() => void poll(), 300)
}

// ---------------------------------------------------------------------------------------------------------
//  Playlists et boutons
// ---------------------------------------------------------------------------------------------------------

/** Les playlists de la bibliothèque du joueur (100 au plus), ou le problème en français. */
export async function getAppleWebPlaylists(): Promise<MusicPlaylist[] | { error: string }> {
  if (status.state !== 'connected') return { error: "Connecte-toi d'abord dans la fenêtre d'Apple Music." }
  try {
    const list = await inPage<MusicPlaylist[]>(
      `MusicKit.getInstance().api.music('/v1/me/library/playlists', { limit: 100 }).then((r) => {
        const art = ${ARTWORK(160)}
        return ((r.data && r.data.data) || []).map((p) => ({
          uri: p.id,
          name: (p.attributes && p.attributes.name) || 'Playlist',
          image: art(p.attributes && p.attributes.artwork),
          count: null
        }))
      })`,
      12_000
    )
    return list ?? { error: "La fenêtre d'Apple Music n'est pas ouverte." }
  } catch (error) {
    console.warn('[apple-web] Playlists illisibles :', (error as Error).message)
    return { error: "Apple Music n'a pas donné tes playlists. Réessaie dans un instant." }
  }
}

/** Joue une playlist de la bibliothèque, dans la fenêtre d'Apple Music. */
export async function playAppleWeb(uri: string): Promise<MusicPlayResult> {
  if (!/^[\w.-]+$/.test(uri)) return { ok: false, message: 'Playlist inconnue.' }
  try {
    const done = await inPage<boolean>(
      `(async () => {
        const m = MusicKit.getInstance()
        // (jamais d'attente sans fin : la page répond toujours à Gamer Room)
        const within = (promise, ms) =>
          Promise.race([promise, new Promise((_, fail) => setTimeout(() => fail(new Error('trop long')), ms))])
        try {
          await within(m.setQueue({ playlist: '${uri}' }), 8000)
        } catch {
          // (certaines versions de MusicKit veulent les titres un par un)
          const r = await within(m.api.music('/v1/me/library/playlists/${uri}/tracks', { limit: 100 }), 6000)
          const songs = ((r.data && r.data.data) || []).map((s) => s.id)
          if (!songs.length) return false
          await within(m.setQueue({ songs }), 8000)
        }
        // (la lecture démarre ; on n'attend pas qu'elle soit lancée pour répondre)
        m.play().catch(() => undefined)
        return true
      })()`,
      15_000
    )
    refreshSoon()
    return done ? { ok: true } : { ok: false, message: 'Cette playlist est vide.' }
  } catch (error) {
    console.warn('[apple-web] Playlist pas lancée :', (error as Error).message)
    return { ok: false, message: "Apple Music n'a pas lancé la playlist." }
  }
}

/** Un bouton du lecteur (le volume, lui, passe par le curseur Musique). */
export async function controlAppleWeb(control: MusicControl): Promise<MusicPlayResult> {
  const actions: Partial<Record<MusicControl, string>> = {
    playPause: 'm.isPlaying ? m.pause() : m.play()',
    next: 'm.skipToNextItem()',
    previous: 'm.skipToPreviousItem()',
    shuffle: 'm.shuffleMode = m.shuffleMode === 1 ? 0 : 1'
  }
  const action = actions[control]
  if (!action) return { ok: false, message: 'Bouton inconnu.' }
  try {
    await inPage(`(async () => { const m = MusicKit.getInstance(); const r = (${action}); if (r && r.then) await r; return true })()`)
    refreshSoon()
    return { ok: true }
  } catch {
    return { ok: false, message: "Apple Music ne répond pas. Ouvre sa fenêtre pour vérifier." }
  }
}
