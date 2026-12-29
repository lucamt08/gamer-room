// AMIS, dans le menu sur le côté : les amis, la partie vocale et « Ajouter un ami » au même endroit. En plein écran, les mêmes
// morceaux sont posés côte à côte (fullpage/FriendsPage.tsx).
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Head, Level } from '../bricks'
import { useFrameOf } from '../frame'
import { AddFriend } from './AddFriend'
import { FriendCard } from './FriendCard'
import { FriendList, type FriendsGo } from './FriendList'
import { useFriends } from './friendsKit'
import { Profile } from './Profile'

/** Ce qui est montré : la liste, « add », « me », ou « friend:<id> ». */
export function firstView(detail: { add?: boolean; me?: boolean; friend?: string }): string {
  return detail.add ? 'add' : detail.friend ? `friend:${detail.friend}` : detail.me ? 'me' : 'list'
}

export default function Friends(): ReactElement {
  const { detail, leave } = useFrameOf()
  const kit = useFriends()
  const [view, setView] = useState(() => firstView(detail))
  // (ouvert tout droit sur un ami, ou sur « Ajouter » : « Retour » ramène d'où l'on vient, pas à une liste qu'on n'a pas vue)
  const direct = useRef(view !== 'list')
  const back = (): void => (direct.current ? leave() : setView('list'))
  const go: FriendsGo = {
    friend: (id) => setView(`friend:${id}`),
    add: () => setView('add'),
    me: () => setView('me')
  }
  const person = view.startsWith('friend:') ? view.slice(7) : null
  const gone = kit.ready && !!person && !kit.social.friends.some((one) => one.id === person) && !kit.member(person)
  // (l'ami vient d'être retiré, ou il a quitté la partie : on revient à la liste)
  useEffect(() => {
    if (gone) setView('list')
  }, [gone])
  return (
    <Level id={view}>
      {view === 'add' ? (
        <AddFriend back={back} />
      ) : view === 'me' ? (
        <Profile back={back} />
      ) : person ? (
        <FriendCard id={person} kit={kit} back={back} />
      ) : (
        <>
          <Head title={t('Amis')} />
          <FriendList kit={kit} go={go} party />
        </>
      )}
    </Level>
  )
}
