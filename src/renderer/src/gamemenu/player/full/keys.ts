// Le LECTEUR en plein écran : les touches (manette et clavier). Ce que fait chaque direction, et les légendes.
//
// À gauche, de haut en bas : ce qui joue (sa pochette, puis ses trois commandes), « Écouter » et « Aléatoire », la rangée de
// pochettes. En haut à droite, les petits mots. Une playlist ouverte : ses morceaux, à droite. En grand : toutes les commandes, le
// volume, le morceau suivant. Le reste (pause, morceau suivant, recherche, B…) est commun aux deux tailles : Player.tsx.
import { t } from '@shared/i18n'
import type { ControlHint } from '../../../components/ControlHints'
import type { NavAction } from '../../../input/actions'
import { VOLUME_STEP } from '../../data/useSound'
import { clamp } from '../../motion'
import type { PlayerTools } from '../keys'
import type { Place } from '../where'
import { isRadio } from '../../data/useRadio'
import { serviceWord } from '../Corner'
import type { FullHandle } from './Full'
import { isNear } from './measures'

/** La pochette d'à côté, dans la rangée : une famille après l'autre (null : on est au bout). */
export function beside({ shelves, where }: Pick<PlayerTools, 'shelves' | 'where'>, step: 1 | -1): Place | null {
  const count = (shelf: number): number => shelves[shelf]?.playlists.length ?? 0
  const { shelf, col } = where.place
  if (step > 0) return col < count(shelf) - 1 ? { shelf, col: col + 1 } : shelf < shelves.length - 1 ? { shelf: shelf + 1, col: 0 } : null
  return col > 0 ? { shelf, col: col - 1 } : shelf > 0 ? { shelf: shelf - 1, col: count(shelf - 1) - 1 } : null
}

/** `repeated` : la touche est restée enfoncée (elle ne fait pas sortir d'une liste sans le vouloir). */
export function moveInFull(action: NavAction, repeated: boolean, tools: PlayerTools, full: FullHandle | null): void {
  const { where, go, shelves, words, keys, sound } = tools
  const { screen, zone, at, row, place } = where
  const list = full?.list.current ?? null
  const large = screen === 'now'
  /** Rien de relié, rien en écoute : à la place des commandes, « Choisir mon service ». */
  const empty = keys.length === 0 && !tools.music.connected
  const line = large ? keys : keys.filter(isNear)
  const toCorner = (): void => (words.length > 0 ? go({ zone: 'corner', at: 0 }) : undefined)
  const toSong = (): void => go({ zone: 'transport', at: Math.max(0, keys.indexOf('play')) })
  const toActs = (): void => (screen === 'home' && !tools.playlist ? undefined : go({ zone: 'acts', at: 0 }))
  /** La famille d'à côté : d'abord le début de celle où on est, puis celle d'avant. */
  const family = (step: number): void => {
    const { shelf, col } = place
    if (step > 0) return shelf < shelves.length - 1 ? tools.choose({ shelf: shelf + 1, col: 0 }) : undefined
    return col > 0 || shelf > 0 ? tools.choose({ shelf: col > 0 ? shelf : shelf - 1, col: 0 }) : undefined
  }
  if (screen === 'home' && (action === 'prevLibrary' || action === 'prevLetter')) return family(-1)
  if (screen === 'home' && (action === 'nextLibrary' || action === 'nextLetter')) return family(1)

  if (zone === 'corner') {
    if (action === 'left') return at > 0 ? go({ at: at - 1 }) : large ? undefined : toSong()
    if (action === 'right') go({ at: clamp(at + 1, 0, words.length - 1) })
    if (action === 'confirm') words[at]?.go()
    if (action === 'down') return screen === 'list' && tools.rows > 0 ? go({ zone: 'rows' }) : toSong()
    return
  }

  // Ce qui joue : sa pochette (A : la voir en grand), puis ses commandes
  if (zone === 'head') {
    if (action === 'confirm') return empty ? serviceWord().go() : tools.toNow()
    if (action === 'right') return empty ? toSong() : go({ zone: 'transport', at: keys.indexOf(line[0]) })
    if (action === 'up') return toCorner()
    if (action === 'down') toActs()
    return
  }
  if (zone === 'transport') {
    const i = Math.max(0, line.indexOf(keys[at]))
    if (action === 'left') return i > 0 && !empty ? go({ at: keys.indexOf(line[i - 1]) }) : large || repeated ? undefined : go({ zone: 'head' })
    if (action === 'right') {
      if (i < line.length - 1) return go({ at: keys.indexOf(line[i + 1]) })
      if (repeated) return
      if (large) return sound.music !== null ? go({ zone: 'volume' }) : undefined
      return screen === 'list' && tools.rows > 0 ? go({ zone: 'rows' }) : toCorner()
    }
    if (action === 'up') return toCorner()
    if (action === 'down') return large ? (tools.waiting ? go({ zone: 'queue', at: 0 }) : undefined) : toActs()
    if (action === 'confirm') return empty ? serviceWord().go() : tools.press(keys[at] ?? 'play')
    return
  }

  // En grand : le volume, le morceau suivant
  if (zone === 'volume') {
    const level = sound.music ?? 0
    if (action === 'left') sound.setMusic(level - VOLUME_STEP)
    if (action === 'right') sound.setMusic(level + VOLUME_STEP)
    if (action === 'up' || action === 'confirm') go({ zone: 'transport', at: keys.length - 1 })
    if (action === 'down' && tools.waiting) go({ zone: 'queue', at: 0 })
    return
  }
  if (zone === 'queue') {
    if (action === 'up') toSong()
    if (action === 'right' && sound.music !== null) go({ zone: 'volume' })
    if (action === 'confirm') tools.hop(0)
    return
  }

  if (zone === 'acts') {
    const one = screen === 'home' ? tools.playlist : where.list
    const both = !isRadio(one?.uri)
    if (action === 'left') return go({ at: 0 })
    if (action === 'right') return at === 0 && both ? go({ at: 1 }) : screen === 'list' && tools.rows > 0 && !repeated ? go({ zone: 'rows' }) : undefined
    if (action === 'up') return toSong()
    if (action === 'down') return screen === 'home' ? tools.toCards() : undefined
    if (action === 'confirm' && one) tools.listen(one, at === 1)
    return
  }

  // Les morceaux d'une playlist ouverte
  if (zone === 'rows') {
    const to = (step: number): void => {
      const there = clamp(row + step, 0, Math.max(0, tools.rows - 1))
      go({ row: there })
      list?.follow(there)
    }
    const page = list?.page() ?? 8
    switch (action) {
      case 'up':
        return row > 0 ? to(-1) : repeated ? undefined : toCorner()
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
        return repeated ? undefined : toActs()
      case 'confirm':
        return tools.pick(row)
    }
    return
  }

  // La rangée de pochettes
  if (action === 'left' || action === 'right') {
    const next = beside(tools, action === 'right' ? 1 : -1)
    return next ? tools.choose(next) : undefined
  }
  if (action === 'up') toActs()
  if (action === 'confirm' && tools.playlist) tools.openList(tools.playlist, place)
}

