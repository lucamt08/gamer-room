// Les téléchargements, tous magasins confondus (main/downloads/downloads.ts) : numéro du jeu → où il en est.

import { useEffect, useMemo, useState } from 'react'
import type { Downloads } from '@shared/downloads'

export interface HubDownloads {
  /** Ceux qui avancent, ou que le joueur a demandés : dans les listes, le bandeau, sur les jaquettes */
  downloads: Downloads
  /** Tous, avec les mises à jour que les magasins gardent pour plus tard : dites seulement sous leur jeu, et avant d'y jouer */
  all: Downloads
}

/** Sans les mises à jour qui attendent (Steam en a souvent une dizaine). */
export const withoutQuiet = (all: Downloads): Downloads => Object.fromEntries(Object.entries(all).filter(([, download]) => !download.quiet))

export function useDownloads(): HubDownloads {
  const [all, setAll] = useState<Downloads>({})
  useEffect(() => {
    const stop = window.api.onDownloads(setAll)
    // (la liste n'est envoyée que quand elle change : le hub qui s'ouvre demande où on en est)
    void window.api.getDownloads().then(setAll)
    return stop
  }, [])
  return useMemo(() => ({ downloads: withoutQuiet(all), all }), [all])
}
