// Une petite question d'un magasin (« Ta manette n'est pas compatible… OK / Annuler »), posée par Gamer Room à la place de sa
// fenêtre, qui reste cachée derrière. Dans le hub (pendant une installation) comme sur l'écran de chargement (pendant un
// lancement). Ses phrases et ses boutons sont ceux du magasin, dans sa langue : main/questionCard/ les lit dans sa fenêtre, et y
// recopie la réponse.
//
// Même allure que la carte « Installer » (InstallCard.tsx, installCard.css). Une autre question suit la première : la jaquette ne
// bouge pas, seuls les mots changent.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import type { QuestionCard as Question } from '@shared/question'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { focusOptions } from '../input/focusNav'
import { playBack, playConfirm, playDeny } from '../uiSounds'
import ActionRow from './ActionRow'
import type { PanelActionRef } from './InstallCard'
import { breathe } from './morph'
import './installCard.css'

/** Un A pressé moins de … ms après l'arrivée de la question ne répond rien (il visait autre chose) */
const GRACE_MS = 450
/** Les mots de la question d'avant s'effacent pendant ce temps (ms ; .install-page.is-away) */
const SWAP_MS = 150
/** La réponse attendue est écrite en grand, comme « Installer »… si elle est courte */
const BIG_LABEL = 22

interface Props {
  question: Question
  /** Le jeu qu'on installe ou qu'on lance (sa jaquette), s'il y en a un */
  game: Game | undefined
  visible: boolean
  actionRef?: PanelActionRef
  /** « Retour » : ne pas répondre */
  onBack: () => void
}

export default function QuestionCard({ question, game, visible, actionRef, onBack }: Props) {
  const [shown, setShown] = useState(question)
  const changing = shown.id !== question.id
  useEffect(() => {
    if (shown.id === question.id) return setShown(question)
    const timer = setTimeout(() => setShown(question), SWAP_MS)
    return () => clearTimeout(timer)
  }, [question, shown.id])

  const cover = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  return (
    <div
      className={`launcher-card install-card question-card glass${visible ? ' visible' : ''}${shown.status === 'sending' ? ' is-sending' : ''}`}
      role="dialog"
      aria-label={shown.title ?? shown.from}
    >
      {game && <div className="install-cover">{cover ? <img src={cover} alt="" draggable={false} /> : <span>{game.name.charAt(0)}</span>}</div>}
      <div className="install-pages">
        <div className={`install-page${changing ? ' is-away' : ''}`} inert={changing}>
          <Page key={shown.id} question={shown} visible={visible && !changing} actionRef={actionRef} onBack={onBack} />
        </div>
      </div>
    </div>
  )
}

