// Le lecteur Spotify de Gamer Room : la musique est JOUÉE PAR L'APPLI SPOTIFY du PC, Gamer Room la pilote par
// l'API de Spotify (comme une télécommande : « Spotify Connect »). Il faut Spotify Premium pour piloter.
// Pourquoi pas jouer dans Gamer Room ? Le lecteur web de Spotify a besoin d'un module de protection (Widevine)
// qu'Electron n'a pas : voir docs/decisions/0037-….
//
//  - les playlists du joueur (+ « Titres likés ») ;
//  - ce qui joue (titre, artiste, pochette, avancement), lu toutes les 2 s SEULEMENT tant qu'un lecteur est
//    affiché dans l'interface (watchSpotifyPlayback) ;
//  - lecture / pause, précédent, suivant, aléatoire, volume ;
//  - « joue cette playlist » : sur l'appli Spotify de CE PC. Pas ouverte ? Gamer Room l'ouvre dans le panneau
//    (jamais par-dessus le hub), attend qu'elle soit prête, lance la musique, puis range sa fenêtre derrière le hub.

import { hostname } from 'node:os'
import { IPC } from '@shared/ipc'
import { t } from '@shared/i18n'
import type { MusicControl, MusicPlayback, MusicPlayResult, MusicPlaylist } from '@shared/types'
import { sendToHubAndMenu } from '../toWindows'
import { findMediaApp, isExeOfMediaApp, isStoreWindow, listMediaApps, openStoreSearch, startMediaApp } from '../mediaApps'
import { closeLauncherPanel, getPanelTarget, openAppPanel } from '../launcherEmbed'
import { tintOf } from '../coverTint'
import { SpotifyError, spotifyRequest } from './spotifyApi'
import { getSpotifyUserId, noteSpotifyLost } from './spotifyAccount'

/** Lecture de « ce qui joue » pendant qu'un lecteur est affiché (ms) */
const POLL_MS = 2_000
/** Temps laissé à l'appli Spotify pour s'ouvrir et apparaître dans « Spotify Connect » (ms) */
const DEVICE_WAIT_MS = 25_000

// --- Ce que renvoie l'API (seulement les champs utilisés) ---
interface ApiImage {
  url: string
  width?: number | null
}
interface ApiDevice {
  id: string | null
  name: string
  type: string
  is_active: boolean
  is_restricted: boolean
  volume_percent: number | null
}
interface ApiPlayer {
  is_playing: boolean
  shuffle_state: boolean
  progress_ms: number | null
  device?: ApiDevice
  context?: { uri?: string } | null
  item?: {
    name: string
    duration_ms: number
    artists?: { name: string }[]
    album?: { images?: ApiImage[] }
    // (épisode de podcast)
    show?: { name: string }
    images?: ApiImage[]
  } | null
}
interface ApiPlaylist {
  uri: string
  name: string
  images?: ApiImage[] | null
  // (depuis février 2026 : « items » ; avant : « tracks »)
  items?: { total?: number } | null
  tracks?: { total?: number } | null
}

/** L'image la plus proche de 300 px (assez nette pour le lecteur, pas trop lourde) */
function pickImage(images: ApiImage[] | null | undefined): string | null {
  if (!images?.length) return null
  const sized = [...images].sort((a, b) => Math.abs((a.width ?? 300) - 300) - Math.abs((b.width ?? 300) - 300))
  return sized[0].url
}

/** Message pour l'interface ; la connexion perdue est annoncée à Paramètres → Comptes */
function problemOf(error: unknown): string {
  if (error instanceof SpotifyError) {
    if (error.kind === 'auth') noteSpotifyLost()
    return error.message
  }
  return t('Spotify ne répond pas.')
}

// ---------------------------------------------------------------------------------------------------------
//  Playlists
// ---------------------------------------------------------------------------------------------------------

