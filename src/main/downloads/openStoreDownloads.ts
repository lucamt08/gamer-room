// Le bouton « Installation 42 % » d'un jeu qui se télécharge : ouvre, dans le panneau, la fenêtre où son magasin montre ses
// téléchargements (pour mettre en pause, reprendre ou annuler). Gamer Room ne le fait pas lui-même.

import { shell } from 'electron'
import { t } from '@shared/i18n'
import type { Game } from '@shared/types'
import { openStorePagePanel } from '../launcherEmbed'
import { openLauncherInPanel } from '../pcGames/launchersOnPc'

export async function openStoreDownloads(game: Game | undefined): Promise<void> {
  if (game?.source === 'epic') return openLauncherInPanel('epic')
  if (game?.source === 'battlenet') return openLauncherInPanel('battlenet')
  if (game?.source === 'riot') return openLauncherInPanel('riot')
  await openStorePagePanel(t('Steam · Téléchargements'), () => shell.openExternal('steam://open/downloads'))
}
