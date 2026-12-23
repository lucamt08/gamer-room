// Le MAGASIN : trouver un jeu à acheter, voir sa fiche, et choisir où l'acheter (le launcher, ou un site de clés).
// Ce fichier rassemble les morceaux pour l'interface (components/ShopPanel.tsx) :
//  - getShopHome : les onglets (meilleurs prix du moment, clés en promo, promos, populaires, à venir, gratuits, genres) ;
//    la SUITE de leurs listes (« Tout voir ») est dans shopMore.ts ;
//  - searchShop  : la recherche d'un jeu (Steam, puis GOG pour les jeux qui n'y sont pas) ;
//  - getShopPage : la fiche d'un jeu (infos de Steam, sinon de GOG) et TOUTES ses offres, la moins chère d'abord ;
//  - buyShopOffer : ouvre l'offre choisie, TOUJOURS dans le panneau des fenêtres (jamais par-dessus Gamer Room) :
//    Steam dans le client Steam s'il est installé, sinon la page dans le NAVIGATEUR du joueur (déjà connecté à ses
//    comptes, avec ses moyens de paiement). Gamer Room n'achète rien lui-même et ne voit aucun paiement.
//
// D'où viennent les prix (tous sans clé ni compte) : Steam et GOG (prix exacts dans la monnaie du joueur), Instant
// Gaming (clés, en euros), DLCompare (les sites de clés, places de marché comprises : G2A, Kinguin, Eneba… en euros,
// frais de paiement compris), CheapShark (Epic, Ubisoft, Battle.net et les sites de clés officiels ; prix américains
// convertis, écrits avec « ≈ »). Une source qui ne répond pas donne une liste vide : le reste s'affiche quand même.
// Un même site vu par deux sources n'a qu'une ligne : le prix exact d'abord, puis le moins cher (`oneLinePerShop`).

import { shell } from 'electron'
import type { ShopGame, ShopGamePage, ShopHome, ShopOffer, ShopPageRequest, ShopSection } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { gameKey } from '@shared/duplicates'
import { getNews } from '../news/news'
import { findSteamAppIdByName, getSteamSheet } from '../steamStore'
import { findSteamExe } from '../steamLibrary'
import { openBrowserPagePanel, openStorePagePanel } from '../launcherEmbed'
import { steamCard, steamEnglishName, steamPageInfo, steamSearch, steamTopSellers } from './steamShop'
import { gogDeals, gogOffer, gogSearch, gogSheet } from './gogShop'
import { bestDeals, cheapSharkDeals, localOffers } from './cheapShark'
import { instantGamingDeals, instantGamingOffers } from './instantGaming'
import { dlCompareKeyDeals, dlCompareOffers, shopKey } from './dlCompare'
import { appLanguage, onLanguageChange } from '../appLanguage'
import { forgetReserves, genreSections, listStart, prepareMore } from './shopMore'

const HOME_KEEP_FOR = 15 * 60_000 // 15 min (comme le menu Nouveautés)
const PAGE_KEEP_FOR = 60 * 60_000 // 1 h
const SEARCH_KEEP_FOR = 10 * 60_000

/** Ne fait jamais échouer le tout : une source en erreur = liste vide. */
async function safe<T>(task: Promise<T[]>): Promise<T[]> {
  try {
    return await task
  } catch (error) {
    console.warn('[magasin]', error)
    return []
  }
}

// --- Les onglets ---

let home: ShopHome | null = null
let pendingHome: Promise<ShopHome> | null = null

// Autre langue : tout ce qui est gardé ici contient des textes (titres, genres, prix écrits…), on le redemandera
onLanguageChange(() => {
  home = null
  pendingHome = null
  searches.clear()
  pages.clear()
  forgetReserves()
})

