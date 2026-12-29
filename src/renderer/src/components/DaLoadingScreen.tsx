// L'écran de chargement du RIDEAU pour les DA de test (« Nouvelle DA », « Cinéma », « Pop »), à la place de celui
// de la DA d'origine (LoadingScreen.tsx, posé sur la lampe à lave). Il sert au lancement d'un jeu et au retour
// (« Retour à Gamer Room… »), voir CurtainApp.tsx.
//
// Un seul composant pour les trois DA : il écrit les mêmes éléments (jaquette, nom, avancement, texte, boutons), et
// c'est theme/da-curtain.css qui les met en scène selon la DA (classes « da-… » posées sur <html> par
// theme/look.ts) :
//  - Nouvelle DA : la jaquette au milieu, sur le dégradé de la palette ;
//  - Cinéma : la jaquette floutée sur tout l'écran, les poussières, et le nom en grand en bas à gauche ;
//  - Pop : le fond uni de la DA, la tuile carrée du jeu au milieu dans son cadre qui tourne, trois points qui sautent
//    (la même image que sur l'accueil : PopCover.tsx).
// Les textes et les boutons sont ceux de LoadingScreen.tsx (phaseText) : mêmes étapes, mêmes mots.
import type { Game, RunningState } from '@shared/types'
import { t } from '@shared/i18n'
import type { Look } from '../theme/look'
import CinemaDust from '../cinema/CinemaDust'
import LaunchBackdrop from './LaunchBackdrop'
import { ControlKey } from './ControlHints'
import { phaseText } from './LoadingScreen'
import PopCover from '../pop/PopCover'

interface Props {
  look: Look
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
  storeUpdating?: boolean
  /** Rideau figé derrière le jeu pendant la partie : rien ne bouge, texte et boutons invisibles mais à leur place. */
  still?: boolean
  /** Texte à la place de celui de l'étape (ex. « Ouverture de Steam… »). */
  text?: string
  /** La jaquette floutée, prête, à mettre en fond (DA Cinéma seulement, sauf fond « Salle obscure »). */
  backdrop?: string
  /** Lancement : le contenu arrive après l'ouverture du noir (fente ou rond). Sinon il est là tout de suite. */
  opening?: boolean
  onCancel: () => void
}

export default function DaLoadingScreen({
  look,
  game,
  phase,
  waiting,
  downloadPercent,
  canShowLauncher,
  cancelLabel,
  backCancels,
  storeUpdating = false,
  still,
  text,
  backdrop,
  opening,
  onCancel
}: Props) {
  const coverUrl = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  // Une mise à jour Steam : la barre montre le vrai avancement (au lieu de l'animation d'attente)
  const updating = downloadPercent !== undefined && phase !== 'closing'

  return (
    <div
      className={`da-loading${still ? ' loading-still' : ''}${updating ? ' da-loading-progress' : ''}${
        phase === 'closing' ? ' da-loading-closing' : ''
      }${opening ? ' da-loading-opening' : ''}`}
      role="status"
      aria-live="polite"
    >
      {look.style === 'cinema' && look.background !== 'dark' && backdrop && <LaunchBackdrop coverFile={backdrop} />}
      {look.style === 'cinema' && <CinemaDust motion={still ? 'still' : 'normal'} />}

      <div className="da-loading-content">
        <div className="da-loading-cover">
          {look.style === 'pop' && game?.coverFile ? (
            <PopCover game={game} />
          ) : coverUrl ? (
            <img src={coverUrl} alt="" draggable={false} />
          ) : (
            <span>{game?.name.charAt(0) ?? '?'}</span>
          )}
        </div>
        <div className="da-loading-info">
          <h2 className="da-loading-title">{game?.name ?? 'Gamer Room'}</h2>
          {/* L'attente : une barre (Nouvelle DA, Cinéma) ou trois points qui sautent (Pop) : voir da-curtain.css */}
          <div className="da-loading-bar">
            {updating ? (
              <div className="da-loading-bar-fill da-loading-bar-progress" style={{ width: `${downloadPercent}%` }} />
            ) : (
              <div className="da-loading-bar-fill" />
            )}
          </div>
          <div className="da-loading-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="da-loading-text">{text ?? phaseText(game, phase, waiting, downloadPercent, storeUpdating)}</p>
          {/* En quittant le jeu, pas de boutons : le jeu est en train de se fermer */}
          {phase !== 'closing' && !text && (
            <div className="da-loading-actions">
              {canShowLauncher && (
                <button
                  className={`btn ${waiting === 'launcher' || waiting === 'login' ? 'btn-primary loading-attention' : 'btn-ghost'}`}
                  onClick={() => window.api.showLauncher()}
                >
                  {(waiting === 'launcher' || waiting === 'login') && <ControlKey pad="face-down" keyName={t('Entrée')} />}
                  {t('Afficher le launcher')}
                </button>
              )}
              <button className="btn btn-ghost" onClick={onCancel}>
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
