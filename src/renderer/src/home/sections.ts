// Les SECTIONS de l'accueil : sous la rangée de jaquettes, des onglets (LB / RB) qui montrent chacun une rangée de
// tuiles. Tout ce qui était rangé dans des fenêtres et dans le menu est ici, à un geste de la rangée de jeux :
//  - Nouveautés   : les jeux gratuits Epic, les actus, les promos Steam (une tuile = une carte : elle s'ouvre
//                   directement), puis « Toutes les nouveautés » ;
//  - Magasin      : les meilleurs prix du moment et des clés en promo (une tuile = la fiche du jeu, où l'acheter),
//                   puis « Tout le magasin » ;
//  - Carnet       : notre carnet de jeux (notes, avis, journal) et le fil de nos amis (carnet/CarnetPanel.tsx) ;
//  - Bibliothèque : « Tous les jeux » et une tuile par bibliothèque (Steam, Installés…) : la page des jeux
//                   (LibraryPage.tsx), puis rechercher, ajouter, jeux de ce PC, gérer ;
//  - Musique      : les applis de musique et de vocal (Spotify, Discord…), les radios, YouTube Music, le son ;
//  - Paramètres   : un onglet des Paramètres par tuile, le son, le plein écran.
// Pendant une partie (hub ouvert avec le bouton Xbox / PS), une section « Jeu en cours » arrive en premier.
//
// Ce fichier dit QUOI afficher (useHomeSections) ; l'affichage est dans TileRow.tsx, la navigation dans App.tsx.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { MediaApp, NewsArticle, NewsFeed, NewsGame, ShopGame, ShopHome } from '@shared/types'
import { formatPercent, t, tn } from '@shared/i18n'
import type { CarnetState } from '@shared/carnet'
import { useLanguage } from '../i18n/language'
import type { TileIconName } from './TileIcon'
import type { SettingsTab } from '../components/SettingsPanel'
import type { MediaView } from '../components/MediaPanel'
import type { CarnetTab } from '../carnet/carnetView'
import { useCarnet } from '../carnet/useCarnet'
import { freshCount } from '../carnet/feed'

/** Une tuile : une icône (ou une image) et un nom. */
export interface Tile {
  /** Unique dans sa section. */
  id: string
  label: string
  /** Petit texte au-dessus du titre (site d'une actu, prix d'une promo…) ou nombre de jeux. */
  sub?: string
  icon?: TileIconName
  /** Image (cartes des Nouveautés). Une tuile avec image est plus large. */
  image?: string | null
  /** Quelques jaquettes (une bibliothèque, un jeu) : les étages du hub (floors/) les montrent en éventail. */
  covers?: string[]
  /** Tuile éteinte (appli pas installée…) : elle marche quand même. */
  muted?: boolean
  /** Famille de la tuile dans sa section (Nouveautés : 'free', 'articles', 'deals') : les étages du hub (floors/)
   *  rangent chaque famille dans son propre tiroir. */
  group?: string
  run: () => void
}

export interface Section {
  id: string
  label: string
  tiles: Tile[]
  /** Texte à la place des tuiles quand il n'y en a pas (pas d'Internet…). */
  emptyText?: string
  /** Résumé en quelques mots (« 2 jeux gratuits · 6 promos ») : à côté du titre de l'étage du hub (floors/). */
  summary?: string
  /** Encore plus court (« 2 gratuits ») : la pastille sur le raccourci du hub. */
  badge?: string
}

/** Ce que les tuiles savent faire (fourni par App.tsx). */
export interface SectionActions {
  /** Page « Tous les jeux », sur cette bibliothèque (index dans `libraries`). */
  openLibraryPage: (libraryIndex: number) => void
  openSearch: () => void
  addGame: () => void
  openPcImport: () => void
  openManage: () => void
  /** Fenêtre Nouveautés ; `first` : la carte à ouvrir tout de suite. */
  openNews: (first?: { game?: NewsGame; article?: NewsArticle }) => void
  /** Fenêtre Magasin ; `first` : le jeu dont la fiche s'ouvre tout de suite. */
  openShop: (first?: ShopGame) => void
  openMedia: (view: MediaView) => void
  openMediaApp: (app: MediaApp) => void
  /** Menu de la partie vocale (sur le côté, voir main/social/). */
  openParty: () => void
  openSound: () => void
  openSettings: (tab: SettingsTab) => void
  /** Fenêtre « Mes manettes » (ControllerMenu.tsx) : la manette dessinée et ses touches. */
  openControllers: () => void
  /** Fenêtre « Carnet » (carnet/CarnetPanel.tsx), sur cet onglet. */
  openCarnet: (tab?: CarnetTab) => void
  toggleFullscreen: () => void
  resumeGame: () => void
  killGame: () => void
}

