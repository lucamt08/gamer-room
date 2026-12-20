// Les joueurs de ce PC (« Qui joue ? », main/saves/players.ts) : qui ils sont, lequel joue, et les changer.
// Relus quand le main prévient qu'un changement a eu lieu (onSavesChanged(null) : autre joueur, joueur ajouté…).

import { useCallback, useEffect, useState } from 'react'
import type { SavePlayers } from '@shared/saves'

export interface Players {
  /** null = pas encore lus. */
  list: SavePlayers | null
  /** Le nom du joueur qui joue ('' tant que la liste n'est pas lue). */
  currentName: string
  choose: (id: string) => Promise<SavePlayers>
  add: (name: string) => Promise<SavePlayers>
  rename: (id: string, name: string) => Promise<SavePlayers>
}

export function usePlayers(): Players {
  const [list, setList] = useState<SavePlayers | null>(null)

  useEffect(() => {
    let alive = true
    const read = (): void => {
      void window.api.getSavePlayers().then((next) => alive && setList(next))
    }
    read()
    const stop = window.api.onSavesChanged((gameId) => {
      if (gameId === null) read()
    })
    return () => {
      alive = false
      stop()
    }
  }, [])

  const keep = useCallback((next: SavePlayers): SavePlayers => {
    setList(next)
    return next
  }, [])

  return {
    list,
    currentName: list?.players.find((p) => p.id === list.current)?.name ?? '',
    choose: (id) => window.api.setSavePlayer(id).then(keep),
    add: (name) => window.api.addSavePlayer(name).then(keep),
    rename: (id, name) => window.api.renameSavePlayer(id, name).then(keep)
  }
}

/** La première lettre d'un nom, pour son rond (« I » pour Isaac). */
export function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase()
}
