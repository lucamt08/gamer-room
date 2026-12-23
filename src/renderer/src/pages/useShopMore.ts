// La SUITE des lignes de la page Magasin (« Tout voir » presque sans fin). Une ligne arrive avec 24 jeux ; déployée, quand
// on approche du bout (shopStage.ts le dit), le morceau suivant est demandé au processus principal (main/shop/shopMore.ts)
// et vient à la suite. Rien n'est demandé tant qu'on ne descend pas.
import { useCallback, useRef, useState } from 'react'
import type { ShopGame, ShopMore } from '@shared/types'
import { GHOSTS_AFTER } from './shopGhosts'
import type { ShopRow } from './ShopRows'

/** Pas de réponse (pas d'Internet…) : on redemande après ce temps (ms) */
const RETRY_MS = 4000

/** `onRetry` : la page doit regarder de nouveau si elle est au bout d'une ligne. */
export function useShopMore(onRetry: () => void) {
  // (rangé d'après la liste de départ : quand l'accueil est retéléchargé, tout repart de zéro, et l'ancien est oublié)
  const kept = useRef(new WeakMap<ShopGame[], ShopMore>())
  const asked = useRef(new WeakSet<ShopGame[]>())
  /** Change à chaque morceau reçu */
  const [version, setVersion] = useState(0)

  /** Demande le morceau suivant de cette ligne (sans effet s'il est déjà demandé, ou si on est au bout). */
  const load = useCallback(
    (row: ShopRow): void => {
      const { games: start, list } = row
      const before = kept.current.get(start)
      if (!list || before?.next === null || asked.current.has(start)) return
      asked.current.add(start)
      window.api.shopMore(list, before?.next ?? 0).then(
        ({ games, next }) => {
          asked.current.delete(start)
          kept.current.set(start, { games: [...(before?.games ?? []), ...games], next })
          setVersion((n) => n + 1)
        },
        () =>
          setTimeout(() => {
            asked.current.delete(start)
            onRetry()
          }, RETRY_MS)
      )
    },
    [onRetry]
  )

  /** La ligne avec tout ce qu'on a déjà ; `opened` : elle a été déployée, sa suite a ses places vides. */
  const extend = useCallback((row: ShopRow, opened: boolean): ShopRow => {
    const more = kept.current.get(row.games)
    const ghosts = opened && row.list && more?.next !== null ? GHOSTS_AFTER : 0
    if (!more && !ghosts) return row
    return { ...row, first: row.games.length, games: more ? [...row.games, ...more.games] : row.games, ghosts }
  }, [])

  return { version, load, extend }
}
