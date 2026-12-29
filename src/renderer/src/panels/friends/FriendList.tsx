// AMIS, la liste : qui veut nous ajouter, la partie vocale, « Ajouter un ami », ceux qui sont là, ceux qui ne le sont pas, et moi.
// La même dans le menu sur le côté (Friends.tsx) et à gauche du plein écran (fullpage/FriendsPage.tsx).
import type { ReactElement } from 'react'
import type { Friend } from '@shared/types'
import { t } from '@shared/i18n'
import { Icon } from '../../gamemenu/icons'
import { Face } from '../../gamemenu/parts'
import { rich } from '../../i18n/rich'
import { friendCover } from '../../party/friendCover'
import { Chevron, Row, SubTitle, Word } from '../bricks'
import { friendText, type FriendsKit } from './friendsKit'

/** Ce que la liste ouvre : quelqu'un, « Ajouter un ami », « Toi ». */
export interface FriendsGo {
  friend: (id: string) => void
  add: () => void
  me: () => void
}

/** Moi, dans les ronds des visages (Face prend sa couleur dans l'identifiant). */
export const ME = '0000'

const strong = (children: React.ReactNode): ReactElement => <b>{children}</b>

/** Son visage, et la petite jaquette du jeu auquel il joue. */
export function FriendFace({ friend, kit }: { friend: Friend; kit: FriendsKit }): ReactElement {
  const cover = friend.online ? friendCover(friend, kit.games) : null
  return (
    <span className="pn-face">
      <Face id={friend.id} name={friend.name} speaking={kit.member(friend.id)?.speaking} off={!friend.online} />
      {cover ? <img className="gm-fg" src={cover} alt="" draggable={false} /> : friend.online && <i className="pn-online" />}
    </span>
  )
}

/** « Tom veut t'ajouter » : on répond là où on le lit. */
export function Requests({ kit }: { kit: FriendsKit }): ReactElement {
  return (
    <>
      {kit.social.requests.map((one) => (
        <div key={one.id} className="pn-request">
          <span className="pn-face">
            <Face id={one.id} name={one.name} />
          </span>
          <p>{rich('<b>{name}</b> veut t’ajouter à ses amis', { b: strong, name: one.name })}</p>
          <div className="gm-words">
            <Word k={`yes-${one.id}`} onPress={() => void window.api.answerFriendRequest(one.id, true)}>
              {t('Accepter')}
            </Word>
            <Word k={`no-${one.id}`} onPress={() => void window.api.answerFriendRequest(one.id, false)}>
              {t('Refuser')}
            </Word>
          </div>
        </div>
      ))}
    </>
  )
}

/** Quelqu'un nous appelle. */
export function Call({ kit }: { kit: FriendsKit }): ReactElement | null {
  const { invite, party } = kit.social
  if (!invite) return null
  return (
    <div className="pn-call">
      <span className="pn-face">
        <Face id={invite.fromId} name={invite.fromName} speaking />
      </span>
      <p>
        {rich('<b>{name}</b> t’appelle', { b: strong, name: invite.fromName })}
        {invite.count > 1 && <small>{t('Ils sont {n} dans sa partie vocale', { n: invite.count })}</small>}
        {party && party.members.length > 0 && <small>{t('Si tu réponds, tu quittes ta partie vocale')}</small>}
      </p>
      <div className="gm-words">
        <Word k="answer" first onPress={() => void window.api.answerVoiceInvite(true)}>
          {t('Répondre')}
        </Word>
        <Word k="later" onPress={() => void window.api.answerVoiceInvite(false)}>
          {t('Pas maintenant')}
        </Word>
      </div>
    </div>
  )
}

/** Mes deux boutons, pendant une partie vocale. */
export function PartyWords({ kit, first }: { kit: FriendsKit; first?: boolean }): ReactElement | null {
  const { party } = kit.social
  if (!party) return null
  return (
    <div className="gm-words">
      <Word k="mic" first={first} icon={party.muted ? 'micOff' : 'mic'} lit={party.muted} onPress={() => void window.api.setVoiceMuted(!party.muted)}>
        {party.muted ? t('Remettre mon micro') : t('Couper mon micro')}
      </Word>
      <Word k="hang-up" danger icon="quit" onPress={() => void window.api.hangUpVoice()}>
        {t('Raccrocher')}
      </Word>
    </div>
  )
}