function Page({ question, visible, actionRef, onBack }: Omit<Props, 'game'>) {
  const { id, status, from, title, lines, choices, checks, notes, buttons } = question
  const pageRef = useRef<HTMLDivElement>(null)
  const openedAt = useRef(performance.now())
  const isEarly = (): boolean => performance.now() - openedAt.current < GRACE_MS
  const [choice, setChoice] = useState<number | null>(() => (choices.some((c) => c.checked) ? choices.findIndex((c) => c.checked) : null))
  const [checked, setChecked] = useState(() => checks.map((c) => c.checked))
  /** Le bouton choisi à la manette ou au clavier (le trait se pose dessous), null : on est plus haut */
  const [button, setButton] = useState<number | null>(0)
  /** Celui sur lequel le joueur a appuyé : son trait respire tant que le magasin n'a pas fini */
  const [pressed, setPressed] = useState<number | null>(null)
  const sending = status === 'sending' || pressed !== null
  const pressedRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => (pressed === null ? undefined : breathe(pressedRef.current!)), [pressed])

  // Le choix commence sur son premier bouton (« OK », « Jouer »…), jamais sur « Annuler » : questionCard/readQuestion.ts les range ainsi
  const focusFirst = (): void => pageRef.current?.querySelector<HTMLElement>('.install-actions button')?.focus(focusOptions())
  useEffect(() => {
    if (visible) {
      openedAt.current = performance.now()
      focusFirst()
    } else if (pageRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [visible])

  const answer = (index: number): void => {
    if (sending || isEarly()) return
    if (choices.length > 0 && choice === null && !buttons[index].cancels) {
      playDeny()
      pageRef.current?.querySelector<HTMLElement>('.install-row')?.focus(focusOptions())
      return
    }
    if (buttons[index].cancels) playBack()
    else playConfirm()
    setPressed(index)
    void window.api.answerQuestion({ id, button: index, choice, checks: checked })
  }

  const act = (action: NavAction): void => {
    if (action === 'back') {
      playBack()
      return onBack()
    }
    const root = pageRef.current
    if (!root || sending) return
    const focused = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      if (focused) neighbour(root, focused, action)?.focus(focusOptions())
      else focusFirst()
    } else if (action === 'confirm') {
      if (focused) focused.click()
      else focusFirst()
    }
  }
  useEffect(() => {
    if (!actionRef || !visible) return
    actionRef.current = act
    return () => {
      actionRef.current = null
    }
  })

  // (Un message sans titre : celui qui parle, « Steam »)
  const heading = title ?? from
  /** La réponse attendue ; les autres sont de simples mots */
  const isMain = (index: number): boolean => index === 0 && !buttons[0].cancels && buttons[0].label.length <= BIG_LABEL
  return (
    <div ref={pageRef}>
      <h2 className={`install-title${heading.length > 34 ? ' is-long' : ''}`}>{heading}</h2>
      {lines.length > 0 && (
        <div className="question-lines">
          {lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}

      {choices.length > 0 && (
        <div className="install-places" role="radiogroup" aria-label={heading}>
          {choices.map(({ label }, i) => (
            <button key={i} className="install-row" role="radio" aria-checked={i === choice} onClick={() => setChoice(i)}>
              <i className="install-dot" aria-hidden="true" />
              <span className="question-choice">{label}</span>
            </button>
          ))}
        </div>
      )}

      {checks.length > 0 && (
        <div className="install-options">
          {checks.map(({ label }, i) => (
            <button
              key={i}
              className="install-check"
              role="checkbox"
              aria-checked={checked[i]}
              onClick={() => setChecked(checked.map((on, at) => (at === i ? !on : on)))}
            >
              <i aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M5.5 12.6l4.3 4.3 8.7-9.4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </i>
              {label}
            </button>
          ))}
        </div>
      )}

      {notes.length > 0 && (
        <div className="question-lines is-note">
          {notes.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
        </div>
      )}

      <div
        onFocus={(e) => setButton([...e.currentTarget.querySelectorAll<HTMLElement>('button')].indexOf(e.target))}
        onBlur={() => setButton(null)}
      >
        <ActionRow className="install-actions" active={pressed ?? button}>
          {buttons.map(({ label }, i) => (
            <button
              key={i}
              ref={i === pressed ? pressedRef : undefined}
              className={`${isMain(i) ? 'play-btn' : 'btn action-word'}${i === pressed ? ' is-pressed' : ''}`}
              onClick={() => answer(i)}
            >
              {isMain(i) ? <span className="play-btn-label">{label}</span> : label}
            </button>
          ))}
          <button className="btn action-word install-real" onClick={() => isEarly() || sending || void window.api.showQuestionWindow()}>
            {t('Voir la fenêtre de {magasin}', { magasin: from })}
          </button>
        </ActionRow>
      </div>
    </div>
  )
}

/**
 * Haut / bas : la ligne d'à côté, toujours par son premier bouton. Gauche / droite : dans la même ligne. (Ses boutons peuvent être
 * sur deux lignes, s'ils sont longs : gauche / droite passe de l'une à l'autre.)
 */
function neighbour(root: HTMLElement, from: HTMLElement, action: 'up' | 'down' | 'left' | 'right'): HTMLElement | undefined {
  const lines = [...root.querySelectorAll<HTMLElement>('button.install-row, .install-options, .install-actions')].map((line) =>
    line instanceof HTMLButtonElement ? [line] : [...line.querySelectorAll<HTMLElement>('button')]
  )
  const at = lines.findIndex((line) => line.includes(from))
  if (action === 'up' || action === 'down') return lines[at + (action === 'down' ? 1 : -1)]?.[0]
  return lines[at]?.[lines[at].indexOf(from) + (action === 'right' ? 1 : -1)]
}
