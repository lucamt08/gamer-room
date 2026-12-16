// Fenêtre « Musique et vocal » du hub (bouton ♫ de la barre du haut, ou tuile « Musique » des étages du hub) :
//   - en haut, ce qui joue en ce moment (Spotify, Deezer, une radio, YouTube Music, un navigateur…), avec
//     « précédent / lecture-pause / suivant » : ce sont les touches multimédia de Windows (main/windowManager.ts) ;
//   - « Sans rien installer » : les Radios en ligne (RadioBrowser.tsx, main/radio.ts) et YouTube Music
//     (YtMusicView.tsx, main/ytMusic.ts), jouées par Gamer Room elle-même ;
//   - les applis de musique, puis Discord pour la discussion vocale. Un clic (ou A) ouvre l'appli DANS le
//     panneau de Gamer Room (main/launcherEmbed.ts, openAppPanel), comme les launchers. Pas installée : c'est
//     sa page du Microsoft Store qui s'ouvre dans le panneau, pour la télécharger.
//     Fermer le panneau ferme aussi la fenêtre de l'appli (rien ne reste ouvert derrière Gamer Room).
// B / Échap dans Radios ou YouTube Music revient ici (actionRef, voir App.tsx), puis ferme la fenêtre.
// Côté Windows : main/mediaApps.ts (trouver / ouvrir les applis) et main/nowPlaying.ts (ce qui joue).
import { forwardRef, useCallback, useEffect, useState, type MutableRefObject, type ReactElement } from 'react'
import type { MediaApp, NowPlaying } from '@shared/types'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import RadioBrowser from './RadioBrowser'
import YtMusicView from './YtMusicView'
import MusicVolumeSlider from './MusicVolumeSlider'

