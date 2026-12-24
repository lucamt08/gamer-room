// Les icônes VIVANTES du volet : au lieu d'un dessin fixe, chacune montre où en est la chose. La pochette de ce qui
// joue, les visages de ceux qui parlent, un anneau pour le volume, le nombre de succès… On sait sans rien ouvrir.
import type { ReactElement } from 'react'
import type { MenuItemId } from '@shared/gameMenu'
import { Icon } from './icons'
import { ITEM_ICONS } from './menuItems'
import { Face, Picture, PlaylistCover, Ring } from './parts'
import { useMenuData } from './data/menuData'
import { outputIcon } from './data/useSound'

export function LiveIcon({ id }: { id: MenuItemId }): ReactElement {
  return <span className={`gm-al gm-al-${id}`}>{drawing(id)}</span>
}

function drawing(id: MenuItemId): ReactElement {
  switch (id) {
    case 'resume':
      return <ResumeIcon />
    case 'music':
      return <MusicIcon />
    case 'playlists':
      return <PlaylistsIcon />
    case 'voice':
      return <VoiceIcon />
    case 'friends':
      return <FriendsIcon />
    case 'volume':
      return <VolumeIcon />
    case 'output':
      return <OutputIcon />
    case 'clip':
      return <ClipIcon />
    case 'trophies':
      return <TrophiesIcon />
    case 'note':
      return <NoteIcon />
    case 'save':
      return <SaveIcon />
    case 'download':
      return <DownloadIcon />
    default:
      return <Icon name={ITEM_ICONS[id]} />
  }
}

/** Par-dessus le hub, rien à reprendre : le menu se ferme. */
function ResumeIcon(): ReactElement {
  const { game } = useMenuData()
  return <Icon name={game ? 'resume' : 'quit'} />
}

function MusicIcon(): ReactElement {
  const { music } = useMenuData()
  if (music.track?.image) return <Picture src={music.track.image} className="gm-al-img" />
  return (
    <span className="gm-al-img gm-cover-empty">
      <Icon name="music" />
    </span>
  )
}

/** Trois pochettes en éventail. */
function PlaylistsIcon(): ReactElement {
  const { music } = useMenuData()
  const covers = music.playlists.filter((one) => one.image).slice(0, 3)
  if (covers.length < 2) return <Icon name="playlists" />
  return (
    <>
      {[...covers].reverse().map((one, i) => (
        <span key={one.uri} className="gm-al-pile" style={{ ['--k' as string]: covers.length - 1 - i }}>
          <PlaylistCover playlist={one} />
        </span>
      ))}
    </>
  )
}

/** Les deux premiers visages de la partie, et un micro barré quand le nôtre est coupé. */
function VoiceIcon(): ReactElement {
  const party = useMenuData().social?.party
  const members = party?.members.slice(0, 2) ?? []
  if (members.length === 0) return <Icon name="voice" />
  return (
    <>
      <span className="gm-al-faces">
        {members.map((one) => (
          <Face key={one.id} id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />
        ))}
      </span>
      <span className={`gm-al-dot${party?.muted ? ' is-on' : ''}`}>
        <Icon name="micOff" />
      </span>
    </>
  )
}

/** Combien d'amis sont en ligne. */
function FriendsIcon(): ReactElement {
  const online = useMenuData().social?.friends.filter((one) => one.online).length ?? 0
  return (
    <>
      <Icon name="friends" />
      {online > 0 && <b className="gm-al-count">{online}</b>}
    </>
  )
}

function VolumeIcon(): ReactElement {
  const { volume } = useMenuData().sound
  const off = !volume || volume.muted || volume.level === 0
  return (
    <>
      <Ring value={!volume || volume.muted ? 0 : volume.level / 100} gap={0.25} />
      <Icon name={off ? 'muted' : 'volume'} />
    </>
  )
}

function OutputIcon(): ReactElement {
  const { output } = useMenuData().sound
  return <Icon name={output ? outputIcon(output) : 'output'} />
}

/** L'anneau se remplit pendant que le clip s'enregistre ; coché quand il est gardé. */
function ClipIcon(): ReactElement {
  const { clip } = useMenuData()
  const done = clip.kept || !!clip.saved
  return (
    <>
      <span className={`gm-al-clip${clip.busy ? ' is-busy' : ''}`}>
        <Ring value={clip.busy ? 0.94 : done ? 1 : 0} />
      </span>
      <Icon name={done ? 'check' : 'clip'} />
    </>
  )
}

function TrophiesIcon(): ReactElement {
  const { trophies } = useMenuData()
  if (!trophies) return <Icon name="trophies" />
  return (
    <>
      <Ring value={trophies.won / trophies.total} />
      <b className="gm-al-number">{trophies.won}</b>
    </>
  )
}

/** Une étoile qui se remplit avec la note. */
function NoteIcon(): ReactElement {
  const { rating } = useMenuData().note
  return (
    <span className="gm-al-stars">
      <Icon name="star" />
      <span style={{ width: `${((rating ?? 0) / 10) * 100}%` }}>
        <Icon name="star" />
      </span>
    </span>
  )
}

/** Cochée une fois la copie faite. */
function SaveIcon(): ReactElement {
  const { state } = useMenuData().save
  return <Icon name={state === 'made' || state === 'unchanged' ? 'check' : 'save'} />
}

function DownloadIcon(): ReactElement {
  const [first] = useMenuData().downloads
  return (
    <>
      <Ring value={first ? first.percent / 100 : 0} />
      <Icon name="download" />
    </>
  )
}
