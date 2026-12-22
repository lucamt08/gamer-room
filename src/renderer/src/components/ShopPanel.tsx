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
// Les infos viennent du processus principal (main/shop/), gardées 15 min (useShop.ts).
// Dans la DA principale, le Magasin est une PAGE en plein écran (pages/ShopPage.tsx) : cette fenêtre sert aux DA de
// test. Les deux partagent leurs données (useShop.ts) et la manette dans la fiche (shopSheetNav.ts).
import { forwardRef, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Game, ShopGame } from '@shared/types'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import ShopGameView from './ShopGameView'
import { ShopCard } from './ShopCards'
import { timeAgo } from './NewsCards'
import { focusElement } from '../input/focusNav'
import { useShop } from './useShop'
import { SCROLL_STEP, focusSheetStart, shopSheetNav, useStepScroll } from './shopSheetNav'
import './shop.css'

/** Onglet de la recherche (il n'apparaît que quand on cherche) */
const SEARCH_TAB = 'search'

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
  const shop = useShop(library, onMessage)
  const { home, loading, load, query, setQuery, results, searching, searchMode, open, closeGame, owned, buy } = shop
  const [tab, setTab] = useState('best')
  /** Carte ouverte en dernier : on y revient en fermant la fiche */
  const lastCard = useRef<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)

  const openGame = (card: ShopGame): void => {
    lastCard.current = card.id
    shop.openGame(card)
  }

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
      focusSheetStart(pageRef.current)
      return
    }
    if (!lastCard.current) return
    const card = bodyRef.current?.querySelector<HTMLElement>(`[data-shop-id="${CSS.escape(lastCard.current)}"]`)
    if (card) focusElement(card)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!open, offersReady])

  /** Fait défiler la fenêtre de `step` pixels, en douceur (false : elle ne peut pas aller plus loin). */
  const scrollWindow = useStepScroll(() => bodyRef.current?.closest<HTMLElement>('.modal-body'))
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
      if (open && shopSheetNav(action, pageRef.current, scrollWindow, lastOffer)) return true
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

  const noInternet = t('Rien à afficher pour le moment (pas d’Internet, ou les magasins ne répondent pas). Réessaie avec « Actualiser ».')
  const current = home?.tabs.find((t) => t.id === tab) ?? home?.tabs[0]

  const content = () => {
    if (searchMode) {
      if (!results) return <p className="hint news-empty">{t('Recherche de « {query} »…', { query: query.trim() })}</p>
      if (results.length === 0) return <p className="hint news-empty">{t('Aucun jeu à vendre trouvé pour « {query} ».', { query: query.trim() })}</p>
      return (
        <>
          <h3 className="form-section">{t('Résultats pour « {query} »', { query: query.trim() })}</h3>
          {grid(results)}
        </>
      )
    }
    if (!home) return <p className="hint news-empty">{loading ? t('Ouverture du magasin…') : noInternet}</p>
    return current?.sections.map((section) => (
      <div key={section.id} className="shop-section">
        <h3 className="form-section">{section.label}</h3>
        {section.hint && <p className="hint shop-section-hint">{section.hint}</p>}
        {section.games.length ? grid(section.games) : <p className="hint news-empty">{noInternet}</p>}
      </div>
    ))
  }

  return (
    <Modal title={t('Magasin')} onClose={onClose} ref={ref} className="news-modal shop-modal">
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
                    {t('Recherche')}
                  </button>
                )}
              </div>
              <input
                className="shop-search"
                type="search"
                placeholder={t('Rechercher un jeu à acheter…')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t('Rechercher un jeu à acheter')}
                spellCheck={false}
              />
              <button className="btn btn-ghost news-refresh" onClick={() => load(true)} disabled={loading} title={t('Retélécharger les prix')}>
                {loading ? t('Chargement…') : t('↻ Actualiser')}
              </button>
            </div>
            {home && !searchMode && <p className="hint news-updated">{t('Prix mis à jour {timeAgo}', { timeAgo: timeAgo(home.fetchedAt) })}</p>}
            {searching && searchMode && results && <p className="hint news-updated">{t('Recherche…')}</p>}
            {content()}
          </div>
        )}
      </div>
    </Modal>
  )
})

export default ShopPanel