/** Les légendes de la manette. */
export function hintsInFull({ where, music, keys, playlist }: PlayerTools): (ControlHint | false)[] {
  const { screen, zone, at } = where
  // (dans le hub, les gâchettes et LB / RB changent de page, comme sur toutes ses pages)
  const page = document.querySelector('.fp.is-there')
  const word = music.track?.playing ? t('Pause') : t('Lecture')
  const pause: ControlHint | false = !!music.track && { pad: 'face-left', label: word }
  const back: ControlHint = { pad: 'face-right', label: screen !== 'home' ? t('Retour') : page && !page.classList.contains('is-full') ? t('Revenir') : t('Réduire') }
  const other: ControlHint | false = !!page && { pad: 'lb-rb', label: t('Autre page') }
  const song: ControlHint | false = !page && { pad: 'lt-rt', label: t('Morceau') }
  const choose: ControlHint = { pad: 'face-down', label: t('Choisir') }
  const mixed: ControlHint = { pad: 'face-up', label: t('Aléatoire¦écouter une playlist mélangée') }
  if (zone === 'cards') return [{ pad: 'face-down', label: isRadio(playlist?.uri) ? t('Écouter') : t('Ouvrir') }, { pad: 'face-up', label: t('Écouter') }, { pad: 'stick-right', label: t('Famille') }, pause, other, back]
  if (zone === 'rows') return [{ pad: 'face-down', label: t('Écouter') }, mixed, pause, other, back]
  if (zone === 'volume') return [{ pad: 'dpad-h', label: t('Volume') }, pause, other, back]
  if (zone === 'queue') return [{ pad: 'face-down', label: t('Écouter') }, pause, other, back]
  if (zone === 'head') return [{ pad: 'face-down', label: t('Voir en grand') }, song, pause, other, back]
  // (sur « Pause » : A et X font la même chose, une seule légende suffit)
  if (zone === 'transport') return keys[at] === 'play' ? [{ pad: 'face-down', label: word }, song, other, back] : [choose, !!music.track && song, pause, other, back]
  return [choose, pause, other, back]
}
