// Apple Music sur le web, piloté par Gamer Room : le site music.apple.com (dans le navigateur à part de
// webPlayers.ts) contient l'outil d'Apple pour jouer la musique, « MusicKit ». Par le tuyau du navigateur (cdpPipe.ts),
// Gamer Room lui demande, DANS la page, ce que la page sait déjà : ce qui joue (titre, pochette, avancement), les
// playlists de la bibliothèque du joueur, et appuie sur ses boutons (lecture, suivant, aléatoire, jouer une playlist).
//
// Rien ne sort du PC, rien n'est gardé : pas de mot de passe, pas de jeton. Le joueur se connecte lui-même sur la
// page d'Apple. Ce n'est pas une façon « officielle » (Apple fait payer les développeurs pour la leur) : si Apple
// change son site, ces infos peuvent manquer ; la fenêtre, elle, marche toujours.
//
// Le lecteur du menu en jeu en demande plus (familles de playlists, tous les morceaux…) : appleMusicLists.ts.

import { IPC } from '@shared/ipc'
import { t } from '@shared/i18n'
import type { AppleWebStart, AppleWebStatus, MusicControl, MusicSearchKind, MusicSearchResult, MusicPlayback, MusicPlayResult, MusicPlaylist, MusicTrack } from '@shared/types'
import { APPLE_ID as ID, artwork as ARTWORK, likedText, NEXT_COUNT } from './appleMusicPage'
import { sendToHubAndMenu } from './toWindows'
import { tintOf } from './coverTint'
import { isWebPlayerRunning, onWebPlayerChange, openWebPlayer, startWebPlayerHidden, webPlayerPipe } from './webPlayers'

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

