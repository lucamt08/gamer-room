// QUELLE partie est en place dans chaque jeu (celle de quel joueur), et la partie « actuelle » de chaque joueur.
// Rangé dans userData\sauvegardes-en-place.json : { [gameId]: { player, current: { [joueur]: point } } }.
//
// Un jeu ne lit qu'une partie à la fois : celle qui est dans ses dossiers. Quand un joueur la quitte (un autre joueur
// lance le jeu), elle est rangée dans un point à lui, et ce point devient sa partie actuelle : c'est elle que « Jouer »
// lui remettra la prochaine fois. Un jeu jamais vu ici : sa partie est celle du premier joueur (compte-1).

import { FIRST_PLAYER } from '@shared/saves'
import { readJson, writeJson } from '../jsonStore'

const FILE = 'sauvegardes-en-place.json'

interface GamePlace {
  /** Le joueur dont la partie est dans les dossiers du jeu. */
  player: string
  /** Pour chaque joueur, le point qui est sa partie actuelle (quand elle n'est pas en place). */
  current: Record<string, string>
}

function readAll(): Record<string, GamePlace> {
  return readJson<Record<string, GamePlace>>(FILE, {})
}

function placeOf(gameId: string): GamePlace {
  const place = readAll()[gameId]
  return { player: typeof place?.player === 'string' ? place.player : FIRST_PLAYER, current: { ...(place?.current ?? {}) } }
}

function write(gameId: string, place: GamePlace): void {
  writeJson(FILE, { ...readAll(), [gameId]: place })
}

/** Le joueur dont la partie est dans les dossiers de ce jeu. */
export function playerInPlace(gameId: string): string {
  return placeOf(gameId).player
}

/** Le point qui est la partie actuelle de ce joueur pour ce jeu (null = son dernier point). */
export function currentPointOf(gameId: string, player: string): string | null {
  return placeOf(gameId).current[player] ?? null
}

/** La partie de `player` est maintenant dans les dossiers du jeu. */
export function setPlayerInPlace(gameId: string, player: string): void {
  write(gameId, { ...placeOf(gameId), player })
}

/** La partie actuelle de `player` est ce point (rangée, ou remise en place). */
export function setCurrentPointOf(gameId: string, player: string, pointId: string): void {
  const place = placeOf(gameId)
  write(gameId, { ...place, current: { ...place.current, [player]: pointId } })
}
