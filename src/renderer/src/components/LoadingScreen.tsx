// Écran de chargement affiché entre le clic sur "Jouer" et l'ouverture du jeu en plein écran.
// Pendant ce temps, le hub démarre le jeu (ou son launcher / Steam) et attend la fenêtre du jeu.
//
// Il est affiché par le rideau des transitions (CurtainApp.tsx, main/curtain.ts), et par le hub au retour
// d'une partie (« Retour à Gamer Room… »). C'est celui de la DA d'origine (lampe à lave) ; les DA de test ont le
// leur, avec les mêmes textes : DaLoadingScreen.tsx.
// Les launchers s'ouvrent DERRIÈRE cet écran (voir setShield dans gameLauncher.ts). Quand une de leurs
// fenêtres attend le joueur (connexion, mise à jour, question…), le processus principal le devine
// (`waiting`, voir watchForBlockers) : le message change et « Afficher le launcher » est mis en avant
// (bouton A de la manette, ou Entrée).
import { useLayoutEffect, useRef, useState } from 'react'
import type { Game, RunningState } from '@shared/types'
import { t } from '@shared/i18n'
import { shouldSkipLauncher, storeName } from '@shared/launch'
import { takeCardRect, useLaunchCard } from '../lava/lavaSync'
import LaunchBackdrop from './LaunchBackdrop'
import { ControlKey } from './ControlHints'

interface Props {
  game: Game | undefined
  phase: RunningState['phase']
  waiting: RunningState['waiting']
  /** Steam met le jeu à jour avant de le lancer : avancement en % (undefined = pas de mise à jour). */
  downloadPercent: number | undefined
  /** Une fenêtre du launcher est peut-être à montrer (CurtainApp.tsx) */
  canShowLauncher: boolean
  /** « Annuler », ou « Retour au hub » pendant une mise à jour ; et si le bouton « Retour » de la manette le fait */
  cancelLabel: string
  backCancels: boolean
  /** Epic / Battle.net / Riot télécharge (sûrement une mise à jour du jeu), voir RunningState.storeUpdating */
  storeUpdating?: boolean
  /**
   * Cache figé pendant la partie (hub juste derrière le jeu) : rien ne bouge (rien sur la carte graphique),
   * texte et boutons invisibles mais à leur place (la mise en page ne bouge pas d'un pixel).
   */
  still?: boolean
  /** Au-dessus de tout, opaque tout de suite (rideau, retour d'une partie). */
  onTop?: boolean
  /** Change à chaque nouveau contenu du rideau : c'est là que la jaquette part de la place de la carte du hub. */
  contentKey?: unknown
  /** Texte à la place de celui de l'étape (ex. « Reprise de … »). */
  text?: string
  /**
   * Rideau : la lave embrasée aux couleurs de la jaquette est dessinée derrière (CurtainApp.tsx, une seule fois pour
   * toute l'appli), au lieu de la jaquette floutée : le fond de cet écran est donc transparent.
   */
  lava?: boolean
  /**
   * Rideau, au lancement : la jaquette floutée (image prête, voir blurredCover.ts) en fond sur tout l'écran, sous la
   * jaquette nette, le titre et la barre. Le tout est découvert par la fente noire qui s'ouvre (LaunchSlit.tsx).
   */
  backdrop?: string
  onCancel: () => void
}

/** Texte affiché sous le nom du jeu, selon l'étape du lancement. */
export function phaseText(
  game: Game | undefined,
  phase: RunningState['phase'],
  waiting: RunningState['waiting'],
  downloadPercent: number | undefined,
  storeUpdating: boolean
): string {
  if (phase === 'closing') return t('Retour à Gamer Room…')
  if (waiting === 'login' && game) return t('Connecte-toi à {magasin} : le jeu démarrera ensuite', { magasin: storeName(game) })
  if (downloadPercent !== undefined && game) {
    return t('{storeName} met le jeu à jour… {downloadPercent} %', { storeName: storeName(game), downloadPercent })
  }
  if (storeUpdating && game) return t('{storeName} met sûrement le jeu à jour…', { storeName: storeName(game) })
  if (waiting === 'slow') return t('Le jeu met longtemps à démarrer…')
  if (waiting === 'launcher') {
    // Jeu Epic / Battle.net / Riot : on sait de quel launcher il s'agit
    const who = game?.launchKind === 'store' ? storeName(game) : t('Le launcher')
    return t('{who} attend peut-être quelque chose de toi (connexion, mise à jour, « Jouer »…)', { who })
  }
  if (phase === 'battlenet') return t('Ouverture de Battle.net…')
  if (phase === 'flawless') return t('Activation du correctif Flawless Widescreen…')
  if (phase === 'launcher') return t('Le launcher est ouvert derrière Gamer Room : si tu dois y cliquer sur « Jouer », clique sur « Afficher le launcher »')
  if (game?.launchKind === 'steam') return t('Steam démarre le jeu…')
  if (game?.launchKind === 'store') return t('{storeName} démarre le jeu…', { storeName: storeName(game) })
  if (game?.launchKind === 'launcher' && !shouldSkipLauncher(game)) return t('Ouverture du launcher…')
  return t('Lancement du jeu…')
}

