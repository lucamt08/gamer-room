// L'heure et la durée de la partie, écrites dans les menus en jeu.
import { useEffect, useState } from 'react'
import { locale, t } from '@shared/i18n'

/** L'heure qu'il est, remise à jour chaque seconde (la minute change donc pile au bon moment). */
export function useNow(): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** « 21:47 », ou « 9:47 PM » selon la langue. */
export function clockText(now: number): string {
  return new Date(now).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
}

/** Durée écoulée lisible : « 42 min », « 1 h 05 ». */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return t('{minutes} min', { minutes })
  return t('{heures} h {minutes}', { heures: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, '0') })
}
