// La ligne « MUSIQUE » du menu sous le carrousel : des pochettes. D'abord ce qu'on entend, puis nos playlists et nos radios
// (A les lance tout de suite), et les applis du PC. Données : useFloorMusic.tsx.
import type { MediaApp, MusicPlaylist, RadioStation } from '@shared/types'
import { t, tn } from '@shared/i18n'
import type { FloorActions, FloorCardItem, FloorLineData, FloorPiece } from './floorTypes'
import { Plates, RecordSleeve } from './musicDrawings'
import type { FloorMusic } from './useFloorMusic'

const PLAYLISTS = 8
/** La largeur d'une pochette, avec la place de son disque quand il sort. */
const SLEEVE = 14.6

/** La couleur de chaque appli, pour la reconnaître (jamais son logo) : le fond, et l'encre dessus. */
const PLATES: Record<string, { back: string; ink: string }> = {
  spotify: { back: '#1c9c4b', ink: '#ffffff' },
  applemusic: { back: '#d93350', ink: '#ffffff' },
  youtube: { back: '#c32d2d', ink: '#ffffff' },
  deezer: { back: '#7b45c9', ink: '#ffffff' },
  tidal: { back: '#23272e', ink: '#ffffff' },
  amazonmusic: { back: '#2596b4', ink: '#ffffff' },
  discord: { back: '#5563d6', ink: '#ffffff' },
  teamspeak: { back: '#33589a', ink: '#ffffff' }
}
const PLAIN = { back: '#3a4048', ink: '#ffffff' }

export function musicLine(music: FloorMusic | null, actions: { current: FloorActions }): FloorLineData {
  const pieces: FloorPiece[] = [playing(music, actions)]
  if (music) {
    for (const playlist of music.playlists.slice(0, PLAYLISTS)) pieces.push(playlistPiece(playlist, music, actions))
    if (!music.connected) pieces.push(connect(actions))
    for (const station of music.stations) pieces.push(radioPiece(station, music))
  }
  pieces.push(apps(music?.apps ?? [], actions))
  return { id: 'music', label: t('Musique'), pieces }
}

/** Un message si le service n'a pas voulu (« il faut Premium »…). */
const report = (actions: { current: FloorActions }) => (result: { ok: true } | { ok: false; message: string }) => {
  if (!result.ok) actions.current.say(result.message, true)
}

/** Ce qu'on entend : A met en pause, ou relance. (Rien : le Lecteur.) */
function playing(music: FloorMusic | null, actions: { current: FloorActions }): FloorPiece {
  const base = { id: 'now', group: 'now', width: SLEEVE, form: 'object', role: 'act' } as const
  const station = music?.radio?.station
  if (station) {
    const live = music.radio?.playing ?? false
    return {
      ...base,
      label: station.name,
      line: live ? t('Radio en direct') : t('La radio se connecte…'),
      verb: t('Arrêter'),
      fresh: station.id,
      draw: ({ on }) => <RecordSleeve image={station.logo} name={station.name} icon="radio" on={on} playing={live} />,
      run: () => void window.api.stopRadio()
    }
  }
  const track = music?.track
  if (!track)
    return {
      ...base,
      label: t('Lecteur'),
      line: t('Rien ne joue'),
      verb: t('Ouvrir'),
      fresh: 'nothing',
      draw: ({ on }) => <RecordSleeve image={null} name={t('Lecteur')} icon="note" on={on} playing={false} />,
      run: () => actions.current.openMedia('home')
    }
  return {
    ...base,
    label: track.title,
    line: track.artist || track.from || '',
    verb: track.playing ? t('Pause') : t('Lecture'),
    play: !track.playing,
    fresh: `${track.title} ${track.artist}`,
    draw: ({ on }) => <RecordSleeve image={track.image} name={track.title} icon="note" on={on} playing={track.playing} />,
    run: () => {
      if (track.controlled) void (music?.service === 'applemusic' ? window.api.appleWebControl : window.api.spotifyControl)('playPause').then(report(actions))
      else void window.api.mediaKey('playPause')
    }
  }
}

