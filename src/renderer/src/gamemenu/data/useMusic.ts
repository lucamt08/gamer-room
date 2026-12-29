// Menu en jeu : la MUSIQUE. Ce qui joue (Apple Music ou Spotify s'ils sont reliés, sinon ce que Windows en dit), ses
// boutons, et les playlists. Mêmes sources que le lecteur des DA de test (components/MediaPanel.tsx).
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { MusicPlayResult, MusicPlaylist, MusicRepeat, MusicSearchItem, MusicTrack, NowPlaying } from '@shared/types'
import { t } from '@shared/i18n'
import { currentTrack, type Track } from '../../components/MusicNow'
import { useAppleWeb } from '../../components/useAppleWeb'
import { useSpotify, type MusicView } from '../../components/useSpotify'
import { isRadio, isRadioItself, radioTrack, useRadio, type Radio } from './useRadio'

/** Une valeur commune à tous ceux qui montrent la musique dans cette fenêtre (le bandeau du hub, le menu dessous, une page). */
function shared<T>(first: T): { use: () => T; set: (next: T | ((old: T) => T)) => void } {
  let value = first
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  return {
    use: () => useSyncExternalStore(subscribe, () => value),
    set: (next) => {
      value = typeof next === 'function' ? (next as (old: T) => T)(value) : next
      for (const listener of [...listeners]) listener()
    }
  }
}

/** Ce que Windows en dit (il met une seconde à répondre la première fois : ensuite, on repart de ce qu'on savait). */
const windowsMusic = shared<NowPlaying | null>(null)
/** Combien l'écoutent dans cette fenêtre : le dernier parti l'arrête. */
let listening = 0

type Button = 'playPause' | 'next' | 'previous' | 'shuffle' | 'repeat'

export interface MenuMusic {
  /** null : rien ne joue. */
  track: Track | null
  /** Un service est relié (Apple Music, Spotify) : ses playlists sont là, et ses boutons marchent à coup sûr. */
  connected: boolean
  /** On sait si un service est relié (faux : on vient de le demander). */
  known: boolean
  /** C'est Apple Music : playlists proposées, tous les morceaux, « Ensuite », répéter, recherche (lecteur, player/). */
  apple: boolean
  service: MusicView
  playlists: MusicPlaylist[]
  /** Les radios : sans compte, dans le même lecteur (useRadio.ts). */
  radio: Radio
  press: (button: Button) => void
  play: (playlist: MusicPlaylist) => void
  /** Joue une playlist à partir d'un de ses morceaux. `mix` : mélangé, dans l'ordre, ou (null) comme c'était réglé. */
  playFrom: (uri: string, tracks: MusicTrack[], from: number, mix: boolean | null) => void
  /** Joue un titre, un album ou une playlist trouvés par la recherche. `after` : les titres trouvés après lui. */
  playFound: (item: MusicSearchItem, after: MusicSearchItem[]) => void
  /** Va droit à un morceau d'« Ensuite », tant de places plus loin. */
  hop: (steps: number) => void
  /** Va à un endroit du morceau (0 à 1). */
  seek: (part: number) => void
  /** Le cœur : l'aimer, ou ne plus l'aimer. */
  like: () => void
  /** Où en est le morceau, de 0 à 1 (null : le service ne le dit pas). À appeler à chaque image : la barre avance toute seule. */
  progress: () => number | null
  /** Le temps écoulé, en ms (null : inconnu). */
  elapsed: () => number | null
}

/** Ce qui change dans ce qui joue, quand on demande quelque chose. */
type Change = Partial<Track>

/**
 * Ce qu'on vient de demander, montré TOUT DE SUITE : l'icône, le titre et la pochette changent sans attendre que le service
 * l'ait fait. Sa réponse le remplace, dès qu'elle dit la même chose (les précédentes étaient en retard).
 */
interface Guess {
  change: Change
  /** Où en était le morceau (ms), et à quelle heure. */
  ms: number
  at: number
  /** Jusqu'à quand on y croit, si le service ne confirme pas (null : il n'a pas encore répondu à la demande). */
  until: number | null
}
/** (demandé dans le bandeau ou dans une page : les deux le montrent) */
const asked = shared<Guess | null>(null)
/** Le service a dit oui : il lui reste ce temps-là pour le montrer. Ensuite, c'est lui qui a raison. */
const CONFIRM_MS = 2_500
/** Il répond à une seconde ou deux près : au-delà, sa réponse date d'avant la demande. */
const NEAR_MS = 2_500

