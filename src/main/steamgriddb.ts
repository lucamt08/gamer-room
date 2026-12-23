// Client minimal pour l'API SteamGridDB v2 (https://www.steamgriddb.com/api/v2).
// Documentation : https://www.steamgriddb.com/api/v2
//
// Deux façons de demander :
//  - avec la clé du joueur, s'il en a mis une (gratuite : steamgriddb.com → Préférences → API), lue dans les
//    paramètres locaux (settings.ts), jamais dans le code. Elle passe en premier : elle ne dépend que de lui ;
//  - sinon par le serveur des jaquettes de Gamer Room (server/jaquettes, adresse dans shared/artServer.ts) : mêmes
//    adresses, mais c'est le serveur qui ajoute la clé. L'appli ne la voit jamais.

import { net } from 'electron'
import type { AutoCoverResult, Game, SgdbGame, SgdbGrid, SgdbSearchResult } from '@shared/types'
import { later, t } from '@shared/i18n'
import { ART_SERVER_URL } from '@shared/artServer'
import { getSettings } from './settings'
import { downloadCover, coverPath } from './covers'
import { getGame, guessName, updateGame } from './library'
import {
  fallbackNames,
  isCredibleGame,
  isGenericName,
  isIdenticalGame,
  isSameName,
  nameVariants,
  normalizeName,
  pickBest,
  rankBySimilarity
} from './gameNames'
import { readExeInfo } from './exeInfo'
import { detectLaunchKind } from './launcherDetect'
import { artSearchOff } from './testProfile'
import { rmSync } from 'node:fs'

const API = 'https://www.steamgriddb.com/api/v2'

/** Début du message quand le serveur des jaquettes ne peut pas répondre (voir isFatalArtError). */
const SERVER_TROUBLE = later('Le serveur des jaquettes ne répond pas')

/** Le message quand la clé du joueur est refusée. */
const KEY_REFUSED = later('Clé API SteamGridDB refusée (401). Vérifie-la dans les Paramètres.')

/** Trop de demandes d'un coup au serveur (réponse 429) : on attend ce temps avant de réessayer, 2 fois au plus. */
const SERVER_RETRY_MS = 20_000

/**
 * Peut-on demander des images à SteamGridDB ? Oui avec la clé du joueur, ou par le serveur des jaquettes.
 * Jamais pour les faux jeux du robot testeur (artSearchOff, testProfile.ts).
 */
export function canFetchArt(): boolean {
  if (artSearchOff) return false
  return !!getSettings().steamGridDbApiKey.trim() || !!ART_SERVER_URL
}

/**
 * Cette erreur touche-t-elle TOUTES les demandes (clé du joueur refusée, serveur des jaquettes en panne) ?
 * Alors inutile d'essayer les jeux suivants (coverCatchUp.ts).
 */
export function isFatalArtError(message: string): boolean {
  return message === t(KEY_REFUSED) || message.startsWith(t(SERVER_TROUBLE))
}

/** Demande au serveur des jaquettes. S'il dit « trop de demandes » (premier import d'une grosse bibliothèque), on attend. */
async function fetchFromServer(path: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await net.fetch(`${ART_SERVER_URL}/api/v2${path}`)
    if (response.status !== 429 || attempt >= 2) return response
    await new Promise((resolve) => setTimeout(resolve, SERVER_RETRY_MS))
  }
}

