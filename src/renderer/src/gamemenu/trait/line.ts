// « Un seul trait » : ce que la chose choisie dit au trait. Chaque contenu (lines.tsx) se range ici avec useLine ;
// Trait.tsx le relit à chaque image (jusqu'où allumer le trait) et à chaque touche (que faire de gauche, de « Valider »…).
import { createContext, useContext, useEffect, useLayoutEffect, type MutableRefObject } from 'react'
import type { PageDetail } from '@shared/pages'
import type { PanelId } from '../../panels/PanelPage'
import type { PlayerHandle } from '../player/Player'

export interface Line {
  /** Jusqu'où le trait est allumé, en cqh depuis le début du contenu ; 'word' : juste sous le mot. */
  lit: () => number | 'word'
  /** Montrer aussi le reste du trait, en pâle (ce qu'il reste à remplir). */
  faint?: boolean
  left?: () => void
  right?: () => void
  confirm?: () => void
  /** « Valider » se garde enfoncé (quitter) : appelé quand le trait est plein. */
  hold?: () => void
  /** LB / RB (sinon : comme gauche et droite). */
  previous?: () => void
  next?: () => void
  /** Le trait se tire à la souris : de 0 à 1. */
  seek?: (at: number) => void
  /** À chaque image (faire suivre un chiffre au bout du trait…). */
  frame?: (dt: number, now: number) => void
  /** Le trait ondule : sa hauteur, en cqh, à l'endroit x (en cqh). */
  wave?: (x: number, now: number) => number
}

/** Les touches, en un mot chacune, pour la légende de la manette ('' : pas montrée). */
export interface Legend {
  confirm: string
  turn: string
  pair: string
  /** X / Carré. */
  quick: string
}
export const NO_LEGEND: Legend = { confirm: '', turn: '', pair: '', quick: '' }

export interface LineTools {
  /** Le numéro de ce contenu : le mot choisi. */
  id: string
  lines: MutableRefObject<Map<string, Line>>
  tell: (legend: Legend) => void
  /** La longueur du trait à droite des mots, en cqh. */
  length: () => number
  /** Là où la partie allumée s'arrête en ce moment (elle glisse), depuis le début du contenu, en cqh. */
  end: () => number
  /** 1 cqh, en pixels. */
  unit: () => number
  /** Le lecteur de musique, posé sur sa ligne. */
  player: MutableRefObject<PlayerHandle | null>
  /** Ouvre une page à la place du trait : les amis, les paramètres, le choix du service de musique (panels/). */
  open: (page: PanelId, detail?: PageDetail) => void
}

export const LineContext = createContext<LineTools | null>(null)

export function useLineTools(): LineTools {
  const tools = useContext(LineContext)
  if (!tools) throw new Error('useLineTools : hors du trait') // pas-a-traduire (journal)
  return tools
}

/** Range le contenu à la place du trait, et ses touches dans la légende. */
export function useLine(line: Line, legend: Partial<Legend> = {}): void {
  const { id, lines, tell } = useLineTools()
  useLayoutEffect(() => {
    lines.current.set(id, line)
  })
  useLayoutEffect(
    () => () => {
      lines.current.delete(id)
    },
    [id, lines]
  )
  const { confirm = '', turn = '', pair = '', quick = '' } = legend
  useEffect(() => tell({ confirm, turn, pair, quick }), [tell, confirm, turn, pair, quick])
}