function playlistPiece(playlist: MusicPlaylist, music: FloorMusic, actions: { current: FloorActions }): FloorPiece {
  const live = music.track?.contextUri === playlist.uri && music.track.playing
  return {
    id: `playlist-${playlist.uri}`,
    group: 'playlists',
    width: SLEEVE,
    form: 'object',
    role: 'act',
    label: playlist.name,
    line: playlist.count ? tn(playlist.count, '{n} titre', '{n} titres') : music.serviceName,
    verb: t('Écouter'),
    play: true,
    draw: ({ on }) => <RecordSleeve image={playlist.image} name={playlist.name} icon={playlist.uri === 'liked' ? 'star' : 'list'} on={on} playing={live} />,
    run: () => {
      if (music.service === 'applemusic') return void window.api.appleWebPlay(playlist.uri).then(report(actions))
      void window.api.spotifyPlay(playlist.uri).then((result) => {
        if (!result.ok) actions.current.say(result.message, true)
        else if (result.waiting) actions.current.say(t("Spotify s'ouvre : « {name} » démarre dès qu'il est prêt.", { name: playlist.name }))
      })
    }
  }
}

/** Pas de compte relié : nos playlists n'ont pas de place où venir, on dit comment faire. */
function connect(actions: { current: FloorActions }): FloorPiece {
  return {
    id: 'connect',
    group: 'playlists',
    width: SLEEVE,
    form: 'object',
    role: 'act',
    label: t('Tes playlists'),
    line: t('Spotify ou Apple Music, une seule fois'),
    verb: t('Se connecter'),
    draw: ({ on }) => <RecordSleeve image={null} name={t('Playlists')} icon="list" on={on} playing={false} />,
    run: () => actions.current.openMedia('home')
  }
}

/** Des mots de l'annuaire des radios qui ne disent rien à un joueur : le format de leur son. */
const FORMAT = /^(aac\+?|mp3|ogg|opus|flac|hls|hd|\d+\s?k(bps)?)$/i

function radioPiece(station: RadioStation, music: FloorMusic): FloorPiece {
  const live = music.radio?.station?.id === station.id
  return {
    id: `radio-${station.id}`,
    group: 'radios',
    width: SLEEVE,
    form: 'object',
    role: 'act',
    label: station.name,
    line: [t('Radio'), station.tags.find((tag) => !FORMAT.test(tag))].filter(Boolean).join(', '),
    verb: live ? t('Arrêter') : t('Écouter'),
    play: !live,
    draw: ({ on }) => <RecordSleeve image={station.logo} name={station.name} icon="radio" on={on} playing={live && !!music.radio?.playing} />,
    run: () => void (live ? window.api.stopRadio() : window.api.playRadio(station))
  }
}

/** Les applis du PC (celles qui sont installées d'abord), YouTube Music, toutes les radios et le Lecteur. */
function apps(list: MediaApp[], actions: { current: FloorActions }): FloorPiece {
  const sorted = [...list].sort((a, b) => Number(b.installed) - Number(a.installed))
  const installed = sorted.filter((app) => app.installed)
  const shown = [
    ...installed.map((app) => ({ id: app.id, name: app.name, ...(PLATES[app.id] ?? PLAIN) })),
    { id: 'youtube', name: 'YouTube Music', ...PLATES.youtube },
    { id: 'radios', name: t('Radios'), ...PLAIN },
    { id: 'player', name: t('Lecteur'), ...PLAIN }
  ]
  const own = (id: string, label: string, fact: string, run: () => void): FloorCardItem => ({
    id,
    label,
    ratio: 1.5,
    look: 'plate',
    plate: PLATES[id] ?? PLAIN,
    facts: [fact],
    verb: t('Ouvrir'),
    role: 'nav',
    run
  })
  return {
    id: 'apps',
    group: 'apps',
    width: 15,
    form: 'object',
    role: 'nav',
    icon: 'grid',
    label: t('Applis'),
    line: tn(installed.length, '{n} installée', '{n} installées'),
    draw: () => <Plates apps={shown.slice(0, 3)} />,
    drawer: [
      own('player', t('Lecteur audio'), t('En écoute, playlists'), () => actions.current.openMedia('home')),
      own('radios', t('Radios'), t('Toutes les radios du monde, gratuites'), () => actions.current.openMedia('radios')),
      own('youtube', 'YouTube Music', t('Dans Gamer Room, rien à installer'), () => actions.current.openMedia('youtube')),
      ...sorted.map(
        (app): FloorCardItem => ({
          id: app.id,
          label: app.name,
          ratio: 1.5,
          look: 'plate',
          plate: PLATES[app.id] ?? PLAIN,
          dim: !app.installed,
          live: app.running,
          facts: [app.running ? t('Ouvert') : app.installed ? t('Installée sur ce PC') : t('Pas installé')],
          verb: app.installed ? t('Ouvrir') : t('Installer'),
          role: 'nav',
          run: () => actions.current.openMediaApp(app)
        })
      )
    ]
  }
}