async function downloadHome(): Promise<ShopHome> {
  const [news, best, keyDeals, keys, gog, top, soon, genres] = await Promise.all([
    getNews().catch(() => null),
    safe(bestDeals()),
    safe(dlCompareKeyDeals()),
    safe(instantGamingDeals()),
    safe(gogDeals()),
    safe(steamTopSellers()),
    safe(listStart('soon')),
    safe(genreSections())
  ])
  // (la recherche du site de Steam refuse parfois de répondre : la liste vient alors de la même source que sa suite)
  const orStart = async (id: string, games: ShopGame[]): Promise<ShopGame[]> => (games.length ? games : safe(listStart(id)))
  const [deals, sellers, recent] = await Promise.all([
    orStart('steam-deals', (news?.steamDeals ?? []).map(steamCard)),
    orStart('top', top),
    orStart('new', (news?.newReleases ?? []).map(steamCard))
  ])
  const epicFree: ShopGame[] = (news?.epicFree ?? []).map((game) => ({ ...game, store: 'Epic Games' }))
  const tab = (id: string, label: string, sections: ShopSection[]) => ({ id, label, sections: sections.map(prepareMore) })
  return {
    tabs: [
      tab('best', t('Meilleurs prix'), [
        {
          id: 'best',
          label: t('Meilleurs prix du moment'),
          hint: t('Grosses réductions sur des jeux bien notés, tous magasins confondus. Les prix avec « ≈ » sont convertis depuis le dollar : le prix exact s’affiche sur le site.'),
          games: best
        }
      ]),
      tab('keys', t('Clés en promo'), [
        // (La 1re section remplit aussi le tiroir « Clés en promo » de l'accueil : home/sections.ts)
        ...(keyDeals.length
          ? [
              {
                id: 'key-deals',
                label: t('Les clés les moins chères des jeux populaires'),
                hint: t('Une clé est un code à entrer dans Steam : le jeu s’ajoute alors à ton compte. Le prix le plus bas parmi plus de 40 sites (places de marché comprises), frais de paiement compris, comparé au prix de Steam. D’après le comparateur DLCompare.'),
                games: keyDeals
              }
            ]
          : []),
        {
          id: 'keys',
          label: t('Clés Steam en promo chez Instant Gaming'),
          hint: keyDeals.length ? undefined : t('Une clé est un code à entrer dans Steam : le jeu s’ajoute alors à ton compte.'),
          games: keys
        }
      ]),
      tab('deals', t('Promos'), [
        { id: 'steam-deals', label: t('Promos Steam'), games: deals },
        { id: 'gog-deals', label: t('Promos GOG'), games: gog }
      ]),
      tab('popular', t('Populaires'), [
        { id: 'top', label: t('Meilleures ventes sur Steam'), games: sellers },
        { id: 'new', label: t('Sorties récentes populaires'), games: recent }
      ]),
      tab('soon', t('À venir'), [{ id: 'soon', label: t('Les jeux les plus attendus'), games: soon.length ? soon : (news?.comingSoon ?? []).map(steamCard) }]),
      tab('free', t('Gratuits'), [{ id: 'free', label: t('Offerts sur Epic Games'), games: epicFree }]),
      tab('genres', t('Genres'), genres)
    ],
    fetchedAt: Date.now()
  }
}

/** Les onglets du magasin (gardés 15 min). `refresh` : tout retélécharger. */
export async function getShopHome(refresh = false): Promise<ShopHome> {
  if (!refresh && home && Date.now() - home.fetchedAt < HOME_KEEP_FOR) return home
  const language = appLanguage()
  pendingHome ??= downloadHome()
  const mine = pendingHome
  const fresh = await mine.finally(() => {
    if (pendingHome === mine) pendingHome = null
  })
  const empty = fresh.tabs.every((tab) => tab.sections.every((section) => section.games.length === 0))
  // (langue changée pendant le téléchargement : à redemander dans la nouvelle)
  if (language !== appLanguage()) return getShopHome(false)
  // (tout vide = pas d'Internet : on réessaiera à la prochaine ouverture)
  home = empty ? null : fresh
  return fresh
}

// --- La recherche ---

const searches = new Map<string, { at: number; games: ShopGame[] }>()

