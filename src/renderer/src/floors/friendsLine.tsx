// La ligne « AMIS » du menu sous le carrousel : un panneau par ami (là où il est en ce moment), la partie vocale, et le
// dernier avis écrit par l'un d'eux. Ce qui est privé le reste : tout vient de nos amis (main/social/, main/carnet/).
import type { Friend, Game, SocialState } from '@shared/types'
import { carnetKey, steamHero, type CarnetState } from '@shared/carnet'
import { t, tn } from '@shared/i18n'
import { coverOf, relativeTime } from '../carnet/carnetView'
import type { FloorActions, FloorLineData, FloorPiece } from './floorTypes'
import { friendCall } from './friendCall'
import { NewPlayer, Player, Quote, Wave } from './friendDrawings'

/** Au-delà, on les retrouve dans la partie vocale (le menu sur le côté). */
const FRIENDS = 8

/** Les images du jeu où il est, la plus belle d'abord (la grande de Steam, la jaquette qu'on a chez nous) ; il ne joue pas :
 *  celles du dernier jeu de son carnet. (Steam n'a pas toujours la grande : la suivante prend sa place.) */
function scenesOf(friend: Friend, games: Game[], carnet: CarnetState | null): string[] {
  let images: (string | null)[]
  if (friend.online && friend.playing) {
    const key = carnetKey(friend.playing)
    const mine = games.find((game) => carnetKey(game.name) === key)
    images = [steamHero(friend.playingSteamAppId ?? mine?.steamAppId ?? null), mine ? coverOf(mine) : null]
  } else {
    const last = [...(carnet?.friends.find((item) => item.id === friend.id)?.entries ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)[0]
    images = [last?.hero ?? null, last?.cover ?? null]
  }
  return images.filter((image): image is string => !!image)
}

export function friendsLine(social: SocialState | null, carnet: CarnetState | null, games: Game[], actions: { current: FloorActions }): FloorLineData {
  const rank = (friend: Friend): number => (friend.playing && friend.online ? 0 : friend.party ? 1 : friend.online ? 2 : 3)
  const friends = (social?.friends ?? []).filter((friend) => friend.status === 'ok').sort((a, b) => rank(a) - rank(b))
  const pieces: FloorPiece[] = friends.slice(0, FRIENDS).map((friend) => {
    const call = friendCall(friend, social?.party?.id ?? null, actions)
    const images = scenesOf(friend, games, carnet)
    const place = !friend.online ? t('Hors ligne') : friend.party ? t('En partie vocale') : t('En ligne')
    return {
      id: `friend-${friend.id}`,
      group: 'friends',
      width: 25,
      form: 'object',
      role: 'social',
      label: friend.online && friend.playing ? friend.playing : place,
      line: friend.online && friend.playing ? place : undefined,
      verb: call.verb,
      fresh: `${friend.playing} ${place}`,
      draw: () => <Player images={images} name={friend.name} off={!friend.online} />,
      run: call.run
    }
  })
  if (pieces.length === 0)
    pieces.push({
      id: 'add-friend',
      group: 'friends',
      width: 25,
      form: 'object',
      role: 'social',
      icon: 'users',
      label: t('Ajouter un ami'),
      line: t('Avec un code à 6 chiffres'),
      verb: t('Ouvrir'),
      draw: () => <NewPlayer />,
      run: () => actions.current.openParty()
    })

  const party = social?.party ?? null
  pieces.push({
    id: 'party',
    group: 'party',
    width: 26,
    form: 'object',
    role: 'social',
    icon: 'headset',
    label: t('Partie vocale'),
    line: party
      ? tn(party.members.length + 1, '{n} personne', '{n} personnes')
      : social?.invite
        ? t('Une invitation t’attend')
        : t('Parle avec tes amis, même en jeu'),
    verb: t('Ouvrir'),
    fresh: party ? 'party' : social?.invite ? 'invite' : 'alone',
    draw: () => <Wave live={!!party} />,
    run: () => actions.current.openParty()
  })

  // Le dernier avis écrit par un ami (jamais un avis qui dévoile l'histoire)
  const said = (carnet?.friends ?? [])
    .flatMap((friend) => friend.entries.filter((entry) => entry.review && !entry.spoiler).map((entry) => ({ friend, entry })))
    .sort((a, b) => b.entry.updatedAt - a.entry.updatedAt)[0]
  if (said)
    pieces.push({
      id: 'reviews',
      group: 'reviews',
      width: 34,
      form: 'object',
      role: 'note',
      icon: 'chat',
      label: t('Leurs avis'),
      line: `${said.entry.name}, ${relativeTime(said.entry.updatedAt)}`,
      verb: t('Lire dans le carnet'),
      draw: () => <Quote image={said.entry.cover} who={said.friend.name} text={said.entry.review} rating={said.entry.rating} />,
      run: () => actions.current.openCarnet('friends')
    })
  return { id: 'friends', label: t('Amis'), pieces }
}
