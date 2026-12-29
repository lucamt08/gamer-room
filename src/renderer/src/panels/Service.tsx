// TA MUSIQUE : choisir son service et s'y connecter, d'où qu'on soit. Trois portes : ma musique (avec un compte), la radio, un
// titre précis (YouTube Music). La vraie fenêtre du service s'ouvre dans Gamer Room, par-dessus le hub (main/webPlayers.ts,
// main/mediaApps.ts) : depuis le menu sur le côté, on passe donc par lui, et une partie attend en pause. Apple Music, lui, démarre
// sans se montrer : sa page ne s'ouvre que pour s'y connecter, la première fois (docs/decisions/0040-…).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import type { AppleWebStatus, MediaApp, SpotifyStatus } from '@shared/types'
import { t } from '@shared/i18n'
import RadioBrowser from '../components/RadioBrowser'
import YtMusicView from '../components/YtMusicView'
import { useMenuData } from '../gamemenu/data/menuData'
import { playSomeRadio, useRadio } from '../gamemenu/data/useRadio'
import { Icon, type IconName } from '../gamemenu/icons'
import { Chevron, Head, Level, Row, SubTitle } from './bricks'
import { useFrameOf, usePageKeys } from './frame'
import { needsService } from './names'
import { openApp } from './openApp'
import { askHub, openPage } from './openPage'

type View = 'doors' | 'mine' | 'radios' | 'youtube'

/** Avec un compte (les marques ne se traduisent pas). `web` : son site, dans le navigateur à part de Gamer Room. */
const MINE: { id: string; name: string; web?: boolean; readonly about: string }[] = [
  { id: 'spotify', name: 'Spotify', web: true, get about() { return t('Ce qui joue, lecture, pause, morceau suivant et volume. Pour changer de playlist, sa fenêtre s’ouvre dans Gamer Room.') } },
  { id: 'applemusic', name: 'Apple Music', web: true, get about() { return t('Tout est dans Gamer Room : tes playlists, la recherche, tes titres aimés, avancer dans le morceau.') } },
  { id: 'deezer', name: 'Deezer', get about() { return t('Son appli s’ouvre dans Gamer Room. Ensuite, ce qui joue se commande ici.') } },
  { id: 'tidal', name: 'TIDAL', get about() { return t('Son appli s’ouvre dans Gamer Room. Ensuite, ce qui joue se commande ici.') } },
  { id: 'amazonmusic', name: 'Amazon Music', get about() { return t('Son appli s’ouvre dans Gamer Room. Ensuite, ce qui joue se commande ici.') } }
]

/** « Montrer sa fenêtre » : la page d'Apple Music, qui reste cachée d'habitude. */
const APPLE_WINDOW = 'apple-window'

/** Le temps que la page soit là, avant la fenêtre d'un service demandé d'ailleurs (ms). */
const OPEN_AFTER = 480

