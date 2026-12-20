// Les fenêtres des points de sauvegarde (avant-lancement) :
//  - « Revenir à hier, 23 h 47 ? » : ce qui va se passer, en trois lignes (la partie actuelle gardée, le Cloud, la
//    vérification), puis Revenir et jouer / Revenir sans jouer / Annuler ;
//  - « Ce point » (X / touche C, ou clic droit) : nommer, épingler, effacer (un 2e appui pour de bon) ;
//  - « Nommer ce point » : un champ (à la manette, A ouvre le clavier virtuel) ;
//  - « Comment ça marche ? » (Y / touche E) : 4 onglets (SavesHelp.tsx).
// Des fenêtres de verre ordinaires (Modal.tsx, morph.ts), posées sur la page (portail) : l'avant-lancement, en
// dessous, ne prend pas les clics. La manette y est menée par useStageSaves.ts (gauche / droite, A, B).

import { useEffect, useRef, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Game } from '@shared/types'
import type { GameSaves } from '@shared/saves'
import Modal from '../Modal'
import { focusOptions } from '../../input/focusNav'
import { dialogButtons, type DialogAction, type SaveDialog } from './useStageSaves'
import { isKeptBeforeRestore, pointName, pointWhen, pointWhenInSentence } from './pointText'
import { SaveIcon } from './saveIcons'
import SavesHelp, { HELP_TABS } from './SavesHelp'

/** « 19 janvier » */
function dayText(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''
}

interface Props {
  game: Game
  saves: GameSaves | null
  dialog: SaveDialog
  focus: number
  onFocus: (index: number) => void
  onAction: (action: DialogAction) => void
  onName: (name: string) => void
  onClose: () => void
}

/** Le texte de chaque bouton. */
function label(action: DialogAction, dialog: SaveDialog): string {
  switch (action) {
    case 'play':
      return 'Revenir et jouer'
    case 'restore':
      return 'Revenir sans jouer'
    case 'cancel':
      return 'Annuler'
    case 'close':
      return 'Fermer'
    case 'rename':
      return dialog.kind !== 'help' && dialog.point.name ? 'Renommer' : 'Nommer'
    case 'pin':
      return dialog.kind !== 'help' && dialog.point.pinned ? 'Ne plus épingler' : 'Épingler'
    case 'delete':
      return dialog.kind === 'options' && dialog.confirmDelete ? 'Effacer pour de bon ?' : 'Effacer'
    case 'save':
      return 'Enregistrer'
    default:
      return HELP_TABS.find((t) => action === `help-${t.id}`)?.label ?? ''
  }
}

const TITLES: Record<SaveDialog['kind'], string> = {
  restore: 'Revenir à un point',
  options: 'Ce point',
  rename: 'Nommer ce point',
  help: 'Comment ça marche ?'
}

