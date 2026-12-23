// Menu Nouveautés, partie Actus : les derniers articles de sites de jeux vidéo DANS LA LANGUE DU JOUEUR, mélangés et
// triés du plus récent au plus ancien.
//
// Chaque site publie un « flux RSS » : une page faite pour les programmes, qui liste ses derniers articles
// (titre, lien, résumé, date, image). On lit seulement ces quelques champs, avec des expressions régulières :
// pas besoin d'une bibliothèque pour ça. Un site qui ne répond pas est simplement absent de la liste.

import type { NewsArticle } from '@shared/types'
import type { LanguageId } from '@shared/i18n'
import { appLanguage } from '../appLanguage'
import { getText } from '../httpJson'

interface Feed {
  source: string
  url: string
}

/**
 * Les sites de chaque langue (tous essayés le 22 décembre 2026 : ils répondent, leurs articles sont récents, et leurs
 * liens commencent par https). Pour en ajouter un : son nom et l'adresse de son flux RSS.
 */
const FEEDS: Record<LanguageId, Feed[]> = {
  fr: [
    { source: 'Jeuxvideo.com', url: 'https://www.jeuxvideo.com/rss/rss-news.xml' },
    { source: 'Gamekult', url: 'https://www.gamekult.com/feed.xml' },
    { source: 'Gameblog', url: 'https://www.gameblog.fr/rss.php' }
  ],
  en: [
    { source: 'PC Gamer', url: 'https://www.pcgamer.com/rss/' },
    { source: 'Eurogamer', url: 'https://www.eurogamer.net/feed' },
    { source: 'Rock Paper Shotgun', url: 'https://www.rockpapershotgun.com/feed' }
  ],
  es: [
    { source: '3DJuegos', url: 'https://www.3djuegos.com/index.xml' },
    { source: 'IGN España', url: 'https://es.ign.com/feed.xml' },
    { source: 'Hobby Consolas', url: 'https://www.hobbyconsolas.com/rss' }
  ],
  de: [
    { source: 'PC Games', url: 'https://www.pcgames.de/feed.cfm?menu_alias=home' },
    { source: 'IGN Deutschland', url: 'https://de.ign.com/feed.xml' },
    { source: 'Eurogamer.de', url: 'https://www.eurogamer.de/feed' }
  ],
  it: [
    { source: 'Everyeye', url: 'https://www.everyeye.it/feed/' },
    { source: 'IGN Italia', url: 'https://it.ign.com/feed.xml' },
    { source: 'The Games Machine', url: 'https://www.thegamesmachine.it/feed/' }
  ],
  pt: [
    { source: 'IGN Brasil', url: 'https://br.ign.com/feed.xml' },
    { source: 'Adrenaline', url: 'https://www.adrenaline.com.br/feed/' },
    { source: 'GameBlast', url: 'https://www.gameblast.com.br/feeds/posts/default?alt=rss' }
  ],
  nl: [
    { source: 'IGN Benelux', url: 'https://nl.ign.com/feed.xml' },
    { source: 'PlaySense', url: 'https://www.playsense.nl/feed/' },
    { source: 'InTheGame', url: 'https://www.inthegame.nl/feed/' }
  ],
  pl: [
    { source: 'Eurogamer.pl', url: 'https://www.eurogamer.pl/feed' },
    { source: 'CD-Action', url: 'https://cdaction.pl/rss' },
    { source: 'Gry-Online', url: 'https://www.gry-online.pl/rss/news.xml' }
  ],
  tr: [
    { source: 'Atarita', url: 'https://www.atarita.com/feed/' },
    { source: 'Oyun Günlüğü', url: 'https://www.oyungunlugu.com/feed' },
    { source: 'Merlin’in Kazanı', url: 'https://www.merlininkazani.com/rss' }
  ],
  ru: [
    { source: 'StopGame', url: 'https://rss.stopgame.ru/rss_news.xml' },
    { source: '3DNews', url: 'https://3dnews.ru/games/rss/' },
    { source: 'PlayGround.ru', url: 'https://www.playground.ru/rss/news.xml' }
  ],
  ja: [
    { source: 'AUTOMATON', url: 'https://automaton-media.com/feed/' },
    { source: '電ファミニコゲーマー', url: 'https://news.denfaminicogamer.jp/feed' },
    { source: 'インサイド', url: 'https://www.inside-games.jp/rss20/index.rdf' }
  ],
  zh: [
    { source: 'IGN 中国', url: 'https://www.ign.com.cn/feed.xml' },
    { source: '机核', url: 'https://www.gcores.com/rss' },
    { source: '游研社', url: 'https://www.yystv.cn/rss/feed' }
  ]
}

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

/**
 * L'image de l'article : <enclosure url="…">, <media:content url="…"> ou <media:thumbnail url="…">, sinon la première
 * image du texte de l'article (3DJuegos, AUTOMATON… ne la donnent que là).
 */
function imageOf(item: string): string | null {
  const match =
    /<(?:enclosure|media:content|media:thumbnail)[^>]*\burl="([^"]+)"/i.exec(item) ??
    /<img\b[^>]*\bsrc=["'](https:\/\/[^"']+)["']/i.exec(decodeEntities(item))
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
    FEEDS[appLanguage()].map(async ({ source, url }) => {
      const xml = await getText(url)
      return xml ? parseFeed(xml, source) : []
    })
  )
  // (certains sites donnent deux fois le même article : une adresse = un article)
  const byUrl = new Map(lists.flat().map((article) => [article.url, article]))
  return [...byUrl.values()]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_ARTICLES)
}