const NOTHING: Track = {
  title: '',
  artist: '',
  image: null,
  from: null,
  playing: false,
  controlled: true,
  shuffle: false,
  progressMs: 0,
  durationMs: 0,
  contextUri: null,
  itemId: null,
  next: [],
  repeat: 'off',
  liked: null
}
const REPEAT: Record<MusicRepeat, MusicRepeat> = { off: 'all', all: 'one', one: 'off' }

const asChange = (one: MusicTrack): Change => ({
  title: one.title,
  artist: one.artist,
  image: one.image,
  itemId: one.id,
  durationMs: one.durationMs,
  // (celui-là, on ne sait pas encore s'il est aimé)
  liked: undefined
})

/** Le service dit-il ce qu'on attend de lui ? */
function confirmed({ change, ms, at }: Guess, service: MusicView): boolean {
  const now = service.playback
  if (!now || service.playbackAt < at + 100) return false
  if (change.itemId !== undefined && now.itemId !== change.itemId) return false
  if (change.playing !== undefined && now.playing !== change.playing) return false
  if (change.shuffle !== undefined && now.shuffle !== change.shuffle) return false
  if (change.repeat !== undefined && now.repeat !== change.repeat) return false
  if (typeof change.liked === 'boolean' && now.liked !== change.liked) return false
  const expected = ms + (now.playing ? service.playbackAt - at : 0)
  return Math.abs(now.progressMs - expected) < NEAR_MS
}

