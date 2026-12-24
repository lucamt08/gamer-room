// Chaque chose du menu en jeu : son nom, son dessin, sa couleur (son RÔLE, theme/roles.css), où elle en est, et ce que fait
// le geste tout prêt (bouton X de la manette, ou « Valider » quand il n'y a rien à ouvrir). Commun aux deux menus.
import type { MenuItemId } from '@shared/gameMenu'
import { formatPercent, locale, t, tn } from '@shared/i18n'
import type { ControlHint } from '../components/ControlHints'
import type { IconName } from './icons'
import type { MenuData } from './data/menuData'
import { outputName, VOLUME_STEP } from './data/useSound'

/** nav : se repérer ; act : jouer ; on : ce qui est allumé ; note : étoiles, succès ; social : amis ; heart : j'aime. */
export type Role = 'nav' | 'act' | 'on' | 'note' | 'social' | 'heart' | 'danger'

export const ITEM_ICONS: Record<MenuItemId, IconName> = {
  resume: 'resume',
  music: 'music',
  playlists: 'playlists',
  voice: 'voice',
  friends: 'friends',
  volume: 'volume',
  output: 'output',
  clip: 'clip',
  trophies: 'trophies',
  note: 'note', // pas-a-traduire (le nom de l'icône)
  save: 'save',
  download: 'download',
  full: 'full',
  hub: 'hub',
  quit: 'quit'
}

export const ITEM_ROLES: Record<MenuItemId, Role> = {
  resume: 'act',
  music: 'on',
  playlists: 'on',
  voice: 'social',
  friends: 'social',
  volume: 'on',
  output: 'on',
  clip: 'heart',
  trophies: 'note',
  note: 'note', // pas-a-traduire (le nom de la couleur)
  save: 'on',
  download: 'act',
  full: 'nav',
  hub: 'nav',
  quit: 'danger'
}

/** Le nom d'une chose, sur son bouton. `overHub` : par-dessus le hub, « Reprendre » veut dire « Fermer le menu ». */
export function itemName(id: MenuItemId, overHub = false): string {
  switch (id) {
    case 'resume':
      return overHub ? t('Fermer le menu') : t('Reprendre')
    case 'music':
      return t('Musique')
    case 'playlists':
      return t('Playlists')
    case 'voice':
      return t('Partie vocale')
    case 'friends':
      return t('Amis')
    case 'volume':
      return t('Volume')
    case 'output':
      return t('Sortie du son')
    case 'clip':
      return t('Clip')
    case 'trophies':
      return t('Succès')
    case 'note':
      return t('Ta note')
    case 'save':
      return t('Sauvegarde')
    case 'download':
      return t('Téléchargements')
    case 'full':
      return t('Plein écran')
    case 'hub':
      return t('Gamer Room')
    case 'quit':
      return t('Quitter le jeu')
  }
}

/** Ce qu'elle fait, en quelques mots (« Personnaliser »). */
export function itemAbout(id: MenuItemId): string {
  switch (id) {
    case 'resume':
      return t('Revenir à ta partie')
    case 'music':
      return t('Ce qui joue, la pause, la suite')
    case 'playlists':
      return t('En lancer une sans quitter le jeu')
    case 'voice':
      return t('Qui parle, ton micro')
    case 'friends':
      return t('Qui joue, à quoi, les inviter')
    case 'volume':
      return t('Le son du PC, et la musique à part')
    case 'output':
      return t('Casque, enceintes, télé')
    case 'clip':
      return t('Garder les 30 dernières secondes')
    case 'trophies':
      return t('Où tu en es, les prochains à viser')
    case 'note':
      return t('Noter le jeu dans ton carnet')
    case 'save':
      return t('Copier ta partie maintenant')
    case 'download':
      return t('Où en est le jeu qui s’installe')
    case 'full':
      return t('Remettre le jeu sur tout l’écran')
    case 'hub':
      return t('Revenir à l’accueil sans quitter')
    case 'quit':
      return t('Fermer le jeu')
  }
}

const andList = (names: string[]): string => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(names)

function voiceState({ social }: MenuData): string {
  if (!social) return ''
  if (social.invite) return t("{fromName} t'invite", { fromName: social.invite.fromName })
  if (!social.party) return social.friends.length === 0 ? t('Ajoute tes amis') : t('Personne')
  if (social.party.muted) return t('Micro coupé')
  const names = social.party.members.filter((one) => one.state === 'connected').map((one) => one.name)
  if (names.length > 0) return t('Avec {amis}', { amis: andList(names) })
  return social.party.invited.length > 0 ? t('Invitation envoyée à {name}…', { name: social.party.invited[0].name }) : t('Connexion…')
}

function friendsState({ social }: MenuData): string {
  if (!social) return ''
  if (social.requests.length > 0) return t('{name} veut devenir ton ami', { name: social.requests[0].name })
  if (social.friends.length === 0) return t('Ajoute tes amis')
  const online = social.friends.filter((one) => one.online).length
  return online === 0 ? t('Aucun ami en ligne') : tn(online, '{n} ami en ligne', '{n} amis en ligne')
}

function clipState({ clip }: MenuData): string {
  if (clip.busy) return t('Enregistrement…')
  if (clip.saved) return t('Gardé. Le publier ?')
  if (clip.status === 'off') return t('Éteints : valider pour les allumer')
  if (clip.status === 'waiting') return t('Ça filme… encore quelques secondes')
  return t('30 dernières secondes')
}