/** Appelle l'API (clé du joueur, sinon serveur des jaquettes) et renvoie le champ `data` de la réponse. */
async function call<T>(path: string): Promise<T> {
  if (!canFetchArt()) throw new Error(t('Aucune clé API SteamGridDB. Ajoute-la dans les Paramètres.'))
  const key = getSettings().steamGridDbApiKey.trim()
  const viaServer = !key

  const response = viaServer
    ? await fetchFromServer(path)
    : await net.fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${key}` } })
  if (!viaServer && response.status === 401) {
    throw new Error(t(KEY_REFUSED))
  }
  // (le serveur répond 502 / 503 quand SA clé ou SteamGridDB a un problème, 429 s'il est débordé)
  if (viaServer && (response.status >= 500 || response.status === 429)) {
    throw new Error(`${t(SERVER_TROUBLE)} (HTTP ${response.status})`)
  }
  if (!response.ok) throw new Error(t('Erreur SteamGridDB (HTTP {status})', { status: response.status }))

  const body = (await response.json()) as { success: boolean; data: T; errors?: string[] }
  if (!body.success) throw new Error(body.errors?.join(', ') || t('Erreur SteamGridDB'))
  return body.data
}

/** Recherche des jeux par nom (autocomplétion). */
export async function searchGames(term: string): Promise<SgdbGame[]> {
  if (!term.trim()) return []
  const data = await call<Array<{ id: number; name: string; release_date?: number }>>(
    `/search/autocomplete/${encodeURIComponent(term.trim())}`
  )
  return data.map((g) => ({
    id: g.id,
    name: g.name,
    year: g.release_date ? new Date(g.release_date * 1000).getFullYear() : null
  }))
}

/**
 * Recherche "intelligente" : si le nom tapé ne donne rien (faute de frappe, nom de fichier,
 * abréviation, mention d'édition...), on essaie des orthographes corrigées une par une
 * (voir gameNames.ts) jusqu'à trouver des résultats, triés du plus ressemblant au moins ressemblant.
 */
export async function smartSearch(term: string): Promise<SgdbSearchResult> {
  const direct = await searchGames(term)
  if (direct.length > 0) return { results: direct, correctedTerm: null }

  for (const variant of nameVariants(term)) {
    const results = await searchGames(variant)
    if (results.length > 0) return { results: rankBySimilarity(term, results), correctedTerm: variant }
  }
  return { results: [], correctedTerm: null }
}

/** Récupère les jaquettes au format boîte verticale (600x900) d'un jeu SteamGridDB. */
export async function getGrids(sgdbGameId: number): Promise<SgdbGrid[]> {
  const data = await call<Array<{ id: number; url: string; thumb: string; width: number; height: number }>>(
    `/grids/game/${sgdbGameId}?dimensions=600x900&types=static`
  )
  return data.map(({ id, url, thumb, width, height }) => ({ id, url, thumb, width, height }))
}

/**
 * La meilleure jaquette CARRÉE d'un jeu SteamGridDB (512x512 ou 1024x1024), ou null.
 * Pour les tuiles carrées de la DA « Pop » (squareCover.ts).
 */
export async function getFirstSquareGrid(sgdbGameId: number): Promise<string | null> {
  const data = await call<Array<{ url: string }>>(`/grids/game/${sgdbGameId}?dimensions=512x512,1024x1024&types=static`)
  return data[0]?.url ?? null
}

/**
 * La première image d'un type (« heroes » = grande image de fond, « logos » = titre du jeu sur fond transparent)
 * d'un jeu SteamGridDB, ou null. Pour l'accueil (gameArt.ts).
 */
export async function getFirstArt(kind: 'heroes' | 'logos', sgdbGameId: number): Promise<string | null> {
  const data = await call<Array<{ url: string }>>(`/${kind}/game/${sgdbGameId}?types=static`)
  return data[0]?.url ?? null
}

/** Une grande image ANIMÉE d'un jeu (WEBP ou APNG animé), telle que SteamGridDB la décrit. */
export interface SgdbAnimatedHero {
  url: string
  width: number
  height: number
  /** Images à caractère adulte, ou qui clignotent fort (risque pour les personnes épileptiques). */
  nsfw: boolean
  epilepsy: boolean
}

/** Les grandes images animées d'un jeu (les mieux notées d'abord, comme SteamGridDB les donne). */
export async function getAnimatedHeroes(sgdbGameId: number): Promise<SgdbAnimatedHero[]> {
  const data = await call<Array<Partial<SgdbAnimatedHero>>>(`/heroes/game/${sgdbGameId}?types=animated`)
  return data
    .filter((h): h is Partial<SgdbAnimatedHero> & { url: string } => typeof h.url === 'string')
    .map((h) => ({ url: h.url, width: h.width ?? 0, height: h.height ?? 0, nsfw: !!h.nsfw, epilepsy: !!h.epilepsy }))
}

/** Télécharge une jaquette, la met en cache et l'associe au jeu. */
export async function setCover(gameId: string, gridUrl: string, sgdbGameId: number): Promise<Game> {
  const game = getGame(gameId)
  if (!game) throw new Error(t('Jeu introuvable.'))
  const fileName = await downloadCover(gridUrl, gameId)
  // On supprime l'ancienne jaquette du cache
  if (game.coverFile) rmSync(coverPath(game.coverFile), { force: true })
  return updateGame(gameId, { coverFile: fileName, steamGridDbId: sgdbGameId })
}

/** Cherche un jeu SteamGridDB par son numéro Steam. Renvoie null s'il est inconnu. */
export async function findBySteamId(appId: number): Promise<SgdbGame | null> {
  try {
    const g = await call<{ id: number; name: string; release_date?: number }>(`/games/steam/${appId}`)
    return { id: g.id, name: g.name, year: g.release_date ? new Date(g.release_date * 1000).getFullYear() : null }
  } catch {
    return null
  }
}

/**
 * Noms possibles du VRAI jeu quand on passe par un launcher ou un relais :
 * indices trouvés dans la config du launcher (Longshot), puis carte d'identité et dossier du vrai .exe.
 */
function realGameNames(game: Game): string[] {
  if (game.launchKind !== 'launcher' && game.launchKind !== 'relay') return []
  const hints = detectLaunchKind(game.exePath).nameHints.map(normalizeName)
  const fromRealExe = game.realExePath ? fallbackNames(game.realExePath, readExeInfo(game.realExePath)) : []
  return [...hints, ...fromRealExe].filter((name) => name && !isGenericName(name))
}

/** Le nom du jeu a-t-il été donné par son magasin (Steam, Epic, Battle.net, Riot, GOG) ? Il est alors déjà le bon. */
function isNamedByStore(game: Game): boolean {
  return !!game.steamAppId || game.launchKind === 'steam' || game.launchKind === 'store' || (!!game.source && game.source !== 'pc')
}

/**
 * Le nom actuel du jeu est-il celui du launcher plutôt que celui du jeu ?
 * Ex. "Longshot" (LongshotLauncher.exe), "REDprelauncher", "b1", "launcher".
 */
export function nameComesFromLauncher(game: Game, info = readExeInfo(game.exePath)): boolean {
  if (isNamedByStore(game)) return false
  if (isGenericName(game.name)) return true
  if (game.launchKind !== 'launcher' && game.launchKind !== 'relay') return false
  return isSameName(game.name, guessName(game.exePath)) || (!!info.productName && isSameName(game.name, info.productName))
}

/**
 * Cherche le jeu correspondant à UN nom.
 * `match` = le jeu trouvé avec certitude (même nom à la mise en forme près, ou un seul résultat
 * pour le nom exact), sinon null ; `results` = tous les jeux trouvés.
 */
async function findMatch(name: string): Promise<{ match: SgdbGame | null; results: SgdbGame[] }> {
  const { results, correctedTerm } = await smartSearch(name)
  const exact = results.filter((r) => isSameName(r.name, name))
  // 1. un seul jeu au nom identique ; 2. un seul résultat pour le nom exact ;
  // 3. sinon, le plus ressemblant si c'est clair (voir pickBest dans gameNames.ts)
  const match =
    exact.length === 1 ? exact[0] : !correctedTerm && results.length === 1 ? results[0] : pickBest(name, results)
  return { match, results }
}

/**
 * Recherche automatique de jaquette, lancée juste après l'ajout d'un jeu :
 *  1. on lit la carte d'identité du .exe (nom du produit, éditeur) et on garde l'éditeur ;
 *  2. on cherche avec le nom du jeu, SAUF s'il ne veut rien dire ("launcher", "game"...) ;
 *  3. si ce nom est introuvable, on essaie les autres noms possibles : nom du produit écrit
 *     dans le .exe, puis nom du dossier (voir fallbackNames dans gameNames.ts). Ceux-là sont devinés : le jeu trouvé
 *     doit porter exactement ce nom, sinon un jeu inconnu recevait le nom et la jaquette d'un autre
 *     (« Desktop » → « Desktop Dungeons ») ;
 *  4. dès qu'un jeu est trouvé avec certitude → on applique sa première jaquette et on renomme
 *     le jeu avec son nom officiel ("launcher" devient "The Last of Us Part I"), sauf si le joueur a écrit
 *     lui-même le nom ;
 *  5. sinon, plusieurs résultats possibles → on renvoie la liste, l'interface demande à l'utilisateur ;
 *     aucun résultat / pas de clé ni de serveur des jaquettes → la boîte générique reste affichée.
 * Cas particuliers :
 *  - jeu Steam : on demande directement le jeu par son numéro Steam (résultat exact) ;
 *  - jeu d'un magasin : son nom est déjà le bon, on n'en essaie pas d'autre (son .exe est celui du magasin) ;
 *  - launcher ou relais : on cherche d'abord avec les noms du VRAI jeu (son .exe, la config du launcher),
 *    surtout si le nom actuel est celui du launcher ("Longshot" → "The Legend of Zelda: Ocarina of Time").
 */
export async function autoCover(gameId: string): Promise<AutoCoverResult> {
  const game = getGame(gameId)
  if (!game) return { status: 'error', message: t('Jeu introuvable.') }

  // L'éditeur servira plus tard (fiche d'infos du jeu). Pour un launcher, on préfère celui du vrai jeu.
  const info = readExeInfo(game.exePath)
  const publisher = (game.realExePath && readExeInfo(game.realExePath).publisher) || info.publisher
  if (publisher && !game.publisher) updateGame(gameId, { publisher })

  if (!canFetchArt()) return { status: 'no-key' }

  try {
    // Jeu Steam : SteamGridDB le connaît par son numéro Steam
    if (game.steamAppId) {
      const steamMatch = await findBySteamId(game.steamAppId)
      const grids = steamMatch ? await getGrids(steamMatch.id) : []
      if (steamMatch && grids.length > 0) {
        return { status: 'applied', game: await setCover(gameId, grids[0].url, steamMatch.id) }
      }
    }

    const real = realGameNames(game)
    const own = fallbackNames(game.exePath, info)
    // Pour un launcher, son propre nom ("REDlauncher", "Longshot Launcher") n'aide pas : on garde les noms du vrai jeu
    const guessed = isNamedByStore(game) ? [] : game.launchKind === 'launcher' && real.length > 0 ? real : [...real, ...own]
    const fromLauncher = nameComesFromLauncher(game, info)
    // Déjà essayé ? « GTA5 » et « Grand Theft Auto V » sont le même nom, mais SteamGridDB ne répond pas pareil : on essaie
    // les deux. Pas pour un launcher : « Longshot Launcher » ne doit pas revenir quand on écarte « Longshot ».
    const alreadyTried = (name: string): boolean =>
      fromLauncher ? isSameName(name, game.name) : name.toLowerCase() === normalizeName(game.name).toLowerCase()
    const others = guessed.filter(
      (name, index, list) => !alreadyTried(name) && list.findIndex((n) => isSameName(n, name)) === index
    )
    const candidates = fromLauncher ? others : [game.name, ...others]
    // Le nom vient-il du .exe ou du dossier ? Sinon le joueur l'a écrit lui-même : on ne le remplace pas par un autre.
    const isAutomaticName = fromLauncher || [guessName(game.exePath), ...own].some((name) => isSameName(name, game.name))

    /** Le jeu trouvé avec ce nom est-il assez sûr ? (launcher : on cherche large, son nom à lui ne veut rien dire) */
    const isSure = (name: string, found: SgdbGame): boolean => {
      if (fromLauncher || real.includes(name)) return true
      return name === game.name ? isCredibleGame(name, found.name) : isIdenticalGame(name, found.name)
    }

    let firstResults: SgdbGame[] = []
    for (const name of candidates) {
      const { match, results } = await findMatch(name)
      if (!match || !isSure(name, match)) {
        if (firstResults.length === 0) firstResults = results
        continue
      }

      const grids = await getGrids(match.id)
      if (grids.length === 0) continue
      let updated = await setCover(gameId, grids[0].url, match.id)
      // Nom officiel : "HorizonForbiddenWest" devient "Horizon Forbidden West",
      // et un nom trouvé autrement ("launcher" → "The Last of Us Part I") remplace l'ancien.
      const foundElsewhere = name !== game.name
      if (match.name !== game.name && ((foundElsewhere && isAutomaticName) || isSameName(match.name, game.name))) {
        updated = updateGame(gameId, { name: match.name })
      }
      return { status: 'applied', game: updated }
    }
    return firstResults.length > 0 ? { status: 'multiple', results: firstResults } : { status: 'none' }
  } catch (error) {
    return { status: 'error', message: (error as Error).message }
  }
}
