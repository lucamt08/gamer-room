// Dans le hub, le verre du volet est une photo du hub (softPhoto.ts). On change une couleur dans « Paramètres » : le hub la prend,
// derrière… et le verre aussi. Une nouvelle photo arrive en fondu par-dessus l'ancienne, une fois les couleurs posées.
import { useEffect, type RefObject } from 'react'
import type { Settings } from '@shared/types'
import { onSettings } from '../settingsStore'
import { softPhoto } from './softPhoto'

/** Les réglages qui changent l'image du hub. */
const SEEN = ['buttonColor', 'backgroundColor', 'classicBackground', 'hubBackdrop', 'carouselStyle', 'carouselPlace'] as const satisfies (keyof Settings)[]
/** Quand la refaire (ms) : les couleurs du fond glissent de l'une à l'autre en 3 secondes, le verre les suit en deux fois. */
const SHOTS = [900, 2900]
const FADE = 800

/** `menu` : la boîte du menu (elle porte la photo, `--gm-photo`). `on` : il est posé sur le hub. */
export function useHubGlass(menu: RefObject<HTMLElement | null>, on: boolean): void {
  useEffect(() => {
    if (!on) return
    let seen: string | null = null
    let turn = 0
    let timers: number[] = []
    const renew = async (mine: number): Promise<void> => {
      const photo = await softPhoto(await window.api.hubGlass(), true)
      const glass = menu.current?.querySelector<HTMLElement>('.gm-panel > .gm-soft')
      if (!photo || !glass || mine !== turn) return
      const next = document.createElement('i')
      next.className = 'gm-soft-next'
      next.style.backgroundImage = `url("${photo}")`
      glass.append(next)
      await next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE, easing: 'ease' }).finished.catch(() => {})
      menu.current?.style.setProperty('--gm-photo', `url("${photo}")`)
      // (l'ancienne ne part qu'une fois la nouvelle dessinée dessous)
      requestAnimationFrame(() => requestAnimationFrame(() => next.remove()))
    }
    const stopTimers = (): void => timers.forEach((timer) => window.clearTimeout(timer))
    const stop = onSettings((settings) => {
      const now = SEEN.map((key) => settings[key]).join()
      const changed = seen !== null && now !== seen
      seen = now
      if (!changed) return
      const mine = ++turn
      stopTimers()
      timers = SHOTS.map((after) => window.setTimeout(() => void renew(mine), after))
    })
    return () => {
      stop()
      stopTimers()
      turn++
    }
  }, [on])
}