export function noteText(rating: number | null): string {
  if (!rating) return t('Pas encore')
  return t('{note} sur 5', { note: new Intl.NumberFormat(locale()).format(rating / 2) })
}

/** Où elle en est, en quelques mots, à droite de son nom. */
export function itemState(id: MenuItemId, data: MenuData): string {
  switch (id) {
    case 'music':
      if (!data.music.track) return t('Rien ne joue')
      return data.music.track.playing ? data.music.track.title : t('En pause')
    case 'playlists':
      return data.music.playlists.find((one) => one.uri === data.music.track?.contextUri)?.name ?? ''
    case 'voice':
      return voiceState(data)
    case 'friends':
      return friendsState(data)
    case 'volume':
      if (!data.sound.volume) return ''
      return data.sound.volume.muted ? t('Coupé') : formatPercent(data.sound.volume.level)
    case 'output':
      return data.sound.output ? outputName(data.sound.output).title : ''
    case 'clip':
      return clipState(data)
    case 'trophies':
      return data.trophies ? t('{n} sur {total}', { n: data.trophies.won, total: data.trophies.total }) : ''
    case 'note':
      return noteText(data.note.rating)
    case 'save':
      return saveState(data)
    case 'download':
      return data.downloads[0] ? `${data.downloads[0].name}, ${formatPercent(Math.floor(data.downloads[0].percent))}` : ''
    case 'full':
      return t('Si l’image est mal placée')
    case 'hub':
      return t('Ta partie t’attend')
    default:
      return ''
  }
}

function saveState({ save }: MenuData): string {
  switch (save.state) {
    case 'busy':
      return t('Copie…')
    case 'made':
      return t('Copie faite')
    case 'unchanged':
      return t('Déjà copiée')
    case 'nothing':
      return t('Rien à copier')
    case 'failed':
      return t('La copie a raté')
    default:
      return t('Copier maintenant')
  }
}

/** Le geste tout prêt : couper la musique, le micro, le son… sans rien ouvrir. Renvoie false s'il n'y en a pas. */
export function quickAction(id: MenuItemId, data: MenuData): boolean {
  switch (id) {
    case 'music':
      data.music.press('playPause')
      return true
    case 'voice':
      if (!data.social?.party) return false
      void window.api.setVoiceMuted(!data.social.party.muted)
      return true
    case 'volume':
      data.sound.toggleMute()
      return true
    case 'output':
      nextOutput(data, 1)
      return true
    case 'clip':
      data.clip.make()
      return true
    case 'save':
      data.save.copy()
      return true
    case 'resume':
      void window.api.overlayAction('resume')
      return true
    case 'full':
      void window.api.overlayAction('fullscreen')
      return true
    case 'hub':
      void window.api.overlayAction('hub')
      return true
    default:
      return false
  }
}

/** Ce geste, en un mot, pour la légende de la manette ('' : il n'y en a pas). */
export function quickLabel(id: MenuItemId, data: MenuData): string {
  switch (id) {
    case 'music':
      return data.music.track?.playing ? t('Pause') : t('Lecture')
    case 'voice':
      if (!data.social?.party) return ''
      return data.social.party.muted ? t('Ouvrir le micro') : t('Couper le micro')
    case 'volume':
      return data.sound.volume?.muted ? t('Remettre le son') : t('Couper le son')
    case 'output':
      return data.sound.outputs.length > 1 ? t('Changer') : ''
    default:
      return ''
  }
}

/** Ce que fait « Valider » quand il agit tout de suite (rien à ouvrir), en un mot, pour la légende de la manette. */
export function confirmLabel(id: MenuItemId, data: MenuData): string {
  switch (id) {
    case 'resume':
      return data.game ? t('Reprendre') : t('Fermer')
    case 'music':
      return data.music.track?.playing ? t('Pause') : t('Lecture')
    case 'volume':
      return data.sound.volume?.muted ? t('Remettre le son') : t('Couper le son')
    case 'output':
      return t('Changer')
    case 'note':
      return data.note.liked ? t('Retirer le coup de cœur') : t('Coup de cœur')
    case 'clip':
      return data.clip.status === 'off' ? t('Allumer les clips') : t('Garder')
    case 'save':
      return t('Copier')
    default:
      return t('Valider')
  }
}

/** Ce que règlent gauche et droite, en un mot. */
export function turnLabel(id: MenuItemId): string {
  switch (id) {
    case 'music':
      return t('Morceau')
    case 'volume':
      return t('Volume')
    case 'note':
      return t('Note')
    default:
      return t('Choisir')
  }
}

/** B ferme le menu, partout. */
export const closeHint = (data: MenuData): ControlHint => ({ pad: 'face-right', label: data.game ? t('Reprendre') : t('Fermer') })

/** Fait sortir le son par la sortie d'après (ou d'avant). */
export function nextOutput(data: MenuData, step: 1 | -1): void {
  const { outputs, output, pickOutput } = data.sound
  if (outputs.length < 2) return
  const at = outputs.findIndex((one) => one.id === output?.id)
  pickOutput(outputs[(at + step + outputs.length) % outputs.length])
}

/** Gauche / droite règlent une chose sans l'ouvrir. */
export function turnItem(id: MenuItemId, data: MenuData, step: 1 | -1): void {
  switch (id) {
    case 'music':
      return data.music.press(step > 0 ? 'next' : 'previous')
    case 'volume':
      return data.sound.volume ? data.sound.setLevel(data.sound.volume.level + step * VOLUME_STEP) : undefined
    case 'output':
      return nextOutput(data, step)
    case 'note':
      return data.note.set((data.note.rating ?? 0) + step)
  }
}
