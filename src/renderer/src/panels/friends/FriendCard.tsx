// Un ami (ou quelqu'un de la partie vocale) : ce qu'il fait, et ce qu'on peut faire ensemble. Les mêmes lignes dans le menu
// sur le côté et en plein écran (fullpage/FriendsPage.tsx, qui met le jeu en grand au-dessus).
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Face } from '../../gamemenu/parts'
import { friendCover } from '../../party/friendCover'
import { Chevron, Head, Row, Slider, Sure } from '../bricks'
import { useFrameOf, usePageKeys } from '../frame'
import { askHub } from '../openPage'
import { canInvite, canJoin, memberText, partyText, type FriendsKit } from './friendsKit'

export function FriendCard({ id, kit, back }: { id: string; kit: FriendsKit; back: () => void }): ReactElement | null {
  const friend = kit.social.friends.find((one) => one.id === id)
  const member = kit.member(id)
  const name = friend?.name ?? member?.name
  if (!name) return null
  const cover = friend?.online ? friendCover(friend, kit.games) : null
  const does = !friend ? memberText(member!) : friend.status === 'pending' ? t('En attente de sa réponse') : !friend.online ? t('Pas là en ce moment.') : friend.playing ? t('Joue à {playing}', { playing: friend.playing }) : t('En ligne')
  return (
    <>
      <Head title={name} back={back} />
      <div className="pn-friend">
        <span className="pn-face-xl">
          <Face id={id} name={name} speaking={member?.speaking} off={friend ? !friend.online : false} />
        </span>
        {cover && <img src={cover} alt="" draggable={false} />}
        <p>
          {does}
          {friend?.online && friend.party && !member && <br />}
          {friend?.online && friend.party && !member && partyText(friend)}
        </p>
      </div>
      <FriendActions id={id} name={name} kit={kit} back={back} />
    </>
  )
}

export function FriendActions({ id, name, kit, back }: { id: string; name: string; kit: FriendsKit; back: () => void }): ReactElement {
  const { inGame } = useFrameOf()
  usePageKeys(back)
  const friend = kit.social.friends.find((one) => one.id === id)
  const member = kit.member(id)
  const join = !!friend && canJoin(friend, kit)
  const invite = !!friend && canInvite(friend, kit)
  const first = member ? 'volume' : join ? 'join' : invite ? 'call' : 'carnet'
  return (
    <div className="gm-list">
      {member?.state === 'unreachable' && (
        <p className="gm-say">
          {t("Vos deux PC n'arrivent pas à se joindre directement (un des deux réseaux bloque). Les autres membres l'entendent ; Gamer Room réessaie toute seule.")}
        </p>
      )}
      {member && <Slider k="volume" first title={t('Sa voix')} value={member.volume} onChange={(value) => void window.api.setVoiceVolume(id, value)} />}
      {kit.ringing(id) && <Row k="ringing" icon="voice" title={t('Ça sonne…')} about={t('On attend la réponse de {name}', { name })} lit role="social" />}
      {join && (
        <Row k="join" first={first === 'join'} icon="voice" role="social" title={t('Rejoindre sa partie vocale')} about={kit.social.party ? t('tu quitteras la tienne') : t('Vous parlez tout de suite ensemble')} onPress={() => void window.api.joinVoiceParty(id)} />
      )}
      {invite && (
        <Row k="call" first={first === 'call'} icon="voice" role="social" title={kit.social.party ? t('Inviter dans ma partie') : t('Appeler')} about={t('{name} reçoit l’appel, même en jeu', { name })} onPress={() => void window.api.inviteToVoice(id)} />
      )}
      {member?.friend === 'none' && <Row k="ask" icon="plus" role="social" title={t('Demander en ami')} onPress={() => void window.api.addPartyMember(id)} />}
      {member?.friend === 'pending' && !friend && <p className="gm-say">{t("Demande d'ami envoyée.")}</p>}
      {friend?.status === 'ok' && (
        <Row k="carnet" first={first === 'carnet'} icon="note" role="note" title={t('Voir son carnet')} about={inGame ? t('Ses notes et ses avis : ça ramène au hub') : t('Ses notes, ses avis, ses conseils')} end={<Chevron />} onPress={() => askHub({ do: 'carnet', friend: id, back: { id: 'friends', detail: { friend: id } } })} />
      )}
      {friend && (
        <Sure
          k="remove"
          icon="less"
          title={t('Retirer de mes amis')}
          question={t('Retirer {name} ? Vous devrez échanger un code pour vous retrouver.', { name })}
          onYes={() => {
            void window.api.removeFriend(id)
            back()
          }}
        />
      )}
    </div>
  )
}
