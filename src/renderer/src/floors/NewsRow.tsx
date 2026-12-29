// La ligne « NOUVEAUTÉS » du menu sous le hub (le joueur l'ajoute s'il veut : elles sont aussi dans le Magasin) : quelques
// grandes cartes. Chacune ouvre la fenêtre Nouveautés (components/NewsPanel.tsx).
import { useEffect, useState, type ReactElement } from 'react'
import { t, tn } from '@shared/i18n'
import type { NewsFeed } from '@shared/types'
import type { NewsTab } from '../components/NewsPanel'
import type { TileIconName } from '../home/TileIcon'
import { useLanguage } from '../i18n/language'
import { Choice } from './Choice'
import FloorPoster from './FloorPoster'
import { useMenuContent } from './menuContent'
import { lineSize } from './motion'

/** Les nouveautés : `null` tant qu'elles n'ont jamais été lues, 'failed' sans Internet. */
type News = NewsFeed | null | 'failed'

/** Gardées d'une ouverture à l'autre (le main ne les redemande à Internet que de temps en temps). */
let lastNews: News = null
function useNews(open: boolean): News {
  const [news, setNews] = useState<News>(lastNews)
  const lang = useLanguage()
  useEffect(() => {
    if (!open) return
    let gone = false
    const keep = (next: News): void => {
      lastNews = next
      if (!gone) setNews(next)
    }
    window.api.getNews(false).then(keep, () => keep(lastNews ?? 'failed'))
    return () => {
      gone = true
    }
  }, [open, lang])
  return news
}

interface Card {
  /** Son onglet dans la fenêtre Nouveautés. */
  id: NewsTab
  label: string
  icon: TileIconName
  role: 'price' | 'nav'
  images: (string | null)[]
  line: string
}
/** Combien de cartes tiennent, selon la place (motion.ts, lineSize). */
const CARDS: Record<string, number> = { '': 5, ' is-medium': 3, ' is-small': 2 }

export default function NewsRow(): ReactElement {
  const { actions, open } = useMenuContent()
  const news = useNews(open)
  const feed = news === 'failed' ? null : news
  const { epicFree = [], steamDeals = [], articles = [], newReleases = [], comingSoon = [] } = feed ?? {}
  const releases = [...newReleases, ...comingSoon]
  const images = (list: { image: string | null }[]): (string | null)[] => list.map((one) => one.image)
  const size = lineSize()
  const cards: Card[] = [
    { id: 'free', label: t('Jeux gratuits'), icon: 'gift', role: 'price', images: images(epicFree), line: tn(epicFree.length, '{n} jeu sur Epic', '{n} jeux sur Epic') },
    { id: 'deals', label: t('Promos Steam'), icon: 'tag', role: 'price', images: images(steamDeals), line: tn(steamDeals.length, '{n} promo', '{n} promos') },
    { id: 'articles', label: t('Actus'), icon: 'news', role: 'nav', images: images(articles), line: tn(articles.length, '{n} article', '{n} articles') },
    { id: 'releases', label: t('Sorties'), icon: 'calendar', role: 'nav', images: images(releases), line: tn(releases.length, '{n} jeu', '{n} jeux') }
  ]
  // (rien dedans : pas de carte vide ; tant qu'on n'a pas la réponse, leur place est gardée)
  const shown = cards.filter((card) => !feed || card.images.length > 0).slice(0, CARDS[size])
  const loading = news === null
  return (
    <div className={`hm-cards${size}`}>
      {news !== 'failed' &&
        shown.map((card, i) => (
          <Choice key={card.id} k={card.id} role={card.role} verb={t('Voir')} first={i === 0} onPress={() => actions.current.openNews({ tab: card.id })} className="is-card">
            <FloorPoster image={card.images.find(Boolean) ?? null} icon={card.icon} label={card.label} line={loading ? t('Chargement…') : card.line} />
          </Choice>
        ))}
      {(news === 'failed' || shown.length < CARDS[size]) && (
        <Choice k="all" verb={t('Voir')} first={news === 'failed'} onPress={() => actions.current.openNews()} className="is-card">
          {/* (une autre image que celles des cartes d'à côté) */}
          <FloorPoster
            image={articles[2]?.image ?? articles[1]?.image ?? steamDeals[1]?.image ?? null}
            icon="grid"
            label={t('Toutes les nouveautés')}
            line={news === 'failed' ? t('Pas d’Internet pour l’instant') : t('Promos, actus et sorties en grand')}
          />
        </Choice>
      )}
    </div>
  )
}
