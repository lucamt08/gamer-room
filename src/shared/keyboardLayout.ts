// Les touches du clavier virtuel de la manette (disposition QWERTY), communes à ses deux versions :
//  - 'field'  : il remplit un champ de texte de Gamer Room (components/VirtualKeyboard.tsx) ;
//  - 'window' : il tape dans la fenêtre d'un AUTRE programme montrée dans le panneau (main/panelKeyboard.ts,
//    components/PanelKeyboard.tsx). Là, pas de « OK » : « Tab » (zone suivante) et « Entrée » à la place.
// Ici : seulement quelles touches, dans quel ordre, et comment passer d'une rangée à l'autre.

import { language, t } from './i18n'

/** Noms des dessins de boutons de manette utilisés sur les touches (voir components/PadGlyph.tsx). */
export type KeyboardPadGlyph = 'lt' | 'rt' | 'lb' | 'rb' | 'face-up' | 'face-left' | 'menu'

export type KeyboardAction = 'shift' | 'backspace' | 'space' | 'left' | 'right' | 'page' | 'ok' | 'tab' | 'enter'

/** Une touche. `width` en « largeurs de touche » (chaque rangée fait 10). */
export interface KeyboardKey {
  label: string
  /** Texte tapé (touches de lettres) ; sinon `action`. */
  text?: string
  action?: KeyboardAction
  width: number
  /** Bouton de la manette qui fait la même chose, dessiné en petit sur la touche (ex. bouton de gauche sur ⌫). */
  pad?: KeyboardPadGlyph
}

export type KeyboardPage = 'letters' | 'cyrillic' | 'symbols'
/** Majuscule : éteinte, pour la prochaine lettre seulement, ou verrouillée. */
export type KeyboardShift = 'off' | 'once' | 'locked'

/** Transforme "abc" en touches de lettres, réparties sur `width` largeurs de touche (chaque rangée fait 10). */
const chars = (text: string, width = [...text].length): KeyboardKey[] =>
  [...text].map((c) => ({ label: c, text: c, width: width / [...text].length }))

/** Les lettres à accent de chaque langue (page des symboles). Le japonais et le chinois s'écrivent au vrai clavier. */
const ACCENTS: Partial<Record<string, string>> = {
  es: 'ñáéíóúü¿¡',
  de: 'äöüßéè',
  it: 'àèéìòù',
  pt: 'ãõáàâéêíóôúç',
  nl: 'éèëïöü',
  pl: 'ąćęłńóśźż',
  tr: 'çğıİöşü'
}
const FRENCH_ACCENTS = 'éèàçùê'

/** La page d'après (touche « ?123 », LT à la manette) : lettres → (cyrillique, en russe) → symboles et accents. */
export function nextKeyboardPage(page: KeyboardPage): KeyboardPage {
  if (page === 'letters') return language() === 'ru' ? 'cyrillic' : 'symbols'
  return page === 'cyrillic' ? 'symbols' : 'letters'
}
const PAGE_LABELS: Record<KeyboardPage, string> = { letters: 'ABC', cyrillic: 'АБВ', symbols: '?123' }

/** Une lettre en majuscule (« ß » en a une aussi : sans elle, « SS »). */
export const upperKey = (text: string): string => (text === 'ß' ? 'ẞ' : text.toUpperCase())

/** Les rangées de touches d'une page (lettres, ou symboles et accents). */
export function keyboardRows(page: KeyboardPage, target: 'field' | 'window' = 'field'): KeyboardKey[][] {
  const pageKey: KeyboardKey = { label: PAGE_LABELS[nextKeyboardPage(page)], action: 'page', width: 1.5, pad: 'lt' }
  const bottom: KeyboardKey[] =
    target === 'field'
      ? [
          pageKey,
          { label: '←', action: 'left', width: 1, pad: 'lb' },
          { label: t('Espace¦touche du clavier'), action: 'space', width: 4, pad: 'face-up' },
          { label: '→', action: 'right', width: 1, pad: 'rb' },
          { label: 'OK', action: 'ok', width: 2.5, pad: 'menu' }
        ]
      : [
          pageKey,
          { label: '←', action: 'left', width: 1, pad: 'lb' },
          { label: t('Espace¦touche du clavier'), action: 'space', width: 3, pad: 'face-up' },
          { label: '→', action: 'right', width: 1, pad: 'rb' },
          { label: 'Tab ⇥', action: 'tab', width: 1.5 },
          { label: t('Entrée'), action: 'enter', width: 2, pad: 'menu' }
        ]
  const shift: KeyboardKey = { label: '⇧', action: 'shift', width: 1.5, pad: 'rt' }
  const erase: KeyboardKey = { label: '⌫', action: 'backspace', width: 1.5, pad: 'face-left' }
  if (page === 'letters') {
    return [chars('1234567890'), chars('qwertyuiop'), chars("asdfghjkl'"), [shift, ...chars('zxcvbnm'), erase], bottom]
  }
  if (page === 'cyrillic') {
    return [chars('1234567890'), chars('йцукенгшщзхъ', 10), chars('фывапролджэё', 10), [shift, ...chars('ячсмитьбю', 7), erase], bottom]
  }
  return [chars('1234567890'), chars('@#&_-+()/:'), chars(`${ACCENTS[language()] ?? FRENCH_ACCENTS}!?.,`, 10), [shift, ...chars(';"%*=~€'), erase], bottom]
}

/** Centre d'une touche (en largeurs de touche depuis la gauche de sa rangée). */
export function keyCenter(row: KeyboardKey[], col: number): number {
  let x = 0
  for (let i = 0; i < col; i++) x += row[i].width
  return x + row[col].width / 2
}

/** La touche d'une rangée qui se trouve sous la position `x`. */
export function keyAt(row: KeyboardKey[], x: number): number {
  let left = 0
  for (let i = 0; i < row.length; i++) {
    if (x < left + row[i].width) return i
    left += row[i].width
  }
  return row.length - 1
}

/** Ce que le clavier « de fenêtre » montre : sa page, sa majuscule, la touche choisie (envoyé par le main). */
export interface PanelKeyboardState {
  page: KeyboardPage
  shift: KeyboardShift
  row: number
  col: number
  /** Le nom du programme dans lequel on tape (« Epic Games »…), pour le rappel écrit au-dessus des touches */
  store: string
  /** En train de se fermer (animation de sortie) */
  leaving: boolean
}
