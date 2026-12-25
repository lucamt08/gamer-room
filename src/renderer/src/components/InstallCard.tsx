// La carte « Installer » de Gamer Room (Steam, Epic, Riot, Battle.net) : au lieu de la fenêtre du magasin, le joueur choisit ICI le
// disque et les raccourcis. C'est un MIROIR de la boîte du magasin, cachée derrière le hub (main/installCard/) : elle n'invente rien,
// tout ce qu'elle montre vient de cette boîte, et chaque choix y est fait tout de suite. Elle est au milieu du panneau des fenêtres
// (LauncherPanel.tsx) : si le magasin demande autre chose (un contrat à accepter, se connecter…), sa vraie fenêtre prend sa place.
//
//  - elle est là dès le clic. Tant que le magasin n'a pas ouvert sa boîte, il n'y a rien à choisir : une phrase le dit, et la
//    place des choix est gardée. Ils arrivent ensuite en fondu, rien ne bouge ;
//  - haut / bas : le disque, le dossier, les raccourcis, les boutons ; A coche ou valide ; B annule (ou remonte d'un dossier) ;
//  - un choix en train d'être fait chez le magasin respire. Il l'a refusé ? C'est écrit, et la carte montre ce qui est vraiment choisi ;
//  - un seul disque : rien à choisir, il est juste écrit ;
//  - Epic, Riot et Battle.net installent dans un dossier : il est écrit comme chez eux, et « Autre dossier… » ouvre FolderPicker.tsx ;
//  - ce que le magasin tient à dire avant (Riot installe son anti-triche avec le jeu) est écrit sous les cases, avec ses mots.

import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Game, LauncherPanelState } from '@shared/types'
import { fitsIn, FOLDER, type InstallCard as CardState, type InstallOption, type InstallPlace } from '@shared/install'
import { formatSize } from '@shared/playtime'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { focusOptions } from '../input/focusNav'
import { playBack, playConfirm, playDeny } from '../uiSounds'
import ActionRow from './ActionRow'
import FolderPicker from './FolderPicker'
import PlayButton from './PlayButton'
import { storeStatus } from './storeStatus'
import SwapText from './SwapText'
import './installCard.css'

/** Ce que l'accueil appelle pour chaque touche ou bouton pendant que la carte est ouverte (App.tsx, AppConsole.tsx) */
export type PanelActionRef = MutableRefObject<((action: NavAction) => void) | null>

/** Un A pressé moins de … ms après l'ouverture (ou après l'arrivée des choix) ne valide rien : il visait autre chose */
const GRACE_MS = 450

/** Les mots du magasin, s'il en a pour nous. Sinon les nôtres, pour les choix que Gamer Room connaît. */
function optionLabel({ id, label }: InstallOption): string {
  if (label) return label
  if (id === 'menu') return t('Dans le menu Démarrer')
  return id === 'updates' ? t('Mises à jour automatiques') : t('Raccourci sur le bureau')
}

interface Props {
  /** L'état du panneau, avec sa carte. (La carte partie, elle s'efface telle qu'elle était : LauncherPanel.tsx) */
  state: LauncherPanelState
  card: CardState
  game: Game | undefined
  visible: boolean
  actionRef?: PanelActionRef
}