/** La partie vocale : qui parle, et mes boutons. */
export function Party({ kit, go }: { kit: FriendsKit; go: FriendsGo }): ReactElement | null {
  const { party, myName } = kit.social
  if (!party) return null
  return (
    <div className="pn-party">
      <div className="pn-round">
        <span className="pn-who">
          <Face id={ME} name={myName || t('Moi')} speaking={party.meSpeaking && !party.muted} off={party.muted} />
          <small>{party.muted ? t('Micro coupé') : t('Toi')}</small>
        </span>
        {party.members.map((one) => (
          <button key={one.id} type="button" className="pn-who" data-k={`m-${one.id}`} onClick={() => go.friend(one.id)}>
            <Face id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />
            <small>{one.state === 'connecting' ? '…' : one.name}</small>
          </button>
        ))}
        {party.invited.map((one) => (
          <span key={one.id} className="pn-who is-ringing">
            <Face id={one.id} name={one.name} off />
            <small>{t('Ça sonne…')}</small>
          </span>
        ))}
      </div>
      {party.joining && <p className="gm-say">{t('Entrée dans la partie…')}</p>}
      <PartyWords kit={kit} first />
    </div>
  )
}

function FriendRow({ friend, kit, go, on }: { friend: Friend; kit: FriendsKit; go: FriendsGo; on?: string }): ReactElement {
  const together = !!kit.member(friend.id) || kit.ringing(friend.id)
  return (
    <Row
      k={friend.id}
      image={<FriendFace friend={friend} kit={kit} />}
      title={friend.name}
      about={friendText(friend, kit)}
      lit={together || on === friend.id}
      end={together ? <Icon name="voice" /> : <Chevron />}
      className={friend.online ? '' : 'is-away'}
      onPress={() => go.friend(friend.id)}
    />
  )
}

/** `on` : ce qui est ouvert à côté (plein écran). */
export function FriendList({ kit, go, party, on }: { kit: FriendsKit; go: FriendsGo; party?: boolean; on?: string }): ReactElement {
  const { social, online, away } = kit
  const busy = !!social.party || !!social.invite
  return (
    <>
      {!social.connected && <p className="gm-say">{t("Pas encore connecté au réseau des amis. Vérifie qu'Internet marche (ça peut prendre quelques secondes).")}</p>}
      <Requests kit={kit} />
      {party && <Call kit={kit} />}
      {party && <Party kit={kit} go={go} />}
      <div className="gm-list">
        <Row k="add" first={!party || !busy} icon="plus" title={t('Ajouter un ami')} about={t('Avec un code à 6 chiffres')} lit={on === 'add'} end={<Chevron />} className="pn-add" onPress={go.add} />
      </div>
      {social.friends.length === 0 ? (
        <p className="gm-say">{t('Tu verras ici à quoi jouent tes amis, et vous pourrez parler en pleine partie.')}</p>
      ) : (
        <>
          <SubTitle end={<small>{online.length}</small>}>{t('En ligne')}</SubTitle>
          {online.length > 0 ? (
            <div className="gm-list">
              {online.map((one) => (
                <FriendRow key={one.id} friend={one} kit={kit} go={go} on={on} />
              ))}
            </div>
          ) : (
            <p className="gm-say">{t('Personne pour le moment.')}</p>
          )}
          {away.length > 0 && (
            <>
              <SubTitle end={<small>{away.length}</small>}>{t('Pas là')}</SubTitle>
              <div className="gm-list">
                {away.map((one) => (
                  <FriendRow key={one.id} friend={one} kit={kit} go={go} on={on} />
                ))}
              </div>
            </>
          )}
        </>
      )}
      <SubTitle>{t('Toi')}</SubTitle>
      <div className="gm-list">
        <Row
          k="me"
          image={
            <span className="pn-face">
              <Face id={ME} name={social.myName || t('Moi')} />
            </span>
          }
          title={social.myName || t('Ton nom')}
          about={t('Le nom que tes amis voient')}
          lit={on === 'me'}
          end={<Chevron />}
          onPress={go.me}
        />
      </div>
    </>
  )
}
