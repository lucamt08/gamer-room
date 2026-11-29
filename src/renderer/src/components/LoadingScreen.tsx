// Écran de chargement affiché entre le clic sur "Jouer" et l'ouverture du jeu en plein écran.
// Pendant ce temps, le hub démarre le jeu (ou son launcher / Steam) et attend la fenêtre du jeu.
//
// Il est affiché par le rideau des transitions (CurtainApp.tsx, main/curtain.ts), et par le hub au retour
// d'une partie (« Retour à Gamer Room… »).
// Les launchers s'ouvrent DERRIÈRE cet écran (voir setShield dans gameLauncher.ts). Quand une de leurs
// fenêtres attend le joueur (connexion, mise à jour, question…), le processus principal le devine
// (`waiting`, voir watchForBlockers) : le message change et « Afficher le launcher » est mis en avant
// (bouton A de la manette, ou Entrée).
import { useState } from 'react'
import type { Game, RunningState } from '@shared/types'
import { shouldSkipLauncher, storeName } from '@shared/launch'

interface Props {
  game: Game | undefined
  phase: RunningState['phase']
  waiting: RunningState['waiting']
  /** Steam met le jeu à jour avant de le lancer : avancement en % (undefined = pas de mise à jour). */
  downloadPercent: number | undefined
  /** Epic / Battle.net / Riot télécharge (sûrement une mise à jour du jeu), voir RunningState.storeUpdating */
  storeUpdating?: boolean
  /**
   * Cache figé pendant la partie (hub juste derrière le jeu) : rien ne bouge (rien sur la carte graphique),
   * texte et boutons invisibles mais à leur place (la mise en page ne bouge pas d'un pixel).
   */
  still?: boolean
  /** Au-dessus de tout, opaque tout de suite (rideau, retour d'une partie). */
  onTop?: boolean
  /** Texte à la place de celui de l'étape (ex. « Reprise de … »). */
  text?: string
  onCancel: () => void
}

/** Texte affiché sous le nom du jeu, selon l'étape du lancement. */
function phaseText(
  game: Game | undefined,
  phase: RunningState['phase'],
  waiting: RunningState['waiting'],
  downloadPercent: number | undefined,
  storeUpdating: boolean
): string {
  if (phase === 'closing') return 'Retour à Gamer Room…'
  if (waiting === 'steam-login') return 'Connecte-toi à Steam : le jeu démarrera ensuite'
  if (downloadPercent !== undefined) return `Steam met le jeu à jour… ${downloadPercent} %`
  if (storeUpdating && game) return `${storeName(game)} met sûrement le jeu à jour…`
  if (waiting === 'launcher') {
    // Jeu Epic / Battle.net / Riot : on sait de quel launcher il s'agit
    const who = game?.launchKind === 'store' ? storeName(game) : 'Le launcher'
    return `${who} attend peut-être quelque chose de toi (connexion, mise à jour, « Jouer »…)`
  }
  if (phase === 'battlenet') return 'Ouverture de Battle.net…'
  if (phase === 'flawless') return 'Activation du correctif Flawless Widescreen…'
  if (phase === 'launcher') return 'Le launcher est ouvert derrière Gamer Room : si tu dois y cliquer sur « Jouer », clique sur « Afficher le launcher »'
  if (game?.launchKind === 'steam') return 'Steam démarre le jeu…'
  if (game?.launchKind === 'store') return `${storeName(game)} démarre le jeu…`
  if (game?.launchKind === 'launcher' && !shouldSkipLauncher(game)) return 'Ouverture du launcher…'
  return 'Lancement du jeu…'
}

export default function LoadingScreen({
  game,
  phase,
  waiting,
  downloadPercent,
  storeUpdating = false,
  still,
  onTop,
  text,
  onCancel
}: Props) {
  const coverUrl = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  // Fondu d'entrée seulement si l'écran apparaît au clic sur « Jouer » (décidé une fois, à l'apparition :
  // une animation qui redémarre plus tard rendrait l'écran transparent et laisserait voir l'étagère)
  const [intro] = useState(!still && !onTop && phase !== 'closing')
  // Une mise à jour Steam : la barre montre le vrai avancement (au lieu de l'animation qui va et vient)
  const updating = downloadPercent !== undefined && phase !== 'closing'

  return (
    <div
      className={`loading-screen${intro ? ' loading-intro' : ''}${still ? ' loading-still' : ''}${onTop ? ' splash-screen' : ''}`}
      role="status"
      aria-live="polite"
    >
      {/* Fond : la jaquette floutée et agrandie */}
      {coverUrl && <div className="loading-bg" style={{ backgroundImage: `url("${coverUrl}")` }} />}

      <div className="loading-content">
        <div className="loading-cover">
          {coverUrl ? <img src={coverUrl} alt="" /> : <span>{game?.name.charAt(0) ?? '?'}</span>}
          <div className="loading-shine" />
        </div>
        <h2 className="loading-title">{game?.name ?? 'Jeu'}</h2>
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
            {phase !== 'flawless' && (
              <button
                className={`btn loading-cancel ${waiting === 'launcher' ? 'btn-primary loading-attention' : 'btn-ghost'}`}
                onClick={() => window.api.showLauncher()}
              >
                {waiting === 'launcher' && <span className="loading-key">A</span>}
                Afficher le launcher
              </button>
            )}
            <button className="btn btn-ghost loading-cancel" onClick={onCancel}>
              Annuler
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
