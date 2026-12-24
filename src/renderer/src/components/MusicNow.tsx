// Onglet « En écoute » de Musique et vocal (MediaPanel.tsx) : ce qui joue, en grand.
//  - Apple Music sur le web connecté (main/appleMusicWeb.ts), ou Spotify relié (main/spotify/) : pochette, titre,
//    playlist, barre d'avancement, aléatoire, et les playlists en bas (une pochette = la lancer) ;
//  - sinon : ce que Windows dit de la musique (titre, artiste, l'appli), et les boutons sont les touches
//    multimédia de Windows. En bas : Spotify et Apple Music sur le web (leur site, dans le panneau,
//    main/webPlayers.ts), ou, si l'appli Gamer Room est inscrite chez Spotify, relier son compte.
// En haut, la pochette en grand sur un fond qui en reprend les couleurs (la même image, très floutée).
// Aussi le petit lecteur en bas de l'onglet Playlists et des résultats de recherche (MusicMini).
// Les dessins des boutons : musicIcons.tsx.
import { useEffect, useState, type ReactElement } from 'react'
import type { NowPlaying, MusicPlaylist, MusicRepeat, MusicTrack } from '@shared/types'
import { t } from '@shared/i18n'
import MusicVolumeSlider from './MusicVolumeSlider'
import { NextIcon, PauseIcon, PlayIcon, PreviousIcon, ShuffleIcon } from './musicIcons'
import { formatTime, type MusicView } from './useSpotify'

/** Ce que le lecteur affiche, d'où que ça vienne */
export interface Track {
  title: string
  artist: string
  image: string | null
  /** La playlist, ou l'appli qui joue */
  from: string | null
  playing: boolean
  /** Piloté par son service (Spotify par son API, Apple Music dans sa page) ; sinon : touches multimédia de Windows */
  controlled: boolean
  shuffle: boolean
  progressMs: number
  durationMs: number
  contextUri: string | null
  /** Le numéro du titre chez son service (Apple Music), s'il le donne */
  itemId: string | null
  /** Pour le lecteur du menu en jeu (gamemenu/player/) : les morceaux d'après, et répéter */
  next: MusicTrack[]
  repeat: MusicRepeat
  /** Le cœur (null : son service n'en a pas ; undefined : pas encore su) */
  liked: boolean | null | undefined
}

/** Ce qui joue : le service (s'il joue, ou si rien d'autre ne joue), sinon ce que dit Windows. */
export function currentTrack(music: MusicView, nowPlaying: NowPlaying | null, appName: (id: string | null) => string | null): Track | null {
  const s = music.playback
  if (s && (s.playing || !nowPlaying?.playing || nowPlaying.appId === music.service)) {
    const list = Array.isArray(music.playlists) ? music.playlists.find((p) => p.uri === s.contextUri) : null
    return {
      title: s.title,
      artist: s.artist,
      image: s.image,
      from: list?.name ?? music.name,
      playing: s.playing,
      controlled: true,
      shuffle: s.shuffle,
      progressMs: s.progressMs,
      durationMs: s.durationMs,
      contextUri: s.contextUri,
      itemId: s.itemId ?? null,
      next: s.next ?? [],
      repeat: s.repeat ?? 'off',
      liked: music.service === 'applemusic' ? s.liked : null
    }
  }
  if (!nowPlaying) return null
  return {
    title: nowPlaying.title,
    artist: nowPlaying.artist,
    image: null,
    from: appName(nowPlaying.appId),
    playing: nowPlaying.playing,
    controlled: false,
    shuffle: false,
    progressMs: 0,
    durationMs: 0,
    contextUri: null,
    itemId: null,
    next: [],
    repeat: 'off',
    liked: null
  }
}

/** La pochette d'une playlist (« Titres likés » : un cœur sur un dégradé de la palette) */
export function PlaylistArt({ playlist }: { playlist: MusicPlaylist }): ReactElement {
  if (playlist.image) return <img className="music-art-img" src={playlist.image} alt="" draggable={false} />
  return (
    <span className="music-art-empty" aria-hidden="true">
      {playlist.uri === 'liked' ? '♥' : '♪'}
    </span>
  )
}

