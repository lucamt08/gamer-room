// Recherche « tolérante » d'un jeu par son nom (fenêtre « Rechercher » du hub, voir SearchPanel.tsx).
// Le jeu est trouvé même quand ce qu'on tape n'est pas exactement son nom :
//  - petite faute de frappe : « rocket leage », « cyberpnk », « fortnight » ;
//  - nom pas fini (on tape encore) : « witch » → The Witcher 3 ;
//  - mots dans le désordre, sans accents, sans ponctuation : « strike counter » → Counter-Strike 2 ;
//  - abréviation : « gta 5 », « gtav » → Grand Theft Auto V, « lol » → League of Legends ;
//  - chiffres romains : « final fantasy 7 » = « Final Fantasy VII ».
//
// Comment : chaque jeu reçoit une note de 0 (rien à voir) à 1 (nom identique). On garde ceux qui ont
// au moins MIN_SCORE, du plus ressemblant au moins ressemblant.

import { gameKey } from './duplicates'
import { compareNames } from './i18n'

/** Note minimale pour qu'un jeu apparaisse dans les résultats. */
const MIN_SCORE = 0.5

/** Chiffres romains des noms de jeux (« Final Fantasy VII »), et leur valeur. */
const ROMAN: Record<string, string> = {
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10',
  xi: '11',
  xii: '12',
  xiii: '13'
}
const ARABIC = Object.fromEntries(Object.entries(ROMAN).map(([roman, arabic]) => [arabic, roman]))

/** Un mot, et son autre écriture s'il y en a une (« v » ↔ « 5 »). */
interface Word {
  text: string
  alt?: string
}

/** « Batman™: Arkham Knight » → les mots « batman », « arkham », « knight ». */
function wordsOf(text: string): Word[] {
  return gameKey(text)
    .split(' ')
    .filter(Boolean)
    .map((text) => ({ text, alt: ROMAN[text] ?? ARABIC[text] }))
}

/**
 * Nombre de fautes de frappe pour passer de `a` à `b` : une lettre en trop, en moins, remplacée,
 * ou deux lettres inversées (« gmae » → « game » = 1 faute). C'est la « distance de Damerau-Levenshtein ».
 */
export function typoCount(a: string, b: string): number {
  // d[i][j] = fautes entre les i premières lettres de a et les j premières de b
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      // deux lettres inversées
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

/** Fautes acceptées selon la longueur du mot : aucune pour 3 lettres, puis 1, 2, 3. */
function allowedTypos(length: number): number {
  if (length <= 3) return 0
  if (length <= 5) return 1
  if (length <= 8) return 2
  return 3
}

/**
 * Fautes entre `typed` et le DÉBUT de `word` (on n'a peut-être pas fini de taper) :
 * « cyberpnk » contre « cyberpunk2077 » = 1.
 */
function prefixTypos(typed: string, word: string): number {
  let best = Infinity
  for (let length = typed.length - 1; length <= typed.length + 1; length++) {
    if (length < 1 || length > word.length) continue
    best = Math.min(best, typoCount(typed, word.slice(0, length)))
  }
  return best
}

/** Du japonais ou du chinois : deux caractères y font déjà un mot (pas d'espaces entre les mots). */
const isIdeographic = (text: string): boolean => /^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]{2,}$/u.test(text)

/** Ressemblance (0 à 1) entre un mot tapé et un mot écrit d'une seule façon. */
function textScore(typed: string, text: string): number {
  if (typed === text) return 1
  // Début du mot (on est en train de le taper) : meilleur quand il en manque peu
  if (text.startsWith(typed)) return 0.75 + (0.2 * typed.length) / text.length
  let score = 0
  // Faute de frappe sur le mot entier
  const typos = typoCount(typed, text)
  if (typos <= allowedTypos(Math.max(typed.length, text.length))) {
    score = 0.85 * (1 - typos / Math.max(typed.length, text.length))
  }
  // Faute de frappe sur un début de mot (4 lettres au moins, sinon tout ressemble à tout)
  if (typed.length >= 4 && text.length > typed.length) {
    const typosStart = prefixTypos(typed, text)
    if (typosStart <= allowedTypos(typed.length)) score = Math.max(score, 0.8 * (1 - typosStart / typed.length))
  }
  // Morceau au milieu du mot (« craft » dans « minecraft »)
  if ((typed.length >= 3 || isIdeographic(typed)) && text.includes(typed)) score = Math.max(score, 0.55)
  return score
}