/** Cherche un jeu à acheter : Steam d'abord, puis les jeux de GOG qui ne sont pas sur Steam. */
export async function searchShop(query: string): Promise<ShopGame[]> {
  const text = query.trim().slice(0, 80)
  if (text.length < 2) return []
  const cached = searches.get(text.toLowerCase())
  if (cached && Date.now() - cached.at < SEARCH_KEEP_FOR) return cached.games
  const [steam, gog] = await Promise.all([safe(steamSearch(text)), safe(gogSearch(text))])
  const onSteam = new Set(steam.map((game) => gameKey(game.name)))
  const games = [...steam, ...gog.filter((game) => !onSteam.has(gameKey(game.name)))]
  if (games.length) searches.set(text.toLowerCase(), { at: Date.now(), games })
  return games
}

// --- La fiche d'un jeu ---

/** Où mène chaque offre déjà montrée (l'interface ne connaît que son numéro : elle ne peut rien ouvrir d'autre). */
const offerTargets = new Map<string, { url: string; name: string; store: string; steamAppId: number | null }>()
let offerCount = 0
/** Au-delà, on oublie les plus anciennes (fiches ouvertes il y a longtemps). */
const MAX_TARGETS = 500

function rememberOffer(
  offer: Omit<ShopOffer, 'id'>,
  url: string,
  name: string,
  steamAppId: number | null
): ShopOffer {
  const id = `offre-${++offerCount}`
  offerTargets.set(id, { url, name, store: offer.store, steamAppId: offer.store === 'Steam' ? steamAppId : null })
  while (offerTargets.size > MAX_TARGETS) offerTargets.delete(offerTargets.keys().next().value as string)
  return { ...offer, id }
}

/** Le moins cher d'abord ; à prix égal, le prix exact avant le prix approché ; « pas encore en vente » à la fin. */
function byPrice(a: ShopOffer, b: ShopOffer): number {
  if (a.price === null || b.price === null) return a.price === null ? (b.price === null ? 0 : 1) : -1
  return a.price - b.price || Number(a.approximate) - Number(b.approximate)
}

/** Une offre et son lien, avant de recevoir son numéro. */
type Candidate = { offer: Omit<ShopOffer, 'id'>; url: string }

/**
 * Un même site vu par deux sources (Green Man Gaming chez CheapShark « ≈ » et chez DLCompare ; Instant Gaming lu chez
 * lui et chez DLCompare) : une seule ligne par site et par launcher. Le prix exact passe avant le prix approché, puis
 * le moins cher gagne.
 */
function oneLinePerShop(list: Candidate[]): Candidate[] {
  const exactShops = new Set(list.filter((c) => !c.offer.approximate).map((c) => shopKey(c.offer.store)))
  const kept = new Map<string, Candidate>()
  for (const candidate of list) {
    const shop = shopKey(candidate.offer.store)
    if (candidate.offer.approximate && exactShops.has(shop)) continue
    const key = `${shop}|${candidate.offer.activatesOn ?? ''}`
    const current = kept.get(key)
    if (!current || (candidate.offer.price ?? Infinity) < (current.offer.price ?? Infinity)) kept.set(key, candidate)
  }
  return [...kept.values()]
}

const pages = new Map<string, { at: number; page: ShopGamePage }>()

/**
 * La fiche d'un jeu : ses infos (Steam, sinon GOG) et où l'acheter. Un jeu venu d'ailleurs (clé Instant Gaming, GOG)
 * est cherché sur Steam par son nom exact, pour avoir sa fiche complète et son prix Steam.
 */
