// La langue de Gamer Room, et comment la dire aux sites qui donnent les fiches des jeux (Steam).
//
// Pour l'instant, l'interface n'existe qu'en français. Mais Steam renvoie la fiche d'un jeu DANS LA LANGUE
// DEMANDÉE : description, genres, avis… et même la bande-annonce, quand l'éditeur en a fait une par langue
// (ex. The Witcher 3 : « Bande-annonce de lancement officielle » en français, « Official Launch Trailer » en
// anglais, ce sont deux vidéos différentes). Toutes les demandes à Steam passent donc par ce fichier : le jour
// où l'appli sera traduite, il suffira que appLanguage() renvoie la langue choisie par le joueur.

import { app } from 'electron'

/** Les langues que Gamer Room saura parler (code court, comme « fr »). */
export type AppLanguage = 'fr' | 'en' | 'de' | 'es' | 'it' | 'pt'

/** Le nom de chaque langue pour Steam (paramètre « l= » de ses adresses). */
const STEAM_LANGUAGES: Record<AppLanguage, string> = {
  fr: 'french',
  en: 'english',
  de: 'german',
  es: 'spanish',
  it: 'italian',
  pt: 'portuguese'
}

/** La langue de l'appli. Toujours le français pour l'instant (pas encore de choix dans les Paramètres). */
export function appLanguage(): AppLanguage {
  return 'fr'
}

/** La langue de l'appli, comme Steam l'écrit : « french », « english »… */
export function steamLanguage(): string {
  return STEAM_LANGUAGES[appLanguage()]
}

/**
 * Le pays du joueur, celui de Windows (ex. « FR » ; « US » si inconnu). Steam en a besoin pour la recherche
 * et pour choisir la classification d'âge du pays (PEGI en Europe, ESRB aux États-Unis, USK en Allemagne…).
 */
export function playerCountry(): string {
  return app.getLocaleCountryCode() || 'US'
}
