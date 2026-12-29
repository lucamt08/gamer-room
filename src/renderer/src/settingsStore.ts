// Les réglages de cette fenêtre, au même endroit pour toutes les pages qui les montrent ou les changent (panels/settings/).
// Un changement se voit TOUT DE SUITE, puis s'enregistre : seulement le morceau changé, jamais tout l'objet (le main
// relancerait la priorité du bouton Xbox / PS, les jaquettes…). Les autres fenêtres le reçoivent par onSettingsChanged.
import { useSyncExternalStore } from 'react'
import type { Settings } from '@shared/types'
import { cleanError } from './utils'

/** 'typing' : un champ de texte, enregistré quand on arrête d'écrire ; 'now' : sans la petite attente (la langue). */
export type SaveMode = 'typing' | 'now'

let current: Settings | null = null
const listeners = new Set<() => void>()
/** Ce qui est déjà à l'écran, mais pas encore enregistré. */
let waiting: Partial<Settings> = {}
let timer = 0
let started = false
/** Un changement que le programme a refusé (un raccourci déjà pris par une autre appli…), et pourquoi. */
let refused: { key: string; why: string } | null = null

function show(next: Settings): void {
  current = next
  for (const listener of [...listeners]) listener()
}

function start(): void {
  if (started) return
  started = true
  // (ce qui attend encore d'être enregistré passe devant une réponse plus ancienne)
  const adopt = (settings: Settings): void => show({ ...settings, ...waiting })
  void window.api.getSettings().then(adopt)
  window.api.onSettingsChanged(adopt)
}

function subscribe(listener: () => void): () => void {
  start()
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Les réglages du moment (null : pas encore lus). */
export const useSettings = (): Settings | null => useSyncExternalStore(subscribe, () => current)

/** Un seul réglage (undefined : pas encore lu) : rien ne se redessine quand un autre change. */
export const useSetting = <K extends keyof Settings>(key: K): Settings[K] | undefined => useSyncExternalStore(subscribe, () => current?.[key])

/** Pourquoi ce réglage vient d'être refusé (null : tout va bien) : sa ligne le dit. Oublié dès qu'on le change à nouveau. */
export const useRefusal = (key?: keyof Settings): string | null => useSyncExternalStore(subscribe, () => (refused?.key === key ? (refused?.why ?? null) : null))

/** Appelé à chaque changement, d'où qu'il vienne (App.tsx : le hub les applique). */
export function onSettings(apply: (settings: Settings) => void): () => void {
  const listener = (): void => {
    if (current) apply(current)
  }
  const stop = subscribe(listener)
  listener()
  return stop
}

export function changeSettings(patch: Partial<Settings>, mode?: SaveMode): void {
  start()
  if (refused && refused.key in patch) refused = null
  waiting = { ...waiting, ...patch }
  if (current) show({ ...current, ...patch })
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void saveNow(), mode === 'now' ? 0 : mode === 'typing' ? 900 : 250)
}

/** La fenêtre Paramètres des DA de test (SettingsPanel.tsx) enregistre elle-même : elle dit ce qui a changé. */
export function noteSaved(saved: Settings): void {
  if (started) show({ ...saved, ...waiting })
}

/** Enregistre tout de suite ce qui attend. */
export function saveNow(): Promise<void> {
  window.clearTimeout(timer)
  const patch = waiting
  waiting = {}
  return Object.keys(patch).length === 0 ? Promise.resolve() : send(patch)
}

async function send(patch: Partial<Settings>): Promise<void> {
  try {
    show({ ...(await window.api.saveSettings(patch)), ...waiting })
  } catch (error) {
    const keys = Object.keys(patch) as (keyof Settings)[]
    // (un refus n'emporte pas les autres changements : un par un)
    if (keys.length > 1) {
      for (const key of keys) await send({ [key]: patch[key] })
      return
    }
    // (la vraie valeur revient à l'écran)
    refused = { key: keys[0], why: cleanError(error) }
    show({ ...(await window.api.getSettings()), ...waiting })
  }
}