export async function getShopPage(request: ShopPageRequest): Promise<ShopGamePage> {
  const cacheKey = `${appLanguage()}|${request.steamAppId ?? ''}|${request.gogId ?? ''}|${gameKey(request.name)}`
  const cached = pages.get(cacheKey)
  if (cached && Date.now() - cached.at < PAGE_KEEP_FOR) return cached.page

  const steamAppId = request.steamAppId ?? (await findSteamAppIdByName(request.name)) ?? null
  // Les autres magasins ne connaissent que le nom d'origine : en chinois ou en russe, Steam en donne souvent un autre
  const known = steamAppId && appLanguage() !== 'fr' ? await steamEnglishName(steamAppId).catch(() => null) : null
  const otherShopsName = known ?? request.name
  const [steam, steamSheet, gog, deals, keys, compared, news] = await Promise.all([
    steamAppId ? steamPageInfo(steamAppId).catch(() => null) : null,
    steamAppId ? getSteamSheet(steamAppId).then((r) => r.sheet).catch(() => null) : null,
    gogOffer(otherShopsName).catch(() => null),
    safe(cheapSharkDeals(steamAppId, otherShopsName)),
    safe(instantGamingOffers(otherShopsName)),
    safe(dlCompareOffers(otherShopsName)),
    getNews().catch(() => null)
  ])
  const name = steam?.name ?? request.name
  const sheet = steamSheet ?? (request.gogId ? await gogSheet(request.gogId, request.name).catch(() => null) : null)
  // Les prix de CheapShark sont en dollars : on garde leur réduction, appliquée au prix plein du jeu ici (cheapShark.ts)
  const shark = await safe(localOffers(deals, steam?.fullPrice ?? gog?.fullPrice ?? null))

  const offers: ShopOffer[] = []
  if (steam?.offer) offers.push(rememberOffer(steam.offer, steam.url, name, steamAppId))
  if (gog) offers.push(rememberOffer(gog.offer, gog.url, name, null))
  // Offert en ce moment (ou bientôt) sur Epic Games : d'après le menu Nouveautés
  const sameNames = [gameKey(request.name), gameKey(otherShopsName)]
  const free = news?.epicFree.find((game) => sameNames.includes(gameKey(game.name)))
  if (free) {
    const soon = !!free.startsAt && free.startsAt > Date.now()
    const offer: Omit<ShopOffer, 'id'> = {
      store: 'Epic Games',
      kind: 'launcher',
      activatesOn: 'Epic Games',
      price: soon ? null : 0,
      priceText: soon && free.startsAt ? t('Gratuit dès le {date}', { date: new Date(free.startsAt).toLocaleDateString(locale()) }) : t('Gratuit'),
      // (Epic écrit parfois « 0 » comme prix d'origine : on ne le montre pas)
      originalPriceText: free.originalPrice && /[1-9]/.test(free.originalPrice) ? free.originalPrice : null,
      discountPercent: soon ? 0 : 100,
      approximate: false,
      endsAt: soon ? null : free.endsAt
    }
    offers.push(rememberOffer(offer, free.url, name, null))
  }
  const others = shark.filter(
    ({ offer }) =>
      !(offer.store === 'GOG' && gog) && // (le prix exact de GOG est déjà là)
      !(offer.store === 'Epic Games' && free) // (offert : c'est mieux)
  )
  for (const { offer, url } of oneLinePerShop([...others, ...keys, ...compared])) {
    offers.push(rememberOffer(offer, url, name, null))
  }
  offers.sort(byPrice)

  const page: ShopGamePage = {
    name,
    steamAppId,
    image: steam?.image ?? request.image ?? null,
    sheet,
    reviews: steam?.reviews ?? null,
    offers
  }
  // (Rien trouvé du tout = sûrement pas d'Internet : on ne garde pas, on réessaiera)
  if (offers.length || sheet) pages.set(cacheKey, { at: Date.now(), page })
  return page
}

/**
 * Ouvre une offre dans le panneau des fenêtres : Steam dans le client Steam (s'il est installé), le reste dans le
 * navigateur du joueur. Renvoie false si l'offre est inconnue (fiche trop ancienne).
 */
export async function buyShopOffer(offerId: string): Promise<boolean> {
  const target = offerTargets.get(offerId)
  if (!target || !/^https:\/\//.test(target.url)) return false
  console.log(`[magasin] Ouverture de « ${target.name} » chez ${target.store}`)
  if (target.steamAppId && findSteamExe()) {
    const appId = target.steamAppId
    await openStorePagePanel(`Steam · ${target.name}`, () => shell.openExternal(`steam://store/${appId}`))
  } else {
    openBrowserPagePanel(`${target.store} · ${target.name}`, () => void shell.openExternal(target.url))
  }
  return true
}
