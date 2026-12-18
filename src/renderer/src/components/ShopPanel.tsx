// Fenêtre « Magasin » : trouver un jeu à acheter, et choisir où l'acheter au meilleur prix.
//
// En haut, des onglets (LB / RB à la manette) et la recherche :
//  - Meilleurs prix : les grosses réductions du moment, tous magasins confondus ;
//  - Clés en promo  : des clés Steam moins chères que dans Steam ;
//  - Promos         : celles de Steam et de GOG ;
//  - Populaires     : les meilleures ventes et les sorties récentes ;
//  - À venir, Gratuits (les jeux offerts par Epic Games) ;
//  - Rechercher     : n'importe quel jeu (Steam, puis GOG).
// A sur une carte ouvre la FICHE du jeu (ShopGameView.tsx) dans cette fenêtre : ses infos et tous les endroits où
// l'acheter, le moins cher d'abord ; A sur l'un d'eux l'ouvre dans le panneau des fenêtres. B revient à la liste
// (voir `actionRef`, appelé par App.tsx), puis ferme. Le stick droit fait défiler la fenêtre (`scrollWindow`).
// Les infos viennent du processus principal (main/shop/), gardées 15 min.
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { Game, ShopGame, ShopGamePage, ShopHome, ShopOffer } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import ShopGameView from './ShopGameView'
import { ShopCard } from './ShopCards'
import { timeAgo } from './NewsCards'
import { focusElement } from '../input/focusNav'
import './shop.css'

/** Attente après la dernière lettre tapée avant de chercher (ms) */
const SEARCH_DELAY = 450
/** Onglet de la recherche (il n'apparaît que quand on cherche) */
const SEARCH_TAB = 'search'
/** Stick droit (et Haut / Bas sur le texte de la fiche) : la fenêtre défile de ce nombre de pixels à chaque cran */
const SCROLL_STEP = 260
/** Deux crans plus proches que ça (ms) s'additionnent (le défilement doux du précédent n'est pas encore fini) */
const SCROLL_CHAIN_MS = 450

interface Props {
  onClose: () => void
  /**
   * Rempli par cette fenêtre : App.tsx lui passe d'abord les actions de la manette / du clavier. Renvoie true si
   * elle les a prises (B sur la fiche d'un jeu : retour à la liste ; B pendant une recherche : on l'efface).
   */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** La bibliothèque du joueur : les jeux qu'il a déjà sont marqués. */
  library: Game[]
  /** Carte choisie sur l'accueil : sa fiche s'ouvre tout de suite. */
  openFirst?: ShopGame
  /** Message en bas de l'écran (ex. offre périmée). */
  onMessage: (text: string) => void
}

