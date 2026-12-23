// Onglet « Playlists » de Musique et vocal (MediaPanel.tsx) : les playlists du joueur, une ligne = la lancer.
//  - Apple Music sur le web, connecté : ses playlists, jouées dans la fenêtre d'Apple Music (main/appleMusicWeb.ts) ;
//  - Spotify relié par son compte : ses playlists, jouées sur l'appli Spotify du PC ;
//  - sinon : les sites de Spotify et d'Apple Music (tant que l'appli Gamer Room n'est pas inscrite chez Spotify),
//    ou un bouton vers Paramètres → Comptes.
import type { ReactElement } from 'react'
import type { MusicPlaylist } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { Equalizer, MusicMini, PlaylistArt, WebPlayerButtons, type Controls, type Track } from './MusicNow'
import type { MusicView } from './useSpotify'
import { PlayIcon } from './musicIcons'

interface Props {
  music: MusicView
  track: Track | null
  controls: Controls
  onPlay: (playlist: MusicPlaylist) => void
  onOpenAccounts: () => void
  onOpenWeb: (id: 'spotify' | 'applemusic') => void
}

export default function MusicPlaylists({ music, track, controls, onPlay, onOpenAccounts, onOpenWeb }: Props): ReactElement {
  if (music.offerWeb) {
    return (
      <div className="music-lists">
        <div className="music-empty">
          <b>{t('Tes playlists sont sur leur site')}</b>
          <p className="hint">
            {t("Ouvre Apple Music ici et connecte-toi : tes playlists s'affichent dans cette liste. Spotify : ses playlists sont dans sa fenêtre.")}
          </p>
        </div>
        <WebPlayerButtons onOpenWeb={onOpenWeb} />
        {music.note && <p className="hint music-web-note">{music.note}</p>}
        <MusicMini track={track} controls={controls} />
      </div>
    )
  }
  if (!music.connected) {
    return (
      <div className="music-lists">
        <div className="music-empty">
          <b>{t('Tes playlists arriveront ici')}</b>
          <p className="hint">
            {t('Connecte ton compte Spotify dans Paramètres › Comptes : tu lanceras une playlist sans quitter le hub.')}
          </p>
          <button className="btn btn-primary" onClick={onOpenAccounts}>
            {t('Connecter Spotify')}
          </button>
        </div>
        <MusicMini track={track} controls={controls} />
      </div>
    )
  }
  const lists = Array.isArray(music.playlists) ? music.playlists : []
  return (
    <div className="music-lists">
      <div className="music-cap">
        <span>{t('Tes playlists')}</span>
        <small>{lists.length || ''}</small>
      </div>
      <div className="music-rows">
        {music.playlists === null && <p className="hint">{t('Lecture de tes playlists…')}</p>}
        {typeof music.playlists === 'string' && <p className="error">{music.playlists}</p>}
        {lists.map((p) => (
          <button key={p.uri} className="btn music-row" onClick={() => onPlay(p)} title={t('Jouer « {name} »', { name: p.name })}>
            <span className="music-row-cover">
              <PlaylistArt playlist={p} />
            </span>
            <span className="music-row-text">
              <b>{p.name}</b>
              {p.count !== null && <small>{tn(p.count, '{n} titre', '{n} titres')}</small>}
            </span>
            {track?.contextUri === p.uri && track.playing && <Equalizer className="music-row-eq" />}
            <span className="music-row-play" aria-hidden="true">
              <PlayIcon size={16} />
            </span>
          </button>
        ))}
      </div>
      <MusicMini track={track} controls={controls} />
    </div>
  )
}
