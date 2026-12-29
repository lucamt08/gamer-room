// Le LECTEUR du menu en jeu : les touches (manette et clavier) quand il est en petit. Ce que fait chaque direction, et les
// légendes. En plein écran, tout est ailleurs sur l'écran : full/keys.ts.
//
// De haut en bas : les petits mots du coin, les commandes, puis les familles de playlists. Dans une playlist ouverte : ce qui
// joue, les petits mots, ses deux boutons, ses morceaux. Le reste (pause, morceau suivant, recherche, B, plein écran…) est
// commun aux deux tailles : Player.tsx.
import type { MusicPlaylist } from '@shared/types'
import { t } from '@shared/i18n'
import type { ControlHint } from '../../components/ControlHints'
import type { NavAction } from '../../input/actions'
import type { MenuMusic } from '../data/useMusic'
import type { Shelf } from '../data/useShelves'
import { VOLUME_STEP, type MenuSound } from '../data/useSound'
import { clamp } from '../motion'
import type { Word } from './Corner'
import type { Key } from './geometry'
import type { Place, Where } from './where'

/** Ce que le lecteur (Player.tsx) prête à ses touches : où on en est, et de quoi agir. Les deux tailles partagent tout. */
export interface PlayerTools {
  where: Where
  go: (next: Partial<Where>) => void
  music: MenuMusic
  sound: MenuSound
  shelves: Shelf[]
  /** La playlist choisie. */
  playlist: MusicPlaylist | null
  keys: Key[]
  words: Word[]
  /** Combien de morceaux dans la playlist montrée, et celui qui joue (-1 : aucun). */
  rows: number
  playing: number
  /** Un morceau attend derrière celui qui joue. */
  waiting: boolean
  choose: (place: Place) => void
  toCards: () => void
  openList: (one: MusicPlaylist, from: Place | null) => void
  toNow: () => void
  goBack: () => void
  listen: (one: MusicPlaylist, mixed: boolean) => void
  /** Joue un morceau de la playlist montrée. */
  pick: (row: number) => void
  hop: (index: number) => void
  press: (key: Key) => void
}
/** Une liste de morceaux : `follow` amène une ligne en vue, `page` dit combien on en voit d'un coup. */
export type ListTools = { follow: (row: number) => void; page: () => number } | null

/** Ce que seul le petit lecteur a. */
interface SmallTools {
  /** Vers les commandes : le haut se déplie. */
  toTransport: () => void
  /** La pochette d'une autre famille qui est juste au-dessus, ou en dessous. */
  across: (shelf: number) => number
  /** À gauche de la première pochette, il y a les icônes du menu à gauche : on y revient (null : il n'y en a pas). */
  leave: (() => void) | null
  /** Combien de morceaux d'« Ensuite » on voit. */
  ahead: number
  list: ListTools
}

