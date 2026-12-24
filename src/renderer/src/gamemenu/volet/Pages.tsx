// Les PAGES du volet : ce qu'on voit quand on ouvre une chose. Ici, tout est de vrais boutons et de vraies jauges : celui
// qui est choisi est celui qui a le focus (input/focusNav.ts), comme dans les fenêtres du hub.
//
// Seuls les morceaux de cette page-ci sont dans ce fichier ; leur allure est dans volet.css (« Une page »).
import { useLayoutEffect, useRef, type MutableRefObject, type ReactElement, type ReactNode } from 'react'
import type { SteamAchievement } from '@shared/types'
import type { MenuItemId } from '@shared/gameMenu'
import { formatPercent, t } from '@shared/i18n'
import PartyPanel from '../../party/PartyPanel'
import { formatTime } from '../../components/useSpotify'
import { Icon } from '../icons'
import type { MenuAction } from '../GameMenu'
import { ITEM_ROLES, itemName, noteText } from '../menuItems'
import { useFrame } from '../motion'
import { Line, PlaylistCover, Range, Ring, Stars, TrackCover, TrackLine, Transport } from '../parts'
import { useMenuData } from '../data/menuData'
import { outputIcon, outputName } from '../data/useSound'

interface Props {
  id: MenuItemId
  onBack: () => void
  /** La page est posée : Volet.tsx y prend le premier choix (à la manette et au clavier). null : elle s'en charge. */
  onShown: (root: HTMLElement | null) => void
  /** « Partie vocale » a sa propre navigation : elle la range ici. */
  partyAction: MutableRefObject<MenuAction | null>
}

