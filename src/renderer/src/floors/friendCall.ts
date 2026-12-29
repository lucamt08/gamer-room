// Ce qu'on peut faire avec un ami, d'après ce qu'il fait en ce moment : le rejoindre en vocal, l'inviter, ou (pas en
// ligne) lire son carnet. (« Amis sur ce jeu », dans la ligne du jeu : gameLine.tsx.)
import type { Friend } from '@shared/types'
import { t } from '@shared/i18n'
import { askHub } from '../panels/openPage'
import type { FloorActions } from './floorTypes'

/** `myParty` : le numéro de la partie vocale où l'on est (null : aucune). */
export function friendCall(friend: Friend, myParty: string | null, actions: { current: FloorActions }): { verb: string; run: () => void } {
  const fail = (): void => actions.current.say(t('Ça n’a pas marché. Réessaie dans un instant.'), true)
  if (!friend.online) return { verb: t('Voir son carnet'), run: () => askHub({ do: 'carnet', friend: friend.id }) }
  // (déjà ensemble : la page « Amis », sur la partie vocale)
  if (friend.party && friend.party.id === myParty) return { verb: t('Ouvrir'), run: () => actions.current.openParty() }
  if (friend.party)
    return {
      verb: t('Rejoindre'),
      run: () =>
        void window.api.joinVoiceParty(friend.id).then(() => actions.current.say(t('Tu rejoins {nom} en partie vocale.', { nom: friend.name })), fail)
    }
  return {
    verb: t('Inviter¦un ami en partie vocale'),
    run: () => void window.api.inviteToVoice(friend.id).then(() => actions.current.say(t('Invitation envoyée à {nom}.', { nom: friend.name })), fail)
  }
}
