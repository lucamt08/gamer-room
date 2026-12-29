// La case « Téléchargements » du bandeau du hub (floors/bandList.ts, DA principale) : la première à gauche, là seulement
// pendant que des jeux arrivent. On voit où ça en est même en regardant un autre jeu : une flèche dans un anneau qui se
// remplit. Elle ouvre la page « Téléchargements » (fullpage/DownloadsPage.tsx) : chaque jeu, son pourcentage, le temps qui reste.
import { useEffect, useMemo, useState } from 'react'
import { mainDownload, type Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import type { BandEntry } from '../floors/bandList'
import { useLanguage } from '../i18n/language'
import { openPage } from '../panels/openPage'
import { downloadBadge, downloadGauge, isDownloadWaiting } from './downloadTexts'

/** Le temps de s'effacer une fois tout arrivé (band.css : .is-leaving) */
const LEAVE_MS = 400

export function useDownloadsBand(downloads: Downloads, games: Game[]): BandEntry | null {
  const lang = useLanguage()
  const entry = useMemo((): BandEntry | null => {
    const main = mainDownload(downloads)
    const count = Object.keys(downloads).filter((id) => games.some((game) => game.id === id)).length
    if (!main || count === 0) return null
    return {
      id: 'downloads',
      label: downloadBadge(main.download),
      icon: 'download',
      ring: { progress: downloadGauge(main.download) ?? 0, waiting: isDownloadWaiting(main.download), paused: main.download.state === 'paused' },
      badge: count > 1 ? String(count) : undefined,
      run: () => openPage('download')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [downloads, games, lang])

  // Tout est arrivé : la case s'efface doucement avant de s'en aller
  const [last, setLast] = useState<BandEntry | null>(null)
  useEffect(() => {
    if (entry) {
      setLast({ ...entry, leaving: true })
      return
    }
    const timer = setTimeout(() => setLast(null), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [entry])
  return entry ?? last
}
