// Ce que le joueur demande pour un téléchargement :
//  - le mettre en route ou en pause (carte « Mise à jour », UpdateCard.tsx) : seul Steam se laisse faire (steamButton.ts) ;
//  - voir où son magasin montre ses téléchargements, dans le panneau (pour les autres magasins, et pour annuler).

import { shell } from 'electron'
import type { DownloadOrder } from '@shared/downloads'
import { t } from '@shared/i18n'
import type { Game } from '@shared/types'
import { openStorePagePanel } from '../launcherEmbed'
import { openLauncherInPanel } from '../pcGames/launchersOnPc'
import { noteOrder, simulateOrder } from './downloads'
import { orderSteam, steamGamePage } from './steamButton'

/**
 * Met ce téléchargement en route, ou en pause. Vrai : c'est fait. Faux : Steam n'a pas répondu, et la page du jeu s'ouvre dans le
 * panneau (le joueur appuie lui-même sur son bouton).
 */
export async function controlDownload(game: Game, order: DownloadOrder): Promise<boolean> {
  if (simulateOrder(game.id, order)) return true
  if (!game.steamAppId) {
    await openStoreDownloads(game)
    return false
  }
  const done = await orderSteam(game, order)
  noteOrder(game)
  if (!done) await openStorePagePanel(`Steam · ${game.name}`, () => shell.openExternal(steamGamePage(game)))
  return done
}

export async function openStoreDownloads(game: Game | undefined): Promise<void> {
  if (game?.source === 'epic') return openLauncherInPanel('epic')
  if (game?.source === 'battlenet') return openLauncherInPanel('battlenet')
  if (game?.source === 'riot') return openLauncherInPanel('riot')
  await openStorePagePanel(t('Steam · Téléchargements'), () => shell.openExternal('steam://open/downloads'))
}