/** `repeated` : la touche est restée enfoncée (elle ne fait pas sortir d'une liste sans le vouloir). */
export function moveInSmall(action: NavAction, repeated: boolean, tools: PlayerTools, small: SmallTools): void {
  const { where, go, shelves, words, keys, sound } = tools
  const { screen, zone, at, row } = where
  const { toTransport } = small
  const aside = (step: number, last: number): void => go({ at: clamp(at + step, 0, last) })
  const toActs = (): void => go({ zone: 'acts', at: 0 })

  if (zone === 'corner') {
    if (action === 'left') return aside(-1, words.length - 1)
    if (action === 'right') return aside(1, words.length - 1)
    if (action === 'confirm') return words[at]?.go()
    if (screen !== 'list') return action === 'down' ? toTransport() : undefined
    if (action === 'up') go({ zone: 'head' })
    if (action === 'down') toActs()
    return
  }
  if (zone === 'transport') {
    // (de la première touche, la gauche ramène aux icônes du volet)
    if (action === 'left') return at === 0 && screen === 'home' && small.leave ? (repeated ? undefined : small.leave()) : aside(-1, keys.length - 1)
    if (action === 'right') {
      if (at < keys.length - 1) return aside(1, keys.length - 1)
      return screen === 'now' && sound.music !== null ? go({ zone: 'volume' }) : undefined
    }
    if (action === 'up') return words.length > 0 ? go({ zone: 'corner', at: 0 }) : undefined
    if (action === 'down') return screen === 'home' ? tools.toCards() : tools.waiting ? go({ zone: 'queue', at: 0 }) : undefined
    if (action === 'confirm') tools.press(keys[at] ?? 'play')
    return
  }

  // « En écoute »
  if (zone === 'volume') {
    const level = sound.music ?? 0
    if (action === 'left') sound.setMusic(level - VOLUME_STEP)
    if (action === 'right') sound.setMusic(level + VOLUME_STEP)
    if (action === 'up' || action === 'confirm') go({ zone: 'transport', at: Math.max(0, keys.indexOf('repeat')) })
    if (action === 'down' && tools.waiting) go({ zone: 'queue', at: 0 })
    return
  }
  if (zone === 'queue') {
    if (action === 'up') return at === 0 ? toTransport() : go({ at: at - 1 })
    if (action === 'down') return go({ at: clamp(at + 1, 0, small.ahead - 1) })
    if (action === 'right' && sound.music !== null) return go({ zone: 'volume' })
    if (action === 'confirm') tools.hop(at)
    return
  }

  // Une playlist ouverte
  if (zone === 'head') {
    if (action === 'down') return words.length > 0 ? go({ zone: 'corner', at: 0 }) : toActs()
    if (action === 'confirm') tools.toNow()
    return
  }
  if (zone === 'acts') {
    if (action === 'left') return go({ at: 0 })
    if (action === 'right') return go({ at: 1 })
    if (action === 'up') return words.length > 0 ? go({ zone: 'corner', at: 0 }) : go({ zone: 'head' })
    if (action === 'down') return tools.rows > 0 ? go({ zone: 'rows' }) : undefined
    if (action === 'confirm' && where.list) tools.listen(where.list, at === 1)
    return
  }
  if (zone === 'rows') {
    const to = (step: number): void => {
      const there = clamp(row + step, 0, Math.max(0, tools.rows - 1))
      go({ row: there })
      small.list?.follow(there)
    }
    const page = small.list?.page() ?? 8
    switch (action) {
      case 'up':
        return row > 0 ? to(-1) : repeated ? undefined : toActs()
      case 'down':
        return to(1)
      case 'prevLibrary':
        return to(-page)
      case 'nextLibrary':
        return to(page)
      case 'prevLetter':
        return to(-4)
      case 'nextLetter':
        return to(4)
      case 'left':
        return repeated ? undefined : tools.goBack()
      case 'confirm':
        return tools.pick(row)
    }
    return
  }

  // Les playlists : une rangée par famille
  const { shelf, col } = where.place
  const to = (step: number): void => {
    const other = shelf + step
    if (other < 0) return repeated ? undefined : toTransport()
    if (other < shelves.length) tools.choose({ shelf: other, col: small.across(other) })
  }
  switch (action) {
    case 'left':
      return col > 0 ? tools.choose({ shelf, col: col - 1 }) : repeated ? undefined : small.leave?.()
    case 'right':
      return col < (shelves[shelf]?.playlists.length ?? 0) - 1 ? tools.choose({ shelf, col: col + 1 }) : undefined
    case 'up':
      return to(-1)
    case 'down':
      return to(1)
    case 'prevLibrary':
    case 'prevLetter':
      return shelf > 0 ? to(-1) : undefined
    case 'nextLibrary':
    case 'nextLetter':
      return to(1)
    case 'confirm':
      return tools.playlist ? tools.openList(tools.playlist, where.place) : undefined
  }
}

/** Les légendes de la manette. `paged` : dans le menu à gauche, LB et RB passent d'une page à l'autre, comme partout dans ce menu. */
export function hintsInSmall({ where, music }: PlayerTools, paged: boolean): Array<ControlHint | false> {
  const { zone } = where
  const choose: ControlHint = { pad: 'face-down', label: t('Choisir') }
  const listen: ControlHint = { pad: 'face-down', label: t('Écouter') }
  const pause: ControlHint = { pad: 'face-left', label: music.track?.playing ? t('Pause') : t('Lecture') }
  const other: ControlHint | false = paged && { pad: 'lb-rb', label: t('Autre page') }
  const back: ControlHint = { pad: 'face-right', label: t('Retour') }
  if (zone === 'transport') return [choose, { pad: 'lt-rt', label: t('Morceau') }, pause, back]
  if (zone === 'volume') return [{ pad: 'dpad-h', label: t('Volume') }, pause, back]
  if (zone === 'cards') return [{ pad: 'face-down', label: t('Ouvrir') }, { pad: 'face-up', label: t('Écouter') }, { pad: 'menu', label: t('Plein écran') }, pause, other, back]
  if (zone === 'rows') return [listen, { pad: 'face-up', label: t('Aléatoire¦écouter une playlist mélangée') }, pause, other, back]
  return [zone === 'queue' ? listen : choose, pause, back]
}
