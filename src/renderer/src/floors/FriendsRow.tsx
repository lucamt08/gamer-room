// La ligne « AMIS » du menu sous le hub : un panneau penché par ami (l'image du jeu où il est), ceux qui sont là d'abord, puis
// deux choses toujours visibles : appeler un ami, en ajouter un. Un clic sur quelqu'un ouvre sa page, la même que partout.
import type { ReactElement } from 'react'
import { carnetKey, steamHero, type CarnetState } from '@shared/carnet'
import { t, tn } from '@shared/i18n'
import type { Friend, Game } from '@shared/types'
import { coverOf } from '../carnet/carnetView'
import { Face } from '../gamemenu/parts'
import { openPage } from '../panels/openPage'
import type { TileIconName } from '../home/TileIcon'
import { Choice, Underlined } from './Choice'
import FloorIcon from './FloorIcon'
import { Player } from './friendDrawings'
import { useMenuContent } from './menuContent'
import { lineRoom, lineSize } from './motion'

/** La place d'un panneau, et celle qu'on garde pour les mots (en % de la hauteur de l'écran). */
const PANEL = 27
const WORDS = 28

/** Les images du jeu où il est, la plus belle d'abord (la grande de Steam, la jaquette qu'on a chez nous) ; il ne joue pas :
 *  celles du dernier jeu de son carnet. (Steam n'a pas toujours la grande : la suivante prend sa place.) */
function scenesOf(friend: Friend, games: Game[], carnet: CarnetState | null): string[] {
  let images: (string | null)[]
  if (friend.online && friend.playing) {
    const key = carnetKey(friend.playing)
    const mine = games.find((game) => carnetKey(game.name) === key)
    images = [steamHero(friend.playingSteamAppId ?? mine?.steamAppId ?? null), mine ? coverOf(mine) : null]
  } else {
    const last = [...(carnet?.friends.find((one) => one.id === friend.id)?.entries ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)[0]
    images = [last?.hero ?? null, last?.cover ?? null]
  }
  return images.filter((image): image is string => !!image)
}

/** Ceux qui jouent, ceux qui se parlent, ceux qui sont en ligne, puis les autres. */
const rank = (friend: Friend): number => (!friend.online ? 3 : friend.playing ? 0 : friend.party ? 1 : 2)

export default function FriendsRow(): ReactElement {
  const { social, carnet, games } = useMenuContent()
  const friends = (social?.friends ?? []).filter((friend) => friend.status === 'ok').sort((a, b) => rank(a) - rank(b))
  // (la place des mots d'abord, puis autant d'amis qu'il en tient)
  const shown = friends.slice(0, Math.max(1, Math.floor((lineRoom() - WORDS) / PANEL)))
  const more = friends.length - shown.length
  const { party, invite, requests = [] } = social ?? {}
  const alone = shown.length === 0
  const openVoice = (): void => openPage('friends', { voice: true })
  return (
    <div className={`hm-friends${lineSize()}`}>
      {shown.map((friend, i) => {
        const place = !friend.online ? t('Hors ligne') : friend.party ? t('En vocal') : t('En ligne')
        const plays = friend.online && friend.playing
        return (
          <Choice key={friend.id} k={friend.id} role="social" verb={t('Voir {name}', { name: friend.name })} first={i === 0} onPress={() => openPage('friends', { friend: friend.id })} className="is-friend">
            <span className="hm-panel">
              <Player images={scenesOf(friend, games, carnet)} name={friend.name} off={!friend.online} />
            </span>
            <span className="hm-under">
              <Underlined>{plays || place}</Underlined>
              {plays && <small>{place}</small>}
            </span>
          </Choice>
        )
      })}
      <div className="hm-friends-words">
        {invite ? (
          <Word k="voice" icon="headset" verb={t('Répondre')} first={alone} title={t('{name} t’appelle', { name: invite.fromName })} about={t('Répondre')} onPress={openVoice} />
        ) : party ? (
          <Word
            k="voice"
            verb={t('Ouvrir la partie vocale')}
            first={alone}
            title={t('En vocal')}
            about={party.members.map((one) => one.name).join(', ') || t('Ça sonne…')}
            onPress={openVoice}
            image={
              <span className="hm-faces">
                {party.members.slice(0, 3).map((one) => (
                  <Face key={one.id} id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />
                ))}
              </span>
            }
          />
        ) : (
          friends.length > 0 && <Word k="voice" icon="headset" title={t('Appeler un ami')} about={t('Parler, même en jeu')} onPress={openVoice} />
        )}
        <Word
          k="add"
          icon="plus"
          verb={t('Ajouter un ami')}
          first={alone && !party && !invite}
          title={t('Ajouter un ami')}
          about={requests.length > 0 ? t('{name} t’attend', { name: requests[0].name }) : t('Avec un code à 6 chiffres')}
          onPress={() => openPage('friends', { add: true })}
        />
        {more > 0 && <Word k="all" icon="users" verb={t('Voir tous mes amis')} title={t('Tous mes amis')} about={tn(more, 'Et {n} de plus', 'Et {n} de plus¦plusieurs')} onPress={() => openPage('friends')} />}
      </div>
    </div>
  )
}

interface WordProps {
  k: string
  icon?: TileIconName
  image?: ReactElement
  verb?: string
  first?: boolean
  title: string
  about: string
  onPress: () => void
}
function Word({ k, icon, image, verb, first, title, about, onPress }: WordProps): ReactElement {
  return (
    <Choice k={k} role="social" verb={verb} first={first} onPress={onPress} className="is-word">
      {image ?? (icon && <FloorIcon name={icon} size={22} />)}
      <span>
        <Underlined>{title}</Underlined>
        <small>{about}</small>
      </span>
    </Choice>
  )
}