export function PageBody({ id, onBack, onShown, partyAction }: Props): ReactElement {
  const { social, games } = useMenuData()
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    onShown(content.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // La partie vocale et les amis : la même page que partout ailleurs (party/PartyPanel.tsx), avec son propre titre
  if (id === 'voice' || id === 'friends') {
    return (
      <div className="gm-pg gm-pg-party" data-role="social">
        <PartyPanel state={social} games={games} actionRef={partyAction} onExit={onBack} />
      </div>
    )
  }
  return (
    <div className={`gm-pg gm-pg-${id}`} data-role={ITEM_ROLES[id]}>
      <h2 className="gm-h" onClick={onBack}>
        <button type="button" className="gm-back" tabIndex={-1} aria-label={t('Retour')}>
          <Icon name="left" />
        </button>
        {itemName(id)}
      </h2>
      <div ref={content} className="gm-pn">
        <Content id={id} />
      </div>
    </div>
  )
}

function Content({ id }: { id: MenuItemId }): ReactElement | null {
  switch (id) {
    case 'music':
      return <MusicPage />
    case 'playlists':
      return <Playlists />
    case 'volume':
      return <VolumePage />
    case 'output':
      return <Outputs />
    case 'trophies':
      return <TrophiesPage />
    case 'note':
      return <NotePage />
    case 'clip':
      return <ClipPage />
    case 'download':
      return <DownloadPage />
    case 'quit':
      return <QuitPage />
    default:
      return null
  }
}

// ---------- Les briques d'une page ----------

interface RowProps {
  picture?: ReactNode
  title: string
  sub?: string
  end?: ReactNode
  lit?: boolean
  first?: boolean
  onPress?: () => void
}
/** Une ligne d'une liste. Choisie, elle s'allume sur place (elle ne grossit jamais). */
function Row({ picture, title, sub, end, lit, first, onPress }: RowProps): ReactElement {
  const inside = (
    <>
      {picture && <span className="gm-row-pic">{picture}</span>}
      <span className="gm-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {end && <span className="gm-row-end">{end}</span>}
    </>
  )
  const className = `gm-row${lit ? ' is-lit' : ''}${first ? ' is-first' : ''}`
  if (onPress) {
    return (
      <button type="button" className={className} onClick={onPress}>
        {inside}
      </button>
    )
  }
  // (rien à y faire, mais on doit pouvoir y aller pour lire la suite)
  return (
    <div className={className} tabIndex={0}>
      {inside}
    </div>
  )
}

/** Une jauge avec son nom et sa valeur. */
function Slide({ label, name, value, text, onChange }: { label: string; name?: string; value: number | null; text?: string; onChange: (value: number) => void }): ReactElement {
  return (
    <label className="gm-slide">
      <span>{label}</span>
      <Range value={value ?? 0} label={name ?? label} onChange={onChange} disabled={value === null} />
      <b>{text ?? (value === null ? '' : formatPercent(value))}</b>
    </label>
  )
}

/** Le bouton d'une question (« Quitter le jeu », « Rester »). */
function Word({ children, first, danger, onPress }: { children: ReactNode; first?: boolean; danger?: boolean; onPress: () => void }): ReactElement {
  return (
    <button type="button" className={`gm-word${first ? ' is-first' : ''}${danger ? ' is-danger' : ''}`} onClick={onPress}>
      {children}
    </button>
  )
}

// ---------- Les pages ----------

function MusicPage(): ReactElement {
  const { music, sound } = useMenuData()
  const elapsed = useRef<HTMLSpanElement>(null)
  const track = music.track
  // (le temps écoulé s'écrit tout seul, comme la barre avance : sans redessiner la page)
  useFrame(() => {
    const ms = music.elapsed()
    const text = ms === null ? '' : formatTime(ms)
    if (elapsed.current && elapsed.current.textContent !== text) elapsed.current.textContent = text
  })
  return (
    <>
      <div className="gm-now">
        <TrackCover />
        <div className="gm-now-text">
          <h3>{track?.title || t('Rien ne joue')}</h3>
          <p>{track ? track.artist : music.connected ? t('Choisis une playlist') : t('Lance ta musique : elle arrive ici')}</p>
        </div>
      </div>
      {music.elapsed() !== null && track && (
        <div className="gm-seek">
          <span ref={elapsed} />
          <TrackLine />
          <span>{formatTime(track.durationMs)}</span>
        </div>
      )}
      <Transport shuffle />
      <Slide label={t('Volume')} name={t('Volume de la musique')} value={sound.music} onChange={sound.setMusic} />
      {music.playlists.length > 0 ? (
        <>
          <h3 className="gm-h3">{t('Tes playlists')}</h3>
          <Playlists />
        </>
      ) : (
        !music.connected && <p className="gm-say">{t('Relie Spotify ou Apple Music dans le Lecteur du hub. Tes playlists seront ici.')}</p>
      )}
    </>
  )
}

function Playlists(): ReactElement {
  const { music } = useMenuData()
  return (
    <div className="gm-grid">
      {music.playlists.map((one) => {
        const here = one.uri === music.track?.contextUri
        return (
          <button key={one.uri} type="button" className={`gm-tile${here ? ' is-lit' : ''}`} onClick={() => (here ? music.press('playPause') : music.play(one))}>
            <PlaylistCover playlist={one} />
            <span>{one.name}</span>
          </button>
        )
      })}
    </div>
  )
}

function VolumePage(): ReactElement {
  const { sound } = useMenuData()
  const { volume } = sound
  return (
    <>
      <div className="gm-list">
        <Slide
          label={t('Tout le PC')}
          value={volume ? (volume.muted ? 0 : volume.level) : null}
          text={volume?.muted ? t('Coupé') : undefined}
          onChange={sound.setLevel}
        />
        <Slide label={t('La musique')} value={sound.music} onChange={sound.setMusic} />
        <Row
          picture={<Icon name={volume?.muted ? 'volume' : 'muted'} />}
          title={volume?.muted ? t('Remettre le son') : t('Couper le son')}
          onPress={sound.toggleMute}
        />
      </div>
      {sound.outputs.length > 1 && (
        <>
          <h3 className="gm-h3">{t('Sortie du son')}</h3>
          <Outputs under />
        </>
      )}
    </>
  )
}

/** `under` : sous les jauges de la page « Volume » (le premier choix de la page reste alors la jauge). */
function Outputs({ under = false }: { under?: boolean }): ReactElement {
  const { sound } = useMenuData()
  if (sound.outputs.length === 0) return <p className="gm-say">{t('Aucune sortie du son trouvée.')}</p>
  return (
    <div className="gm-list">
      {sound.outputs.map((one) => {
        const name = outputName(one)
        return (
          <Row
            key={one.id}
            first={one.isDefault && !under}
            lit={one.isDefault}
            picture={<Icon name={outputIcon(one)} />}
            title={name.title}
            sub={name.detail}
            end={one.isDefault && <Icon name="check" />}
            onPress={() => sound.pickOutput(one)}
          />
        )
      })}
    </div>
  )
}

/** Les prochains à viser : les plus faciles d'abord (ceux que le plus de joueurs ont). */
const GOALS_SHOWN = 8

function TrophiesPage(): ReactElement | null {
  const { trophies } = useMenuData()
  if (!trophies) return trophies === undefined ? <p className="gm-say">{t('Lecture de tes succès…')}</p> : null
  return (
    <>
      <div className="gm-tro">
        <span className="gm-tro-ring">
          <Ring value={trophies.won / trophies.total} />
          <b>{trophies.won}</b>
        </span>
        <p>{t('sur {total} succès', { total: trophies.total })}</p>
      </div>
      {trophies.next.length === 0 ? (
        <p className="gm-say">{t('Tu les as tous.')}</p>
      ) : (
        <div className="gm-list">
          {trophies.next.slice(0, GOALS_SHOWN).map((one, i) => (
            <Row
              key={one.id}
              first={i === 0}
              picture={one.iconUrl ? <TrophyIcon trophy={one} /> : <Icon name="trophies" />}
              title={one.name}
              sub={one.description || t('Succès caché')}
              end={one.globalPercent === null ? null : <small title={t('Les joueurs qui l’ont')}>{formatPercent(one.globalPercent)}</small>}
            />
          ))}
        </div>
      )}
    </>
  )
}

function TrophyIcon({ trophy }: { trophy: SteamAchievement }): ReactElement {
  return <img src={trophy.iconUrl!} alt="" draggable={false} />
}

/** Les étoiles sont une jauge de 0 à 10 : gauche / droite, ou la souris, avancent d'une demi-étoile. */
function NotePage(): ReactElement {
  const { note } = useMenuData()
  return (
    <>
      <div className="gm-rate">
        <Stars rating={note.rating} />
        <input
          className="is-first"
          type="range"
          min={0}
          max={10}
          step={1}
          value={note.rating ?? 0}
          aria-label={t('Ta note')}
          aria-valuetext={noteText(note.rating)}
          onChange={(event) => note.set(Number(event.target.value))}
        />
      </div>
      <p className="gm-sub">{note.rating ? t('{note}, dans ton carnet', { note: noteText(note.rating) }) : t('Ta note va dans ton carnet.')}</p>
      <Row picture={<Icon name="heart" />} title={t('Coup de cœur')} lit={note.liked} end={note.liked && <Icon name="check" />} onPress={note.toggleLiked} />
    </>
  )
}

function ClipPage(): ReactElement | null {
  const { clip } = useMenuData()
  /** (la réponse donnée, la page s'en va : elle garde son image jusqu'au bout) */
  const kept = useRef(clip.saved)
  if (clip.saved) kept.current = clip.saved
  const saved = kept.current
  if (!saved) return null
  return (
    <>
      <img className="gm-poster" src={saved.clip.poster} alt="" draggable={false} />
      <p className="gm-say">{t('Le publier dans ton carnet ? Tes amis le verront dans leur fil.')}</p>
      <div className="gm-list">
        <Row first picture={<Icon name="friends" />} title={t('Publier dans mon carnet')} onPress={() => clip.answer('publish')} />
        <Row picture={<Icon name="check" />} title={t('Garder sans publier')} onPress={() => clip.answer('keep')} />
        <Row picture={<Icon name="quit" />} title={t('Effacer ce clip')} onPress={() => clip.answer('erase')} />
      </div>
    </>
  )
}

function DownloadPage(): ReactElement {
  const { downloads, games } = useMenuData()
  if (downloads.length === 0) return <p className="gm-say">{t('Rien ne s’installe en ce moment.')}</p>
  return (
    <div className="gm-list">
      {downloads.map((one, i) => {
        const cover = games.find((game) => game.id === one.id)?.coverFile
        return (
          <div key={one.id} className={`gm-row gm-row-tall${i === 0 ? ' is-first' : ''}`} tabIndex={0}>
            <span className="gm-row-pic is-cover">{cover ? <img src={`cover://img/${encodeURIComponent(cover)}`} alt="" draggable={false} /> : <Icon name="download" />}</span>
            <span className="gm-row-text">
              <b>{one.name}</b>
              <Line value={one.percent / 100} />
            </span>
            <span className="gm-row-end">{formatPercent(Math.floor(one.percent))}</span>
          </div>
        )
      })}
    </div>
  )
}

function QuitPage(): ReactElement {
  const { game } = useMenuData()
  return (
    <>
      <p className="gm-say">{t('Pense à sauvegarder dans {jeu} d’abord. Gamer Room ferme sa fenêtre, comme avec sa croix.', { jeu: game?.name ?? t('le jeu') })}</p>
      <div className="gm-words">
        <Word first onPress={() => void window.api.overlayAction('resume')}>
          {t('Rester')}
        </Word>
        <Word danger onPress={() => void window.api.overlayAction('quit')}>
          {t('Quitter le jeu')}
        </Word>
      </div>
    </>
  )
}
