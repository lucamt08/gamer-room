// Règles communes de la Collection (main et interface) : reconnaître le même jeu entre le PC et la PlayStation.
//
// Sony ajoute des mots à ses noms de jeux : « It Takes Two PS4™ & PS5™ », « EA SPORTS FC™ 26 Trophies »,
// « … Digital Deluxe Edition ». On les retire avant de comparer avec les noms des jeux du PC (gameKey de
// duplicates.ts) : « Red Dead Redemption 2 » sur PS4 et sur Steam deviennent ainsi le même jeu.
// Deux jeux vraiment différents restent séparés (« The Last of Us Remastered » ≠ « The Last of Us Part I »).

import { gameKey } from './duplicates'

/** Mots ajoutés par Sony, retirés du nom (sans toucher au vrai nom du jeu). */
const SONY_EXTRAS = [
  /\b(?:for\s+)?ps[45]\s*(?:&|and|\/)\s*ps[45]\b/gi, // « PS4 & PS5 », « for PS4/PS5 »
  /\bplaystation\s*(?:®|™)?\s*[45]\s*(?:edition)?\b/gi, // « PlayStation®4 Edition »
  /\bps[45]\s*(?:™)?\s*(?:edition|version)?\b/gi, // « PS5™ », « PS4 Edition »
  /\btrophies\b/gi, // listes de trophées : « … Trophies »
  /\b(?:digital\s+)?(?:deluxe|standard)\s+edition\b/gi,
  /\bdigital\s+edition\b/gi
]

/** Nom propre pour l'affichage et la recherche de jaquette : « It Takes Two PS4™ & PS5™ » → « It Takes Two ». */
export function cleanPsnName(name: string): string {
  let clean = name.replace(/[™®]/g, '')
  for (const extra of SONY_EXTRAS) clean = clean.replace(extra, ' ')
  return clean.replace(/\s*[-–:]\s*$/, '').replace(/\s+/g, ' ').trim() || name.trim()
}

/** Clé qui reconnaît le même jeu dans la Collection, quelle que soit la plateforme. */
export function collectionKey(name: string): string {
  return gameKey(cleanPsnName(name))
}
