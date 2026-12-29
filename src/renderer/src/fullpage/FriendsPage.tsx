// AMIS, en plein écran : la liste à gauche ; à droite la partie vocale, ou l'ami qu'on a choisi, avec le jeu auquel il joue.
// Les mêmes morceaux que dans le menu sur le côté (panels/friends/), avec de la place.
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { steamHero } from '@shared/carnet'
import type { Friend, MediaApp } from '@shared/types'
import { t } from '@shared/i18n'
import { useMenuData } from '../gamemenu/data/menuData'
import { Icon } from '../gamemenu/icons'
import { Face } from '../gamemenu/parts'
import { loadArt } from '../home/useShowcase'
import { rich } from '../i18n/rich'
import { Level, SubTitle } from '../panels/bricks'
import { FrameProvider, useFrameOf, type Frame } from '../panels/frame'
import { AddFriend } from '../panels/friends/AddFriend'
import { FriendActions, FriendCard } from '../panels/friends/FriendCard'
import { ME, Requests, type FriendsGo } from '../panels/friends/FriendList'
import { friendText, partyText, useFriends, type FriendsKit } from '../panels/friends/friendsKit'
import { PartyCircle } from '../panels/friends/PartyCircle'
import { Profile } from '../panels/friends/Profile'
import { openApp } from '../panels/openApp'
import { friendCover, friendGame } from '../party/friendCover'
import { PageHead, useColumns } from './parts'

export default function FriendsPage(): ReactElement {
  const frame = useFrameOf()
  const { detail, byMouse } = frame
  const { say } = useMenuData()
  const kit = useFriends()
  const { social, online, away } = kit
  const talk = useTalkApps()
  /** À droite : « party », « add », « me », ou « friend:<id> ». */
  const [view, setView] = useState(detail.add ? 'add' : detail.friend ? `friend:${detail.friend}` : detail.me ? 'me' : 'party')
  const id = view.startsWith('friend:') ? view.slice(7) : null
  const friend = id ? social.friends.find((one) => one.id === id) : undefined
  /** L'ami d'un ami, dans la partie vocale : on règle sa voix, on le demande en ami. */
  const guest = !friend && !!id && !!kit.member(id)
  // (l'ami vient d'être retiré, ou l'autre est parti : la partie vocale reprend sa place)
  const gone = kit.ready && !!id && !friend && !guest
  useEffect(() => {
    if (gone) setView('party')
  }, [gone])
  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLElement>(null)
  /** La ligne où l'on était, à gauche. */
  const row = useRef<string | null>(null)
  const { toLeft } = useColumns({
    left,
    right,
    back: () => row.current,
    // (B sur un ami : la partie vocale reprend la droite, et on retombe sur sa ligne)
    stepBack: () => {
      if (view === 'party') return false
      show('party')
      return true
    }
  })
  /** On était parti du cercle de la partie vocale : « Retour » y ramène, sinon à la liste. */
  const fromCircle = useRef(false)
  /** On retourne à la liste : la partie vocale, qui revient à droite, ne prend pas le choix. */
  const quiet = useRef(false)
  const show = (next: string, circle = false): void => {
    quiet.current = next === 'party' && view !== 'party' && !fromCircle.current
    if (quiet.current && !byMouse()) requestAnimationFrame(toLeft)
    fromCircle.current = circle
    setView(next)
  }
  // (à droite, ce qui arrive ne fait pas remonter la liste, à gauche)
  const side: Frame = { ...frame, arrive: (root, kept) => (quiet.current ? undefined : frame.arrive(root, kept, true)) }
  const back = (): void => show('party')
  const go: FriendsGo = { friend: (one) => show(`friend:${one}`), add: () => show('add'), me: () => show('me') }
  const rows = (list: Friend[], className = ''): ReactElement => (
    <div className={`fp-friend-rows${className}`}>
      {list.map((one) => (
        <FriendLine key={one.id} friend={one} kit={kit} here={id === one.id} onPress={() => go.friend(one.id)} />
      ))}
    </div>
  )
  return (
    <div
      className="fp-two fp-friends"
      onFocusCapture={(event) => {
        const k = (event.target as HTMLElement).dataset.k
        if (k && left.current?.contains(event.target as Node)) row.current = k
      }}
    >
      <div ref={left} className="fp-friends-list">
        <Level id="list">
          <PageHead title={t('Amis')} />
          {!social.connected && <p className="gm-say fp-say">{t("Pas encore connecté au réseau des amis. Vérifie qu'Internet marche (ça peut prendre quelques secondes).")}</p>}
          <Requests kit={kit} />
          <button type="button" data-k="add" data-role="social" className={`fp-add${view === 'add' ? ' is-here' : ''}${detail.friend || detail.me ? '' : ' is-first'}`} onClick={go.add}>
            <Icon name="plus" />
            <b>
              <span>{t('Ajouter un ami')}</span>
            </b>
            <small>{t('Avec un code à 6 chiffres')}</small>
          </button>
          {social.friends.length > 0 ? (
            <>
              <SubTitle end={<small>{online.length}</small>}>{t('En ligne')}</SubTitle>
              {online.length > 0 ? rows(online) : <p className="gm-say">{t('Personne pour le moment.')}</p>}
              {away.length > 0 && (
                <>
                  <SubTitle end={<small>{away.length}</small>}>{t('Pas là')}</SubTitle>
                  {rows(away, ' is-far')}
                </>
              )}
            </>
          ) : (
            kit.ready && <p className="gm-say fp-say">{t('Tu verras ici à quoi jouent tes amis, et vous pourrez parler en pleine partie.')}</p>
          )}
          <SubTitle>{t('Toi')}</SubTitle>
          <button type="button" data-k="me" className={`fp-friend is-me${view === 'me' ? ' is-here' : ''}`} onClick={go.me}>
            <span className="pn-face">
              <Face id={ME} name={social.myName || t('Moi')} />
            </span>
            <span className="fp-friend-who">
              <b>{social.myName || t('Ton nom')}</b>
              <small>{t('Le nom que tes amis voient')}</small>
            </span>
          </button>
          {talk.length > 0 && <SubTitle>{t('Avec une autre appli')}</SubTitle>}
          {talk.map((app) => (
            <button key={app.id} type="button" data-k={app.id} className="fp-friend is-me" onClick={() => void openApp(app, say)}>
              <span className="pn-face">
                <span className="pn-brand">{app.name.charAt(0)}</span>
              </span>
              <span className="fp-friend-who">
                <b>{app.name}</b>
                <small>{t('Sa fenêtre s’ouvre dans Gamer Room')}</small>
              </span>
            </button>
          ))}
        </Level>
      </div>
      <aside ref={right} className={`fp-friends-side is-${friend || guest ? 'friend' : view}`}>
        <FrameProvider value={side}>
          <Level id={view}>
            {view === 'add' ? (
              <AddFriend back={back} />
            ) : view === 'me' ? (
              <Profile back={back} />
            ) : friend ? (
              <FriendSheet friend={friend} kit={kit} back={back} />
            ) : guest ? (
              <FriendCard id={id} kit={kit} back={back} />
            ) : (
              <PartyCircle kit={kit} onPick={(one) => show(`friend:${one}`, true)} />
            )}
          </Level>
        </FrameProvider>
      </aside>
    </div>
  )
}