export default function InstallCard({ state, card, game, visible, actionRef }: Props) {
  const { store } = state
  const { status, changing, refused } = card
  const waiting = status === 'waiting'
  const sending = status === 'sending'
  const pageRef = useRef<HTMLDivElement>(null)
  const [picking, setPicking] = useState(false)
  const pickerAction = useRef<((action: NavAction) => void) | null>(null)
  /** Le bouton du bas choisi à la manette ou au clavier (le trait se pose dessous), null : on est plus haut */
  const [button, setButton] = useState<number | null>(0)

  const openedAt = useRef(performance.now())
  const isEarly = (): boolean => performance.now() - openedAt.current < GRACE_MS
  /** « Installer » n'écoute pas avant cette heure : le joueur appuyait déjà, sans avoir vu les choix */
  const armedAt = useRef(0)
  useEffect(() => {
    armedAt.current = performance.now() + GRACE_MS
  }, [waiting, visible])

  // Le choix commence sur « Installer » : le plus souvent, il n'y a qu'à valider. Il y revient si sa ligne n'est plus là
  const focusInstall = (): void => pageRef.current?.querySelector<HTMLElement>('.play-btn')?.focus(focusOptions())
  useEffect(() => {
    const focused = document.activeElement as HTMLElement | null
    const inside = !!pageRef.current?.parentElement?.contains(focused)
    if (visible) {
      if (!inside || focused?.closest('[inert]')) focusInstall()
      // (Elle s'efface : le hub reprend les touches)
    } else if (inside) focused?.blur()
  }, [visible, waiting])

  // Le magasin a refusé un choix
  useEffect(() => {
    if (visible && refused) playDeny()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refused])

  const install = (): void => {
    const now = performance.now()
    if (waiting || now < armedAt.current) {
      armedAt.current = now + GRACE_MS // (il insiste : pas avant qu'il ait relâché)
      return
    }
    if (sending) return
    const place = card.places.find((p) => p.id === card.place)
    if (!place || !fitsIn(place, card.diskBytes)) {
      // (Pas assez de place : la ligne du disque le dit déjà, on y va)
      playDeny()
      pageRef.current?.querySelector<HTMLElement>('.install-row[aria-checked="true"], .install-row')?.focus(focusOptions())
      return
    }
    playConfirm()
    void window.api.giveInstallOrder()
  }
  const cancel = (): void => void window.api.closeLauncherPanel()

  /** Le choix du dossier se referme. (La carte ne peut reprendre le choix qu'une fois redessinée : elle est `inert` avant) */
  const backTo = useRef<string | null>(null)
  const closePicker = (target: string): void => {
    backTo.current = target
    setPicking(false)
  }
  useEffect(() => {
    if (picking || !backTo.current) return
    pageRef.current?.querySelector<HTMLElement>(backTo.current)?.focus(focusOptions())
    backTo.current = null
  }, [picking])
  // (La boîte du magasin s'est fermée pendant ce temps : plus de dossier à choisir)
  if (picking && waiting) setPicking(false)

  // La manette et le clavier (App.tsx, AppConsole.tsx)
  const act = (action: NavAction): void => {
    if (picking) return pickerAction.current?.(action)
    if (action === 'back') {
      playBack()
      return cancel()
    }
    const root = pageRef.current
    if (!root || sending) return
    const focused = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      if (focused) neighbour(root, focused, action)?.focus(focusOptions())
      else focusInstall()
    } else if (action === 'confirm') {
      if (focused) focused.click()
      else focusInstall()
    }
  }
  useEffect(() => {
    if (!actionRef || !visible) return
    actionRef.current = act
    return () => {
      actionRef.current = null
    }
  })

  const refusal = t('Refusé par {store}', { store })
  /** Sous le nom du jeu : ce qu'on attend, ou « Refusé par Steam » pour une case (sa ligne n'a pas la place de le dire) */
  const refusedOption = !waiting && card.options.some((o) => o.id === refused)
  const says = waiting || refusedOption
  // (Elle s'efface en gardant ses derniers mots)
  const phrase = useRef({ text: '', refusal: false })
  if (refusedOption) phrase.current = { text: refusal, refusal: true }
  else if (waiting || !phrase.current.text) phrase.current = { text: storeStatus(state) ?? t('{store} prépare l’installation…', { store }), refusal: false }
  // En attendant : les cases qui vont sûrement venir, invisibles, pour garder leur place
  const options = card.options.length > 0 || !waiting ? card.options : card.expected.options.map((id) => ({ id, label: null, checked: false }))

  const cover = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  const name = game?.name ?? state.game?.name ?? ''
  const download = formatSize(card.downloadBytes)
  const disk = formatSize(card.diskBytes)
  return (
    <div
      className={`launcher-card install-card glass${visible ? ' visible' : ''}${sending ? ' is-sending' : ''}`}
      role="dialog"
      aria-label={t('Installer {name}', { name })}
    >
      <div className="install-cover">{cover ? <img src={cover} alt="" draggable={false} /> : <span>{name.charAt(0)}</span>}</div>
      <div className="install-pages">
        <div ref={pageRef} className={`install-page${picking ? ' is-away' : ''}${waiting ? ' is-waiting' : ''}`} inert={picking}>
          <h2 className={`install-title${name.length > 34 ? ' is-long' : ''}`}>{name}</h2>
          {/* Une seule ligne, l'une à la place de l'autre : cette phrase, et les tailles que dit le magasin */}
          <div className={`install-under${says ? ' is-saying' : ''}`}>
            <p className={`install-says${phrase.current.refusal ? ' is-refusal' : ''}`} role="status" aria-hidden={!says}>
              {/* (Un refus n'est pas la suite de cette phrase : il arrive d'un coup avec ses mots, sans passer par les siens) */}
              <SwapText key={String(phrase.current.refusal)} text={phrase.current.text} sense={phrase.current.text} />
            </p>
            <p className="install-sizes" aria-hidden={says}>
              {download && <span>{t('{taille} à télécharger', { taille: download })}</span>}
              {disk && <span>{t('{taille} sur le disque', { taille: disk })}</span>}
            </p>
          </div>

          <div className="install-choices" inert={waiting}>
            <div className="install-places" role="radiogroup" aria-label={t('Où l’installer')}>
              {card.places.length === 0 && Array.from({ length: card.expected.places }, (_, i) => <p key={i} className="install-row" />)}
              {card.places.map((p) => (
                <PlaceRow
                  key={p.id}
                  place={p}
                  missing={fitsIn(p, card.diskBytes) ? 0 : card.diskBytes! - p.freeBytes!}
                  refusal={refused === p.id ? refusal : null}
                  checked={p.id === card.place}
                  changing={changing.includes(p.id)}
                  alone={card.places.length === 1 && !card.anyFolder}
                  onChoose={() => void window.api.chooseInstall({ drive: p.id })}
                />
              ))}
              {card.anyFolder && (
                <button className={`install-row install-row-folder${changing.includes(FOLDER) ? ' is-changing' : ''}`} onClick={() => setPicking(true)}>
                  <FolderPath key={card.folder} path={card.folder ?? ''} />
                  <span className={`install-row-free${refused === FOLDER ? ' is-short' : ''}`}>{refused === FOLDER ? refusal : t('Autre dossier…')}</span>
                </button>
              )}
            </div>

            {options.length > 0 && (
              <div className="install-options">
                {options.map((o) => (
                  <button
                    key={o.id}
                    className={`install-check${changing.includes(o.id) ? ' is-changing' : ''}`}
                    role="checkbox"
                    aria-checked={o.checked}
                    onClick={() => void window.api.chooseInstall({ option: o.id, checked: !o.checked })}
                  >
                    <i aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M5.5 12.6l4.3 4.3 8.7-9.4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </i>
                    {optionLabel(o)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`install-notes${card.notes.length > 0 && !waiting ? ' is-open' : ''}`}>
            <div>
              <div className="question-lines is-note">
                {card.notes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>
            </div>
          </div>

          <div
            onFocus={(e) => setButton([...e.currentTarget.querySelectorAll<HTMLElement>('button')].indexOf(e.target))}
            onBlur={() => setButton(null)}
          >
            <ActionRow className="install-actions" active={button}>
              <PlayButton install label={waiting || sending ? t('Un instant…') : t('Installer')} opening={waiting || sending} onClick={install} />
              <button className="btn action-word" onClick={() => isEarly() || cancel()}>
                {t('Annuler')}
              </button>
              <button className="btn action-word install-real" onClick={() => isEarly() || void window.api.showStoreWindow()}>
                {t('Voir la fenêtre de {magasin}', { magasin: store })}
              </button>
            </ActionRow>
          </div>
        </div>
        {card.anyFolder && (
          <FolderPicker
            visible={picking}
            actionRef={pickerAction}
            onPick={(folder) => {
              void window.api.chooseInstall({ folder })
              closePicker('.play-btn')
            }}
            onBack={() => closePicker('.install-row-folder')}
          />
        )}
      </div>
    </div>
  )
}

/**
 * Haut / bas : la ligne d'à côté, toujours par son PREMIER bouton (« bas » mène donc à « Installer », jamais à « Annuler »).
 * Gauche / droite : dans la même ligne.
 */
function neighbour(root: HTMLElement, from: HTMLElement, action: 'up' | 'down' | 'left' | 'right'): HTMLElement | undefined {
  const lines = [...root.querySelectorAll<HTMLElement>('button.install-row, .install-options, .install-actions')]
    .filter((line) => !line.closest('[inert]'))
    .map((line) => (line instanceof HTMLButtonElement ? [line] : [...line.querySelectorAll<HTMLElement>('button')]))
  const at = lines.findIndex((line) => line.includes(from))
  if (action === 'up' || action === 'down') return lines[at + (action === 'down' ? 1 : -1)]?.[0]
  return lines[at]?.[lines[at].indexOf(from) + (action === 'right' ? 1 : -1)]
}

interface PlaceProps {
  place: InstallPlace
  /** Ce qui manque pour le jeu (octets, 0 : il tient) */
  missing: number
  /** « Refusé par Steam » : le joueur vient de le choisir, et le magasin n'en a pas voulu */
  refusal: string | null
  checked: boolean
  changing: boolean
  alone: boolean
  onChoose: () => void
}

/** La fin d'un long chemin, qui reste toujours à l'écran : son dernier dossier, et ceux d'avant tant qu'elle fait … lettres au plus */
const PATH_END = 28

/** Le dossier, comme le magasin l'écrit. Trop long, il est coupé AVANT sa fin : c'est elle qui dit où va le jeu. */
function FolderPath({ path }: { path: string }) {
  let cut = path.length
  for (let at = path.lastIndexOf('\\'); at > 0; at = path.lastIndexOf('\\', at - 1)) {
    if (cut < path.length && path.length - at > PATH_END) break
    cut = at
  }
  return (
    <span className="install-row-name install-path" title={path}>
      <span>{path.slice(0, cut)}</span>
      <span>{path.slice(cut)}</span>
    </span>
  )
}

/** Un disque, son nom et sa place libre. */
function PlaceRow({ place, missing, refusal, checked, changing, alone, onChoose }: PlaceProps) {
  const note = missing
    ? t('Il manque {taille}', { taille: formatSize(missing) })
    : (refusal ?? (place.freeBytes === null ? null : t('{taille} libres', { taille: formatSize(place.freeBytes) || t('0 Go') })))
  const content = (
    <>
      <span className="install-row-name">{place.id}</span>
      <span className="install-row-note">{place.name ?? t('Disque local')}</span>
      {note && <span className={`install-row-free${missing || refusal ? ' is-short' : ''}`}>{note}</span>}
    </>
  )
  if (alone) return <p className="install-row is-alone">{content}</p>
  return (
    <button className={`install-row${changing ? ' is-changing' : ''}`} role="radio" aria-checked={checked} onClick={onChoose}>
      <i className="install-dot" aria-hidden="true" />
      {content}
    </button>
  )
}
