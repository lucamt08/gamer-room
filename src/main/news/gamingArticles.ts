// Menu Nouveautés, partie Actus : les derniers articles de sites de jeux vidéo en français, mélangés et triés
// du plus récent au plus ancien.
//
// Chaque site publie un « flux RSS » : une page faite pour les programmes, qui liste ses derniers articles
// (titre, lien, résumé, date, image). On lit seulement ces quelques champs, avec des expressions régulières :
// pas besoin d'une bibliothèque pour ça. Un site qui ne répond pas est simplement absent de la liste.

import type { NewsArticle } from '@shared/types'
import { getText } from '../httpJson'

/** Les sites (vérifiés en décembre 2026). Pour en ajouter un : son nom et l'adresse de son flux RSS. */
const FEEDS: { source: string; url: string }[] = [
  { source: 'Jeuxvideo.com', url: 'https://www.jeuxvideo.com/rss/rss-news.xml' },
  { source: 'Gamekult', url: 'https://www.gamekult.com/feed.xml' },
  { source: 'Gameblog', url: 'https://www.gameblog.fr/rss.php' }
]

/** Combien d'articles au plus, tous sites confondus */
const MAX_ARTICLES = 40
/** Longueur max d'un résumé (caractères) */
const SUMMARY_LENGTH = 220

/** Remplace les « &amp; », « &#039; »… par les vrais caractères. */
function decodeEntities(text: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»' }
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole
    }
    return named[code.toLowerCase()] ?? whole
  })
}

/** Le texte d'une balise (<title>…</title>), sans CDATA ni HTML. */
function tagText(item: string, tag: string): string {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(item)
  if (!match) return ''
  const raw = match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  // D'abord les entités (le HTML est parfois écrit « &lt;p&gt; »), puis on retire les balises HTML
  return decodeEntities(decodeEntities(raw).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

/** L'image de l'article : <enclosure url="…">, <media:content url="…"> ou <media:thumbnail url="…">. */
function imageOf(item: string): string | null {
  const match = /<(?:enclosure|media:content|media:thumbnail)[^>]*\burl="([^"]+)"/i.exec(item)
  return match ? decodeEntities(match[1]) : null
}

/** Coupe un texte trop long à la fin d'un mot. */
function shorten(text: string): string {
  if (text.length <= SUMMARY_LENGTH) return text
  return text.slice(0, SUMMARY_LENGTH).replace(/\s+\S*$/, '') + '…'
}

/** Les articles d'un flux RSS. */
function parseFeed(xml: string, source: string): NewsArticle[] {
  const articles: NewsArticle[] = []
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = tagText(item, 'title')
    const url = tagText(item, 'link') || tagText(item, 'guid')
    const publishedAt = Date.parse(tagText(item, 'pubDate'))
    if (!title || !/^https:\/\//.test(url)) continue
    articles.push({
      id: url,
      title,
      summary: shorten(tagText(item, 'description')),
      image: imageOf(item),
      url,
      source,
      publishedAt: Number.isFinite(publishedAt) ? publishedAt : 0
    })
  }
  return articles
}

/** Les derniers articles de tous les sites, du plus récent au plus ancien. */
export async function gamingArticles(): Promise<NewsArticle[]> {
  const lists = await Promise.all(
    FEEDS.map(async ({ source, url }) => {
      const xml = await getText(url)
      return xml ? parseFeed(xml, source) : []
    })
  )
  return lists
    .flat()
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_ARTICLES)
}
