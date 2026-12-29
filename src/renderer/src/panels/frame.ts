// Ce qui entoure une page (Amis, Son, Paramètres…) : la même se pose dans le menu sur le côté (étroit) ou en plein écran
// dans le hub. Elle y lit la place qu'elle a, où ramène « Retour », et prend les touches (manette, clavier) niveau par
// niveau. Ses briques : bricks.tsx. Qui l'entoure : PanelPage.tsx (menu) et fullpage/FullPage.tsx (hub).
import { createContext, useContext, useLayoutEffect, useRef, type MutableRefObject } from 'react'
import type { PageDetail } from '@shared/pages'
import type { NavAction } from '../input/actions'

/** Ce qu'une page fait d'une touche (faux, ou rien : ce n'est pas pour elle). */
export type PageKeys = (action: NavAction, key?: string) => boolean | void

export interface Frame {
  /** De la place : la page est en plein écran. */
  large: boolean
  /** Un jeu tourne juste derrière (sinon : le hub). */
  inGame: boolean
  detail: PageDetail
  /** Ramène d'où l'on vient (la liste du menu, ou le hub). */
  leave: () => void
  /** Tout en haut, et encore « haut » : les mots du bandeau (plein écran). */
  climb?: () => void
  /** Le dernier geste venait-il de la souris ? */
  byMouse: () => boolean
  /** Ce qui est affiché répond d'abord aux touches ; ce qu'il ne prend pas va à la navigation de toutes les fenêtres. */
  keys: MutableRefObject<PageKeys | null>
  /**
   * Un niveau vient d'arriver : on remonte en haut, et (manette, clavier) son premier choix est pris. `kept` : là où on en était.
   * `still` : sans remonter (une colonne qui change à côté d'une longue liste).
   */
  arrive: (root: HTMLElement | null, kept: string | null, still?: boolean) => void
}

const Context = createContext<Frame | null>(null)
export const FrameProvider = Context.Provider

export function useFrameOf(): Frame {
  const frame = useContext(Context)
  if (!frame) throw new Error('useFrameOf : hors d’une page') // pas-a-traduire (journal)
  return frame
}

// Plusieurs niveaux à la fois (la page des amis, et dedans « Ajouter un ami ») : le plus profond répond d'abord, et ce qu'il
// ne prend pas va à celui du dessous. React branche l'enfant AVANT son parent quand ils arrivent ensemble : le parent se
// range alors dessous.
interface Level {
  run: PageKeys
  /** Ceux qui sont arrivés au même instant. */
  batch: number
}
const stacks = new WeakMap<object, Level[]>()
let batch = 0
let sameBatch = false
function currentBatch(): number {
  if (!sameBatch) {
    sameBatch = true
    batch++
    queueMicrotask(() => {
      sameBatch = false
    })
  }
  return batch
}

/** Ce que fait « Retour » ici (null : rien de spécial, on quitte la page). `others` : les touches que ce niveau prend pour lui. */
export function usePageKeys(back: (() => void) | null, others?: PageKeys): void {
  const { keys } = useFrameOf()
  const mine = useRef<PageKeys>(() => false)
  mine.current = (action, key) => {
    if (others?.(action, key)) return true
    if (action !== 'back' || !back) return false
    back()
    return true
  }
  useLayoutEffect(() => {
    const stack = stacks.get(keys) ?? []
    stacks.set(keys, stack)
    const level: Level = { run: (action, key) => mine.current(action, key), batch: currentBatch() }
    const at = stack.findIndex((one) => one.batch === level.batch)
    if (at < 0) stack.push(level)
    else stack.splice(at, 0, level)
    keys.current = (action, key) => [...stack].reverse().some((one) => one.run(action, key))
    return () => {
      stack.splice(stack.indexOf(level), 1)
      if (stack.length === 0) keys.current = null
    }
  }, [])
}
