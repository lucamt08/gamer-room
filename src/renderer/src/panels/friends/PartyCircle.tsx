// La partie vocale en grand (plein écran) : un cercle, ceux qui sont dedans se parlent. Personne encore : moi, seul au milieu.
// On choisit quelqu'un : le volume de sa voix, et le demander en ami si c'est l'ami d'un ami.
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Face } from '../../gamemenu/parts'
import { Call, ME, PartyWords } from './FriendList'
import type { FriendsKit } from './friendsKit'

/** Le rayon du cercle, en centièmes de sa place. */
const RADIUS = 33

export function PartyCircle({ kit, onPick }: { kit: FriendsKit; onPick: (id: string) => void }): ReactElement {
  const { party, invite, friends, myName } = kit.social
  const seats: { id: string; name: string; says: string; is: 'me' | 'in' | 'ringing'; speaking: boolean; off: boolean }[] = [
    { id: ME, name: myName || t('Moi'), says: party?.muted ? t('Micro coupé') : t('Toi'), is: 'me', speaking: !!party?.meSpeaking && !party.muted, off: !!party?.muted },
    ...(party?.members ?? []).map((one) => ({ id: one.id, name: one.name, says: one.name, is: 'in' as const, speaking: one.speaking, off: one.state !== 'connected' })),
    ...(party?.invited ?? []).map((one) => ({ id: one.id, name: one.name, says: t('Ça sonne…'), is: 'ringing' as const, speaking: false, off: true }))
  ]
  return (
    <div className={`pn-lounge${party ? ' is-open' : ''}`}>
      <div className="pn-circle">
        <i className="pn-wave" />
        <i className="pn-wave" />
        {seats.map((seat, i) => {
          const angle = Math.PI / 2 + (i * 2 * Math.PI) / seats.length
          const radius = seats.length === 1 ? 0 : RADIUS
          const place = { left: `${50 + radius * Math.cos(angle)}%`, top: `${50 + radius * Math.sin(angle)}%` }
          const who = (
            <>
              <Face id={seat.id} name={seat.name} speaking={seat.speaking} off={seat.off} />
              <small>{seat.says}</small>
            </>
          )
          return seat.is === 'in' ? (
            <button key={seat.id} type="button" data-k={`m-${seat.id}`} className="pn-seat is-in" style={place} onClick={() => onPick(seat.id)}>
              {who}
            </button>
          ) : (
            <span key={seat.id} className={`pn-seat is-${seat.is}`} style={place}>
              {who}
            </span>
          )
        })}
      </div>
      {/* (un appel pendant qu'on parle : on lui répond ici, et on peut toujours couper son micro ou raccrocher) */}
      <Call kit={kit} />
      {party && (
        <div className="pn-center">
          <PartyWords kit={kit} first={!invite} />
        </div>
      )}
      {!party && !invite && (
        <p className="gm-say pn-center">
          {friends.length > 0 ? t('Choisis un ami pour commencer à parler.') : t('Ajoute un ami : vous pourrez parler, même en pleine partie.')}
        </p>
      )}
    </div>
  )
}