/** Ressemblance entre un mot tapé et un mot du nom (sous ses deux écritures : « v » et « 5 »). */
function wordScore(typed: Word, word: Word): number {
  let best = 0
  for (const a of [typed.text, typed.alt]) {
    for (const b of [word.text, word.alt]) {
      if (a && b) best = Math.max(best, textScore(a, b))
    }
  }
  return best
}

/** Initiales des mots du nom (les nombres restent entiers) : « Grand Theft Auto V » → « gtav » et « gta5 ». */
function initialsOf(words: Word[], useAlt: boolean): string {
  return words
    .map((w) => {
      const text = useAlt && w.alt ? w.alt : w.text
      return /^\d+$/.test(text) ? text : text[0]
    })
    .join('')
}

/** Un mot tapé est-il l'abréviation de mots qui se suivent dans le nom ? (« gta » dans « Grand Theft Auto V ») */
function isAbbreviation(typed: string, words: Word[]): boolean {
  if (typed.length < 2 || !/^[a-z]+$/.test(typed)) return false
  for (let i = 0; i < words.length; i++) {
    if (initialsOf(words.slice(i), false).startsWith(typed)) return true
  }
  return false
}

/** Note de ressemblance (0 à 1) entre ce qui est tapé et le nom d'un jeu. */
export function matchScore(query: string, name: string): number {
  const typedWords = wordsOf(query)
  const nameWords = wordsOf(name)
  if (typedWords.length === 0 || nameWords.length === 0) return 0

  // 1. Mot par mot : chaque mot tapé contre le mot du nom qui lui ressemble le plus (dans n'importe quel ordre)
  let total = 0
  for (const typed of typedWords) {
    let best = Math.max(0, ...nameWords.map((word) => wordScore(typed, word)))
    if (isAbbreviation(typed.text, nameWords)) best = Math.max(best, 0.85)
    total += best
  }
  let score = total / typedWords.length
  // Petit bonus quand le nom commence exactement par ce qui est tapé
  if (gameKey(name).startsWith(gameKey(query))) score = Math.min(1, score + 0.1)

  // 2. Tout collé, sans espaces : « counterstrike », « rocketleague », « gta5 »
  const typed = typedWords.map((w) => w.text).join('')
  const full = nameWords.map((w) => w.text).join('')
  if (typed.length >= 2) {
    if (full === typed) score = Math.max(score, 1)
    else if (full.startsWith(typed)) score = Math.max(score, 0.9)
    else if ((typed.length >= 3 || isIdeographic(typed)) && full.includes(typed)) score = Math.max(score, 0.7)
    else if (typed.length >= 4) {
      const typos = Math.min(typoCount(typed, full), prefixTypos(typed, full))
      if (typos <= allowedTypos(typed.length)) score = Math.max(score, 0.8 * (1 - typos / typed.length))
    }
    // Abréviation de tout le nom : « gtav », « gta5 », « lol »
    if (initialsOf(nameWords, false).startsWith(typed) || initialsOf(nameWords, true).startsWith(typed)) {
      score = Math.max(score, 0.85)
    }
  }
  return score
}

/**
 * Les éléments dont le nom ressemble à `query`, du plus ressemblant au moins ressemblant
 * (à égalité : le nom le plus court, puis l'ordre alphabétique). Au plus `limit` résultats.
 */
export function fuzzySearch<T>(items: T[], nameOf: (item: T) => string, query: string, limit = 30): T[] {
  if (!gameKey(query)) return []
  return items
    .map((item) => ({ item, name: nameOf(item), score: matchScore(query, nameOf(item)) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length || compareNames(a.name, b.name))
    .slice(0, limit)
    .map((r) => r.item)
}