export default function SaveDialogs({ game, saves, dialog, focus, onFocus, onAction, onName, onClose }: Props) {
  const buttons = dialogButtons(dialog, game)
  const box = useRef<HTMLDivElement>(null)

  // L'élément choisi à la manette a aussi le vrai focus (cadre dessiné, Entrée au clavier)
  useEffect(() => {
    box.current?.querySelectorAll<HTMLElement>('[data-dialog-item]')[focus]?.focus(focusOptions())
  }, [focus, dialog.kind])

  const busy = dialog.kind === 'restore' && dialog.busy
  const kept = saves?.kept ?? 10
  const hover = (i: number) => (event: MouseEvent) => {
    if (event.movementX !== 0 || event.movementY !== 0) onFocus(i)
  }

  /** Un bouton de la fenêtre (son numéro : sa place dans `buttons`). */
  const button = (action: DialogAction) => {
    const i = buttons.indexOf(action)
    return (
      <button
        key={action}
        type={action === 'save' ? 'submit' : 'button'}
        data-dialog-item
        className={`btn ${action === 'play' || action === 'save' ? 'btn-primary' : action === 'delete' ? 'btn-danger' : 'btn-ghost'}${i === focus ? ' is-focus' : ''}`}
        disabled={busy}
        onMouseMove={hover(i)}
        onClick={action === 'save' ? undefined : () => onAction(action)}
      >
        {label(action, dialog)}
      </button>
    )
  }

  return createPortal(
    <Modal title={TITLES[dialog.kind]} onClose={onClose} className={`save-dialog-modal is-${dialog.kind}`} ref={box}>
      <div className="save-dialog">
        {dialog.kind === 'restore' && (
          <>
            <p className="save-dialog-question">Revenir à {pointWhenInSentence(dialog.point)} ?</p>
            {pointName(dialog.point) && <p className="save-dialog-name">« {pointName(dialog.point)} »</p>}
            <ul className="save-dialog-lines">
              <li>
                <SaveIcon name={saves?.inPlaceName ? 'user' : 'shield'} />
                {saves?.inPlaceName ? (
                  <span>
                    La partie de <b>{saves.inPlaceName}</b>, dans le jeu, est d’abord rangée dans ses points : elle ne risque rien.
                  </span>
                ) : (
                  <span>
                    Ta partie actuelle est d’abord <b>gardée 30 jours</b> (« Avant le retour ») : tu pourras y revenir.
                  </span>
                )}
              </li>
              {saves?.cloud && (
                <li>
                  <SaveIcon name="cloud" />
                  <span>
                    Si {saves.cloud} demande quelle version garder, choisis <b>« ce PC »</b> : c’est ce point.
                  </span>
                </li>
              )}
              <li>
                <SaveIcon name="check" />
                <span>Chaque fichier est vérifié, et au lancement Gamer Room regarde que c’est bien ce point qui est chargé.</span>
              </li>
            </ul>
            {busy && <p className="save-dialog-busy">Retour en cours…</p>}
            {dialog.error && <p className="save-dialog-error">{dialog.error}</p>}
            <div className="save-dialog-actions">{buttons.map(button)}</div>
          </>
        )}

        {dialog.kind === 'options' && (
          <>
            <p className="save-dialog-question">{pointWhen(dialog.point)}</p>
            {pointName(dialog.point) && <p className="save-dialog-name">« {pointName(dialog.point)} »</p>}
            <p className="save-dialog-text">
              {dialog.point.pinned
                ? 'Épinglé : il n’est jamais effacé tout seul.'
                : isKeptBeforeRestore(dialog.point)
                  ? `Ta partie d’avant un retour : gardée jusqu’au ${dayText(dialog.point.keptUntil)}, puis elle s’efface comme les autres. Épinglée, elle reste.`
                  : `Les points les plus anciens s’effacent tout seuls (les ${kept} derniers sont gardés). Épinglé, il reste.`}
            </p>
            <div className="save-dialog-actions">{buttons.map(button)}</div>
          </>
        )}

        {dialog.kind === 'rename' && (
          <form
            className="form save-dialog-rename"
            onSubmit={(event) => {
              event.preventDefault()
              onAction('save')
            }}
          >
            <p className="save-dialog-question">{pointWhen(dialog.point)}</p>
            <input
              data-dialog-item
              value={dialog.name}
              maxLength={60}
              placeholder="Ex. « Avant le boss »"
              aria-label="Nom du point"
              onMouseMove={hover(0)}
              onFocus={() => focus !== 0 && onFocus(0)}
              onChange={(event) => onName(event.target.value)}
            />
            <p className="save-dialog-text">Vide = pas de nom (on voit juste la date).</p>
            <div className="save-dialog-actions">{buttons.filter((a) => a !== 'field').map(button)}</div>
          </form>
        )}

        {dialog.kind === 'help' && (
          <>
            <div className="save-help-tabs" role="tablist">
              {HELP_TABS.map((tab) => {
                const action = `help-${tab.id}` as const
                const i = buttons.indexOf(action)
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-dialog-item
                    aria-selected={dialog.tab === tab.id}
                    className={`save-help-tab${dialog.tab === tab.id ? ' is-on' : ''}${i === focus ? ' is-focus' : ''}`}
                    onMouseMove={hover(i)}
                    onClick={() => {
                      onFocus(i)
                      onAction(action)
                    }}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
            <SavesHelp tab={dialog.tab} kept={kept} />
            <div className="save-dialog-actions">{button('close')}</div>
          </>
        )}
      </div>
    </Modal>,
    document.body
  )
}
