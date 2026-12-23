// Le TRI des jeux que Gamer Room propose (Magasin et Nouveautés) : pas de jeux sexuels, pas de jeux « trolls » ou
// politiques sur de vraies personnes, pas de jeux bizarres faits pour choquer.
//
// Pourquoi ce fichier : Steam a ses propres étiquettes « pour adultes », mais c'est le créateur du jeu qui les coche.
// « Love Love Netanyahu » n'en avait aucune, et il était 5e dans « À venir ». Les MOTS-CLÉS (« tags ») du même jeu,
// eux, disaient tout : « Hentai », « Sexual Content », « Political Sim ». On regarde donc les deux, et le nom.
//
// Deux niveaux :
//  - INTERDIT (isUnwanted…) : jamais montré, même dans la recherche ;
//  - DOUTEUX (isDoubtful) : jamais PROPOSÉ dans une liste, mais trouvable en tapant son nom. Un doute ne doit pas
//    empêcher de trouver un vrai jeu.
//
// ⚠️ L'ordre des mots-clés compte : Steam les donne du plus fort au plus faible. Cyberpunk 2077, The Witcher 3 ou
// GTA V portent aussi « Nudity » ou « Sexual Content » : un jeu très CONNU (beaucoup d'avis) n'est donc jamais
// « douteux ». Et tout à la fin de la liste, ce sont souvent des blagues de joueurs (« Hentai » sur NBA 2K27).
// Le mot-clé « LGBTQ+ » n'est pas un critère, et ne doit pas le devenir : ce n'est pas un contenu sexuel.
//
// Un jeu gênant passe quand même ? Ajouter son nom dans HIDDEN_NAMES.

import { gameKey } from '@shared/duplicates'

/** Ce que Steam dit d'un jeu, et qui sert au tri (une partie de StoreItem, news/steamNews.ts). */
export interface GameLabels {
  name?: string
  /** Étiquettes cochées par le créateur (1 : un peu de nudité, 3 : réservé aux adultes, 4 : nudité fréquente…) */
  content_descriptorids?: number[]
  /** Mots-clés, du plus fort au plus faible (demandés avec include_tag_count) */
  tags?: { tagid?: number }[]
  /** Avis des joueurs (demandés avec include_reviews) */
  reviews?: { summary_filtered?: { review_count?: number } }
}

/** Les étiquettes du créateur qu'on ne montre jamais (3 : contenu sexuel pour adultes, 4 : nudité ou sexe fréquents) */
const ADULT_DESCRIPTORS = [3, 4]
/** L'étiquette « un peu de nudité ou de contenu sexuel » : ne suffit pas toute seule (The Witcher 3 la porte) */
const SOME_NUDITY = 1

/** Numéros des mots-clés de Steam (liste complète : IStoreService/GetTagList) */
const TAG = {
  hentai: 9130,
  sexualContent: 12095,
  sexualThemes: 40500,
  nudity: 6650,
  datingSim: 9551,
  memes: 10397,
  satire: 1651,
  politicalSim: 26921
}

/** « Hentai » compte jusqu'à cette place : plus loin, c'est une blague de joueurs. */
const HENTAI_RANK = 15
/** À partir de ce nombre d'avis, un jeu est connu : ses mots-clés ne le rendent plus « douteux ». */
const WELL_KNOWN_REVIEWS = 5000

/** De vraies personnes (politique, faits divers) : dans le NOM d'un jeu, c'est un jeu troll ou politique. */
const REAL_PEOPLE =
  /\b(netanyahu|trump(?! cards?\b)|biden|obama|kamala|elon musk|charlie kirk|macron|le pen|bardella|zemmour|melenchon|sarkozy|putin|zelensk(y|yy|iy)|erdogan|khamenei|xi jinping|kim jong|bin laden|ben laden|epstein|hitler|mussolini|stalin|staline)\b/

/** Mots crus dans le nom. (Pas « sexy » : The Sexy Brutale est un vrai jeu d'enquête.) */
const CRUDE_WORDS =
  /\b(sex|sexe|porno?|pornstars?|hentai|ecchi|nsfw|erotic|erotique|orgy|orgie|bdsm|milfs?|boobs?|tits|penis|futanari|waifus?|gooners?|gooning|strip poker|fuck\w*)\b/

/** Jeux cachés à la main : ceux que les règles laissent passer (Instant Gaming ne donne aucune étiquette). */
const HIDDEN_NAMES = new Set(['House Party', 'HuniePop', 'HuniePop 2: Double Date', 'HunieCam Studio', 'Subverse'].map(gameKey))

/** Les mots-clés de GOG (« slug ») réservés aux jeux pour adultes. « sexual-content » n'y est pas : The Witcher 3 l'a. */
const GOG_ADULT_TAGS = ['nsfw', 'hentai']

/** INTERDIT d'après son nom seul : mot cru, vraie personne, ou caché à la main. Marche pour tous les magasins. */
export function isUnwantedName(name: string): boolean {
  const key = gameKey(name) // (sans majuscules, accents ni ponctuation : « Mélenchon » → « melenchon »)
  return REAL_PEOPLE.test(key) || CRUDE_WORDS.test(key) || HIDDEN_NAMES.has(key)
}

/** Place d'un mot-clé (1 = le plus fort), ou Infinity si le jeu ne l'a pas. */
function rank(game: GameLabels, ...tagIds: number[]): number {
  const index = (game.tags ?? []).findIndex((tag) => tagIds.includes(tag.tagid ?? 0))
  return index < 0 ? Infinity : index + 1
}

/** INTERDIT (jeu Steam) : jamais montré, même dans la recherche. */
export function isUnwanted(game: GameLabels): boolean {
  if (isUnwantedName(game.name ?? '')) return true
  if (game.content_descriptorids?.some((id) => ADULT_DESCRIPTORS.includes(id))) return true
  return rank(game, TAG.hentai) <= HENTAI_RANK
}

/** DOUTEUX (jeu Steam peu connu) : jamais proposé dans une liste, mais trouvable par la recherche. */
export function isDoubtful(game: GameLabels): boolean {
  if ((game.reviews?.summary_filtered?.review_count ?? 0) >= WELL_KNOWN_REVIEWS) return false
  // Le sexe ou la nudité est dans ce qui le décrit le mieux
  if (rank(game, TAG.sexualContent, TAG.sexualThemes, TAG.nudity) <= 5) return true
  // Un jeu de drague avant tout, avec de la nudité
  if (rank(game, TAG.datingSim) <= 3 && game.content_descriptorids?.includes(SOME_NUDITY)) return true
  // Un jeu « blague »
  if (rank(game, TAG.memes) <= 10) return true
  // La politique tournée en dérision (un vrai jeu de stratégie politique n'est pas concerné)
  return rank(game, TAG.politicalSim) <= 10 && rank(game, TAG.satire) <= 10
}

/** INTERDIT (jeu GOG), d'après son nom et ses mots-clés. */
export function isUnwantedOnGog(name: string, tagSlugs: string[]): boolean {
  return isUnwantedName(name) || tagSlugs.some((slug) => GOG_ADULT_TAGS.includes(slug))
}
