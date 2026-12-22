// Les cartes du menu Nouveautés (NewsPanel.tsx) : une carte de jeu (promo, gratuit, sortie) et une carte
// d'article (actus). Ce sont des boutons : la manette s'y déplace avec la croix / le stick, A les ouvre.
import type { NewsArticle, NewsGame } from '@shared/types'
import { formatPercent, locale, t } from '@shared/i18n'

/** « 10 déc. » (et l'année si ce n'est pas cette année) */
export function shortDate(ms: number): string {
  const date = new Date(ms)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** « il y a 5 min », « il y a 3 h », « hier », « le 2 déc. » */
export function timeAgo(ms: number): string {
  const minutes = Math.round((Date.now() - ms) / 60_000)
  if (minutes < 1) return t("à l'instant")
  if (minutes < 60) return t('il y a {minutes} min', { minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('il y a {heures} h', { heures: hours })
  if (hours < 48) return t('hier')
  return t('le {date}', { date: shortDate(ms) })
}

/** La ligne sous le nom du jeu : prix, réduction, dates. */
function GameDetails({ game, kind }: { game: NewsGame; kind: 'deal' | 'free' | 'upcoming' | 'new' }) {
  if (kind === 'free') {
    const from = game.startsAt ? shortDate(game.startsAt) : null
    const to = game.endsAt ? shortDate(game.endsAt) : null
    const when = from
      ? to
        ? t('Gratuit du {debut} au {fin}', { debut: from, fin: to })
        : t('Gratuit dès le {debut}', { debut: from })
      : to
        ? t("Gratuit jusqu'au {fin}", { fin: to })
        : t('Gratuit')
    return (
      <div className="news-card-line">
        <span className={`news-badge${game.startsAt ? ' news-badge-soon' : ''}`}>{game.startsAt ? t('Bientôt') : t('Gratuit')}</span>
        {game.originalPrice && <s className="news-old-price">{game.originalPrice}</s>}
        <span className="news-when">{when}</span>
      </div>
    )
  }
  if (kind === 'upcoming') {
    const when = game.releaseText ?? (game.startsAt ? t('Sortie le {shortDate}', { shortDate: shortDate(game.startsAt) }) : t('Prochainement'))
    return (
      <div className="news-card-line">
        <span className="news-when">{when}</span>
      </div>
    )
  }
  return (
    <div className="news-card-line">
      {game.discountPercent > 0 && <span className="news-badge">{formatPercent(-game.discountPercent)}</span>}
      {game.originalPrice && <s className="news-old-price">{game.originalPrice}</s>}
      {game.price && <span className="news-price">{game.price}</span>}
      {kind === 'deal' && game.endsAt && <span className="news-when">{t("jusqu'au {shortDate}", { shortDate: shortDate(game.endsAt) })}</span>}
    </div>
  )
}

interface GameCardProps {
  game: NewsGame
  kind: 'deal' | 'free' | 'upcoming' | 'new'
  onOpen: (game: NewsGame) => void
}

export function NewsGameCard({ game, kind, onOpen }: GameCardProps) {
  return (
    <button className="news-card" data-news-id={game.id} onClick={() => onOpen(game)} title={game.name}>
      <div className="news-card-image">
        {game.image ? <img src={game.image} alt="" loading="lazy" draggable={false} /> : <span>{game.name}</span>}
      </div>
      <div className="news-card-text">
        <span className="news-card-name">{game.name}</span>
        <GameDetails game={game} kind={kind} />
      </div>
    </button>
  )
}

interface ArticleCardProps {
  article: NewsArticle
  onOpen: (article: NewsArticle) => void
}

export function NewsArticleCard({ article, onOpen }: ArticleCardProps) {
  return (
    <button className="news-article" data-news-id={article.id} onClick={() => onOpen(article)}>
      <div className="news-article-image">{article.image && <img src={article.image} alt="" loading="lazy" draggable={false} />}</div>
      <div className="news-article-text">
        <span className="news-article-meta">
          {article.source} · {timeAgo(article.publishedAt)}
        </span>
        <span className="news-article-title">{article.title}</span>
        {article.summary && <span className="news-article-summary">{article.summary}</span>}
      </div>
    </button>
  )
}
