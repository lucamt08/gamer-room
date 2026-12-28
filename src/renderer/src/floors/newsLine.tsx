// La ligne « NOUVEAUTÉS » du menu sous le carrousel : quatre grandes cartes (jeux gratuits, promos, actus, sorties), chacune
// avec son tiroir, puis tout le reste dans la fenêtre Nouveautés (components/NewsPanel.tsx).
import { useEffect, useState } from 'react'
import type { NewsFeed, NewsGame } from '@shared/types'
import { formatPercent, locale, t, tn } from '@shared/i18n'
import type { TileIconName } from '../home/TileIcon'
import { relativeTime } from '../carnet/carnetView'
import { useLanguage } from '../i18n/language'
import FloorPoster from './FloorPoster'
import type { FloorActions, FloorCardItem, FloorLineData, FloorPiece, FloorRole } from './floorTypes'

/** Les nouveautés : `null` tant qu'elles n'ont jamais été lues, 'failed' sans Internet. */
export type FloorNews = NewsFeed | null | 'failed'

/** Gardées d'une ouverture à l'autre (le main ne les redemande à Internet que de temps en temps). */
let lastNews: FloorNews = null
export function useFloorNews(open: boolean): FloorNews {
  const [news, setNews] = useState<FloorNews>(lastNews)
  const lang = useLanguage()
  useEffect(() => {
    if (!open) return
    let gone = false
    const keep = (next: FloorNews): void => {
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

const CARDS = 8
const WIDE = 1.78
/** « 3 janvier » */
const date = (at: number): string => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })

export function newsLine(news: FloorNews, actions: { current: FloorActions }): FloorLineData {
  const feed = news === 'failed' ? null : news
  const waiting = news === null
  const game = (item: NewsGame): (() => void) => () => actions.current.openNews({ game: item })

  const free = (feed?.epicFree ?? []).slice(0, CARDS).map((item): FloorCardItem => {
    const now = item.startsAt === null || item.startsAt <= Date.now()
    return {
      id: item.id,
      label: item.name,
      ratio: WIDE,
      look: 'image',
      image: item.image,
      tag: now ? t('Gratuit') : t('Bientôt'),
      facts: [
        now ? t('Gratuit sur Epic') : t('Gratuit bientôt sur Epic'),
        now && item.endsAt ? t("jusqu'au {shortDate}", { shortDate: date(item.endsAt) }) : !now && item.startsAt ? t('à partir du {date}', { date: date(item.startsAt) }) : ''
      ],
      verb: t('Voir'),
      role: 'price',
      run: game(item)
    }
  })
  const deals = (feed?.steamDeals ?? []).slice(0, CARDS).map((item): FloorCardItem => ({
    id: item.id,
    label: item.name,
    ratio: WIDE,
    look: 'image',
    image: item.image,
    tag: item.discountPercent ? `−${formatPercent(item.discountPercent)}` : undefined,
    facts: [
      item.price ? (item.originalPrice ? t('{prix} au lieu de {avant}', { prix: item.price, avant: item.originalPrice }) : item.price) : '',
      item.endsAt ? t("promo jusqu'au {date}", { date: date(item.endsAt) }) : ''
    ],
    verb: t('Voir'),
    role: 'price',
    run: game(item)
  }))
  const articles = (feed?.articles ?? []).slice(0, CARDS).map((item): FloorCardItem => ({
    id: item.id,
    label: item.title,
    ratio: WIDE,
    look: 'image',
    image: item.image,
    facts: [item.source, relativeTime(item.publishedAt)],
    verb: t('Lire'),
    role: 'nav',
    run: () => actions.current.openNews({ article: item })
  }))
  const releases = [...(feed?.newReleases ?? []).slice(0, CARDS / 2), ...(feed?.comingSoon ?? []).slice(0, CARDS / 2)].map((item): FloorCardItem => {
    const out = item.startsAt === null || item.startsAt <= Date.now()
    return {
      id: item.id,
      label: item.name,
      ratio: WIDE,
      look: 'image',
      image: item.image,
      tag: out ? undefined : t('Bientôt'),
      facts: [item.releaseText ?? (item.startsAt ? (out ? t('Sorti le {date}', { date: date(item.startsAt) }) : t('Le {date}', { date: date(item.startsAt) })) : ''), item.price ?? ''],
      verb: t('Voir'),
      role: 'nav',
      run: game(item)
    }
  })

  const shelf = (id: string, label: string, icon: TileIconName, role: FloorRole, cards: FloorCardItem[], line: string): FloorPiece | null =>
    cards.length || waiting
      ? {
          id,
          group: id,
          width: 30.6,
          form: 'card',
          role,
          label,
          draw: () => <FloorPoster image={cards.find((card) => card.image)?.image ?? null} icon={icon} label={label} line={waiting ? t('Chargement…') : line} />,
          drawer: cards
        }
      : null
  const pieces = [
    shelf('free', t('Jeux gratuits'), 'gift', 'price', free, tn(free.length, '{n} jeu sur Epic', '{n} jeux sur Epic')),
    shelf('deals', t('Promos Steam'), 'tag', 'price', deals, tn(deals.length, '{n} promo', '{n} promos')),
    shelf('articles', t('Actus'), 'news', 'nav', articles, tn(articles.length, '{n} article', '{n} articles')),
    shelf('releases', t('Sorties'), 'calendar', 'nav', releases, tn(releases.length, '{n} jeu', '{n} jeux'))
  ].filter((piece): piece is FloorPiece => !!piece)
  // (une autre image que celles des cartes d'à côté)
  const image = articles[2]?.image ?? articles[1]?.image ?? deals[1]?.image ?? null
  pieces.push({
    id: 'all-news',
    group: 'all',
    width: 30.6,
    form: 'card',
    role: 'nav',
    label: t('Toutes les nouveautés'),
    draw: () => (
      <FloorPoster
        image={image}
        icon="grid"
        label={t('Toutes les nouveautés')}
        line={news === 'failed' ? t('Pas d’Internet pour l’instant') : t('Promos, actus et sorties en grand')}
      />
    ),
    run: () => actions.current.openNews()
  })
  return { id: 'news', label: t('Nouveautés'), pieces }
}
