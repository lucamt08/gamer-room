// Ouvrir une appli de musique ou de vocal du PC (Deezer, Discord…) : sa fenêtre arrive dans Gamer Room (main/mediaApps.ts), et on
// dit ce qui se passe quand ce n'est pas elle qui arrive.
import type { MediaApp } from '@shared/types'
import { t } from '@shared/i18n'

export async function openApp({ id, name }: Pick<MediaApp, 'id' | 'name'>, say: (text: string) => void): Promise<void> {
  const opened = await window.api.openMediaApp(id).catch(() => false as const)
  if (!opened) say(t("Impossible d'ouvrir {name}.", { name }))
  else if (opened === 'store') say(t("{name} n'est pas installé : voici sa page du Microsoft Store.", { name }))
}
