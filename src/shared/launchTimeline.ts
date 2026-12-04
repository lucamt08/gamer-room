// Le déroulé de l'animation de lancement d'un jeu, en un seul endroit (durées en millisecondes, comptées depuis le
// clic sur « Jouer »). Le hub, le rideau et le processus principal lisent tous ces valeurs : pour changer le rythme,
// c'est ici.
//
// Phase 1 (hub) :
//   0 → 1000      la lave s'embrase (couleurs du jeu), les autres cartes sortent, la jaquette va à gauche
//   SHAKE_AT      la jaquette frémit, de plus en plus fort (SHAKE_MS)…
//                 …puis s'envole vers le haut et sort de l'écran (FLY_MS)
//   DISPERSE_AT   au moment de l'envol, la lave se disperse vers les bords et laisse le noir
//   BLACK_AT      un voile noir absolu finit de tout recouvrir (le noir est alors parfait, sans reflet ni grain)
//   IGNITION      le rideau prend la suite : noir sur noir, le passage ne peut pas se voir
// Phase 2 (rideau) :
//   SLIT_DELAY    après un court instant de noir, une fente horizontale s'ouvre au milieu de l'écran : le noir part
//                 vers le haut et vers le bas et découvre l'écran de chargement (jaquette floutée, jaquette nette, barre)

export const LAUNCH_TIMELINE = {
  /** La jaquette (posée à gauche à 1000 ms) commence à frémir. */
  SHAKE_AT_MS: 1050,
  /** Durée du frémissement, avant l'envol. */
  SHAKE_MS: 500,
  /** Durée de l'envol (juste après le frémissement), jusqu'à être sortie de l'écran. */
  FLY_MS: 650,
  /** La lave commence à se disperser vers les bords (au moment de l'envol). */
  DISPERSE_AT_MS: 1550,
  /** Durée de la dispersion, jusqu'au noir. */
  DISPERSE_MS: 800,
  /** Le voile noir commence à apparaître (par-dessus la lave presque partie). */
  BLACK_AT_MS: 2150,
  /** Durée du fondu du voile noir. */
  BLACK_MS: 250,
  /** Le rideau couvre l'écran (main/gameLauncher.ts) : un peu après que tout soit noir. */
  IGNITION_MS: 2600,
  /** Rideau : temps de noir avant que la fente s'ouvre (compté depuis l'arrivée de l'écran de chargement). */
  SLIT_DELAY_MS: 300,
  /** Rideau : durée de l'ouverture de la fente. */
  SLIT_MS: 1000
} as const

// « Reprendre le jeu » (hub ouvert pendant la partie), plus court et plus nerveux. Même principe : le hub passe la
// main au rideau sur du NOIR absolu, jamais sur de la lave (voir docs/decisions/0015-…).
//   0 → ~1,1 s         le retour des cartes joué à L'ENVERS : elles repartent en vague sur les côtés, la jaquette va
//                      à sa place de l'écran de chargement (ShelfScene, RETURN_MS), l'interface s'efface ; pendant ce
//                      temps la lave s'embrase aux couleurs de la jaquette, comme au lancement
//   DISPERSE_AT        la lave (qu'on a eu le temps de voir à la couleur du jeu) se disperse vers les bords
//   BLACK_AT           le voile noir absolu recouvre tout
//   HANDOVER           le rideau apparaît sur le même noir, puis le jeu passe devant
export const RESUME_TIMELINE = {
  /** La lave commence à se disperser (avant : elle a pris la couleur de la jaquette, il lui faut ~0,7 s). */
  DISPERSE_AT_MS: 850,
  /** Durée de la dispersion. */
  DISPERSE_MS: 500,
  /** Le voile noir commence à apparaître. */
  BLACK_AT_MS: 1150,
  /** Durée du fondu du voile noir. */
  BLACK_MS: 200,
  /** Le rideau couvre l'écran (main/gameLauncher.ts, resumeGame) : un peu après que tout soit noir. */
  HANDOVER_MS: 1450
} as const
