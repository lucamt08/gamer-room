// Clavier virtuel pour la manette (disposition QWERTY), affiché en bas de l'écran quand on remplit un champ de
// texte à la manette (recherche d'un jeu, nom du jeu, clé SteamGridDB…). Le champ rempli et la façon d'écrire
// dedans : input/virtualKeyboard.ts.
//
// À la manette :
//   stick / croix = choisir une touche · A = la taper · B = fermer le clavier · Start = OK
//   X = effacer · Y = espace · RT = majuscule · LT = symboles et accents · LB / RB = déplacer le curseur
//   manette PlayStation : la bouger vise aussi les touches (gyroscope, voir input/useGyroPointer.ts)
// Le bouton de la manette est écrit en petit sur la touche qui fait la même chose (champ `pad`).
// Les touches marchent aussi à la souris. Au vrai clavier, on tape directement dans le champ (Échap ferme).
//
// Majuscule : un appui = la prochaine lettre en majuscule, deux appuis = verrouillée (⇪), trois = normal.

import { useEffect, useRef, useState } from 'react'
import type { NavAction } from '../input/actions'
import {
  backspace,
  caretPosition,
  closeVirtualKeyboard,
  keyboardTarget,
  moveCaret,
  onKeyboardChange,
  typeText,
  type TextField
} from '../input/virtualKeyboard'
import { moveFocus } from '../input/focusNav'
import { useGyroPointer } from '../input/useGyroPointer'
import PadGlyph from './PadGlyph'
import { keyAt, keyboardRows, keyCenter, nextKeyboardPage, upperKey, type KeyboardKey, type KeyboardPage, type KeyboardShift } from '@shared/keyboardLayout'
import { t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'
import ControlHints from './ControlHints'

// (Les touches et leur disposition : shared/keyboardLayout.ts, communes avec le clavier du panneau des fenêtres)
type Key = KeyboardKey
type Page = KeyboardPage
type Shift = KeyboardShift
const rowsFor = (page: Page): Key[][] => keyboardRows(page, 'field')

/** Ce qu'on affiche comme titre au-dessus du texte : le nom du champ. */
function fieldLabel(input: TextField): string {
  const label = input.closest('label')?.firstChild?.textContent?.trim()
  return input.dataset.vkLabel || label || input.getAttribute('aria-label') || input.placeholder || t('Texte')
}

// Le composant enregistre ici sa fonction qui réagit à la manette (appelée par App.tsx, voir virtualKeyboardAction)
let actionHandler: ((action: NavAction, key?: string) => boolean | void) | null = null

/**
 * Un bouton de manette (ou une touche du vrai clavier) pendant que le clavier virtuel est ouvert.
 * `key` = la touche du vrai clavier (absente pour la manette). Renvoie false : « je n'en fais rien ».
 */
export function virtualKeyboardAction(action: NavAction, key?: string): boolean | void {
  return actionHandler?.(action, key)
}

export default function VirtualKeyboard() {
  const [input, setInput] = useState<TextField | null>(keyboardTarget)
  const [page, setPage] = useState<Page>('letters')
  const [shift, setShift] = useState<Shift>('off')
  const [cursor, setCursor] = useState({ row: 1, col: 0 }) // sur le « q »
  // Le texte du champ, pour l'afficher (relu à chaque changement)
  const [, setTick] = useState(0)
  // Langue changée pendant que le clavier est ouvert : le nom du champ est relu une fois la page réécrite
  const lang = useLanguage()
  useEffect(() => setTick((n) => n + 1), [lang])

  // Ouverture / fermeture du clavier
  useEffect(
    () =>
      onKeyboardChange(() => {
        const target = keyboardTarget()
        setInput(target)
        if (target) {
          setPage('letters')
          setShift('off')
          setCursor({ row: 1, col: 0 })
        }
      }),
    []
  )

  // Le texte change (touche tapée, vrai clavier, curseur déplacé) : on redessine.
  // Classe « vkb-open » sur <html> : les fenêtres remontent au-dessus du clavier (styles.css).
  useEffect(() => {
    document.documentElement.classList.toggle('vkb-open', !!input)
    if (!input) return
    input.scrollIntoView({ block: 'nearest' })
    const refresh = (): void => setTick((t) => t + 1)
    const events = ['input', 'select', 'keyup', 'click']
    for (const event of events) input.addEventListener(event, refresh)
    return () => {
      for (const event of events) input.removeEventListener(event, refresh)
    }
  }, [input])

  const rows = rowsFor(page)

  // Gyroscope : le pointeur qui vise les touches quand on bouge une manette PlayStation
  const keysRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<HTMLSpanElement>(null)
  const activeCol = Math.min(cursor.col, rows[cursor.row].length - 1)
  const pointerShown = useGyroPointer(!!input, keysRef, pointerRef, `${cursor.row}:${activeCol}`, (row, col) =>
    setCursor((c) => (c.row === row && c.col === col ? c : { row, col }))
  )

  /** OK : on ferme le clavier, puis on envoie le formulaire ou on descend, si le champ le demande. */
  const done = (): void => {
    const field = keyboardTarget()
    closeVirtualKeyboard()
    if (!field) return
    if (field.dataset.vkSubmit !== undefined) field.form?.requestSubmit()
    if (field.dataset.vkNext !== undefined) moveFocus(field.closest<HTMLElement>('.modal, .fp-main, .gm-pg') ?? document.body, field, 'down')
  }

  /** Appui sur une touche (A à la manette, ou clic). */
  const press = (key: Key): void => {
    if (key.text) {
      typeText(shift === 'off' ? key.text : upperKey(key.text))
      if (shift === 'once') setShift('off')
      return
    }
    switch (key.action) {
      case 'shift':
        setShift(shift === 'off' ? 'once' : shift === 'once' ? 'locked' : 'off')
        break
      case 'backspace':
        backspace()
        break
      case 'space':
        typeText(' ')
        break
      case 'left':
      case 'right':
        moveCaret(key.action === 'left' ? -1 : 1)
        break
      case 'page': {
        const next: Page = nextKeyboardPage(page)
        setPage(next)
        break
      }
      case 'ok':
        done()
        break
    }
  }

  /** Déplace la touche choisie. Gauche / droite font le tour de la rangée ; haut / bas gardent la colonne. */
  const move = (direction: 'up' | 'down' | 'left' | 'right'): void => {
    const row = rows[cursor.row]
    if (direction === 'left' || direction === 'right') {
      const step = direction === 'right' ? 1 : -1
      setCursor({ row: cursor.row, col: (cursor.col + step + row.length) % row.length })
      return
    }
    const nextRow = cursor.row + (direction === 'down' ? 1 : -1)
    if (nextRow < 0 || nextRow >= rows.length) return
    setCursor({ row: nextRow, col: keyAt(rows[nextRow], keyCenter(row, cursor.col)) })
  }

  // La fonction qui réagit à la manette (relue à chaque affichage : elle voit toujours l'état à jour)
  const handlerRef = useRef<typeof actionHandler>(null)
  handlerRef.current = (action, key) => {
    // Vrai clavier : on tape directement dans le champ. Échap ferme le clavier virtuel, le reste garde son effet.
    if (key !== undefined) {
      if (action === 'back') closeVirtualKeyboard()
      else return false
      return
    }
    switch (action) {
      case 'up':
      case 'down':
      case 'left':
      case 'right':
        move(action)
        break
      case 'confirm':
        press(rows[cursor.row][Math.min(cursor.col, rows[cursor.row].length - 1)])
        break
      case 'back': // B : fermer le clavier (le texte tapé reste dans le champ)
        closeVirtualKeyboard()
        break
      case 'menu': // Start : OK
        done()
        break
      case 'cover': // X : effacer
        backspace()
        break
      case 'edit': // Y : espace
        typeText(' ')
        break
      case 'pageNext': // RT : majuscule
        press({ label: '⇧', action: 'shift', width: 1 })
        break
      case 'pagePrev': // LT : page suivante (symboles et accents, cyrillique)
        setPage(nextKeyboardPage(page))
        break
      case 'prevLibrary': // LB
      case 'nextLibrary': // RB
        moveCaret(action === 'prevLibrary' ? -1 : 1)
        break
    }
  }
  useEffect(() => {
    actionHandler = (action, key) => handlerRef.current?.(action, key)
    return () => {
      actionHandler = null
    }
  }, [])

  if (!input || !input.isConnected) return null

  const value = input.value
  const shown = input.type === 'password' ? '•'.repeat(value.length) : value
  const caret = caretPosition(input)

  return (
    <div className="vkb" role="dialog" aria-label={t('Clavier virtuel')}>
      <div className="vkb-field">
        <span className="vkb-label">{fieldLabel(input)}</span>
        <span className="vkb-text">
          {shown.slice(0, caret)}
          <span className="vkb-caret" />
          {shown.slice(caret)}
          {value.length === 0 && <span className="vkb-placeholder">{input.placeholder}</span>}
        </span>
      </div>
      <div className="vkb-keys" ref={keysRef}>
        {rows.map((row, r) => (
          <div className="vkb-row" key={r}>
            {row.map((key, c) => {
              const active = r === cursor.row && c === Math.min(cursor.col, row.length - 1)
              const on = key.action === 'shift' && shift !== 'off'
              return (
                <button
                  key={c}
                  type="button"
                  tabIndex={-1}
                  data-row={r}
                  data-col={c}
                  className={`vkb-key${active ? ' vkb-key-active' : ''}${on ? ' vkb-key-on' : ''}${key.action ? ' vkb-key-special' : ''}`}
                  style={{ flexGrow: key.width }}
                  // Le champ de texte garde le focus quand on clique sur une touche
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setCursor({ row: r, col: c })
                    press(key)
                  }}
                >
                  {key.action === 'shift' && shift === 'locked'
                    ? '⇪'
                    : key.text && shift !== 'off'
                      ? upperKey(key.label)
                      : key.label}
                  {key.pad && (
                    <span className="vkb-pad">
                      <PadGlyph name={key.pad} size={14} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
        {/* (toujours là, caché tant que le gyroscope n'a pas bougé : useGyroPointer le déplace lui-même) */}
        <span ref={pointerRef} className={`vkb-gyro-pointer${pointerShown ? ' is-shown' : ''}`} aria-hidden="true" />
      </div>
      {/* (les autres boutons de la manette sont dessinés en petit sur les touches) */}
      <ControlHints
        placement="inline"
        className="vkb-help"
        hints={[
          { pad: 'face-down', label: t('Taper la lettre'), keys: ['clic'] },
          { pad: 'face-right', label: t('Fermer le clavier'), keys: [t('Échap')] }
        ]}
      />
    </div>
  )
}
