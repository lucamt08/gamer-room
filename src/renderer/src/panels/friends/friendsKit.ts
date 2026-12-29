// Ce que la page « Amis » sait de chacun : en ligne ou pas, ce qu'il fait, s'il est dans notre partie vocale, et ce qu'on
// peut lui proposer. Commun au menu sur le côté (Friends.tsx) et au plein écran (fullpage/FriendsPage.tsx).
import type { Friend, Game, PartyMember, SocialState } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { useMenuData } from '../../gamemenu/data/menuData'

/** Nombre de personnes au plus dans une partie (comme MAX_PARTY de main/social/party.ts). */
const MAX_PARTY = 6
const EMPTY: SocialState = { myName: '', myCode: '', friends: [], requests: [], party: null, invite: null, inviteCode: null, connected: true }

export interface FriendsKit {
  /** Faux : pas encore lu. */
  ready: boolean
  social: SocialState
  games: Game[]
  /** En ligne, ceux qui jouent d'abord. */
  online: Friend[]
  /** Pas là, ou pas encore amis (demande envoyée). */
  away: Friend[]
  member: (id: string) => PartyMember | undefined
  ringing: (id: string) => boolean
  /** Plus de place dans notre partie. */
  full: boolean
}

export function useFriends(): FriendsKit {
  const { social, games } = useMenuData()
  const state = social ?? EMPTY
  const { friends, party } = state
  const online = friends.filter((one) => one.status === 'ok' && one.online).sort((a, b) => Number(!!b.playing) - Number(!!a.playing))
  return {
    ready: !!social,
    social: state,
    games,
    online,
    away: friends.filter((one) => !online.includes(one)),
    member: (id) => party?.members.find((one) => one.id === id),
    ringing: (id) => !!party?.invited.some((one) => one.id === id),
    full: !!party && 1 + party.members.length + party.invited.length >= MAX_PARTY
  }
}

/** Ce qu'il fait, en quelques mots (sous son nom). */
export function friendText(friend: Friend, kit: FriendsKit): string {
  if (friend.status === 'pending') return t('En attente de sa réponse')
  const member = kit.member(friend.id)
  if (member) return memberText(member)
  if (kit.ringing(friend.id)) return t('Ça sonne…')
  if (!friend.online) return t('Pas là')
  if (friend.playing) return friend.party ? t('{jeu}, en vocal', { jeu: friend.playing }) : friend.playing
  return friend.party ? t('En partie vocale') : t('En ligne')
}

export function memberText(member: PartyMember): string {
  if (member.state === 'connecting') return t('Se connecte…')
  if (member.state === 'unreachable') return t('Injoignable (réseau)')
  return member.muted ? t('Micro coupé') : t('Vous parlez')
}

/** « En partie vocale avec 2 personnes » (sans lui). */
export const partyText = (friend: Friend): string => tn(friend.party!.count - 1, 'En partie vocale avec quelqu’un', 'En partie vocale avec {n} personnes')

export const canJoin = (friend: Friend, { social }: FriendsKit): boolean => friend.online && !!friend.party && friend.party.id !== social.party?.id

/** (un ami déjà en partie : on la rejoint ; on ne l'invite dans la nôtre que si on en a une) */
export const canInvite = (friend: Friend, kit: FriendsKit): boolean =>
  friend.status === 'ok' && friend.online && !kit.member(friend.id) && !kit.ringing(friend.id) && !kit.full && (!canJoin(friend, kit) || !!kit.social.party)
