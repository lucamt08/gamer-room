// Les mots d'un téléchargement, les mêmes partout dans le hub : le gros bouton, la ligne d'infos sous le jeu, l'avant-lancement,
// la fiche, les jaquettes et le bandeau du haut.

import type { Download } from '@shared/downloads'
import { formatPercent, t } from '@shared/i18n'
import { storeName } from '@shared/launch'
import { formatPlaytime, formatSize } from '@shared/playtime'
import type { Game } from '@shared/types'

/**
 * Le texte du gros bouton : « Jouer », « Installer », ou où en est l'installation (un clic ouvre alors les téléchargements du
 * magasin). `opening` : « Installer » vient d'être cliqué, la fenêtre du magasin arrive (useInstall.ts).
 */
export function playButtonLabel(game: Game, download: Download | undefined, opening = false): string {
  if (opening) return t('Ouverture de {magasin}…', { magasin: storeName(game) })
  if (game.installed !== false) return t('Jouer')
  return download ? downloadLabel(download) : t('Installer')
}

/** Où en est une installation, en quelques mots : « Installation 42 % », « En pause à 42 % »… */
export function downloadLabel({ state, percent }: Download): string {
  switch (state) {
    case 'preparing':
      return t('Préparation…')
    case 'queued':
      return t('En attente')
    case 'paused':
      return percent ? t('En pause à {percent} %', { percent }) : t('En pause')
    case 'finishing':
      return t('Finalisation…')
    case 'downloading':
      return percent === null ? t('Installation…') : t('Installation {installPercent} %', { installPercent: percent })
  }
}

/** La jauge sous le gros bouton (0 à 100), ou undefined : pas de jauge. */
export function downloadGauge(download: Download | undefined): number | undefined {
  if (!download || download.state === 'preparing') return undefined
  if (download.state === 'finishing') return 100
  return download.percent ?? (download.state === 'downloading' ? undefined : 0)
}

/** On attend sans rien voir avancer (le magasin se prépare, ou range les fichiers) : le trait sous le bouton respire. */
export function isDownloadWaiting(download: Download | undefined): boolean {
  return !!download && (download.state === 'preparing' || download.state === 'finishing' || (download.state === 'downloading' && download.percent === null))
}

/** Au-dessus du nom du jeu, dans l'avant-lancement : « Prêt à jouer », « Mise à jour à faire », « À installer »… */
export function readyText(installed: boolean, download: Download | undefined): string {
  if (installed) return download?.update ? updateText(download) : t('Prêt à jouer')
  if (!download) return t('À installer')
  // (le pourcentage est déjà sur le bouton)
  if (download.state === 'paused') return t('En pause')
  if (download.state === 'queued') return t('En attente')
  return t('Installation en cours')
}

/** Sur la jaquette, en tout petit : « 42 % », « En pause », « En attente », « Préparation… ». */
export function downloadBadge({ state, percent }: Download): string {
  if (state === 'paused') return t('En pause')
  if (state === 'queued') return t('En attente')
  if (state === 'preparing') return t('Préparation…')
  if (state === 'finishing') return formatPercent(100)
  return percent === null ? t('Installation…') : formatPercent(percent)
}

/** « 33,6 Go sur 78,2 Go », « 78,2 Go » si rien n'est encore arrivé, ou null si le magasin ne dit pas combien. */
export function downloadedSize(game: Game, { state, doneBytes, totalBytes, percent }: Download): string | null {
  if (state === 'preparing' || state === 'finishing') return null
  // (à défaut, la taille du jeu fait une bonne approximation)
  const total = totalBytes ?? game.sizeBytes
  const done = totalBytes !== null && doneBytes !== null ? doneBytes : total && percent !== null ? (total * percent) / 100 : null
  if (!total || done === null) return null
  const arrived = formatSize(done)
  return arrived ? t('{fait} sur {total}¦téléchargement', { fait: arrived, total: formatSize(total) }) : formatSize(total)
}

/** Le temps qui reste tout seul : « 12 min », « Moins d'une minute » ; null si on ne sait pas (encore). */
export function timeLeft({ secondsLeft }: Download): string | null {
  if (secondsLeft === null) return null
  return secondsLeft < 60 ? t("Moins d'une minute") : formatPlaytime(Math.round(secondsLeft / 60) * 60)
}

/** Le temps qui reste, dans une phrase : « Encore 12 min », « Moins d'une minute ». */
export function timeLeftSentence(download: Download): string | null {
  const left = timeLeft(download)
  if (left === null) return null
  return (download.secondsLeft ?? 0) < 60 ? left : t('Encore {duree}¦temps qui reste', { duree: left })
}

/** Ce qu'on écrit sous le jeu qui s'installe : ce qui est arrivé, et le temps qui reste. */
export function downloadFacts(game: Game, download: Download): string[] {
  return [downloadedSize(game, download), timeLeftSentence(download)].filter((text): text is string => text !== null)
}

/** Un jeu déjà installé que son magasin met à jour, ou qui l'attend : « Mise à jour 42 % », « Mise à jour à faire »… */
export function updateText({ state, percent, quiet }: Download): string {
  if (state === 'paused' && percent) return t('Mise à jour en pause à {percent} %', { percent })
  if ((state === 'paused' || state === 'queued') && quiet) return t('Mise à jour à faire')
  if (state === 'paused') return t('Mise à jour en pause')
  if (state === 'queued') return t('Mise à jour en attente')
  if (state === 'finishing') return t('Mise à jour presque finie')
  return percent === null ? t('Mise à jour en cours') : t('Mise à jour {percent} %', { percent })
}

/** Ce qu'elle a à télécharger, tant que rien n'est arrivé : « 1,2 Go » (null : elle est en route, ou son magasin ne le dit pas). */
export function toDownload({ state, percent, totalBytes }: Download): string | null {
  return (state === 'paused' || state === 'queued') && !percent && totalBytes ? formatSize(totalBytes) : null
}

/** Sous le jeu : « Mise à jour à faire (1,2 Go) ». */
export function updateFact(download: Download): string {
  const size = toDownload(download)
  return size ? t('{texte} ({taille})', { texte: updateText(download), taille: size }) : updateText(download)
}

/** Avance-t-elle en ce moment ? (Un point respire alors à côté de ses mots.) */
export const isUpdateMoving = ({ state }: Download): boolean => state !== 'paused' && state !== 'queued'