export default function Service(): ReactElement {
  const { detail, large } = useFrameOf()
  const data = useMenuData()
  const { music, say } = data
  const [view, setView] = useState<View>('doors')
  const [spotify, setSpotify] = useState<SpotifyStatus | null>(null)
  const [apple, setApple] = useState<AppleWebStatus['state']>('closed')
  const [apps, setApps] = useState<MediaApp[]>([])
  useEffect(() => {
    void window.api.spotifyStatus().then(setSpotify)
    void window.api.appleWebStatus().then((status) => setApple(status.state))
    void window.api.mediaApps().then(setApps)
    const stops = [window.api.onSpotifyStatus(setSpotify), window.api.onAppleWebStatus((status) => setApple(status.state))]
    return () => stops.forEach((stop) => stop())
  }, [])

  /** Une fenêtre de service a été ouverte d'ici : dès que ça joue (ou qu'on est connecté), le lecteur. */
  const opened = useRef(false)
  const plays = !!music.track?.playing
  const before = useRef({ plays, linked: music.connected })
  useEffect(() => {
    const started = (plays && !before.current.plays) || (music.connected && !before.current.linked)
    before.current = { plays, linked: music.connected }
    if (started && opened.current) openPage('music')
  }, [plays, music.connected])

  const linked = (id: string): boolean => (id === 'spotify' ? spotify?.state === 'connected' : id === 'applemusic' && apple === 'connected')
  const open = (id: string): void => {
    if (!large) return askHub({ do: 'page', page: { id: 'service', detail: { service: id } } })
    // (YouTube Music joue dans sa page : on y reste)
    if (id === 'youtube') return setView('youtube')
    opened.current = true
    if (id === 'spotify' && spotify && spotify.state !== 'missing-id') return void window.api.spotifyLogin()
    if (id === 'spotify') return void window.api.openWebPlayer('spotify')
    if (id === APPLE_WINDOW) return void window.api.openWebPlayer('applemusic')
    if (id === 'applemusic') return void startApple()
    const app = apps.find((one) => one.id === id) ?? MINE.find((one) => one.id === id)
    if (app) void openApp(app, say)
  }
  /** (dès qu'il est relié, le lecteur s'ouvre : l'effet plus haut) */
  const startApple = async (): Promise<void> => {
    // (il met parfois quinze secondes : le mot reste jusqu'à sa réponse, puis laisse la place aux playlists)
    say(t('Apple Music démarre…'), true)
    const now = await window.api.appleWebStart().catch(() => null)
    if (now === 'loading') say(t('Apple Music démarre en arrière-plan : tes playlists arrivent dans un instant.'))
    else if (now === 'signed-out') say(t('Connecte-toi une fois à Apple Music : ensuite, il démarrera en arrière-plan.'))
    else say(now ? '' : t("Impossible d'ouvrir {name}.", { name: 'Apple Music' }))
  }
  /** « La radio » démarre tout de suite, et le lecteur s'ouvre. Rien qui joue et rien de relié : il attend qu'elle joue (l'effet plus haut), sinon « Musique » ramènerait ici. */
  const listen = async (): Promise<void> => {
    opened.current = true
    if (!needsService(data)) openPage('music')
    if (!(await playSomeRadio())) say(t('Aucune radio trouvée.'))
  }
  // (demandé du menu sur le côté : le hub vient d'arriver sur cette page, sa fenêtre s'ouvre maintenant)
  const last = useRef(open)
  last.current = open
  useEffect(() => {
    const id = detail.service
    if (!large || !id) return
    const timer = window.setTimeout(() => last.current(id), OPEN_AFTER)
    return () => window.clearTimeout(timer)
  }, [])

  const stateOf = (id: string, web?: boolean): string => {
    if (web) return id === 'spotify' && spotify?.state === 'missing-id' ? t('Ouvrir') : t('Se connecter')
    return apps.find((one) => one.id === id)?.installed ? t('Ouvrir') : t('Installer')
  }
  // (Discord : avec les amis, fullpage/FriendsPage.tsx)
  const others = apps.filter((one) => one.kind === 'music' && !MINE.some((mine) => mine.id === one.id))
  const doors = (): void => setView('doors')
  return (
    <Level id={view}>
      {view === 'doors' && (
        <>
          <Head keep title={t('Tu veux écouter…')} />
          <div className="pn-doors">
            <Door k="mine" first images={music.playlists.map((one) => one.image)} icon="music" title={t('Ma musique')} about={t('Spotify, Apple Music, Deezer, TIDAL, Amazon Music. Avec ton compte.')} onPress={() => setView('mine')} />
            <RadioDoor onPress={() => void listen()} />
            <Door k="youtube" icon="search" title={t('Un titre précis')} about={t('YouTube Music, sans compte. Tu cherches, tu écoutes.')} onPress={() => open('youtube')} />
          </div>
          <div className="gm-list">
            <Row k="radios" icon="output" title={t('Toutes les radios')} about={t('Chercher une station, un genre, tes favorites.')} end={<Chevron />} onPress={() => setView('radios')} />
          </div>
        </>
      )}
      {view === 'mine' && (
        <Deeper title={t('Ma musique')} back={doors}>
          <div className="gm-list">
            {MINE.map((one, i) => {
              const on = linked(one.id)
              return (
                <Row
                  key={one.id}
                  k={one.id}
                  first={i === 0}
                  className="pn-tall"
                  image={<span className="pn-brand">{one.name.charAt(0)}</span>}
                  title={one.name}
                  about={one.about}
                  lit={on}
                  end={on ? <Icon name="check" /> : stateOf(one.id, one.web)}
                  onPress={() => (on ? openPage('music') : open(one.id))}
                />
              )
            })}
            {linked('spotify') && <Row k="logout" icon="less" title={t('Me déconnecter de Spotify')} onPress={() => void window.api.spotifyLogout()} />}
            {linked('applemusic') && <Row k="apple-window" icon="full" title={t('Montrer sa fenêtre')} about="Apple Music" onPress={() => open(APPLE_WINDOW)} />}
          </div>
          {others.length > 0 && (
            <>
              <SubTitle>{t('Les autres applis')}</SubTitle>
              <div className="gm-list">
                {others.map((one) => (
                  <Row key={one.id} k={one.id} image={<span className="pn-brand">{one.name.charAt(0)}</span>} title={one.name} end={stateOf(one.id)} onPress={() => open(one.id)} />
                ))}
              </div>
            </>
          )}
        </Deeper>
      )}
      {view === 'radios' && (
        <Deeper title={t('Toutes les radios')} back={doors}>
          <div className="pn-radios">
            <RadioBrowser />
          </div>
        </Deeper>
      )}
      {view === 'youtube' && (
        <Deeper title="YouTube Music" back={doors}>
          <div className="pn-youtube">
            <YtMusicView onBack={doors} />
          </div>
        </Deeper>
      )}
    </Level>
  )
}

function Deeper({ title, back, children }: { title: string; back: () => void; children: ReactNode }): ReactElement {
  usePageKeys(back)
  return (
    <>
      <Head title={title} back={back} />
      {children}
    </>
  )
}

/** « La radio » : elle démarre tout de suite ; les autres sont dans le lecteur. */
function RadioDoor({ onPress }: { onPress: () => void }): ReactElement {
  const { stations } = useRadio(true)
  return <Door k="radio" images={stations.map((one) => one.logo)} icon="output" title={t('La radio')} about={t('En direct, sans compte. Ça commence tout de suite.')} onPress={onPress} />
}

interface DoorProps {
  k: string
  first?: boolean
  images?: (string | null | undefined)[]
  icon: IconName
  title: string
  about: string
  onPress: () => void
}

/** Une porte : un éventail de pochettes (sinon un dessin), un mot, une phrase. */
function Door({ k, first, images = [], icon, title, about, onPress }: DoorProps): ReactElement {
  /** (un logo de radio qui ne se charge plus : le dessin prend sa place) */
  const [broken, setBroken] = useState<string[]>([])
  const shown = images.filter((one): one is string => !!one && !broken.includes(one)).slice(0, 3)
  return (
    <button type="button" data-k={k} className={`pn-door${first ? ' is-first' : ''}`} onClick={onPress}>
      <span className="pn-fan">
        {shown.length === 3 ? (
          shown.map((one) => <img key={one} src={one} alt="" draggable={false} onError={() => setBroken((list) => [...list, one])} />)
        ) : (
          <i>
            <Icon name={icon} />
          </i>
        )}
      </span>
      <b>{title}</b>
      <small>{about}</small>
    </button>
  )
}
