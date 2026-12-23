// La traduction de Gamer Room. Tout texte affiché passe par ici (interface ET processus principal) :
//
//   t('Retour')                                     → « Back » en anglais
//   t('{jeu} ajouté', { jeu: game.name })           → une valeur au milieu : {nom}, jamais de morceaux collés
//   tn(count, '{n} jeu', '{n} jeux')                → un pluriel ({n} = le nombre, déjà bien écrit)
//   rich('Choisis <b>ton jeu</b>', { b: … })        → du gras ou une touche au milieu (renderer i18n/rich.tsx)
//
// Le français reste écrit dans le code : c'est lui la « clé ». Les autres langues sont dans locales/<langue>.json
// (« texte français » : « texte traduit »). Un texte pas encore traduit s'affiche en anglais, sinon en français :
// jamais de trou à l'écran. `npm run langues` trouve les textes oubliés.
//
// Un même mot français qui se traduit de deux façons : ajouter une précision après « ¦ », jamais affichée :
//   t('Note¦sur 5 étoiles')   et   t('Note¦petit texte')
//
// ⚠️ Un texte dans une constante en haut d'un fichier est lu UNE fois, au démarrage : il resterait dans l'ancienne
// langue. On l'écrit avec « get », il est alors relu à chaque affichage :
//   const TABS = [{ id: 'games', get label() { return t('Jeux') } }]
import { languageInfo, type LanguageId } from './languages'

export * from './languages'

/** Les formes d'un pluriel (Intl.PluralRules) : l'anglais a « one / other », le polonais « one / few / many »… */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }

/** Le contenu d'un fichier de locales/ : texte français → texte traduit. Pluriel : « singulier || pluriel » → formes. */
export type Dictionary = Record<string, string | PluralForms>

/** Une langue prête à l'emploi (envoyée par le processus principal à chaque fenêtre). */
export interface LanguagePack {
  language: LanguageId
  /** Pour écrire les dates et les nombres (« fr-FR », « en-GB »…). */
  locale: string
  dictionary: Dictionary
}

export type TextParams = Record<string, string | number>

let current: LanguagePack = { language: 'fr', locale: 'fr-FR', dictionary: {} }
let plurals = new Intl.PluralRules('fr')
let numbers = new Intl.NumberFormat('fr-FR')
/** (« Halo 2 » avant « Halo 10 » ; accents et majuscules ignorés) */
let collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true })

/** Change la langue de tous les textes (appLanguage.ts côté main, i18n/language.ts côté interface). */
export function setLanguagePack(pack: LanguagePack): void {
  current = pack
  plurals = new Intl.PluralRules(languageInfo(pack.language).locale)
  numbers = new Intl.NumberFormat(pack.locale)
  collator = new Intl.Collator(pack.locale, { sensitivity: 'base', numeric: true })
}

/** La langue affichée. */
export const language = (): LanguageId => current.language

/** Pour les dates et les nombres : `date.toLocaleDateString(locale(), …)`. */
export const locale = (): string => current.locale

/** Un pourcentage écrit comme dans la langue du joueur : « 78 % », « 78% », « %78 » (turc). `value` va de 0 à 100. */
export const formatPercent = (value: number, digits = 0): string =>
  new Intl.NumberFormat(current.locale, { style: 'percent', maximumFractionDigits: digits }).format(value / 100)

/** Un nombre écrit comme dans la langue du joueur : « 12 500 », « 12,500 », « 12.500 ». */
export const formatNumber = (value: number, options?: Intl.NumberFormatOptions): string =>
  options ? value.toLocaleString(current.locale, options) : numbers.format(value)

/** Range deux noms dans l'ordre alphabétique de la langue. */
export const compareNames = (a: string, b: string): number => collator.compare(a, b)

/** « Zelda, Hades et Celeste » : une liste écrite comme dans la langue du joueur. */
export const listText = (items: string[]): string =>
  new Intl.ListFormat(current.locale, { style: 'long', type: 'conjunction' }).format(items)

/** Le texte français sans sa précision (« Note¦sur 5 étoiles » → « Note »). */
const withoutHint = (french: string): string => {
  const at = french.indexOf('¦')
  return at < 0 ? french : french.slice(0, at)
}

/** Met les valeurs à leur place : « {jeu} ajouté » + { jeu: 'Hades' } → « Hades ajouté ». */
const fill = (text: string, params: TextParams): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole))

/** Le texte français, dans la langue du joueur. */
export function t(french: string, params?: TextParams): string {
  const found = current.dictionary[french]
  const text = typeof found === 'string' && found ? found : withoutHint(french)
  return params ? fill(text, params) : text
}

/** Un texte qui dépend d'un nombre. Dans les textes, {n} = ce nombre. */
export function tn(count: number, one: string, many: string, params?: TextParams): string {
  const found = current.dictionary[`${one} || ${many}`]
  const text =
    found && typeof found === 'object'
      ? (found[plurals.select(count)] ?? found.other)
      : withoutHint(Math.abs(count) < 2 ? one : many)
  return fill(text, { n: numbers.format(count), ...params })
}

/**
 * Déclare un texte à traduire SANS le traduire tout de suite : pour un texte gardé dans un fichier ou envoyé à un
 * ami (il reste en français), traduit au moment de l'afficher par `t(…)`.
 */
export const later = (french: string): string => french

/** La même liste, en morceaux : un nombre = l'élément à cette place, un texte = ce qui le sépare du suivant (« , », « et »). */
export const listParts = (count: number): (number | string)[] =>
  new Intl.ListFormat(current.locale, { style: 'long', type: 'conjunction' })
    .formatToParts(Array.from({ length: count }, (_, index) => String(index)))
    .map((part) => (part.type === 'element' ? Number(part.value) : part.value))
