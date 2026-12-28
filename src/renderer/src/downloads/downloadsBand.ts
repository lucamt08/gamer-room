// La case « Téléchargements » du bandeau du hub (floors/bandList.ts, DA principale) : la première à gauche, là seulement
// pendant que des jeux arrivent. On voit où ça en est même en regardant un autre jeu : une flèche dans un anneau qui se
// remplit. Son tiroir : chaque jeu, son pourcentage et le temps qui reste ; en choisir un ouvre sa carte (pour le mettre en pause,
// UpdateCard.tsx) ou y va.
import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { mainDownload, type Downloads } from '@shared/downloads'
import { t } from '@shared/i18n'
import type { Game } from '@shared/types'
import type { BandEntry } from '../floors/bandList'
import type { FloorActions } from '../floors/floorTypes'
import { useLanguage } from '../i18n/language'
import { downloadBadge, downloadGauge, downloadLabel, isDownloadWaiting, timeLeftSentence, updateText } from './downloadTexts'
import { hasDownloadCard } from './useUpdateCard'

/** Le temps de s'effacer une fois tout arrivé (band.css : .is-leaving) */
const LEAVE_MS = 400

export function useDownloadsBand(downloads: Downloads, games: Game[], actions: MutableRefObject<FloorActions>): BandEntry | null {
  const lang = useLanguage()
  const entry = useMemo((): BandEntry | null => {
    const main = mainDownload(downloads)
    const rows = Object.entries(downloads).flatMap(([id, download]) => {
      const game = games.find((g) => g.id === id)
      return game ? [{ game, download }] : []
    })
    if (!main || rows.length === 0) return null
    return {
      id: 'downloads',
      label: downloadBadge(main.download),
      icon: 'download',
      ring: { progress: downloadGauge(main.download) ?? 0, waiting: isDownloadWaiting(main.download), paused: main.download.state === 'paused' },
      badge: rows.length > 1 ? String(rows.length) : undefined,
      items: rows.map(({ game, download }) => ({
        id: `download-${game.id}`,
        label: game.name,
        sub: [download.update ? updateText(download) : downloadLabel(download), timeLeftSentence(download)].filter(Boolean).join(' · '),
        icon: 'download' as const,
        image: game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null,
        progress: download.state === 'queued' ? undefined : downloadGauge(download),
        run: () => (hasDownloadCard(game) ? actions.current.openDownloads(game.id) : actions.current.goToGame(game.id))
      })),
      emptyText: t('Aucun téléchargement')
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
