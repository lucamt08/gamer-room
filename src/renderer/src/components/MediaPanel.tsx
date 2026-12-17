// Fenêtre « Musique et vocal » du hub (bouton ♫ de la barre du haut, ou tuile « Musique » des étages du hub), en
// trois onglets (LB / RB, comme la maquette de la DA) :
//   - En écoute (MusicNow.tsx) : ce qui joue en ce moment, en grand. Spotify connecté (Paramètres → Comptes,
//     main/spotify/) : pochette, avancement, aléatoire, playlists. Sinon ce que dit Windows (Deezer, une radio,
//     YouTube Music, un navigateur…), et « précédent / lecture-pause / suivant » sont les touches multimédia ;
//   - Playlists (MusicPlaylists.tsx) : les playlists Spotify du joueur, une ligne = la lancer ;
//   - Sources : « Sans rien installer » (Radios en ligne, RadioBrowser.tsx ; YouTube Music, YtMusicView.tsx),
//     les applis de musique, puis Discord pour la discussion vocale. Un clic (ou A) ouvre l'appli DANS le
//     panneau de Gamer Room (main/launcherEmbed.ts, openAppPanel), comme les launchers. Pas installée : c'est
//     sa page du Microsoft Store qui s'ouvre dans le panneau, pour la télécharger.
//     Fermer le panneau ferme aussi la fenêtre de l'appli (rien ne reste ouvert derrière Gamer Room).
// Dans la DA principale, la fenêtre est un petit lecteur en haut à droite, teinté de la pochette (theme/da-classic.css).
// B / Échap dans Radios ou YouTube Music revient ici (actionRef, voir App.tsx), puis ferme la fenêtre.
// Côté Windows : main/mediaApps.ts (trouver / ouvrir les applis) et main/nowPlaying.ts (ce qui joue).
import { forwardRef, useCallback, useEffect, useState, type CSSProperties, type MutableRefObject, type ReactElement } from 'react'
import type { MediaApp, NowPlaying, MusicPlaylist } from '@shared/types'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import RadioBrowser from './RadioBrowser'
import YtMusicView from './YtMusicView'
import MusicNow, { currentTrack, type Controls } from './MusicNow'
import MusicPlaylists from './MusicPlaylists'
import { useSpotify, type MusicView } from './useSpotify'
import { useAppleWeb } from './useAppleWeb'

