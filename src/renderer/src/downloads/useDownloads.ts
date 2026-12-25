// Les téléchargements en cours, tous magasins confondus (main/downloads/downloads.ts) : numéro du jeu → où il en est.

import { useEffect, useState } from 'react'
import type { Downloads } from '@shared/downloads'

export function useDownloads(): Downloads {
  const [downloads, setDownloads] = useState<Downloads>({})
  useEffect(() => {
    const stop = window.api.onDownloads(setDownloads)
    // (la liste n'est envoyée que quand elle change : le hub qui s'ouvre demande où on en est)
    void window.api.getDownloads().then(setDownloads)
    return stop
  }, [])
  return downloads
}