/** Exécute du JavaScript dans la page d'Apple Music (null : navigateur fermé, page pas encore là) */
export async function inPage<T>(expression: string, timeoutMs?: number): Promise<T | null> {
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

/** Prévenus quand le joueur se connecte, se déconnecte, ou ferme Apple Music (appleMusicLists.ts) */
const statusListeners = new Set<(state: AppleWebStatus['state']) => void>()
export function onAppleWebStatus(listener: (state: AppleWebStatus['state']) => void): void {
  statusListeners.add(listener)
}

function setStatus(next: AppleWebStatus): void {
  if (next.state === status.state) return
  status = next
  liked.clear()
  for (const listener of statusListeners) listener(next.state)
  console.log(`[apple-web] ${next.state === 'connected' ? 'Connecté' : next.state === 'signed-out' ? 'Pas connecté' : 'Fermé'}`)
  sendToHubAndMenu(IPC.appleWebStatus, next)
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

/** Temps laissé à la page pour dire si le joueur est connecté, au démarrage en arrière-plan (ms) */
const START_STATUS_MS = 15_000

/**
 * « Apple Music » dans le Lecteur : démarré EN ARRIÈRE-PLAN, sans que la page se voie (le Lecteur le pilote). La page
 * n'est montrée (dans le panneau) que s'il faut s'y connecter, la première fois : ensuite le profil s'en souvient.
 * Réponse : 'connected' (prêt), 'signed-out' (page montrée pour se connecter), 'loading' (la page charge encore :
 * l'état arrive tout seul au Lecteur) ou 'shown' (pas de navigateur de la famille Chrome : page montrée).
 */
export async function startAppleWeb(): Promise<AppleWebStart> {
  if (!(await startWebPlayerHidden('applemusic'))) {
    await openWebPlayer('applemusic')
    return 'shown'
  }
  const until = Date.now() + START_STATUS_MS
  while (status.state === 'closed' && Date.now() < until && isWebPlayerRunning('applemusic')) {
    await readStatus()
    if (status.state === 'closed') await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (status.state === 'signed-out') {
    console.log('[apple-web] Pas connecté : la page est montrée pour se connecter')
    await openWebPlayer('applemusic')
  }
  return status.state === 'closed' ? 'loading' : status.state
}

// ---------------------------------------------------------------------------------------------------------
//  Ce qui joue
// ---------------------------------------------------------------------------------------------------------

interface PageItem {
  id: string | null
  title: string
  artist: string
  image: string | null
  playing: boolean
  shuffle: boolean
  position: number
  duration: number
  container: string | null
  repeat: MusicPlayback['repeat']
  next: MusicTrack[]
}

/** Les cœurs déjà demandés à Apple, une fois par morceau (numéro → aimé ; null : Apple ne le dit pas ; undefined : pas encore su). */
const liked = new Map<string, boolean | null | undefined>()

/** Le cœur du morceau qui joue. Pas encore su : on le demande, il arrive au tour d'après (undefined d'ici là). */
function likedOf(id: string | null): boolean | null | undefined {
  if (!id || !ID.test(id)) return null
  if (!liked.has(id)) {
    liked.set(id, undefined)
    void inPage<boolean | null>(likedText(id), 6_000)
      .then((answer) => liked.set(id, answer))
      .catch(() => liked.set(id, null))
  }
  return liked.get(id)
}
export function setAppleWebLiked(id: string, on: boolean): void {
  liked.set(id, on)
}

async function readPlayback(): Promise<MusicPlayback | null> {
  const item = await inPage<PageItem | null>(`(() => {
    if (!window.MusicKit) return null
    const m = MusicKit.getInstance()
    const i = m.nowPlayingItem
    if (!i) return null
    const art = ${ARTWORK(300)}
    const small = ${ARTWORK(120)}
    const queue = m.queue && m.queue.items ? m.queue.items : []
    const at = m.queue ? m.queue.position : -1
    return {
      id: i.id ? String(i.id) : null,
      title: i.title || (i.attributes && i.attributes.name) || '',
      artist: i.artistName || (i.attributes && i.attributes.artistName) || '',
      image: art(i.artwork || (i.attributes && i.attributes.artwork)),
      playing: m.isPlaying === true,
      shuffle: m.shuffleMode === 1,
      position: Number(m.currentPlaybackTime) || 0,
      duration: Number(m.currentPlaybackDuration) || (i.playbackDuration ? i.playbackDuration / 1000 : 0),
      container: (i.container && i.container.id) || null,
      repeat: ['off', 'one', 'all'][m.repeatMode] || 'off',
      next: at < 0 ? [] : queue.slice(at + 1, at + 1 + ${NEXT_COUNT}).map((n) => ({
        id: String(n.id),
        title: n.title || '',
        artist: n.artistName || '',
        image: small(n.artwork || (n.attributes && n.attributes.artwork)),
        durationMs: Number(n.playbackDuration) || 0
      }))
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
    device: t('Apple Music sur le web'),
    contextUri: item.container,
    itemId: item.id,
    next: item.next,
    repeat: item.repeat,
    liked: likedOf(item.id),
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
  if (text !== lastText || last?.playing) sendToHubAndMenu(IPC.appleWebPlayback, last)
  lastText = text
}

/** Un lecteur s'affiche (true) ou disparaît (false) : on lit ce qui joue seulement tant qu'il y en a un. */
export function watchAppleWebPlayback(on: boolean): void {
  watchers = Math.max(0, watchers + (on ? 1 : -1))
  if (on) {
    // (un lecteur de plus : il ne sait encore rien. Un morceau en pause, déjà dit au hub, ne lui arrivait jamais : « Rien ne joue »)
    lastText = ''
    if (pollTimer) void poll()
  }
  if (watchers > 0 && !pollTimer) {
    void readStatus()
    void poll()
    pollTimer = setInterval(() => void poll(), POLL_MS)
  } else if (watchers === 0 && pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/** Après un bouton : la page met d'un dixième de seconde à une seconde à changer de morceau. On regarde plusieurs fois. */
const SOON_MS = [120, 350, 700, 1_300]
export function refreshAppleWebSoon(): void {
  if (pollTimer) for (const delay of SOON_MS) setTimeout(() => void poll(), delay)
}

// ---------------------------------------------------------------------------------------------------------
//  Playlists et boutons
// ---------------------------------------------------------------------------------------------------------

/** Les playlists de la bibliothèque du joueur (100 au plus), ou le problème en français. */
export async function getAppleWebPlaylists(): Promise<MusicPlaylist[] | { error: string }> {
  if (status.state !== 'connected') return { error: t("Connecte-toi d'abord dans la fenêtre d'Apple Music.") }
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
    return list ?? { error: t("La fenêtre d'Apple Music n'est pas ouverte.") }
  } catch (error) {
    console.warn('[apple-web] Playlists illisibles :', (error as Error).message)
    return { error: t("Apple Music n'a pas donné tes playlists. Réessaie dans un instant.") }
  }
}

/** Joue une playlist de la bibliothèque, dans la fenêtre d'Apple Music. */
export async function playAppleWeb(uri: string): Promise<MusicPlayResult> {
  if (!/^[\w.-]+$/.test(uri)) return { ok: false, message: t('Playlist inconnue.') }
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
    refreshAppleWebSoon()
    return done ? { ok: true } : { ok: false, message: t('Cette playlist est vide.') }
  } catch (error) {
    console.warn('[apple-web] Playlist pas lancée :', (error as Error).message)
    return { ok: false, message: t("Apple Music n'a pas lancé la playlist.") }
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Recherche (le champ « Rechercher un titre, un artiste… » du Lecteur)
// ---------------------------------------------------------------------------------------------------------

/** Résultats de chaque sorte (titres, albums, playlists) */
const SEARCH_LIMIT = 8

/**
 * Cherche dans le CATALOGUE d'Apple Music (toute la musique, pas seulement la bibliothèque du joueur) : titres, albums,
 * playlists. C'est la page d'Apple qui cherche, comme quand on tape dans son champ « Rechercher ». Le texte cherché
 * n'est pas écrit dans le journal.
 */
export async function searchAppleWeb(term: string): Promise<MusicSearchResult | { error: string }> {
  const text = term.trim().slice(0, 100)
  if (!text) return { songs: [], albums: [], playlists: [] }
  if (status.state !== 'connected') return { error: t("Apple Music n'est pas encore prêt.") }
  try {
    const result = await inPage<MusicSearchResult>(
      `(async () => {
        const m = MusicKit.getInstance()
        // (le pays du compte : le catalogue n'est pas le même partout)
        const country = m.storefrontId || m.storefrontCountryCode || 'us'
        const r = await m.api.music('/v1/catalog/' + country + '/search', {
          term: ${JSON.stringify(text)},
          types: 'songs,albums,playlists',
          limit: ${SEARCH_LIMIT}
        })
        const art = ${ARTWORK(120)}
        const found = (r.data && r.data.results) || {}
        const pick = (group, kind) =>
          ((found[group] && found[group].data) || []).map((x) => {
            const a = x.attributes || {}
            return {
              kind,
              id: String(x.id),
              title: a.name || '',
              subtitle: kind === 'playlist' ? a.curatorName || 'Apple Music' : a.artistName || '',
              image: art(a.artwork),
              durationMs: typeof a.durationInMillis === 'number' ? a.durationInMillis : null
            }
          })
        return { songs: pick('songs', 'song'), albums: pick('albums', 'album'), playlists: pick('playlists', 'playlist') }
      })()`,
      12_000
    )
    return result ?? { error: t("La fenêtre d'Apple Music n'est pas ouverte.") }
  } catch (error) {
    console.warn('[apple-web] Recherche impossible :', (error as Error).message)
    return { error: t("Apple Music n'a pas répondu. Réessaie dans un instant.") }
  }
}

/**
 * Lance un résultat de la recherche. Un titre : lui, puis les titres trouvés après lui (`next`), pour que la musique
 * continue ; un album ou une playlist : en entier.
 */
export async function playAppleWebItem(kind: MusicSearchKind, id: string, next: string[] = []): Promise<MusicPlayResult> {
  if (!ID.test(id)) return { ok: false, message: t('Musique inconnue.') }
  const songs = [id, ...next.filter((n) => ID.test(n) && n !== id)].slice(0, 25)
  const queue =
    kind === 'song' ? `{ songs: ${JSON.stringify(songs)} }` : kind === 'album' ? `{ album: '${id}' }` : `{ playlist: '${id}' }`
  try {
    const done = await inPage<boolean>(
      `(async () => {
        const m = MusicKit.getInstance()
        // (jamais d'attente sans fin : la page répond toujours à Gamer Room)
        const within = (promise, ms) =>
          Promise.race([promise, new Promise((_, fail) => setTimeout(() => fail(new Error('trop long')), ms))])
        await within(m.setQueue(${queue}), 8000)
        m.play().catch(() => undefined)
        return true
      })()`,
      12_000
    )
    refreshAppleWebSoon()
    return done ? { ok: true } : { ok: false, message: t("Apple Music n'a pas lancé cette musique.") }
  } catch (error) {
    console.warn('[apple-web] Musique pas lancée :', (error as Error).message)
    return { ok: false, message: t("Apple Music n'a pas lancé cette musique.") }
  }
}

/** Un bouton du lecteur (le volume, lui, passe par le curseur Musique). */
/** Autre chose va jouer (une radio, YouTube Music) : elle se met en pause. */
export async function pauseAppleWeb(): Promise<void> {
  if (status.state !== 'connected') return
  await inPage(`(() => { const m = MusicKit.getInstance(); if (m.isPlaying) m.pause(); return true })()`).catch(() => {})
  refreshAppleWebSoon()
}

export async function controlAppleWeb(control: MusicControl): Promise<MusicPlayResult> {
  const actions: Partial<Record<MusicControl, string>> = {
    playPause: 'm.isPlaying ? m.pause() : m.play()',
    next: 'm.skipToNextItem()',
    // (comme partout : « précédent » revient d'abord au début du morceau)
    previous: 'm.currentPlaybackTime > 4 ? m.seekToTime(0) : m.skipToPreviousItem()',
    shuffle: 'm.shuffleMode = m.shuffleMode === 1 ? 0 : 1',
    // (non → toute la liste → ce morceau → non ; pour MusicKit : 0, 2, 1)
    repeat: 'm.repeatMode = [2, 0, 1][m.repeatMode] || 0'
  }
  const action = actions[control]
  if (!action) return { ok: false, message: t('Bouton inconnu.') }
  try {
    await inPage(`(async () => { const m = MusicKit.getInstance(); const r = (${action}); if (r && r.then) await r; return true })()`)
    refreshAppleWebSoon()
    return { ok: true }
  } catch {
    return { ok: false, message: t('Apple Music ne répond pas. Ouvre sa fenêtre pour vérifier.') }
  }
}
