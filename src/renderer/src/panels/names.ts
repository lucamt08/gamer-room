// Où en est une chose, avec les mêmes mots partout (menu sur le côté, plein écran, menu sous le hub).
import { listText, locale, t, tn } from '@shared/i18n'
import type { MenuData } from '../gamemenu/data/menuData'
import { outputName } from '../gamemenu/data/useSound'

/** Aucun service relié, et rien ne joue : « Musique » s'ouvre alors sur le choix du service. */
export const needsService = ({ music }: MenuData): boolean => music.known && !music.connected && !music.track

/** Par où sort le son. */
export const outputTitle = ({ sound }: MenuData): string => (sound.output ? outputName(sound.output).title : '')

/** Les amis : un appel, la partie vocale, une demande d'ami, sinon combien sont en ligne. */
export function friendsState({ social }: MenuData): string {
  if (!social) return ''
  const { invite, party, requests, friends } = social
  if (invite) return t('{name} t’appelle', { name: invite.fromName })
  if (party?.muted) return t('Micro coupé')
  if (party) return party.members.length > 0 ? t('Avec {amis}', { amis: listText(party.members.map((one) => one.name)) }) : t('Ça sonne…')
  if (requests.length > 0) return t('{name} veut t’ajouter', { name: requests[0].name })
  if (friends.length === 0) return t('Ajoute tes amis')
  const online = friends.filter((one) => one.status === 'ok' && one.online).length
  return online > 0 ? tn(online, '{n} en ligne', '{n} en ligne¦plusieurs') : t('Personne en ligne')
}

/** Aujourd'hui : « Lundi 28 décembre ». */
export function today(): string {
  const text = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  return text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1)
}
