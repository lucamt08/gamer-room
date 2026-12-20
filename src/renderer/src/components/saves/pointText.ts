// Les mots des points de sauvegarde (avant-lancement, StagePoints.tsx) : « Hier · 23 h 47 », « hier, 23 h 47 »…

import type { SavePoint } from '@shared/saves'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** « 23 h 47 » */
export function hourText(date: Date): string {
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`
}

/** « Aujourd'hui », « Hier », « Jeudi » (cette semaine), sinon « 27 nov. » (ou « 27 nov. 2025 »). */
function dayText(date: Date, now = new Date()): string {
  const startOf = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(now) - startOf(date)) / 86_400_000)
  if (days === 0) return 'Aujourd’hui'
  if (days === 1) return 'Hier'
  if (days > 1 && days < 7) return DAYS[date.getDay()]
  const year = date.getFullYear() !== now.getFullYear() ? ` ${date.getFullYear()}` : ''
  return `${date.getDate()} ${MONTHS[date.getMonth()]}${year}`
}

/** Titre d'une carte : « Hier · 23 h 47 ». */
export function pointWhen(point: SavePoint): string {
  const date = new Date(point.createdAt)
  return `${dayText(date)} · ${hourText(date)}`
}

/** Dans une phrase : « hier, 23 h 47 », « aujourd’hui, 18 h 02 », « le 27 nov., 19 h 12 ». */
export function pointWhenInSentence(point: SavePoint): string {
  const date = new Date(point.createdAt)
  const day = dayText(date)
  const lower = /^\d/.test(day) ? `le ${day}` : day.charAt(0).toLowerCase() + day.slice(1)
  return `${lower}, ${hourText(date)}`
}

/** Le point est-il la partie gardée avant un retour (encore protégée) ? */
export function isKeptBeforeRestore(point: SavePoint): boolean {
  return point.keptUntil !== null && new Date(point.keptUntil).getTime() > Date.now()
}

/** Son nom : celui donné par le joueur, sinon « Avant le retour » pour la partie gardée avant un retour. */
export function pointName(point: SavePoint): string {
  if (point.name) return point.name
  return point.kind === 'before-restore' || isKeptBeforeRestore(point) ? 'Avant le retour' : ''
}
