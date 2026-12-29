// Ce que montre un bouton du volet à côté (ou en dessous) de son icône, selon sa forme :
//  - petite tuile : son nom ;           - demi-ligne : son nom ;
//  - ligne : son nom, où ça en est ;    - grande carte : ses commandes, directement dessus.
// Sa place et ses mouvements : Volet.tsx et placement.ts.
import type { ReactElement } from 'react'
import type { MenuItemId } from '@shared/gameMenu'
import { formatPercent, t } from '@shared/i18n'
import { needsService, outputTitle } from '../../panels/names'
import { friendCover } from '../../party/friendCover'
import { Icon } from '../icons'
import { itemName, itemState, quickAction } from '../menuItems'
import { Face, Line, PlaylistCover, Range, Stars, Tool, TrackLine, Transport } from '../parts'
import { useMenuData } from '../data/menuData'
import { outputIcon, outputName } from '../data/useSound'
import type { Kind } from './placement'
import { opens } from './behaviour'

interface Props {
  id: MenuItemId
  kind: Kind
  /** Dans une rangée de pochettes : celle qu'on vise. */
  cursor: number
}

export function CardBody({ id, kind, cursor }: Props): ReactElement {
  const data = useMenuData()
  let name = itemName(id, data)
  if (id === 'clip' && data.clip.busy) name = t('Un instant…')
  // (en petit, il n'y a pas la place d'écrire où ça en est : c'est son nom qui le dit)
  if (id === 'save' && data.save.state !== 'idle' && (kind === 'tile' || kind === 'half')) name = itemState(id, data)
  if (kind === 'tile') {
    return (
      <div className={`gm-in is-tile${name.length > 13 ? ' is-long' : ''}`}>
        <span>{name}</span>
      </div>
    )
  }
  if (kind === 'half') {
    return (
      <div className="gm-in is-half">
        <b>{name}</b>
      </div>
    )
  }
  if (kind === 'big' && id === 'music') return <MusicCard />
  return (
    <div className={kind === 'big' ? 'gm-in is-more' : 'gm-in'}>
      <CardLine id={id} name={name} big={kind === 'big'} />
      {kind === 'big' && <More id={id} cursor={cursor} />}
    </div>
  )
}

/** Une ligne : le nom, où ça en est, et un chevron si ça s'ouvre. */
function CardLine({ id, name, big }: { id: MenuItemId; name: string; big: boolean }): ReactElement {
  const data = useMenuData()
  const chevron = opens(id, big ? 'big' : 'row', data) && <Icon name="right" className="gm-go" />
  if (id === 'volume') {
    const { volume, setLevel } = data.sound
    const level = !volume || volume.muted ? 0 : volume.level
    const output = outputTitle(data)
    return (
      <div className="gm-r">
        {/* (par où il sort : écrit dessous, et choisi dans sa page) */}
        <b>
          {name}
          {output && <small>{output}</small>}
        </b>
        <Range value={level} label={t('Volume')} onChange={setLevel} tabIndex={-1} disabled={!volume} />
        <span className="gm-v">{!volume ? '' : volume.muted ? t('Coupé') : formatPercent(level)}</span>
        {chevron}
      </div>
    )
  }
  if (id === 'note' && !big) {
    return (
      <div className="gm-r">
        <b>{name}</b>
        <span className="gm-st" />
        <Stars rating={data.note.rating} onRate={data.note.set} />
      </div>
    )
  }
  if (id === 'friends' && big && data.social?.party) {
    const { party } = data.social
    return (
      <div className="gm-r">
        <b>{name}</b>
        <span className="gm-st">{itemState(id, data)}</span>
        <Tool
          icon={party.muted ? 'micOff' : 'mic'}
          label={party.muted ? t('Ouvrir le micro') : t('Couper le micro')}
          className="is-round"
          lit={!party.muted}
          onPress={() => quickAction('friends', data)}
          tabIndex={-1}
        />
      </div>
    )
  }
  return (
    <div className="gm-r">
      <b>{name}</b>
      {/* (en grand, la sortie choisie est allumée juste en dessous : on ne l'écrit pas deux fois) */}
      <span className="gm-st">{id === 'resume' || id === 'quit' || (big && id === 'output') ? '' : itemState(id, data)}</span>
      {chevron}
    </div>
  )
}

