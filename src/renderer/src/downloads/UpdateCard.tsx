// La carte « Mise à jour » : on veut jouer, et une mise à jour attend le jeu. Gamer Room la propose, au lieu de laisser le magasin la
// faire d'office : la faire puis jouer, la faire en restant dans le hub, ou plus tard. Une fois en route, elle se met en pause d'ici.
// La même carte sert au téléchargement d'un jeu Steam qui s'installe.
//
// Ce qu'elle dit vient du magasin, en direct (main/downloads/). « Mettre à jour », « Mettre en pause »… appuient tout de suite sur le
// bouton de Steam (main/downloads/steamButton.ts) : la carte attend qu'il l'ait fait. S'il ne répond pas, sa vraie page s'ouvre à la
// place. Même allure que la carte « Installer » (components/installCard.css).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Download, DownloadOrder } from '@shared/downloads'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { storeName } from '@shared/launch'
import { formatSize } from '@shared/playtime'
import ActionRow from '../components/ActionRow'
import ControlHints from '../components/ControlHints'
import { breathe } from '../components/morph'
import type { NavAction } from '../input/actions'
import { focusOptions } from '../input/focusNav'
import { playBack, playConfirm } from '../uiSounds'
import { downloadFacts, downloadGauge, downloadLabel, updateText } from './downloadTexts'
import type { UpdateCardControl } from './useUpdateCard'
import '../components/installCard.css'
import './updateCard.css'

/** Un A pressé moins de … ms après l'arrivée de la carte (ou d'autres boutons) visait autre chose */
const GRACE_MS = 450

interface Props {
  control: UpdateCardControl
  game: Game
  /** undefined : il est fini */
  download: Download | undefined
  /** Steam a refusé : ce qu'il faut dire au joueur */
  onError: (error: unknown) => void
}

type Choice = { label: string; does: DownloadOrder | 'play' | 'play-updated' | 'back' }

/** Les boutons, selon où en est le téléchargement : le premier est ce que le joueur est venu faire. */
function choicesFor(game: Game, download: Download | undefined): Choice[] {
  const back = (label: string): Choice => ({ label, does: 'back' })
  if (!download) return [{ label: t('Jouer'), does: 'play' }, back(t('Retour'))]
  const { state, update, playable, percent } = download
  const moving = state === 'downloading' || state === 'finishing' || state === 'preparing'
  const pause: Choice[] = game.steamAppId && state !== 'finishing' ? [{ label: t('Mettre en pause'), does: 'pause' }] : []
  if (!update) {
    if (moving) return [...pause, back(t('Retour'))]
    return [{ label: state === 'paused' ? t('Reprendre') : t('Télécharger maintenant'), does: 'go' }, back(t('Retour'))]
  }
  if (moving) {
    const now: Choice[] = playable ? [{ label: t('Jouer sans attendre'), does: 'play' }] : []
    return [{ label: t("Jouer dès que c'est prêt"), does: 'play-updated' }, ...now, ...pause, back(t('Retour'))]
  }
  const begun = state === 'paused' && !!percent
  const only: Choice = playable
    ? { label: t('Jouer sans mettre à jour'), does: 'play' }
    : { label: begun ? t('Reprendre') : t('Mettre à jour'), does: 'go' }
  return [{ label: begun ? t('Reprendre et jouer') : t('Mettre à jour et jouer'), does: 'play-updated' }, only, back(begun ? t('Retour') : t('Plus tard'))]
}

