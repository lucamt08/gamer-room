// Fenêtre « Nouveautés » (bouton de la barre du haut) : ce qui se passe en ce moment dans le jeu vidéo,
// en quatre onglets :
//  - Promos Steam  : les meilleures ventes en réduction (prix dans la monnaie du joueur) ;
//  - Gratuits Epic : les jeux offerts cette semaine, et ceux de la semaine prochaine ;
//  - Sorties       : les jeux attendus sur Steam, puis les sorties récentes populaires ;
//  - Actus         : les derniers articles de sites de jeux vidéo en français.
// Les infos viennent du processus principal (main/news/), gardées 15 min.
//
// Ouvrir une carte :
//  - un jeu Steam → sa page dans Steam, dans le panneau des fenêtres (on peut l'acheter avec son compte) ;
//    Steam pas installé → sa page web dans le lecteur ;
//  - un jeu Epic, un article → la page web dans le lecteur (NewsReader.tsx), DANS cette fenêtre.
// Manette : LB / RB changent d'onglet, la croix / le stick choisissent une carte, A l'ouvre, B ferme
// (ou revient à la liste depuis le lecteur : voir `actionRef`, appelé par App.tsx).
import { forwardRef, useCallback, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import type { NewsArticle, NewsFeed, NewsGame } from '@shared/types'
import { t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import NewsReader from './NewsReader'
import { NewsArticleCard, NewsGameCard, timeAgo } from './NewsCards'
import { focusElement } from '../input/focusNav'

export type NewsTab = 'deals' | 'free' | 'releases' | 'articles'
type Tab = NewsTab

const TABS: { id: Tab; label: string }[] = [
  { id: 'deals', get label() { return t('Promos Steam') } },
  { id: 'free', get label() { return t('Gratuits Epic') } },
  { id: 'releases', get label() { return t('Sorties') } },
  { id: 'articles', get label() { return t('Actus') } }
]

/** Défilement du lecteur à chaque pas de la manette / des flèches (pixels) */
const SCROLL_STEP = 140

interface Props {
  onClose: () => void
  /**
   * Rempli par cette fenêtre : App.tsx lui passe d'abord les actions de la manette / du clavier. Renvoie true
   * si elle les a prises (lecteur ouvert : haut / bas défilent, B revient à la liste).
   */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Onglet ouvert au départ (accueil). Absent = Promos Steam. */
  initialTab?: NewsTab
  /** Carte de l'accueil choisie : elle s'ouvre tout de suite (page Steam, ou lecteur), comme un clic dans la liste. */
  openFirst?: { game?: NewsGame; article?: NewsArticle }
}

const NewsPanel = forwardRef<HTMLDivElement, Props>(function NewsPanel({ onClose, actionRef, initialTab, openFirst }, ref) {
  const [tab, setTab] = useState<Tab>(initialTab ?? 'deals')
  const [feed, setFeed] = useState<NewsFeed | null>(null)
  const [loading, setLoading] = useState(true)
  /** Page ouverte dans le lecteur, ou null (la liste est affichée) */
  const [reading, setReading] = useState<{ url: string; title: string } | null>(null)
  /** Carte ouverte en dernier : on y revient en fermant le lecteur */
  const lastCard = useRef<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  const load = useCallback((refresh: boolean): void => {
    setLoading(true)
    window.api
      .getNews(refresh)
      .then(setFeed)
      .catch(() => setFeed(null))
      .finally(() => setLoading(false))
  }, [])
  // (et à chaque changement de langue : prix, dates et articles arrivent dans la nouvelle)
  const lang = useLanguage()
  useEffect(() => load(false), [load, lang])

  const closeReader = useCallback((): void => setReading(null), [])

  // Retour du lecteur : la carte ouverte reprend le focus (la manette repart d'où elle était)
  useEffect(() => {
    if (reading || !lastCard.current) return
    const card = bodyRef.current?.querySelector<HTMLElement>(`[data-news-id="${CSS.escape(lastCard.current)}"]`)
    if (card) focusElement(card)
  }, [reading])

  // Les actions de la manette / du clavier, avant la navigation normale dans la fenêtre (App.tsx)
  useEffect(() => {
    actionRef.current = (action: NavAction): boolean => {
      if (!reading) return false
      if (action === 'back') closeReader()
      else if (action === 'down' || action === 'nextLetter') void window.api.scrollNewsReader(SCROLL_STEP)
      else if (action === 'up' || action === 'prevLetter') void window.api.scrollNewsReader(-SCROLL_STEP)
      return true // lecteur ouvert : rien d'autre ne bouge derrière
    }
    return () => {
      actionRef.current = null
    }
  }, [actionRef, reading, closeReader])

  const openGame = async (game: NewsGame): Promise<void> => {
    lastCard.current = game.id
    if (game.steamAppId && (await window.api.openNewsGame(game.steamAppId, game.name)) === 'steam') return
    setReading({ url: game.url, title: game.name })
  }
  const openArticle = (article: NewsArticle): void => {
    lastCard.current = article.id
    setReading({ url: article.url, title: article.title })
  }

  // Carte choisie sur l'accueil : on l'ouvre tout de suite (une seule fois)
  useEffect(() => {
    if (openFirst?.game) void openGame(openFirst.game)
    else if (openFirst?.article) openArticle(openFirst.article)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const empty = (text: string) => <p className="hint news-empty">{text}</p>
  const noInternet = t('Rien à afficher pour le moment (pas d’Internet, ou le site ne répond pas). Réessaie avec « Actualiser ».')

  const games = (list: NewsGame[], kind: 'deal' | 'free' | 'upcoming' | 'new') => (
    <div className="news-grid">
      {list.map((game) => (
        <NewsGameCard key={game.id} game={game} kind={kind} onOpen={(g) => void openGame(g)} />
      ))}
    </div>
  )

  const content = (): ReactNode => {
    if (!feed) return loading ? <p className="hint news-empty">{t('Chargement des nouveautés…')}</p> : empty(noInternet)
    switch (tab) {
      case 'deals':
        return feed.steamDeals.length ? games(feed.steamDeals, 'deal') : empty(noInternet)
      case 'free':
        return feed.epicFree.length ? games(feed.epicFree, 'free') : empty(noInternet)
      case 'releases':
        return (
          <>
            <h3 className="form-section">{t('Bientôt disponibles')}</h3>
            {feed.comingSoon.length ? games(feed.comingSoon, 'upcoming') : empty(noInternet)}
            <h3 className="form-section">{t('Sorties récentes populaires')}</h3>
            {feed.newReleases.length ? games(feed.newReleases, 'new') : empty(noInternet)}
          </>
        )
      case 'articles':
        return feed.articles.length ? (
          <div className="news-articles">
            {feed.articles.map((article) => (
              <NewsArticleCard key={article.id} article={article} onOpen={openArticle} />
            ))}
          </div>
        ) : (
          empty(noInternet)
        )
    }
  }

  return (
    <Modal title={t('Nouveautés')} onClose={onClose} ref={ref} className={`news-modal${reading ? ' news-modal-reading' : ''}`}>
      {reading ? (
        <NewsReader url={reading.url} title={reading.title} onClose={closeReader} />
      ) : (
        <div className="news-body" ref={bodyRef}>
          <div className="news-top">
            <div className="tabs news-tabs" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`tab${tab === t.id ? ' tab-active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button className="btn btn-ghost news-refresh" onClick={() => load(true)} disabled={loading} title={t('Retélécharger les nouveautés')}>
              {loading ? t('Chargement…') : t('↻ Actualiser')}
            </button>
          </div>
          {feed && <p className="hint news-updated">{t('Mis à jour {timeAgo}', { timeAgo: timeAgo(feed.fetchedAt) })}</p>}
          {content()}
        </div>
      )}
    </Modal>
  )
})

export default NewsPanel