/** Les applis pour parler (Discord), si elles sont sur ce PC : avec les amis, pas avec la musique. */
function useTalkApps(): MediaApp[] {
  const [apps, setApps] = useState<MediaApp[]>([])
  useEffect(() => {
    let gone = false
    void window.api.mediaApps().then((all) => !gone && setApps(all.filter((one) => one.kind === 'voice' && one.installed)))
    return () => {
      gone = true
    }
  }, [])
  return apps
}

/** Une ligne : son visage, ce qu'il fait, et la jaquette de son jeu. */
function FriendLine({ friend, kit, here, onPress }: { friend: Friend; kit: FriendsKit; here: boolean; onPress: () => void }): ReactElement {
  const cover = friend.online ? friendCover(friend, kit.games) : null
  const member = kit.member(friend.id)
  return (
    <button type="button" data-k={friend.id} data-role="social" className={`fp-friend${here ? ' is-here' : ''}`} onClick={onPress}>
      <span className="pn-face">
        <Face id={friend.id} name={friend.name} speaking={member?.speaking} off={!friend.online} />
        {friend.online && <i className="pn-online" />}
      </span>
      <span className="fp-friend-who">
        <b>{friend.name}</b>
        <small>{friendText(friend, kit)}</small>
      </span>
      {(member || kit.ringing(friend.id)) && <Icon name="voice" className="fp-friend-voice" />}
      {cover && <img className="fp-friend-game" src={cover} alt="" draggable={false} />}
    </button>
  )
}

/** La grande image du jeu auquel il joue (même si on ne l'a pas : celle de Steam). */
function useFriendHero(friend: Friend, kit: FriendsKit): string | null {
  const mine = friend.online ? friendGame(friend, kit.games) : undefined
  const steam = friend.online && friend.playing ? steamHero(friend.playingSteamAppId ?? null) : null
  const [found, setFound] = useState<{ id: string; hero: string | null } | null>(null)
  const id = mine?.id
  useEffect(() => {
    if (!id) return
    let gone = false
    void loadArt(id).then((art) => !gone && setFound({ id, hero: art.hero }))
    return () => {
      gone = true
    }
  }, [id])
  return id ? (found?.id === id ? found.hero : null) : steam
}

/** Un ami : son jeu en grand, et ce qu'on peut faire ensemble. */
function FriendSheet({ friend, kit, back }: { friend: Friend; kit: FriendsKit; back: () => void }): ReactElement {
  const hero = useFriendHero(friend, kit)
  const [broken, setBroken] = useState<string | null>(null)
  const image = hero !== broken ? hero : null
  const member = kit.member(friend.id)
  return (
    <div className="fp-card">
      <div className={`fp-card-top${image ? '' : ' is-empty'}`}>
        {image && <img src={image} alt="" draggable={false} onError={() => setBroken(image)} />}
        <span className="fp-card-face">
          <Face id={friend.id} name={friend.name} speaking={member?.speaking} off={!friend.online} />
        </span>
        <h2>{friend.name}</h2>
        <p>
          {friend.status === 'pending' ? t('En attente de sa réponse') : !friend.online ? t('Pas là en ce moment.') : friend.playing ? rich('Joue à <b>{jeu}</b>', { b: (children) => <b>{children}</b>, jeu: friend.playing }) : t('En ligne')}
          {friend.online && friend.party && !member && <small>{partyText(friend)}</small>}
        </p>
      </div>
      <FriendActions id={friend.id} name={friend.name} kit={kit} back={back} />
    </div>
  )
}