export default function UpdateCard({ control, game, download, onError }: Props) {
  const { card, actionRef, close, choose: playGame } = control
  const visible = !!card && !card.closing
  const pageRef = useRef<HTMLDivElement>(null)
  /** Le bouton choisi à la manette ou au clavier (le trait se pose dessous) */
  const [button, setButton] = useState<number | null>(0)
  /** Celui sur lequel le joueur a appuyé : son trait respire tant que Steam n'a pas obéi */
  const [pressed, setPressed] = useState<number | null>(null)
  const pressedRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => (pressed === null || !pressedRef.current ? undefined : breathe(pressedRef.current)), [pressed])

  // (Demandé à Steam, ou en train de partir : la carte reste telle qu'elle était)
  const [shown, setShown] = useState(download)
  const frozen = pressed !== null || !visible
  useEffect(() => {
    if (!frozen) setShown(download)
  }, [download, frozen])
  // Annulé dans le magasin, avant d'être installé : plus rien à en dire
  const gone = !download && game.installed === false
  useEffect(() => {
    if (gone && visible) close()
  }, [gone, visible])

  const choices = choicesFor(game, shown)
  const readyAt = useRef(0)
  useEffect(() => {
    readyAt.current = performance.now() + GRACE_MS
  }, [choices.map((c) => c.label).join('|')])
  const focusFirst = (): void => pageRef.current?.querySelector<HTMLElement>('.install-actions button')?.focus(focusOptions())
  useEffect(() => {
    if (visible) focusFirst()
    else if (pageRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [visible])

  const choose = (index: number): void => {
    const choice = choices[index]
    if (!choice || !visible || pressed !== null || performance.now() < readyAt.current) return
    if (choice.does === 'back') {
      playBack()
      return close()
    }
    playConfirm()
    if (choice.does === 'play' || choice.does === 'play-updated') return playGame(choice.does === 'play-updated')
    setPressed(index)
    window.api
      .controlDownload(game.id, choice.does)
      .catch(onError)
      .finally(close)
  }
  const seeStore = (): void => {
    if (!visible || pressed !== null || performance.now() < readyAt.current) return
    playConfirm()
    close()
    void window.api.openDownloads(game.id)
  }

  const act = (action: NavAction): void => {
    if (action === 'back') {
      playBack()
      return close()
    }
    const buttons = [...(pageRef.current?.querySelectorAll<HTMLElement>('.install-actions button') ?? [])]
    const at = buttons.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return focusFirst()
    if (action === 'confirm') buttons[at].click()
    else if (action === 'left' || action === 'up') buttons[at - 1]?.focus(focusOptions())
    else if (action === 'right' || action === 'down') buttons[at + 1]?.focus(focusOptions())
  }
  useEffect(() => {
    if (!visible) return
    actionRef.current = act
    return () => {
      actionRef.current = null
    }
  })

  const state = pressed !== null ? t('Demandé à {magasin}…', { magasin: storeName(game) }) : stateText(shown)
  const facts = factsOf(game, shown)
  const gauge = shown && downloadGauge(shown)
  const cover = game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  return (
    <div
      className={`launcher-panel${visible ? ' visible' : ' closing'}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && visible && performance.now() >= readyAt.current) close()
      }}
    >
      <div
        className={`launcher-card install-card question-card update-card glass${visible ? ' visible' : ''}${pressed !== null ? ' is-sending' : ''}`}
        role="dialog"
        aria-label={game.name}
      >
        <div className="install-cover">{cover ? <img src={cover} alt="" draggable={false} /> : <span>{game.name.charAt(0)}</span>}</div>
        <div className="install-pages">
          <div className="install-page" ref={pageRef}>
            <h2 className={`install-title${game.name.length > 34 ? ' is-long' : ''}`}>{game.name}</h2>
            <div className="question-lines" role="status">
              <p>{state}</p>
            </div>
            <div className={`update-gauge${gauge ? ' is-on' : ''}${shown?.state === 'paused' ? ' is-paused' : ''}`} aria-hidden="true">
              <i style={{ scale: `${(gauge ?? 0) / 100} 1` }} />
            </div>
            <p className="update-facts">{facts.join(' · ') || ' '}</p>
            <div
              onFocus={(e) => setButton([...e.currentTarget.querySelectorAll<HTMLElement>('button')].indexOf(e.target))}
              onBlur={() => setButton(null)}
            >
              <ActionRow className="install-actions" active={pressed ?? button}>
                {choices.map(({ label }, i) => (
                  <button
                    key={i}
                    ref={i === pressed ? pressedRef : undefined}
                    className={`${i === 0 ? 'play-btn' : 'btn action-word'}${i === pressed ? ' is-pressed' : ''}`}
                    onClick={() => choose(i)}
                  >
                    {i === 0 ? <span className="play-btn-label">{label}</span> : label}
                  </button>
                ))}
                {shown && (
                  <button className="btn action-word install-real" onClick={seeStore}>
                    {t('Voir la fenêtre de {magasin}', { magasin: storeName(game) })}
                  </button>
                )}
              </ActionRow>
            </div>
          </div>
        </div>
      </div>
      {visible && (
        <ControlHints
          hints={[
            { pad: 'dpad', keys: ['←→'], label: t('Choisir') },
            { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
            { pad: 'face-right', keys: [t('Échap')], label: t('Retour') }
          ]}
        />
      )}
    </div>
  )
}

/** Où ça en est, en une ligne. */
function stateText(download: Download | undefined): string {
  if (!download) return t('Le jeu est à jour')
  return download.update ? updateText(download) : downloadLabel(download)
}

/** Dessous : ce qu'il reste à télécharger, et le temps qu'il faut encore. */
function factsOf(game: Game, download: Download | undefined): string[] {
  if (!download) return []
  const { totalBytes, percent } = download
  if (!percent && totalBytes) return [t('{taille} à télécharger', { taille: formatSize(totalBytes) })]
  return downloadFacts(game, download)
}