/** La pochette de ce qui joue */
function TrackArt({ track }: { track: Track | null }): ReactElement {
  if (track?.image) return <img className="music-art-img" src={track.image} alt="" draggable={false} />
  return (
    <span className="music-art-empty" aria-hidden="true">
      ♫
    </span>
  )
}

/** Petites barres qui dansent : « ça joue » */
export function Equalizer({ className = '' }: { className?: string }): ReactElement {
  return (
    <span className={`music-eq ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}

/** L'avancement du titre : Spotify le donne toutes les 2 s, la barre avance toute seule entre deux */
function Progress({ track, at }: { track: Track; at: number }): ReactElement {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!track.playing) return
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [track.playing])
  const position = Math.min(track.durationMs, track.progressMs + (track.playing ? Math.max(0, now - at) : 0))
  const percent = track.durationMs ? (position / track.durationMs) * 100 : 0
  return (
    <div className="music-progress">
      <span>{formatTime(position)}</span>
      <span className="music-bar" style={{ ['--p' as string]: `${percent}%` }}>
        <i />
      </span>
      <span>{formatTime(track.durationMs)}</span>
    </div>
  )
}

export interface Controls {
  playPause: () => void
  next: () => void
  previous: () => void
  shuffle: () => void
}

interface Props {
  track: Track | null
  music: MusicView
  controls: Controls
  /** Lance une playlist */
  onPlay: (playlist: MusicPlaylist) => void
  /** Onglet Playlists */
  onShowLists: () => void
  /** Paramètres → Comptes */
  onOpenAccounts: () => void
  /** Le site de Spotify ou d'Apple Music, dans le panneau */
  onOpenWeb: (id: 'spotify' | 'applemusic') => void
}

/** Les deux boutons « sur le web » (Spotify, Apple Music) */
export function WebPlayerButtons({ onOpenWeb }: { onOpenWeb: (id: 'spotify' | 'applemusic') => void }): ReactElement {
  return (
    <div className="music-web">
      <button className="btn music-connect" onClick={() => onOpenWeb('spotify')}>
        <span className="music-connect-icon" aria-hidden="true">
          ♫
        </span>
        <span className="music-connect-text">
          <b>Spotify</b>
          <small>{t('ton compte, sur son site')}</small>
        </span>
      </button>
      <button className="btn music-connect" onClick={() => onOpenWeb('applemusic')}>
        <span className="music-connect-icon" aria-hidden="true">
          ♬
        </span>
        <span className="music-connect-text">
          <b>Apple Music</b>
          <small>{t('ton compte, sur son site')}</small>
        </span>
      </button>
    </div>
  )
}

export default function MusicNow({ track, music, controls, onPlay, onShowLists, onOpenAccounts, onOpenWeb }: Props): ReactElement {
  const lists = Array.isArray(music.playlists) ? music.playlists.slice(0, 4) : []
  return (
    <div className="music-now">
      {/* La pochette en grand ; derrière, la même image très floutée : ses couleurs (nouvelle image = fondu, key) */}
      <div className={`music-hero${track?.image ? ' has-art' : ''}`}>
        {track?.image && <img key={track.image} className="music-hero-glow" src={track.image} alt="" aria-hidden="true" draggable={false} />}
        <span className="music-cover">
          <TrackArt track={track} />
        </span>
        <span className="music-text">
          <b className="music-title">{track?.title ?? t('Rien ne joue')}</b>
          <span className="music-artist">{track ? track.artist : t('Cherche une musique en haut, ou lance une playlist.')}</span>
          {track?.from && (
            <small className="music-from">
              {track.controlled ? '♫ ' : ''}
              {track.from}
              {!track.controlled && ` · ${t('contrôle simple')}`}
            </small>
          )}
        </span>
      </div>

      {track?.controlled && <Progress track={track} at={music.playbackAt} />}

      {/* Les boutons marchent même si rien n'est affiché : Windows les donne au dernier lecteur utilisé.
          L'aléatoire à gauche, une place vide à droite : lecture reste bien au milieu. */}
      <div className="music-controls">
        {track?.controlled ? (
          <button
            className={`btn btn-ghost music-ctl music-shuffle${track.shuffle ? ' on' : ''}`}
            onClick={controls.shuffle}
            aria-label={t('Aléatoire')}
            aria-pressed={track.shuffle}
            title={track.shuffle ? t('Aléatoire : activé') : t('Aléatoire : désactivé')}
          >
            <ShuffleIcon />
          </button>
        ) : (
          <span className="music-shuffle-space" aria-hidden="true" />
        )}
        <button className="btn btn-ghost music-ctl" onClick={controls.previous} aria-label={t('Morceau précédent')} title={t('Morceau précédent')}>
          <PreviousIcon size={24} />
        </button>
        <button
          className="btn media-play music-play"
          onClick={controls.playPause}
          aria-label={track?.playing ? t('Pause') : t('Lecture')}
          title={track?.playing ? t('Pause') : t('Lecture')}
        >
          {track?.playing ? <PauseIcon size={28} /> : <PlayIcon size={28} />}
        </button>
        <button className="btn btn-ghost music-ctl" onClick={controls.next} aria-label={t('Morceau suivant')} title={t('Morceau suivant')}>
          <NextIcon size={24} />
        </button>
        <span className="music-shuffle-space" aria-hidden="true" />
      </div>

      <MusicVolumeSlider />

      {music.connected ? (
        <>
          <div className="music-cap">
            <span>{t('Tes playlists')}</span>
            <button className="btn btn-ghost music-see-all" onClick={onShowLists}>
              {t('Tout voir ›')}
            </button>
          </div>
          <div className="music-strip">
            {lists.map((p) => (
              <button key={p.uri} className="btn music-pl" onClick={() => onPlay(p)} title={t('Jouer « {name} »', { name: p.name })}>
                <span className="music-pl-cover">
                  <PlaylistArt playlist={p} />
                  {track?.contextUri === p.uri && track.playing && <Equalizer className="music-pl-eq" />}
                </span>
                <span className="music-pl-name">{p.name}</span>
              </button>
            ))}
            {music.playlists === null && <p className="hint">{t('Lecture de tes playlists…')}</p>}
            {typeof music.playlists === 'string' && <p className="hint">{music.playlists}</p>}
          </div>
        </>
      ) : music.offerWeb ? (
        <>
          <div className="music-cap">
            <span>{t('Écouter sur le web')}</span>
          </div>
          <WebPlayerButtons onOpenWeb={onOpenWeb} />
          {music.note && <p className="hint music-web-note">{music.note}</p>}
        </>
      ) : (
        <button className="btn music-connect" onClick={onOpenAccounts}>
          <span className="music-connect-icon" aria-hidden="true">
            ♫
          </span>
          <span className="music-connect-text">
            <b>{t('Connecte ton compte Spotify')}</b>
            <small>{t('pour choisir tes playlists ici')}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}
    </div>
  )
}

/** Le petit lecteur en bas de l'onglet Playlists */
export function MusicMini({ track, controls }: { track: Track | null; controls: Controls }): ReactElement | null {
  if (!track) return null
  return (
    <div className="music-mini">
      <span className="music-mini-cover">
        <TrackArt track={track} />
      </span>
      <span className="music-text">
        <b className="music-mini-title">{track.title}</b>
        <span className="music-artist">{track.artist}</span>
      </span>
      <button className="btn btn-ghost music-ctl" onClick={controls.playPause} aria-label={track.playing ? t('Pause') : t('Lecture')}>
        {track.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
      </button>
      <button className="btn btn-ghost music-ctl" onClick={controls.next} aria-label={t('Morceau suivant')}>
        <NextIcon size={20} />
      </button>
    </div>
  )
}