interface Props {
  onClose: () => void
  /** Message en bas de l'écran (ex. « Impossible d'ouvrir Spotify »). */
  onMessage: (text: string) => void
  /** Rempli ici : App.tsx nous donne d'abord les actions (B dans Radios / YouTube Music = retour ici). */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Vue ouverte au départ (tuiles « Radios », « YouTube Music » de l'accueil). Absent = l'accueil de la fenêtre. */
  initialView?: MediaView
}

export type MediaView = 'home' | 'radios' | 'youtube'
type View = MediaView

const TITLES: Record<View, string> = {
  home: 'Musique et vocal',
  radios: 'Radios',
  youtube: 'YouTube Music'
}

/** Symbole de chaque appli (pas de logos : ce sont des marques déposées). */
const APP_ICON: Record<string, string> = {
  spotify: '♫',
  deezer: '♪',
  applemusic: '♬',
  tidal: '≈',
  amazonmusic: '♩',
  discord: '🎧'
}

/**
 * Dernières réponses connues (gardées d'une ouverture à l'autre) : la fenêtre s'affiche tout de suite COMPLÈTE,
 * puis se met à jour si besoin. Sans ça, elle s'ouvrait à moitié vide et grandissait d'un coup une demi-seconde
 * après (le temps que Windows donne la liste des applis).
 */
let lastApps: MediaApp[] | null = null
let lastNowPlaying: NowPlaying | null = null

const MediaPanel = forwardRef<HTMLDivElement, Props>(function MediaPanel({ onClose, onMessage, actionRef, initialView }, ref) {
  const [view, setView] = useState<View>(initialView ?? 'home')
  /** null = liste en cours de lecture (seulement à la toute première ouverture). */
  const [apps, setApps] = useState<MediaApp[] | null>(lastApps)
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(lastNowPlaying)
  const goHome = useCallback(() => setView('home'), [])

  useEffect(() => {
    window.api
      .mediaApps()
      .then((list) => {
        lastApps = list
        setApps(list)
      })
      .catch(() => setApps(lastApps ?? []))
    // « Ce qui joue » : suivi seulement tant que la fenêtre est ouverte (un petit programme tourne pour ça)
    const stop = window.api.onNowPlaying((state) => {
      lastNowPlaying = state
      setNowPlaying(state)
    })
    void window.api.watchNowPlaying(true)
    return () => {
      stop()
      void window.api.watchNowPlaying(false)
    }
  }, [])

  // B dans Radios / YouTube Music : retour à l'accueil de la fenêtre (au lieu de tout fermer)
  useEffect(() => {
    actionRef.current = (action) => {
      if (action === 'back' && view !== 'home') {
        setView('home')
        return true
      }
      return false
    }
    return () => {
      actionRef.current = null
    }
  }, [actionRef, view])

  const open = (app: MediaApp): void => {
    onClose()
    void window.api.openMediaApp(app.id).then((result) => {
      if (!result) onMessage(`Impossible d'ouvrir ${app.name}.`)
      else if (result === 'store') onMessage(`${app.name} n'est pas installé : voici sa page du Microsoft Store.`)
    })
  }

  /** Lecture / pause : on change l'icône tout de suite, Windows confirme dans la seconde. */
  const playPause = (): void => {
    if (nowPlaying) setNowPlaying({ ...nowPlaying, playing: !nowPlaying.playing })
    void window.api.mediaKey('playPause')
  }

  const appName = (id: string | null): string | null => apps?.find((a) => a.id === id)?.name ?? null

  const renderApp = (app: MediaApp): ReactElement => (
    <button
      key={app.id}
      className={`btn media-app${app.installed ? '' : ' media-app-missing'}`}
      onClick={() => open(app)}
      title={app.installed ? `Ouvrir ${app.name} dans Gamer Room` : `Télécharger ${app.name} (Microsoft Store)`}
    >
      <span className="media-app-icon" aria-hidden="true">
        {APP_ICON[app.id] ?? '♪'}
      </span>
      <span className="media-app-name">{app.name}</span>
      <span className="media-app-state">{app.running ? 'Ouvert' : app.installed ? '' : '↓ Installer'}</span>
    </button>
  )

  const music = apps?.filter((a) => a.kind === 'music') ?? []
  const voice = apps?.filter((a) => a.kind === 'voice') ?? []
  // Les applis installées d'abord : c'est elles qu'on vient chercher
  const byInstalled = (list: MediaApp[]): MediaApp[] =>
    [...list].sort((a, b) => Number(b.installed) - Number(a.installed))

  // Carte du haut : ce qui joue, les boutons de lecture, et le curseur Musique dessous
  const nowPlayingBar = (
    <div className="media-now-card">
      <div className={`media-now${nowPlaying ? '' : ' media-now-empty'}`}>
        <div className="media-now-text">
          {nowPlaying ? (
            <>
              <span className="media-now-title">{nowPlaying.title}</span>
              <span className="media-now-artist">
                {[nowPlaying.artist, appName(nowPlaying.appId)].filter(Boolean).join(' · ')}
              </span>
            </>
          ) : (
            <span className="media-now-artist">Rien ne joue en ce moment.</span>
          )}
        </div>
        {/* Les boutons marchent même si rien n'est affiché : Windows les donne au dernier lecteur utilisé */}
        <div className="media-now-buttons">
          <button
            className="btn btn-ghost"
            onClick={() => void window.api.mediaKey('previous')}
            aria-label="Morceau précédent"
            title="Morceau précédent"
          >
            ⏮
          </button>
          <button
            className="btn media-play"
            onClick={playPause}
            aria-label={nowPlaying?.playing ? 'Pause' : 'Lecture'}
            title={nowPlaying?.playing ? 'Pause' : 'Lecture'}
          >
            {nowPlaying?.playing ? '⏸' : '▶'}
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => void window.api.mediaKey('next')}
            aria-label="Morceau suivant"
            title="Morceau suivant"
          >
            ⏭
          </button>
        </div>
      </div>
      <MusicVolumeSlider />
    </div>
  )

  return (
    <Modal
      ref={ref}
      title={TITLES[view]}
      onClose={view === 'home' ? onClose : goHome}
      className={`media-modal${view === 'home' ? '' : ' media-modal-wide'}`}
    >
      {view !== 'home' && (
        <button className="btn btn-ghost media-back" onClick={goHome}>
          ← Musique et vocal
        </button>
      )}

      {view === 'radios' && <RadioBrowser />}
      {view === 'youtube' && <YtMusicView onBack={goHome} />}

      {view === 'home' && (
        <>
          {nowPlayingBar}

          <p className="form-section">Sans rien installer</p>
          <div className="media-apps">
            <button
              className="btn media-app"
              onClick={() => setView('radios')}
              title="Des milliers de radios gratuites"
            >
              <span className="media-app-icon" aria-hidden="true">
                📻
              </span>
              <span className="media-app-name">Radios</span>
              <span className="media-app-state">Gratuit</span>
            </button>
            <button
              className="btn media-app"
              onClick={() => setView('youtube')}
              title="YouTube Music, directement dans Gamer Room"
            >
              <span className="media-app-icon" aria-hidden="true">
                ▶
              </span>
              <span className="media-app-name">YouTube Music</span>
              <span className="media-app-state">Gratuit</span>
            </button>
          </div>

          <p className="form-section">Applis de musique</p>
          <div className="media-apps">
            {apps === null && <p className="hint">Recherche des applis…</p>}
            {byInstalled(music).map(renderApp)}
          </div>

          <p className="form-section">Discussion vocale</p>
          <div className="media-apps">{byInstalled(voice).map(renderApp)}</div>

          <p className="hint media-help">
            L'appli s'ouvre dans Gamer Room. Fermer sa fenêtre ici la ferme aussi (Discord reste près de l'horloge).
          </p>
        </>
      )}
    </Modal>
  )
})

export default MediaPanel
