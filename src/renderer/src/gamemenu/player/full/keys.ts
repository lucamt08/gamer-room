// Le LECTEUR en plein écran : les touches (manette et clavier). Ce que fait chaque direction, et les légendes.
//
// De haut en bas : les petits mots du coin, « Écouter » et « Aléatoire », la rangée de pochettes (à droite, les morceaux d'une
// playlist ouverte), puis ce qui joue, tout en bas. Le reste (pause, morceau suivant, recherche, B…) est commun aux deux tailles :
// Player.tsx.
import { t } from '@shared/i18n'
import type { ControlHint } from '../../../components/ControlHints'
import type { NavAction } from '../../../input/actions'
import { VOLUME_STEP } from '../../data/useSound'
import type { ListTools, PlayerTools } from '../keys'

/** `repeated` : la touche est restée enfoncée (elle ne fait pas sortir d'une liste sans le vouloir). */
export function moveInFull(action: NavAction, repeated: boolean, tools: PlayerTools, list: ListTools): void {
  const { where, go, shelves, words, keys, sound } = tools
  const { screen, zone, at, row, place } = where
  const home = screen === 'home'
  const aside = (step: number, last: number): void => go({ at: Math.max(0, Math.min(last, at + step)) })
  const toCorner = (): void => (words.length > 0 ? go({ zone: 'corner', at: 0 }) : undefined)
  const toMini = (): void => (tools.music.track ? go({ zone: 'head' }) : undefined)
  const toActs = (): void => go({ zone: 'acts', at: 0 })
  /** La famille d'à côté : d'abord le début de celle où on est, puis celle d'avant. */
  const family = (step: number): void => {
    const { shelf, col } = place
    if (step > 0) return shelf < shelves.length - 1 ? tools.choose({ shelf: shelf + 1, col: 0 }) : undefined
    return col > 0 || shelf > 0 ? tools.choose({ shelf: col > 0 ? shelf : shelf - 1, col: 0 }) : undefined
  }
  if (home && action === 'prevLibrary') return family(-1)
  if (home && action === 'nextLibrary') return family(1)

  if (zone === 'corner') {
    if (action === 'left') aside(-1, words.length - 1)
    if (action === 'right') aside(1, words.length - 1)
    if (action === 'confirm') words[at]?.go()
    if (action !== 'down') return
    if (screen === 'now') return go({ zone: 'transport', at: Math.max(0, keys.indexOf('play')) })
    return screen === 'list' && tools.rows > 0 ? go({ zone: 'rows' }) : toActs()
  }
  if (zone === 'acts') {
    if (action === 'left') return go({ at: 0 })
    if (action === 'right') return at === 0 ? go({ at: 1 }) : screen === 'list' && tools.rows > 0 && !repeated ? go({ zone: 'rows' }) : undefined
    if (action === 'up') return toCorner()
    if (action === 'down') return home ? tools.toCards() : toMini()
    const one = home ? tools.playlist : where.list
    if (action === 'confirm' && one) tools.listen(one, at === 1)
    return
  }
  // Ce qui joue, tout en bas
  if (zone === 'head') {
    if (action === 'confirm') return tools.toNow()
    if (action === 'left') return repeated ? undefined : tools.press('previous')
    if (action === 'right') return repeated ? undefined : tools.press('next')
    if (action === 'up') return home ? tools.toCards() : tools.rows > 0 ? go({ zone: 'rows' }) : toActs()
    return
  }

  // « En écoute »
  if (zone === 'transport') {
    if (action === 'left') return aside(-1, keys.length - 1)
    if (action === 'right') return at < keys.length - 1 ? aside(1, keys.length - 1) : sound.music !== null && !repeated ? go({ zone: 'volume' }) : undefined
    if (action === 'up') return toCorner()
    if (action === 'down') return tools.waiting ? go({ zone: 'queue', at: 0 }) : undefined
    if (action === 'confirm') tools.press(keys[at] ?? 'play')
    return
  }
  if (zone === 'volume') {
    const level = sound.music ?? 0
    if (action === 'left') sound.setMusic(level - VOLUME_STEP)
    if (action === 'right') sound.setMusic(level + VOLUME_STEP)
    if (action === 'up' || action === 'confirm') go({ zone: 'transport', at: keys.length - 1 })
    if (action === 'down' && tools.waiting) go({ zone: 'queue', at: 0 })
    return
  }
  if (zone === 'queue') {
    if (action === 'up') go({ zone: 'transport', at: Math.max(0, keys.indexOf('play')) })
    if (action === 'right' && sound.music !== null) go({ zone: 'volume' })
    if (action === 'confirm') tools.hop(0)
    return
  }

  // Les morceaux d'une playlist ouverte
  if (zone === 'rows') {
    const to = (step: number): void => {
      const there = Math.max(0, Math.min(tools.rows - 1, row + step))
      go({ row: there })
      list?.follow(there)
    }
    switch (action) {
      case 'up':
        return row > 0 ? to(-1) : repeated ? undefined : toCorner()
      case 'down':
        return row < tools.rows - 1 ? to(1) : repeated ? undefined : toMini()
      case 'prevLibrary':
        return to(-(list?.page() ?? 8))
      case 'nextLibrary':
        return to(list?.page() ?? 8)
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

  // La rangée de pochettes : une famille après l'autre
  const count = (shelf: number): number => shelves[shelf]?.playlists.length ?? 0
  const { shelf, col } = place
  switch (action) {
    case 'left':
      return col > 0 ? tools.choose({ shelf, col: col - 1 }) : shelf > 0 ? tools.choose({ shelf: shelf - 1, col: count(shelf - 1) - 1 }) : undefined
    case 'right':
      return col < count(shelf) - 1 ? tools.choose({ shelf, col: col + 1 }) : shelf < shelves.length - 1 ? tools.choose({ shelf: shelf + 1, col: 0 }) : undefined
    case 'prevLetter':
      return family(-1)
    case 'nextLetter':
      return family(1)
    case 'up':
      return toActs()
    case 'down':
      return toMini()
    case 'confirm':
      return tools.playlist ? tools.openList(tools.playlist, place) : undefined
  }
}

/** Les légendes de la manette. */
export function hintsInFull({ where, music }: PlayerTools): ControlHint[] {
  const { screen, zone } = where
  const choose: ControlHint = { pad: 'face-down', label: t('Choisir') }
  const listen = t('Écouter')
  const pause: ControlHint = { pad: 'face-left', label: music.track?.playing ? t('Pause') : t('Lecture') }
  const back: ControlHint = { pad: 'face-right', label: screen === 'home' && zone === 'cards' ? t('Réduire') : t('Retour') }
  if (zone === 'cards') return [{ pad: 'face-down', label: t('Ouvrir') }, { pad: 'face-up', label: listen }, { pad: 'lb-rb', label: t('Famille') }, pause, back]
  if (zone === 'rows') return [{ pad: 'face-down', label: listen }, { pad: 'face-up', label: t('Aléatoire¦écouter une playlist mélangée') }, pause, back]
  if (zone === 'head') return [{ pad: 'face-down', label: t('En écoute') }, { pad: 'dpad-h', label: t('Morceau') }, pause, back]
  if (zone === 'volume') return [{ pad: 'dpad-h', label: t('Volume') }, pause, back]
  if (zone === 'transport') return [choose, { pad: 'lt-rt', label: t('Morceau') }, pause, back]
  return [zone === 'queue' ? { pad: 'face-down', label: listen } : choose, pause, back]
}
