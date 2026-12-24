// Le LECTEUR du menu en jeu : OÙ on en est. Les deux tailles (dans le menu, Player.tsx ; en plein écran, full/) partagent la
// même chose : on passe de l'une à l'autre sans rien perdre, ni la playlist ouverte, ni le morceau choisi.
import type { MusicPlaylist } from '@shared/types'

/** Une pochette de playlist : sa famille, sa place dedans. */
export interface Place {
  shelf: number
  col: number
}
export const samePlace = (a: Place | null, b: Place | null): boolean => a?.shelf === b?.shelf && a?.col === b?.col

/** Les playlists, une playlist ouverte, « En écoute ». */
export type Screen = 'home' | 'list' | 'now'

/** Ce qu'on vise : les pochettes, les commandes, les petits mots du coin ; dans une playlist : ce qui joue (en haut du lecteur,
 * en bas du plein écran), ses deux boutons, ses morceaux ; dans « En écoute » : le volume, les morceaux d'après. */
export type Zone = 'cards' | 'transport' | 'corner' | 'head' | 'acts' | 'rows' | 'volume' | 'queue'

export interface Where {
  /** En plein écran. */
  big: boolean
  screen: Screen
  /** D'où on est venu dans « En écoute ». */
  before: 'home' | 'list'
  zone: Zone
  /** Le rang dans la zone (la commande, le mot, le morceau d'« Ensuite »). */
  at: number
  place: Place
  /** La playlist ouverte (elle reste là pendant qu'elle se referme), et la pochette d'où elle vient. */
  list: MusicPlaylist | null
  from: Place | null
  row: number
  search: boolean
}

export const START: Where = {
  big: false,
  screen: 'home',
  before: 'home',
  zone: 'cards',
  at: 0,
  place: { shelf: 0, col: 0 },
  list: null,
  from: null,
  row: 0,
  search: false
}