export default function LoadingScreen({
  game,
  phase,
  waiting,
  downloadPercent,
  canShowLauncher,
  cancelLabel,
  backCancels,
  storeUpdating = false,
  still,
  onTop,
  text,
  lava = false,
  backdrop,
  contentKey,
  onCancel
}: Props) {
  // La jaquette du rideau commence EXACTEMENT là où la carte du hub était (même si les deux mises en page diffèrent de
  // quelques pixels), puis glisse doucement à sa place : c'est le glissement qui absorbe l'écart, pas un saut
  const cardImage = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    const img = cardImage.current
    const from = takeCardRect()
    // (lancement sur la jaquette floutée : la carte du hub s'est envolée, celle-ci est déjà à sa place sous le noir)
    if (!img || !from || backdrop || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = img.getBoundingClientRect()
    if (to.width < 10) return
    const dx = from.left - to.left
    const dy = from.top - to.top
    const sx = from.width / to.width
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005) return
    img.style.transformOrigin = '0 0'
    img.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${from.height / to.height})` }, { transform: 'none' }],
      { duration: 550, delay: 120, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'backwards' }
    )
  }, [contentKey])

  // La carte telle que le hub l'a dessinée (rideau, au lancement) : mêmes coins, mêmes badges, pas de fausse jaquette
  const hubCard = useLaunchCard(game?.id)
  const coverUrl = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  // Fondu d'entrée seulement si l'écran apparaît au clic sur « Jouer » (décidé une fois, à l'apparition :
  // une animation qui redémarre plus tard rendrait l'écran transparent et laisserait voir l'étagère)
  const [intro] = useState(!still && !onTop && phase !== 'closing')
  // Une mise à jour Steam : la barre montre le vrai avancement (au lieu de l'animation qui va et vient)
  const updating = downloadPercent !== undefined && phase !== 'closing'

  return (
    <div
      className={`loading-screen${lava ? ' loading-lava' : ''}${intro ? ' loading-intro' : ''}${still ? ' loading-still' : ''}${onTop ? ' splash-screen' : ''}`}
      role="status"
      aria-live="polite"
    >
      {backdrop && <LaunchBackdrop coverFile={backdrop} />}
      {/* Fond : la jaquette floutée et agrandie */}
      {!lava && coverUrl && <div className="loading-bg" style={{ backgroundImage: `url("${coverUrl}")` }} />}

      <div className="loading-content">
        {lava && hubCard ? (
          <div className="loading-cover loading-cover-card">
            <img ref={cardImage} src={hubCard} alt="" />
          </div>
        ) : (
          <div className="loading-cover">
            {coverUrl ? <img src={coverUrl} alt="" /> : <span>{game?.name.charAt(0) ?? '?'}</span>}
            <div className="loading-shine" />
          </div>
        )}
        {/* Tout sous la jaquette : elle reste pile à sa place (un peu à gauche du centre, voir launchLayout.ts) */}
        <div className="loading-info">
        <h2 className="loading-title">{game?.name ?? t('Jeu')}</h2>
        <div className="loading-bar">
          {updating ? (
            <div className="loading-bar-fill loading-bar-progress" style={{ width: `${downloadPercent}%` }} />
          ) : (
            <div className="loading-bar-fill" />
          )}
        </div>
        <p className="loading-text">{text ?? phaseText(game, phase, waiting, downloadPercent, storeUpdating)}</p>
        {/* En quittant le jeu, pas de boutons : le jeu est en train de se fermer */}
        {phase !== 'closing' && !text && (
          <div className="loading-actions">
            {/* Les launchers s'ouvrent derrière l'écran de chargement (voir setShield dans gameLauncher.ts) :
                ce bouton les montre, s'il faut cliquer sur « Jouer » ou se connecter. Mis en avant quand le
                lancement semble attendre le joueur. */}
            {canShowLauncher && (
              <button
                className={`btn loading-cancel ${waiting === 'launcher' || waiting === 'login' ? 'btn-primary loading-attention' : 'btn-ghost'}`}
                onClick={() => window.api.showLauncher()}
              >
                {(waiting === 'launcher' || waiting === 'login') && <ControlKey pad="face-down" keyName={t('Entrée')} />}
                {t('Afficher le launcher')}
              </button>
            )}
            <button className="btn btn-ghost loading-cancel" onClick={onCancel}>
              {backCancels && <ControlKey pad="face-right" keyName={t('Échap')} />}
              {cancelLabel}
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
