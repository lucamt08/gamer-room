// LA VALISE du rideau (shared/film.ts) : de quoi dessiner la même image que le hub. Le hub la prépare, le processus principal
// la porte au rideau (ipc.ts). La dernière est gardée : un rideau qui vient d'être créé, ou rechargé, la reçoit aussitôt.
import type { FilmKit } from '@shared/film'

let last: FilmKit | null = null

export const keepKit = (kit: FilmKit): void => void (last = kit)
export const lastKit = (): FilmKit | null => last