interface Props {
  onClose: () => void
  /** Message en bas de l'écran (ex. « Impossible d'ouvrir Spotify »). */
  onMessage: (text: string) => void
  /** Rempli ici : App.tsx nous donne d'abord les actions (B dans Radios / YouTube Music = retour ici). */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Vue ouverte au départ (tuiles « Radios », « YouTube Music » de l'accueil). Absent = l'accueil de la fenêtre. */
  initialView?: MediaView
  /** Paramètres → Comptes (relier Spotify) */
  onOpenAccounts: () => void
}

/** Les onglets de l'accueil de la fenêtre */
type Tab = 'now' | 'lists' | 'sources'
const TABS: { id: Tab; label: string }[] = [
  { id: 'now', label: 'En écoute' },
  { id: 'lists', label: 'Playlists' },
  { id: 'sources', label: 'Sources' }
]
/** Dernier onglet ouvert (gardé d'une ouverture à l'autre) */
let lastTab: Tab = 'now'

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

const MediaPanel = forwardRef<HTMLDivElement, Props>(function MediaPanel({ onClose, onMessage, actionRef, initialView, onOpenAccounts }, ref) {
  const [view, setView] = useState<View>(initialView ?? 'home')
  const [tab, setTabState] = useState<Tab>(lastTab)
  const setTab = (next: Tab): void => {
    lastTab = next
    setTabState(next)
  }
  const spotify = useSpotify()
  const apple = useAppleWeb()
  // Le service du Lecteur : Apple Music sur le web s'il est connecté (et joue, si Spotify est relié aussi), sinon Spotify
  const service: MusicView = apple.connected && (!spotify.connected || apple.playback?.playing) ? apple : spotify
  const musicView: MusicView =
    service.offerWeb && apple.state === 'signed-out'
      ? { ...service, note: "Apple Music est ouvert : connecte-toi dans sa fenêtre (une seule fois), tes playlists arrivent ici." }
      : service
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

  const appName = (id: string | null): string | null => apps?.find((a) => a.id === id)?.name ?? null
  const track = currentTrack(musicView, nowPlaying, appName)

  /** Un bouton du service (Spotify, Apple Music) : son message s'il n'a pas marché (« il faut Premium »…) */
  const serviceButton = (control: 'playPause' | 'next' | 'previous' | 'shuffle'): void => {
    const press = musicView.service === 'applemusic' ? window.api.appleWebControl : window.api.spotifyControl
    void press(control).then((result) => {
      if (!result.ok) onMessage(result.message)
    })
  }
  const controls: Controls = {
    playPause: () => {
      if (track?.controlled) return serviceButton('playPause')
      // (touches de Windows : on change l'icône tout de suite, Windows confirme dans la seconde)
      if (nowPlaying) setNowPlaying({ ...nowPlaying, playing: !nowPlaying.playing })
      void window.api.mediaKey('playPause')
    },
    next: () => (track?.controlled ? serviceButton('next') : void window.api.mediaKey('next')),
    previous: () => (track?.controlled ? serviceButton('previous') : void window.api.mediaKey('previous')),
    shuffle: () => serviceButton('shuffle')
  }

  /** Le site de Spotify ou d'Apple Music, dans le navigateur à part de Gamer Room montré dans le panneau (main/webPlayers.ts) */
  const openWeb = (id: 'spotify' | 'applemusic'): void => void window.api.openWebPlayer(id)

  /** Lance une playlist : dans la fenêtre d'Apple Music, ou sur l'appli Spotify du PC (ouverte dans le panneau si besoin) */
  const play = (playlist: MusicPlaylist): void => {
    if (musicView.service === 'applemusic') {
      void window.api.appleWebPlay(playlist.uri).then((result) => {
        if (!result.ok) onMessage(result.message)
      })
      return
    }
    void window.api.spotifyPlay(playlist.uri).then((result) => {
      if (!result.ok) onMessage(result.message)
      else if (result.waiting) onMessage(`Spotify s'ouvre : « ${playlist.name} » démarre dès qu'il est prêt.`)
    })
  }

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

  // Couleurs de la pochette : la DA principale en teinte le lecteur (theme/da-classic.css)
  const tint = track?.controlled ? musicView.playback?.tint : null
  const style = tint ? ({ ['--mh-rgb']: tint.accent, ['--mh-glass']: tint.glass } as CSSProperties) : undefined

  return (
    <Modal
      ref={ref}
      title={TITLES[view]}
      onClose={view === 'home' ? onClose : goHome}
      className={`media-modal${view === 'home' ? ' media-widget' : ' media-modal-wide'}${tint ? ' media-tinted' : ''}`}
      style={view === 'home' ? style : undefined}
    >
      {view !== 'home' && (
        <button className="btn btn-ghost media-back" onClick={goHome}>
          ← Musique et vocal
        </button>
      )}

      {view === 'radios' && <RadioBrowser />}
      {view === 'youtube' && <YtMusicView onBack={goHome} />}

      {view === 'home' && (
        <div className="tabs music-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab${tab === t.id ? ' tab-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {view === 'home' && tab === 'now' && (
        <MusicNow
          track={track}
          music={musicView}
          controls={controls}
          onPlay={play}
          onShowLists={() => setTab('lists')}
          onOpenAccounts={onOpenAccounts}
          onOpenWeb={openWeb}
        />
      )}

      {view === 'home' && tab === 'lists' && (
        <MusicPlaylists
          music={musicView}
          track={track}
          controls={controls}
          onPlay={play}
          onOpenAccounts={onOpenAccounts}
          onOpenWeb={openWeb}
        />
      )}

      {view === 'home' && tab === 'sources' && (
        <>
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
            <button className="btn media-app" onClick={() => openWeb('spotify')} title="Le site de Spotify, avec ton compte">
              <span className="media-app-icon" aria-hidden="true">
                ♫
              </span>
              <span className="media-app-name">Spotify</span>
              <span className="media-app-state">Site web</span>
            </button>
            <button className="btn media-app" onClick={() => openWeb('applemusic')} title="Le site d'Apple Music, avec ton compte">
              <span className="media-app-icon" aria-hidden="true">
                ♬
              </span>
              <span className="media-app-name">Apple Music</span>
              <span className="media-app-state">Site web</span>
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
          <button className="btn btn-ghost music-accounts" onClick={onOpenAccounts}>
            Comptes connectés ›
          </button>
        </>
      )}
    </Modal>
  )
})

export default MediaPanel
