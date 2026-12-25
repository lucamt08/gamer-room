// Le magasin n'est pas encore prêt : pourquoi ? Les mêmes mots dans le panneau vide (PanelWaiting.tsx) et dans la carte
// « Installer », avant que le magasin ait ouvert sa boîte (InstallCard.tsx).

import type { LauncherPanelState } from '@shared/types'
import { t } from '@shared/i18n'

/** « Steam démarre… », ou null : rien de particulier, il est ouvert. */
export function storeStatus({ store, restarting, wasFrozen, starting }: LauncherPanelState): string | null {
  if (restarting) return t('{store} redémarre (une mise à jour, sûrement)…', { store })
  if (wasFrozen) return t('{store} était bloqué : Gamer Room le redémarre…', { store })
  return starting ? t('{store} démarre…', { store }) : null
}
