// Les données du Magasin, communes à ses deux habillages : la page en plein écran de la DA principale
// (pages/ShopPage.tsx) et la fenêtre des DA de test (ShopPanel.tsx).
//  - l'accueil du magasin (les onglets et leurs rangées de jeux), demandé au processus principal (main/shop/, gardé
//    15 min) ;
//  - la recherche : un peu après la dernière lettre tapée, pas à chaque lettre ;
//  - la fiche ouverte : la carte tout de suite, puis la fiche complète (infos, prix) quand elle arrive ;
//  - « déjà dans ta bibliothèque », et « Acheter » (l'interface n'envoie qu'un numéro d'offre, jamais une adresse).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Game, ShopGame, ShopGamePage, ShopHome, ShopOffer } from '@shared/types'
import { gameKey } from '@shared/duplicates'

/** Attente après la dernière lettre tapée avant de chercher (ms) */
const SEARCH_DELAY = 450

/** La fiche ouverte : la carte, puis la fiche complète quand elle arrive. */
export interface ShopOpen {
  card: ShopGame
  page: ShopGamePage | null
  /** La fiche n'a pas pu être téléchargée (pas d'Internet…). */
  failed: boolean
}

/**
 * @param library   la bibliothèque du joueur (les jeux qu'il a déjà sont marqués)
 * @param onMessage message en bas de l'écran (offre périmée)
 * @param enabled   false : rien n'est encore demandé à Internet (page pas encore visitée)
 */
export function useShop(library: Game[], onMessage: (text: string) => void, enabled = true) {
  const [home, setHome] = useState<ShopHome | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  /** Résultats de la recherche (null : pas de recherche en cours) */
  const [results, setResults] = useState<ShopGame[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState<ShopOpen | null>(null)
  /** Numéro de la fiche demandée (une réponse en retard d'une fiche déjà fermée est ignorée) */
  const pageRequest = useRef(0)

  // Les jeux déjà dans la bibliothèque : par numéro Steam, et par nom (jeux Epic, GOG…)
  const owned = useMemo(() => {
    const names = new Set<string>()
    const steamIds = new Set<number>()
    for (const game of library) {
      names.add(gameKey(game.name))
      if (game.steamAppId) steamIds.add(game.steamAppId)
    }
    return (game: { name: string; steamAppId?: number | null }): boolean =>
      (!!game.steamAppId && steamIds.has(game.steamAppId)) || names.has(gameKey(game.name))
  }, [library])

  /** Demande l'accueil du magasin (`refresh` : sans se servir de ce qui est gardé). */
  const load = useCallback((refresh: boolean): void => {
    setLoading(true)
    window.api
      .shopHome(refresh)
      .then(setHome)
      .catch(() => setHome(null))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (enabled) load(false)
  }, [load, enabled])

  // Recherche : un peu après la dernière lettre (pas à chaque lettre)
  useEffect(() => {
    const text = query.trim()
    if (text.length < 2) {
      setResults(null)
      setSearching(false)
      return
    }
    setSearching(true)
    let stale = false
    const timer = setTimeout(() => {
      window.api
        .shopSearch(text)
        .then((games) => !stale && setResults(games))
        .catch(() => !stale && setResults([]))
        .finally(() => !stale && setSearching(false))
    }, SEARCH_DELAY)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query])

  const openGame = useCallback((card: ShopGame): void => {
    const request = ++pageRequest.current
    setOpen({ card, page: null, failed: false })
    window.api
      .shopPage({ name: card.name, steamAppId: card.steamAppId, gogId: card.gogId, image: card.image })
      .then((page) => request === pageRequest.current && setOpen({ card, page, failed: false }))
      .catch(() => request === pageRequest.current && setOpen({ card, page: null, failed: true }))
  }, [])

  const closeGame = useCallback((): void => {
    pageRequest.current++
    setOpen(null)
  }, [])

  /** « Acheter ici » : le magasin s'ouvre dans le panneau des fenêtres (Steam, ou le navigateur du joueur). */
  const buy = useCallback(
    (offer: ShopOffer): void => {
      void window.api.shopBuy(offer.id).then((ok) => {
        if (!ok) onMessage('Cette offre est trop ancienne : rouvre la fiche du jeu pour voir les prix à jour.')
      })
    },
    [onMessage]
  )

  return {
    home,
    loading,
    load,
    query,
    setQuery,
    results,
    searching,
    /** On cherche (au moins 2 lettres tapées) : les résultats remplacent les rangées. */
    searchMode: query.trim().length >= 2,
    open,
    openGame,
    closeGame,
    owned,
    buy
  }
}

export type Shop = ReturnType<typeof useShop>
