// Écran de chargement de Gamer Room lui-même (pas celui d'un jeu, voir LoadingScreen.tsx) :
//  - au démarrage de l'appli, le temps que la bibliothèque et l'étagère 3D soient prêtes ;
//  - au retour d'une partie : le hub était caché pendant le jeu (il ne prenait rien à la carte graphique),
//    cet écran s'affiche le temps que l'étagère se redessine.
// Il reprend le style de l'écran de chargement des jeux (classes loading-*).
import type { Game } from '@shared/types'

interface Props {
  /** Texte sous le titre (ex. « Chargement de ta bibliothèque… »). */
  text: string
  /** Jeu qu'on vient de quitter : sa jaquette floutée en fond. Absent = fond simple. */
  game?: Game
}

export default function SplashScreen({ text, game }: Props) {
  const coverUrl = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  return (
    <div className="loading-screen splash-screen" role="status" aria-live="polite">
      {coverUrl && <div className="loading-bg" style={{ backgroundImage: `url("${coverUrl}")` }} />}
      <div className="loading-content">
        <h2 className="loading-title">Gamer Room</h2>
        <div className="loading-bar">
          <div className="loading-bar-fill" />
        </div>
        <p className="loading-text">{text}</p>
      </div>
    </div>
  )
}
