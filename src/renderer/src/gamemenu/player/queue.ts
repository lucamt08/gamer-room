// Le LECTEUR du menu en jeu : ce qui joue et ce qui suit, avec un RANG pour chaque morceau. Le service redonne toute sa
// file à chaque réponse ; ici on comprend de combien elle a AVANCÉ. Un morceau garde son rang en passant d'« Ensuite » à
// « ce qui joue » : c'est la même pochette qui glisse, jamais une qui disparaît et une autre qui apparaît.
import { useState } from 'react'
import type { MusicTrack } from '@shared/types'
import type { Track } from '../../components/MusicNow'

export interface Queued {
  rank: number
  /** Le même morceau au même rang : la même pochette à l'écran. */
  key: string
  track: MusicTrack
}
export interface Queue {
  /** Le rang de ce qui joue. */
  at: number
  list: Queued[]
}

/** Une tout autre file (autre playlist, autre appli) repart loin de l'ancienne, qui s'efface sur place. */
export const APART = 100

const sameTrack = (a: MusicTrack, b: MusicTrack): boolean => (a.id && b.id ? a.id === b.id : a.title === b.title && a.artist === b.artist)
const asTrack = (track: Track | null): MusicTrack => ({
  id: track?.itemId ?? '',
  title: track?.title ?? '',
  artist: track?.artist ?? '',
  image: track?.image ?? null,
  durationMs: track?.durationMs ?? 0
})
const ranked = (tracks: MusicTrack[], at: number): Queued[] =>
  tracks.map((track, i) => ({ rank: at + i, key: `${at + i}:${track.id || track.title}`, track }))

/** La file d'après la dernière réponse du service (le même objet si rien n'a changé). */
function advance(queue: Queue, track: Track | null): Queue {
  const now = asTrack(track)
  const next = track?.next ?? []
  const upcoming = queue.list.filter((one) => one.rank > queue.at)
  const current = queue.list.find((one) => one.rank === queue.at)!.track
  let at = queue.at
  if (!sameTrack(now, current)) {
    const further = upcoming.findIndex((one) => sameTrack(one.track, now))
    if (further >= 0) at = upcoming[further].rank
    else if (next[0] && sameTrack(next[0], current)) at -= 1
    else at += APART
  } else if (now.image === current.image && next.length === upcoming.length && next.every((one, i) => sameTrack(one, upcoming[i].track))) {
    return queue
  }
  // (celles qui viennent de passer restent un moment : on les voit partir)
  const leaving = queue.list.filter((one) => one.rank < at && one.rank >= at - APART - 1 && (one.rank >= at - 6 || one.rank <= at - APART + 6))
  return { at, list: [...leaving, ...ranked([now, ...next], at)] }
}

export function useQueue(track: Track | null): Queue {
  const [queue, setQueue] = useState<Queue>(() => ({ at: 0, list: ranked([asTrack(track), ...(track?.next ?? [])], 0) }))
  const now = advance(queue, track)
  if (now !== queue) setQueue(now)
  return now
}