const ShopPanel = forwardRef<HTMLDivElement, Props>(function ShopPanel({ onClose, actionRef, library, openFirst, onMessage }, ref) {
  const [home, setHome] = useState<ShopHome | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('best')
  const [query, setQuery] = useState('')
  /** Résultats de la recherche (null : pas de recherche en cours) */
  const [results, setResults] = useState<ShopGame[] | null>(null)
  const [searching, setSearching] = useState(false)
  /** Fiche ouverte : la carte, puis la fiche complète quand elle arrive */
  const [open, setOpen] = useState<{ card: ShopGame; page: ShopGamePage | null; failed: boolean } | null>(null)
  /** Carte ouverte en dernier : on y revient en fermant la fiche */
  const lastCard = useRef<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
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

  const load = useCallback((refresh: boolean): void => {
    setLoading(true)
    window.api
      .shopHome(refresh)
      .then(setHome)
      .catch(() => setHome(null))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => load(false), [load])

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
    lastCard.current = card.id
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

  // Carte choisie sur l'accueil : sa fiche s'ouvre tout de suite (une seule fois)
  useEffect(() => {
    if (openFirst) openGame(openFirst)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fiche ouverte : on remonte en haut, et le focus va sur « Retour » puis, dès que les prix arrivent, sur le
  // meilleur prix (sauf si le joueur a déjà bougé). Fiche fermée : la carte ouverte reprend le focus.
  const offersReady = !!open?.page
  useEffect(() => {
    const scroller = bodyRef.current?.closest('.modal-body')
    if (open) {
      scroller?.scrollTo({ top: 0 })
      const back = pageRef.current?.querySelector<HTMLElement>('.shop-back')
      const firstOffer =
        pageRef.current?.querySelector<HTMLElement>('.shop-offer-best') ?? pageRef.current?.querySelector<HTMLElement>('.shop-offer')
      const focused = document.activeElement
      const free = !focused || focused === document.body || focused === back || !pageRef.current?.contains(focused)
      if (free) focusElement(firstOffer ?? back ?? pageRef.current!)
      return
    }
    if (!lastCard.current) return
    const card = bodyRef.current?.querySelector<HTMLElement>(`[data-shop-id="${CSS.escape(lastCard.current)}"]`)
    if (card) focusElement(card)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!open, offersReady])

  /**
   * Fait défiler la fenêtre de `step` pixels, en douceur. Renvoie false si elle ne peut pas aller plus loin.
   * (Les crans rapprochés s'additionnent : sinon chaque cran repartait de la position du défilement en cours.)
   */
  const scrollTarget = useRef({ top: 0, at: 0 })
  const scrollWindow = (step: number): boolean => {
    const scroller = bodyRef.current?.closest<HTMLElement>('.modal-body')
    if (!scroller) return false
    const chained = Date.now() - scrollTarget.current.at < SCROLL_CHAIN_MS
    const from = chained ? scrollTarget.current.top : scroller.scrollTop
    const top = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + step))
    if (Math.abs(top - from) < 1) return false
    scrollTarget.current = { top, at: Date.now() }
    scroller.scrollTo({ top, behavior: 'smooth' })
    return true
  }
  /** Dernière offre choisie avant d'aller lire la fiche (Gauche y revient) */
  const lastOffer = useRef<HTMLElement | null>(null)

  // Les actions de la manette / du clavier, avant la navigation normale dans la fenêtre (App.tsx)
  useEffect(() => {
    actionRef.current = (action: NavAction): boolean => {
      // Stick droit : la fenêtre défile (liste ou fiche), sans changer ce qui est choisi
      if (action === 'nextLetter' || action === 'prevLetter') {
        scrollWindow(action === 'nextLetter' ? SCROLL_STEP : -SCROLL_STEP)
        return true
      }
      const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (open && focused) {
        const onAbout = focused.classList.contains('shop-about')
        const onOffer = focused.classList.contains('shop-offer')
        // Sur le texte de la fiche : Haut / Bas le font défiler (tout en haut, Haut remonte au bouton Retour)
        if (onAbout && (action === 'down' || action === 'up')) {
          if (scrollWindow(action === 'down' ? SCROLL_STEP : -SCROLL_STEP) || action === 'down') return true
        }
        // Gauche depuis le texte : retour à l'offre d'où l'on venait
        if (onAbout && action === 'left' && lastOffer.current?.isConnected) {
          focusElement(lastOffer.current)
          return true
        }
        // Sur une offre : Droite va au texte (on retient l'offre) ; Gauche ne mène nulle part (pas d'offre à gauche)
        if (onOffer && action === 'right') lastOffer.current = focused
        if (onOffer && action === 'left') return true
        // Haut / Bas passent d'une offre à l'autre, dans l'ordre de la liste. (La navigation « à l'écran » prenait
        // parfois le grand bloc de texte d'à côté : il est à la fois au-dessus et en dessous des offres du milieu.)
        // Tout en haut : le bouton Retour ; tout en bas : la fenêtre défile pour montrer la fin.
        const offers = [...(pageRef.current?.querySelectorAll<HTMLElement>('.shop-offer') ?? [])]
        const back = pageRef.current?.querySelector<HTMLElement>('.shop-back')
        if (onOffer && (action === 'up' || action === 'down')) {
          const next = offers[offers.indexOf(focused) + (action === 'down' ? 1 : -1)] ?? (action === 'up' ? back : null)
          if (next) focusElement(next)
          else scrollWindow(SCROLL_STEP)
          return true
        }
        // Bouton Retour : Bas va à la première offre
        if (focused === back && action === 'down' && offers[0]) {
          focusElement(offers[0])
          return true
        }
      }
      if (action !== 'back') return false
      if (open) {
        closeGame()
        return true
      }
      if (query) {
        setQuery('')
        return true
      }
      return false // (B sur la liste : la fenêtre se ferme)
    }
    return () => {
      actionRef.current = null
    }
  }, [actionRef, open, query, closeGame])

  const buy = (offer: ShopOffer): void => {
    void window.api.shopBuy(offer.id).then((ok) => {
      if (!ok) onMessage('Cette offre est trop ancienne : rouvre la fiche du jeu pour voir les prix à jour.')
    })
  }

  const showTab = (id: string): void => {
    setTab(id)
    if (query) setQuery('')
  }

  const grid = (games: ShopGame[]) => (
    <div className="news-grid shop-grid">
      {games.map((game) => (
        <ShopCard key={game.id} game={game} owned={owned(game)} onOpen={openGame} />
      ))}
    </div>
  )

  const noInternet = 'Rien à afficher pour le moment (pas d’Internet, ou les magasins ne répondent pas). Réessaie avec « Actualiser ».'
  const searchMode = query.trim().length >= 2
  const current = home?.tabs.find((t) => t.id === tab) ?? home?.tabs[0]

  const content = () => {
    if (searchMode) {
      if (!results) return <p className="hint news-empty">Recherche de « {query.trim()} »…</p>
      if (results.length === 0) return <p className="hint news-empty">Aucun jeu à vendre trouvé pour « {query.trim()} ».</p>
      return (
        <>
          <h3 className="form-section">Résultats pour « {query.trim()} »</h3>
          {grid(results)}
        </>
      )
    }
    if (!home) return <p className="hint news-empty">{loading ? 'Ouverture du magasin…' : noInternet}</p>
    return current?.sections.map((section) => (
      <div key={section.id} className="shop-section">
        <h3 className="form-section">{section.label}</h3>
        {section.hint && <p className="hint shop-section-hint">{section.hint}</p>}
        {section.games.length ? grid(section.games) : <p className="hint news-empty">{noInternet}</p>}
      </div>
    ))
  }

  return (
    <Modal title="Magasin" onClose={onClose} ref={ref} className="news-modal shop-modal">
      <div className="news-body shop-body" ref={bodyRef}>
        {open ? (
          <ShopGameView
            ref={pageRef}
            card={open.card}
            page={open.page}
            failed={open.failed}
            owned={owned({ name: open.page?.name ?? open.card.name, steamAppId: open.page?.steamAppId ?? open.card.steamAppId })}
            onBuy={buy}
            onBack={closeGame}
          />
        ) : (
          <div className="shop-list">
            <div className="news-top shop-top">
              <div className="tabs news-tabs" role="tablist">
                {(home?.tabs ?? []).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={!searchMode && current?.id === t.id}
                    className={`tab${!searchMode && current?.id === t.id ? ' tab-active' : ''}`}
                    onClick={() => showTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
                {searchMode && (
                  <button type="button" role="tab" aria-selected className="tab tab-active" data-tab={SEARCH_TAB}>
                    Recherche
                  </button>
                )}
              </div>
              <input
                className="shop-search"
                type="search"
                placeholder="Rechercher un jeu à acheter…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Rechercher un jeu à acheter"
                spellCheck={false}
              />
              <button className="btn btn-ghost news-refresh" onClick={() => load(true)} disabled={loading} title="Retélécharger les prix">
                {loading ? 'Chargement…' : '↻ Actualiser'}
              </button>
            </div>
            {home && !searchMode && <p className="hint news-updated">Prix mis à jour {timeAgo(home.fetchedAt)}</p>}
            {searching && searchMode && results && <p className="hint news-updated">Recherche…</p>}
            {content()}
          </div>
        )}
      </div>
    </Modal>
  )
})

export default ShopPanel