/** `live` : on regarde ce qui joue (faux : le hub est caché derrière une partie, on garde ce qu'on savait). */
export function useMusic(say: (text: string) => void, live = true): MenuMusic {
  const spotify = useSpotify(live)
  const apple = useAppleWeb(live)
  const service: MusicView = apple.connected && (!spotify.connected || apple.playback?.playing) ? apple : spotify
  const isApple = service.service === 'applemusic' && service.connected
  const nowPlaying = windowsMusic.use()
  useEffect(() => {
    if (!live) return
    const stop = window.api.onNowPlaying(windowsMusic.set)
    listening++
    void window.api.watchNowPlaying(true)
    return () => {
      stop()
      if (--listening === 0) void window.api.watchNowPlaying(false)
    }
  }, [live])

  const guess = asked.use()
  const setGuess = asked.set
  useEffect(() => {
    if (!guess) return
    if (confirmed(guess, service)) return setGuess(null)
    if (guess.until === null) return
    const timer = setTimeout(() => setGuess(null), Math.max(0, guess.until - Date.now()))
    return () => clearTimeout(timer)
  }, [guess, service.playbackAt, service.playback])

  const radio = useRadio()
  const known = currentTrack(service, isRadioItself(nowPlaying, radio) ? null : nowPlaying, () => null)
  // (autre chose joue, lancé d'ailleurs : elle n'est plus « ce qui joue », même une fois cette chose en pause)
  const replaced = !radio.state.station && !!radio.last && !!known?.playing
  useEffect(() => {
    if (replaced) radio.leave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replaced])
  // (arrêtée, elle reste « ce qui joue » : on la relance d'ici, tant qu'on n'a rien mis d'autre)
  const station = radio.state.station ?? (known?.playing || guess ? null : radio.last)
  const track = station ? radioTrack(station, radio) : guess ? { ...(known?.controlled ? known : NOTHING), ...guess.change } : known

  /** Où on en est, compté depuis la dernière réponse du service (il répond toutes les 1 ou 2 s, la barre avance entre deux). */
  const place = useRef<() => number | null>(() => null)
  place.current = (): number | null => {
    if (!track?.controlled || !track.durationMs) return null
    const from = guess ?? { ms: track.progressMs, at: service.playbackAt }
    const ms = from.ms + (track.playing ? Math.max(0, Date.now() - from.at) : 0)
    return Math.min(track.durationMs, ms)
  }

  /** Demande quelque chose au service, et le montre sans l'attendre. */
  const ask = (change: Change, ms: number | null, request: Promise<MusicPlayResult>): void => {
    const at = Date.now()
    const mine: Guess = { change: { ...guess?.change, ...change }, ms: ms ?? place.current() ?? 0, at, until: null }
    setGuess(mine)
    void request.then((result) => {
      // (autre chose a été demandé depuis : c'est la dernière demande qui compte)
      const settle = (next: Guess | null): void => setGuess((last) => (last?.at === at ? next : last))
      if (result.ok) return settle({ ...mine, until: Date.now() + CONFIRM_MS })
      settle(null)
      say(result.message)
    })
  }

  const press = (button: Button): void => {
    if (station) return button === 'shuffle' || button === 'repeat' ? undefined : radio.press(button)
    if (!track?.controlled) {
      if (button === 'shuffle' || button === 'repeat') return
      if (button === 'playPause' && nowPlaying) windowsMusic.set({ ...nowPlaying, playing: !nowPlaying.playing })
      return void window.api.mediaKey(button)
    }
    if (button === 'repeat' && !isApple) return
    const result = (isApple ? window.api.appleWebControl : window.api.spotifyControl)(button)
    switch (button) {
      case 'playPause':
        return ask({ playing: !track.playing }, null, result)
      case 'shuffle':
        return ask({ shuffle: !track.shuffle }, null, result)
      case 'repeat':
        return ask({ repeat: REPEAT[track.repeat] }, null, result)
      case 'next':
        if (track.next.length > 0) return ask({ ...asChange(track.next[0]), playing: true, next: track.next.slice(1) }, 0, result)
        break
      case 'previous':
        // (comme partout : d'abord le début du morceau ; tout au début, celui d'avant)
        if ((place.current() ?? 0) > 4_000) return ask({}, 0, result)
    }
    void result.then((answer) => !answer.ok && say(answer.message))
  }

  const play = (playlist: MusicPlaylist): void => {
    if (isRadio(playlist.uri)) {
      setGuess(null)
      return radio.play(playlist.uri)
    }
    radio.leave()
    if (service.service === 'applemusic') {
      void window.api.appleWebPlay(playlist.uri).then((result) => !result.ok && say(result.message))
      return
    }
    void window.api.spotifyPlay(playlist.uri).then((result) => {
      if (!result.ok) say(result.message)
      else if (result.waiting) say(t("Spotify s'ouvre : « {name} » démarre dès qu'il est prêt.", { name: playlist.name }))
    })
  }

  return {
    track,
    connected: service.connected,
    known: spotify.known && apple.known,
    apple: isApple,
    service,
    playlists: Array.isArray(service.playlists) ? service.playlists : [],
    radio,
    press,
    play,
    playFrom: (uri, tracks, from, mix) => {
      radio.leave()
      const start = tracks[from]
      const request = window.api.appleWebPlayFrom(uri, from, mix)
      // (ses morceaux ne sont pas encore lus : on ne sait pas lequel montrer d'avance)
      if (!start) return void request.then((result) => !result.ok && say(result.message))
      const change: Change = { ...asChange(start), playing: true, contextUri: uri, next: mix ? [] : tracks.slice(from + 1, from + 13) }
      if (mix !== null) change.shuffle = mix
      ask(change, 0, request)
    },
    playFound: (item, after) => {
      radio.leave()
      const songs = item.kind === 'song' ? after.filter((one) => one.kind === 'song') : []
      const request = window.api.appleWebPlayItem(item.kind, item.id, songs.map((one) => one.id))
      // (un album ou une playlist : on ne connaît pas encore son premier morceau)
      if (item.kind !== 'song') return void request.then((result) => !result.ok && say(result.message))
      const found = (one: MusicSearchItem): MusicTrack => ({ id: one.id, title: one.title, artist: one.subtitle, image: one.image, durationMs: one.durationMs ?? 0 })
      ask({ ...asChange(found(item)), playing: true, contextUri: null, next: songs.slice(0, 12).map(found) }, 0, request)
    },
    hop: (steps) => {
      const to = track?.next[steps - 1]
      if (!track || !to || !isApple) return
      ask({ ...asChange(to), playing: true, next: track.next.slice(steps) }, 0, window.api.appleWebHop(steps))
    },
    seek: (part) => {
      if (station || !track?.controlled || !track.durationMs || !isApple) return
      const ms = Math.round(Math.max(0, Math.min(1, part)) * track.durationMs)
      ask({}, ms, window.api.appleWebSeek(ms))
    },
    like: () => {
      if (!isApple || !track?.itemId || typeof track.liked !== 'boolean') return
      ask({ liked: !track.liked }, null, window.api.appleWebLike(track.itemId, !track.liked))
    },
    progress: () => {
      const ms = place.current()
      return ms === null || !track?.durationMs ? null : ms / track.durationMs
    },
    elapsed: () => place.current()
  }
}