/**
 * La musique, en grand : la pochette à gauche (c'est son icône), le titre, l'avancée et les boutons. Aucun service relié : pas de
 * boutons qui ne feraient rien, un seul geste possible, en choisir un.
 */
function MusicCard(): ReactElement {
  const data = useMenuData()
  const { music } = data
  const track = music.track
  const none = needsService(data)
  return (
    <div className="gm-in is-music">
      <div className="gm-mt">
        <b>{track?.title || (none ? t('Ta musique') : t('Rien ne joue'))}</b>
        <small>{track ? track.artist : none ? t('Spotify, Apple Music, la radio…') : t('Choisis une playlist')}</small>
      </div>
      {music.progress() !== null ? <TrackLine /> : <span />}
      {none ? (
        <span className="pn-pick-service">
          {t('Choisir mon service')}
          <Icon name="right" />
        </span>
      ) : (
        <Transport tabIndex={-1} />
      )}
    </div>
  )
}

/** Ce qu'une grande carte montre sous sa première ligne. */
function More({ id, cursor }: { id: MenuItemId; cursor: number }): ReactElement | null {
  const data = useMenuData()
  switch (id) {
    case 'playlists':
      return <PlaylistStrip cursor={cursor} />
    case 'friends': {
      // En partie vocale : ceux qui y sont, et qui parle
      const members = data.social?.party?.members ?? []
      if (members.length > 0) {
        return (
          <div className="gm-faces">
            {members.slice(0, 5).map((one) => (
              <span key={one.id}>
                <Face id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />
                <small>{one.name}</small>
              </span>
            ))}
          </div>
        )
      }
      // (ceux qui sont en ligne d'abord ; à quoi ils jouent : la petite jaquette posée sur leur visage)
      const list = [...(data.social?.friends ?? [])].filter((one) => one.status === 'ok').sort((a, b) => Number(b.online) - Number(a.online))
      return (
        <div className="gm-faces">
          {list.slice(0, 5).map((one) => {
            const cover = one.online ? friendCover(one, data.games) : null
            return (
              <span key={one.id} className={one.online ? '' : 'is-off'}>
                <span className="gm-fa">
                  <Face id={one.id} name={one.name} off={!one.online} />
                  {cover && <img className="gm-fg" src={cover} alt="" draggable={false} />}
                </span>
                <small>{one.name}</small>
              </span>
            )
          })}
        </div>
      )
    }
    case 'output':
      return (
        <div className="gm-outs">
          {data.sound.outputs.slice(0, 4).map((one) => (
            <button
              key={one.id}
              type="button"
              tabIndex={-1}
              className={one.isDefault ? 'is-lit' : ''}
              title={one.name}
              onClick={(event) => {
                event.stopPropagation()
                data.sound.pickOutput(one)
              }}
            >
              <Icon name={outputIcon(one)} />
              <small>{outputName(one).title}</small>
            </button>
          ))}
        </div>
      )
    case 'trophies': {
      const next = data.trophies?.next[0]
      if (!data.trophies) return null
      return (
        <div className="gm-goal">
          <b>{next ? next.name : t('Tous débloqués')}</b>
          <small>{next ? next.description || t('Succès caché') : ''}</small>
        </div>
      )
    }
    case 'note':
      return <Stars rating={data.note.rating} onRate={data.note.set} />
    case 'download':
      return (
        <div className="gm-dl">
          <Line value={(data.downloads[0]?.percent ?? 0) / 100} />
        </div>
      )
    default:
      return null
  }
}

/** Une rangée de pochettes où l'on avance de côté ; celle qu'on vise est cerclée. */
export const STRIP_SEEN = 5
function PlaylistStrip({ cursor }: { cursor: number }): ReactElement {
  const { music } = useMenuData()
  const shift = Math.max(0, Math.min(cursor - Math.floor((STRIP_SEEN - 1) / 2), music.playlists.length - STRIP_SEEN))
  return (
    <div className="gm-strip">
      <span style={{ ['--k' as string]: shift }}>
        {music.playlists.map((one, i) => (
          <button
            key={one.uri}
            type="button"
            tabIndex={-1}
            data-k={i}
            className={i === cursor ? 'is-cur' : ''}
            title={one.name}
            onClick={(event) => {
              event.stopPropagation()
              music.play(one)
            }}
          >
            <PlaylistCover playlist={one} />
          </button>
        ))}
      </span>
    </div>
  )
}