/** Les playlists du joueur (les 50 premières), « Titres likés » en tête. */
export async function getSpotifyPlaylists(): Promise<MusicPlaylist[] | { error: string }> {
  try {
    const [mine, liked] = await Promise.all([
      spotifyRequest<{ items?: ApiPlaylist[] }>('GET', '/me/playlists?limit=50'),
      spotifyRequest<{ total?: number }>('GET', '/me/tracks?limit=1').catch(() => null)
    ])
    const list: MusicPlaylist[] = [{ uri: 'liked', name: t('Titres likés'), image: null, count: liked?.total ?? null }]
    for (const p of mine?.items ?? []) {
      if (!p?.uri) continue
      list.push({ uri: p.uri, name: p.name, image: pickImage(p.images), count: p.items?.total ?? p.tracks?.total ?? null })
    }
    return list
  } catch (error) {
    return { error: problemOf(error) }
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Ce qui joue
// ---------------------------------------------------------------------------------------------------------

let pollTimer: NodeJS.Timeout | null = null
let watchers = 0
let last: MusicPlayback | null = null

// --- Couleurs de la pochette (le lecteur de la DA principale s'en teinte) ---

/** Les dernières pochettes lues (adresse → couleurs) : une pochette n'est téléchargée qu'une fois */
async function readPlayback(): Promise<MusicPlayback | null> {
  const player = await spotifyRequest<ApiPlayer>('GET', '/me/player')
  if (!player?.item) return null
  const item = player.item
  const image = pickImage(item.album?.images ?? item.images)
  return {
    title: item.name,
    artist: item.artists?.map((a) => a.name).join(', ') || item.show?.name || '',
    image,
    tint: await tintOf(image),
    playing: player.is_playing,
    shuffle: player.shuffle_state,
    volume: player.device?.volume_percent ?? null,
    progressMs: player.progress_ms ?? 0,
    durationMs: item.duration_ms,
    device: player.device?.name ?? '',
    // (les titres likés : « spotify:user:<numéro>:collection »)
    contextUri: player.context?.uri ? (/:collection$/.test(player.context.uri) ? 'liked' : player.context.uri) : null
  }
}

async function poll(): Promise<void> {
  try {
    last = await readPlayback()
    sendToHubAndMenu(IPC.spotifyPlayback, last)
  } catch (error) {
    // (connexion perdue : on arrête de demander ; « patiente » : on réessaie au prochain tour)
    if (error instanceof SpotifyError && error.kind === 'auth') {
      problemOf(error)
      stopPolling()
    }
  }
}

function stopPolling(): void {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

/** Un lecteur s'affiche (true) ou disparaît (false) : on lit ce qui joue seulement tant qu'il y en a un. */
export function watchSpotifyPlayback(on: boolean): void {
  watchers = Math.max(0, watchers + (on ? 1 : -1))
  if (watchers > 0 && !pollTimer) {
    void poll()
    pollTimer = setInterval(() => void poll(), POLL_MS)
  } else if (watchers === 0) stopPolling()
}

/** Relit tout de suite (après un bouton : l'interface voit le changement sans attendre le tour suivant). */
function refreshSoon(): void {
  if (pollTimer) setTimeout(() => void poll(), 350)
}

// ---------------------------------------------------------------------------------------------------------
//  Boutons
// ---------------------------------------------------------------------------------------------------------

/** Un bouton du lecteur. `value` : le volume (0 à 100) pour 'volume'. */
export async function controlSpotify(control: MusicControl, value?: number): Promise<MusicPlayResult> {
  try {
    if (control === 'playPause') {
      const playing = last?.playing ?? (await readPlayback())?.playing ?? false
      await spotifyRequest('PUT', playing ? '/me/player/pause' : '/me/player/play')
    } else if (control === 'next') await spotifyRequest('POST', '/me/player/next')
    else if (control === 'previous') await spotifyRequest('POST', '/me/player/previous')
    else if (control === 'shuffle') {
      const shuffle = !(last?.shuffle ?? (await readPlayback())?.shuffle ?? false)
      await spotifyRequest('PUT', `/me/player/shuffle?state=${shuffle}`)
    } else if (control === 'volume' && typeof value === 'number' && Number.isFinite(value)) {
      const percent = Math.round(Math.min(100, Math.max(0, value)))
      await spotifyRequest('PUT', `/me/player/volume?volume_percent=${percent}`)
    }
    refreshSoon()
    return { ok: true }
  } catch (error) {
    if (error instanceof SpotifyError && error.kind === 'device') return { ok: false, message: t("Rien ne joue : choisis d'abord une playlist.") }
    return { ok: false, message: problemOf(error) }
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Jouer une playlist
// ---------------------------------------------------------------------------------------------------------

/**
 * L'appareil où jouer : l'appli Spotify de CE PC (son nom est souvent celui du PC), sinon un autre ordinateur,
 * sinon celui qui joue déjà (téléphone…). null : aucun.
 */
async function pickDevice(): Promise<ApiDevice | null> {
  const answer = await spotifyRequest<{ devices?: ApiDevice[] }>('GET', '/me/player/devices')
  const devices = (answer?.devices ?? []).filter((d) => d.id && !d.is_restricted)
  const pc = hostname().toLowerCase()
  return (
    devices.find((d) => d.type === 'Computer' && d.name.toLowerCase() === pc) ??
    devices.find((d) => d.type === 'Computer' && d.is_active) ??
    devices.find((d) => d.type === 'Computer') ??
    devices.find((d) => d.is_active) ??
    null
  )
}

/** Ce qu'il faut envoyer à Spotify pour jouer cette playlist (ou les titres likés) */
async function bodyFor(uri: string): Promise<Record<string, unknown>> {
  if (uri !== 'liked') return { context_uri: uri }
  const id = await getSpotifyUserId()
  return id ? { context_uri: `spotify:user:${id}:collection` } : {}
}

async function startPlaying(deviceId: string, uri: string): Promise<void> {
  const body = await bodyFor(uri)
  const where = `?device_id=${encodeURIComponent(deviceId)}`
  try {
    await spotifyRequest('PUT', `/me/player/play${where}`, body)
  } catch (error) {
    // Titres likés refusés comme « contexte » : on envoie la liste des 50 derniers titres likés
    if (uri !== 'liked' || !(error instanceof SpotifyError) || error.kind !== 'other') throw error
    const liked = await spotifyRequest<{ items?: { track?: { uri: string } | null; item?: { uri: string } | null }[] }>(
      'GET',
      '/me/tracks?limit=50'
    )
    const uris = (liked?.items ?? []).map((i) => i.track?.uri ?? i.item?.uri).filter((u): u is string => !!u)
    if (!uris.length) throw error
    await spotifyRequest('PUT', `/me/player/play${where}`, { uris })
  }
  refreshSoon()
}

/** Attend l'appli Spotify dans la liste des appareils (elle vient d'être ouverte). */
async function waitForDevice(): Promise<ApiDevice | null> {
  const until = Date.now() + DEVICE_WAIT_MS
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    const device = await pickDevice().catch(() => null)
    if (device?.type === 'Computer') return device
  }
  return null
}

/** Joue une playlist (adresse spotify:playlist:…, ou 'liked'). */
export async function playSpotify(uri: string): Promise<MusicPlayResult> {
  if (uri !== 'liked' && !/^spotify:(playlist|album|artist|show|user):[A-Za-z0-9:]+$/.test(uri)) {
    return { ok: false, message: t('Playlist inconnue.') }
  }
  try {
    const device = await pickDevice()
    if (device?.id) {
      await startPlaying(device.id, uri)
      return { ok: true }
    }
  } catch (error) {
    return { ok: false, message: problemOf(error) }
  }
  // Aucun appareil : l'appli Spotify du PC n'est pas ouverte. On l'ouvre DANS LE PANNEAU (jamais par-dessus le hub)
  const spotify = findMediaApp('spotify')
  const installed = (await listMediaApps()).find((a) => a.id === 'spotify')?.installed
  if (!spotify) return { ok: false, message: t("L'appli Spotify est introuvable.") }
  if (!installed) {
    // Pas installée : sa page du Microsoft Store, dans le panneau (comme « Mes applis »)
    await openAppPanel(`Microsoft Store · ${spotify.name}`, isStoreWindow, () => openStoreSearch(spotify))
    return { ok: false, message: t("La musique joue dans l'appli Spotify du PC : installe-la (gratuit), puis relance ta playlist.") }
  }
  console.log("[spotify] Aucun appareil : ouverture de l'appli Spotify dans le panneau")
  await openAppPanel(
    spotify.name,
    (path) => isExeOfMediaApp(spotify, path),
    async () => {
      await startMediaApp(spotify)
    },
    // (fermer le panneau RANGE Spotify derrière le hub : fermée, l'appli pourrait s'arrêter, et la musique avec)
    { keepWindow: true }
  )
  void waitForDevice().then(async (device) => {
    if (!device?.id) {
      console.log("[spotify] L'appli Spotify n'est pas apparue dans Spotify Connect")
      return
    }
    try {
      await startPlaying(device.id, uri)
      console.log("[spotify] Musique lancée sur l'appli Spotify du PC")
      // La musique joue : le panneau se referme tout seul (seulement s'il montre encore Spotify)
      setTimeout(() => {
        if (getPanelTarget()?.store === spotify.name) closeLauncherPanel()
      }, 1_200)
    } catch (error) {
      console.log(`[spotify] Lecture pas lancée : ${problemOf(error)}`)
    }
  })
  return { ok: true, waiting: true }
}