/** Les bibliothèques affichées (nom et nombre de jeux), dans l'ordre des onglets. */
export interface LibrarySummary {
  /** Son identifiant (shared/libraries.ts). */
  id: string
  label: string
  count: number
  /** Ses premières jaquettes (adresses cover://), pour l'éventail des étages du hub. */
  covers?: string[]
}

/** Nombre de cartes de chaque sorte dans « Nouveautés » (la dernière tuile ouvre tout). */
const NEWS_FREE = 4
const NEWS_ARTICLES = 8
const NEWS_DEALS = 6
/** Nombre de cartes de chaque sorte dans « Magasin » (la dernière tuile ouvre tout). */
const SHOP_CARDS = 6

/**
 * Les nouveautés du carnet depuis notre dernière visite : le fil des amis et l'Activité (carnet/feed.ts ; 0 la toute
 * première fois : tout serait « nouveau »).
 */
export function freshFriendEntries(carnet: CarnetState | null): number {
  return carnet ? freshCount(carnet) : 0
}

/** La section Carnet : notre profil, le fil des amis, le journal, la pile « À jouer » (et leurs jaquettes en éventail). */
function carnetSection(carnet: CarnetState | null, actions: MutableRefObject<SectionActions>): Section {
  const covers = (list: (string | null)[]): string[] | undefined => {
    const found = list.filter((cover): cover is string => !!cover).slice(0, 3)
    return found.length ? found : undefined
  }
  const mine = carnet?.mine ?? []
  const rated = mine.filter((e) => e.rating).length
  const favorites = (carnet?.favorites ?? []).map((key) => mine.find((e) => e.key === key)?.cover ?? null)
  const feed = (carnet?.friends ?? []).flatMap((f) => f.entries).sort((a, b) => b.updatedAt - a.updatedAt)
  const fresh = freshFriendEntries(carnet)
  const pile = mine.filter((e) => e.status === 'wishlist')
  const diary = carnet?.diary ?? []
  return {
    id: 'carnet',
    label: t('Carnet'),
    tiles: [
      {
        id: 'carnet-profile',
        label: t('Mon carnet'),
        sub: rated ? tn(rated, '{n} jeu noté', '{n} jeux notés') : t('Note tes jeux'),
        icon: 'book',
        covers: covers(favorites.length ? favorites : mine.map((e) => e.cover)),
        run: () => actions.current.openCarnet('profile')
      },
      {
        id: 'carnet-friends',
        label: t('Fil des amis'),
        sub: fresh ? tn(fresh, '{n} nouveauté', '{n} nouveautés') : t('Notes, avis et conseils de tes amis'),
        icon: 'users',
        covers: covers(feed.map((e) => e.cover)),
        run: () => actions.current.openCarnet('friends')
      },
      {
        id: 'carnet-diary',
        label: t('Journal'),
        sub: diary[0] ? t('Dernier : {name}', { name: diary[0].name }) : t('Jour après jour'),
        icon: 'calendar',
        covers: covers(diary.map((d) => d.cover)),
        run: () => actions.current.openCarnet('diary')
      },
      {
        id: 'carnet-pile',
        label: t('À jouer'),
        sub: pile.length ? tn(pile.length, '{n} jeu dans ta pile', '{n} jeux dans ta pile') : t('Pioche un jeu'),
        icon: 'star',
        covers: covers(pile.map((e) => e.cover)),
        run: () => actions.current.openCarnet('pile')
      }
    ],
    summary: [rated && tn(rated, '{n} jeu noté', '{n} jeux notés'), fresh && tn(fresh, '{n} nouveauté des amis', '{n} nouveautés des amis')]
      .filter(Boolean)
      .join(' · ') || undefined,
    badge: fresh ? tn(fresh, '{n} nouveau', '{n} nouveaux') : undefined
  }
}

/** L'icône de chaque bibliothèque (les autres : un magasin). */
const LIBRARY_ICONS: Record<string, TileIconName> = {
  recent: 'clock',
  added: 'clock',
  'most-played': 'clock',
  'never-played': 'clock',
  forgotten: 'clock',
  installed: 'download',
  'not-installed': 'download',
  'origin-pc': 'pc'
}

/** Choisit l'icône d'une bibliothèque d'après son identifiant (son nom, lui, change avec la langue). */
function libraryIcon(index: number, id: string): TileIconName {
  if (index === 0) return 'grid'
  return LIBRARY_ICONS[id] ?? 'store'
}

