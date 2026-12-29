// Le jeu choisi, écrit à côté du carrousel (DA principale, App.tsx) : son logo ou son nom, « Jouer », et une ligne
// d'infos (magasin, temps de jeu, dernière partie, taille).
// Un seul bouton (choix d'Isaac, 22/12/2026), le même à la souris et à la manette. Infos, Modifier et Jaquette sont
// dans la grande fiche, et gardent leur touche et leur bouton de manette ; « Forcer la fermeture » est à l'étage « Jeu en
// cours » du menu.

import type { Download } from '@shared/downloads'
import ActionRow from './ActionRow'
import PlayButton from './PlayButton'

/** Un morceau de la ligne d'infos. */
export interface FooterFact {
  text: string
  /** Mis en avant, avec un point qui respire : « Partie en cours ». */
  live?: boolean
  /** Texte de la bulle d'aide (souris). */
  title?: string
}

interface Props {
  name: string
  /** Le logo du jeu (places libres du carrousel, quand on le connaît). */
  logo: string | null
  /** On change de jeu : les infos s'effacent un instant (carouselPlaces.css). */
  swapping: boolean
  facts: FooterFact[]
  playLabel: string
  /** Pas installé : la flèche au lieu du triangle. */
  install: boolean
  /** Son téléchargement, s'il est en cours. */
  download?: Download
  /** « Installer » vient d'être cliqué : la fenêtre du magasin arrive. */
  opening: boolean
  /** Un autre jeu tourne : on ne peut pas en lancer un 2e. */
  disabled: boolean
  /** Ce jeu est en train de se lancer. */
  launching: boolean
  onPlay: () => void
  /** Avant-lancement (film/) : « Jouer » est le mot choisi. */
  chosen?: boolean
  /** La souris passe sur « Jouer ». */
  onPlayHover?: () => void
}

export default function GameFooter({ name, logo, swapping, facts, playLabel, install, download, opening, disabled, launching, onPlay, chosen, onPlayHover }: Props) {
  return (
    <footer className={`details${swapping ? ' details-swapping' : ''}${logo ? ' has-logo' : ''}`}>
      {/* (le nom reste pour les lecteurs d'écran quand le logo le remplace) */}
      {logo && <img className="details-logo" src={logo} alt="" key={logo} />}
      <div className="details-title">{name}</div>
      <ActionRow active={0}>
        <PlayButton
          label={playLabel}
          install={install}
          download={download}
          opening={opening}
          disabled={disabled}
          className={launching ? 'is-launching' : chosen ? 'is-focus' : undefined}
          onClick={onPlay}
          onMouseMove={(event) => {
            if (event.movementX !== 0 || event.movementY !== 0) onPlayHover?.()
          }}
        />
      </ActionRow>
      <div className="game-facts">
        {facts.map((fact, index) => (
          <span key={index} className={fact.live ? 'is-live' : undefined} title={fact.title}>
            {fact.text}
          </span>
        ))}
      </div>
    </footer>
  )
}
