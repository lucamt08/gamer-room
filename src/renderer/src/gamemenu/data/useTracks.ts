// Menu en jeu : TOUS les morceaux d'une playlist (ou d'un album), pour le lecteur (player/). Apple les donne par
// centaines : la première s'affiche tout de suite, les suivantes arrivent toutes seules derrière.
import { useEffect, useReducer } from 'react'
import type { MusicPlaylist, MusicTrack } from '@shared/types'
import { tn } from '@shared/i18n'
import { formatDuration } from '../time'

export interface Tracks {
  list: MusicTrack[]
  /** Combien il y en aura en tout, d'après ce qu'on sait déjà. */
  count: number
  /** Tout est là. */
  done: boolean
  /** Apple n'a pas répondu : ce qu'on dit au joueur. */
  problem: string | null
}

interface Kept {
  list: MusicTrack[]
  next: number | null
  at: number
}

/** Une playlist déjà ouverte se rouvre d'un coup. Relue au bout de ce temps : ses morceaux ont pu changer. */
const FRESH_MS = 10 * 60_000
/** Au-delà, on s'arrête : personne ne fait défiler autant de morceaux. */
const MOST = 5_000
const kept = new Map<string, Kept>()
const problems = new Map<string, string>()

/** On change de compte : on ne garde rien de l'ancien. */
export function forgetTracks(): void {
  kept.clear()
  problems.clear()
}

/** « 187 titres, 11 h 02 » (tant que tout n'est pas là : seulement le nombre). */
export function factsOf({ list, count, done }: Tracks): string {
  if (count === 0) return ''
  const titles = tn(count, '{n} titre', '{n} titres')
  return done ? `${titles}, ${formatDuration(list.reduce((sum, one) => sum + one.durationMs, 0))}` : titles
}

/** `all` : jusqu'au dernier ; sinon, seulement les premiers (on passe devant, elle n'est pas ouverte). */
export function useTracks(playlist: MusicPlaylist | null, all = true): Tracks {
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const uri = playlist?.uri ?? null

  useEffect(() => {
    if (!uri) return
    let here = true
    const load = async (): Promise<void> => {
      const old = kept.get(uri)
      if (old && Date.now() - old.at > FRESH_MS) kept.delete(uri)
      problems.delete(uri)
      while (here) {
        const before = kept.get(uri)
        if (before && (before.next === null || before.list.length >= MOST || !all)) return
        const page = await window.api.appleWebTracks(uri, before?.next ?? 0)
        if ('error' in page) problems.set(uri, page.error)
        else kept.set(uri, { list: [...(before?.list ?? []), ...page.tracks], next: page.next, at: before?.at ?? Date.now() })
        if (here) redraw()
        if ('error' in page) return
      }
    }
    void load()
    return () => {
      here = false
    }
  }, [uri, all])

  const now = uri ? kept.get(uri) : undefined
  const list = now?.list ?? NONE
  const done = now?.next === null
  return { list, count: done ? list.length : Math.max(list.length, playlist?.count ?? 0), done, problem: (uri && problems.get(uri)) || null }
}
const NONE: MusicTrack[] = []