/** Prix d'une promo, ex. « -75 % · 4,99€ » (« ≈ 4,99 € » pour un prix converti depuis le dollar). */
function dealText(game: NewsGame | ShopGame): string {
  const price = game.price && 'approximate' in game && game.approximate ? `≈ ${game.price}` : (game.price ?? '')
  return [game.discountPercent ? formatPercent(-game.discountPercent) : '', price].filter(Boolean).join(' · ')
}

/**
 * Les sections de l'accueil. `ready` : on les remplit seulement une fois qu'on les regarde (les Nouveautés
 * demandent Internet : pas au démarrage de l'appli, pendant que tout se charge).
 */
export function useHomeSections(
  ready: boolean,
  libraries: LibrarySummary[],
  playing: string | null,
  /** Ce que font les tuiles (toujours la dernière version, fournie par App.tsx). */
  actions: MutableRefObject<SectionActions>
): Section[] {
  const [news, setNews] = useState<NewsFeed | null>(null)
  const [newsFailed, setNewsFailed] = useState(false)
  const [shop, setShop] = useState<ShopHome | null>(null)
  const [shopFailed, setShopFailed] = useState(false)
  const [apps, setApps] = useState<MediaApp[]>([])
  const carnet = useCarnet()

  // Le joueur change de langue : ces textes viennent d'Internet, on les redemande (les anciens restent en attendant)
  const lang = useLanguage()
  const askedLang = useRef(lang)
  useEffect(() => {
    if (askedLang.current === lang) return
    askedLang.current = lang
    if (news) void window.api.getNews(false).then(setNews, () => {})
    if (shop) void window.api.shopHome(false).then(setShop, () => {})
  }, [lang, news, shop])

  useEffect(() => {
    if (!ready || news) return
    window.api
      .getNews(false)
      .then(setNews)
      .catch(() => setNewsFailed(true))
    window.api
      .mediaApps()
      .then(setApps)
      .catch(() => setApps([]))
  }, [ready, news])

  useEffect(() => {
    if (!ready || shop) return
    window.api
      .shopHome(false)
      .then(setShop)
      .catch(() => setShopFailed(true))
  }, [ready, shop])

  return useMemo(() => {
    const sections: Section[] = []

    if (playing) {
      sections.push({
        id: 'playing',
        label: t('Jeu en cours'),
        tiles: [
          { id: 'resume', label: t('Reprendre'), sub: playing, icon: 'resume', run: () => actions.current.resumeGame() },
          { id: 'kill', label: t('Forcer la fermeture'), icon: 'stop', run: () => actions.current.killGame() }
        ]
      })
    }

    const newsTiles: Tile[] = []
    if (news) {
      for (const game of news.epicFree.slice(0, NEWS_FREE)) {
        const now = game.startsAt === null || game.startsAt <= Date.now()
        newsTiles.push({
          id: game.id,
          label: game.name,
          sub: now ? t('Gratuit sur Epic') : t('Gratuit bientôt sur Epic'),
          image: game.image,
          group: 'free',
          run: () => actions.current.openNews({ game })
        })
      }
      for (const article of news.articles.slice(0, NEWS_ARTICLES)) {
        newsTiles.push({
          id: article.id,
          label: article.title,
          sub: article.source,
          image: article.image,
          group: 'articles',
          run: () => actions.current.openNews({ article })
        })
      }
      for (const game of news.steamDeals.slice(0, NEWS_DEALS)) {
        newsTiles.push({
          id: game.id,
          label: game.name,
          sub: t('Promo Steam · {dealText}', { dealText: dealText(game) }),
          image: game.image,
          group: 'deals',
          run: () => actions.current.openNews({ game })
        })
      }
    }
    if (news || newsFailed) {
      newsTiles.push({ id: 'all-news', label: t('Toutes les nouveautés'), icon: 'news', run: () => actions.current.openNews() })
    }
    // Résumé : les jeux gratuits tout de suite, puis les promos
    const freeNow = news ? news.epicFree.filter((game) => game.startsAt === null || game.startsAt <= Date.now()).length : 0
    const deals = news ? Math.min(NEWS_DEALS, news.steamDeals.length) : 0
    sections.push({
      id: 'news',
      label: t('Nouveautés'),
      tiles: newsTiles,
      emptyText: t('Chargement des nouveautés…'),
      summary: news
        ? [freeNow && tn(freeNow, '{n} jeu gratuit', '{n} jeux gratuits'), deals && tn(deals, '{n} promo', '{n} promos')]
            .filter(Boolean)
            .join(' · ') || undefined
        : undefined,
      badge: freeNow ? tn(freeNow, '{n} gratuit', '{n} gratuits') : undefined
    })

    // Magasin : les meilleurs prix du moment, puis des clés en promo (une tuile = la fiche du jeu).
    // (Sous le nom : la promo et le site, ex. « -45 % · ≈ 22,05 € · GameBillet » ; le tiroir dit déjà de quoi il s'agit)
    const shopTiles: Tile[] = []
    const shopRow = (tabId: string) => shop?.tabs.find((tab) => tab.id === tabId)?.sections[0]?.games ?? []
    for (const group of ['best', 'keys'] as const) {
      for (const game of shopRow(group).slice(0, SHOP_CARDS)) {
        shopTiles.push({
          id: `${group}-${game.id}`,
          label: game.name,
          sub: [dealText(game), game.store].filter(Boolean).join(' · '),
          image: game.image,
          group,
          run: () => actions.current.openShop(game)
        })
      }
    }
    if (shop || shopFailed) {
      shopTiles.push({ id: 'all-shop', label: t('Tout le magasin'), icon: 'store', run: () => actions.current.openShop() })
    }
    sections.push({ id: 'shop', label: t('Magasin'), tiles: shopTiles, emptyText: t('Ouverture du magasin…') })

    sections.push(carnetSection(carnet, actions))

    sections.push({
      id: 'library',
      label: t('Bibliothèque'),
      tiles: [
        ...libraries.map((library, index) => ({
          id: `library-${index}`,
          label: library.label,
          sub: tn(library.count, '{n} jeu', '{n} jeux'),
          icon: libraryIcon(index, library.id),
          covers: library.covers,
          run: () => actions.current.openLibraryPage(index)
        })),
        { id: 'search', label: t('Rechercher un jeu'), icon: 'search' as const, run: () => actions.current.openSearch() },
        { id: 'pc', label: t('Jeux de ce PC'), icon: 'pc' as const, run: () => actions.current.openPcImport() },
        { id: 'add', label: t('Ajouter un jeu (.exe)'), icon: 'plus' as const, run: () => actions.current.addGame() },
        { id: 'manage', label: t('Gérer la bibliothèque'), icon: 'list' as const, run: () => actions.current.openManage() }
      ]
    })

    sections.push({
      id: 'media',
      label: t('Musique'),
      tiles: [
        ...apps.map((app) => ({
          id: app.id,
          label: app.name,
          sub: app.installed ? undefined : t('Pas installé'),
          icon: (app.id === 'discord' ? 'headset' : 'note') as TileIconName,
          muted: !app.installed,
          run: () => actions.current.openMediaApp(app)
        })),
        { id: 'radios', label: t('Radios'), icon: 'radio' as const, run: () => actions.current.openMedia('radios') },
        { id: 'youtube', label: 'YouTube Music', icon: 'play' as const, run: () => actions.current.openMedia('youtube') },
        { id: 'party', label: t('Partie vocale'), icon: 'headset' as const, run: () => actions.current.openParty() },
        { id: 'media', label: t('Lecteur audio'), icon: 'note' as const, run: () => actions.current.openMedia('home') },
        { id: 'sound', label: t('Sortie du son'), icon: 'speaker' as const, run: () => actions.current.openSound() }
      ]
    })

    sections.push({
      id: 'settings',
      label: t('Paramètres'),
      tiles: [
        { id: 'general', label: t('Général'), icon: 'gear', run: () => actions.current.openSettings('general') },
        { id: 'appearance', label: t('Apparence'), icon: 'palette', run: () => actions.current.openSettings('appearance') },
        { id: 'controllers', label: t('Mes manettes'), icon: 'pad', run: () => actions.current.openControllers() },
        { id: 'gamepad', label: t('Réglages manette'), icon: 'gear', run: () => actions.current.openSettings('gamepad') },
        { id: 'mouse', label: t('Clavier / Souris'), icon: 'mouse', run: () => actions.current.openSettings('mouse') },
        { id: 'libraries', label: t('Bibliothèques'), icon: 'shelves', run: () => actions.current.openSettings('libraries') },
        { id: 'saves', label: t('Sauvegardes'), icon: 'clock', run: () => actions.current.openSettings('saves') },
        { id: 'sound', label: t('Sortie du son'), icon: 'speaker', run: () => actions.current.openSound() },
        { id: 'fullscreen', label: t('Plein écran'), sub: 'F11', icon: 'fullscreen', run: () => actions.current.toggleFullscreen() },
        // (« Language » dessous : pour retrouver son chemin dans une langue qu'on ne lit pas, LanguageSettings.tsx)
        { id: 'language', label: t('Langue'), sub: t('Langue') === 'Language' ? undefined : 'Language', icon: 'globe', run: () => actions.current.openSettings('language') }
      ]
    })

    return sections
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [news, newsFailed, shop, shopFailed, apps, libraries, playing, carnet, lang])
}
