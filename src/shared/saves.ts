// Sauvegardes (façon Ludusavi) : ce que le main (main/saves/) et l'interface se disent.
//
// Un POINT de sauvegarde = une copie de TOUS les fichiers de sauvegarde d'un jeu à un moment donné, rangée dans
// Documents\Gamer Room\Sauvegardes\<jeu>\<joueur>\<point>. Revenir à un point = remettre ces fichiers à leur place
// (la partie d'avant est d'abord gardée : « Avant le retour »). Voir docs/fonctionnalites/sauvegardes.md.
//
// JOUEURS (« Qui joue ? », comme sur une console) : chacun a ses parties. Un jeu ne lit qu'une partie à la fois, celle
// qui est « en place » dans ses dossiers : au lancement, Gamer Room range celle du dernier joueur (un point) et met en
// place celle du joueur choisi (son dernier point, ou rien du tout : une nouvelle partie).

/** Comment un point a été fait. */
export type SavePointKind =
  | 'auto' // tout seul, à la fin d'une partie (seulement si quelque chose a changé)
  | 'manual' // « Faire un point maintenant »
  | 'before-restore' // la partie qui était en place juste avant un retour en arrière (« Avant le retour »)

export interface SavePoint {
  /** Nom de son dossier, ex. "2026-12-20_18-02-11" (unique pour un jeu et un compte). */
  id: string
  /** Quand il a été fait (format ISO). */
  createdAt: string
  kind: SavePointKind
  /** Nom donné par le joueur ('' = aucun). */
  name: string
  /** Épinglé : jamais effacé tout seul. */
  pinned: boolean
  /** Gardé au moins jusqu'à cette date, même s'il y a beaucoup de points (la partie d'avant un retour), ou null. */
  keptUntil: string | null
  /** Temps de jeu à ce moment-là, en secondes (null = inconnu). */
  playtimeSeconds: number | null
  fileCount: number
  sizeBytes: number
  /** Ses fichiers sont exactement ceux qui sont en place sur le PC en ce moment : c'est « ta partie actuelle ». */
  current: boolean
}

/** Ce que Gamer Room sait des sauvegardes d'un jeu. */
export type GameSavesStatus =
  | 'loading' // la liste de Ludusavi n'est pas encore prête (premier démarrage, téléchargement…)
  | 'ok' // on sait où sont ses sauvegardes (il y a peut-être 0 point pour l'instant)
  | 'unknown' // ce jeu n'est pas dans la liste de Ludusavi
  | 'nothing' // connu, mais aucun fichier de sauvegarde sur ce PC (jamais joué, ou tout est en ligne)
  | 'too-big' // les fichiers trouvés sont trop gros pour des points (plus de SAVE_MAX_BYTES)

export interface GameSaves {
  gameId: string
  status: GameSavesStatus
  /** Le joueur dont ce sont les points (celui qui joue en ce moment). */
  player: string
  /**
   * La partie en place dans le jeu est celle d'un AUTRE joueur : son nom (elle sera rangée au lancement, et celle du
   * joueur mise à la place). null = c'est bien celle du joueur.
   */
  inPlaceName: string | null
  /** Le magasin du jeu garde aussi ses sauvegardes en ligne : 'Steam', 'Epic Games', 'GOG'… (null = non / inconnu). */
  cloud: string | null
  /** Les points, du plus récent au plus ancien. */
  points: SavePoint[]
  /** Nombre de fichiers de sauvegarde en place sur le PC en ce moment. */
  fileCount: number
  /** Les fichiers en place ont changé depuis le dernier point (une partie a été jouée hors de Gamer Room…). */
  changedSinceLastPoint: boolean
  /** Points gardés par jeu (Paramètres › Sauvegardes), pour les textes. */
  kept: number
}

/** Un joueur de ce PC (« Qui joue ? »). */
export interface SavePlayer {
  /** Nom de son dossier de points, ex. "compte-1" (ne change jamais, même si on le renomme). */
  id: string
  name: string
}

export interface SavePlayers {
  players: SavePlayer[]
  /** Le joueur choisi en ce moment. */
  current: string
}

/** « Faire un point de tous les jeux » (Paramètres › Sauvegardes). */
export interface SavesAllResult {
  /** Jeux dont un point vient d'être fait. */
  made: number
  /** Jeux dont la partie n'avait pas changé depuis leur dernier point. */
  unchanged: number
  /** Jeux dont le point a raté. */
  failed: number
}

/** Ce que montre Paramètres › Sauvegardes. */
export interface SavesInfo {
  /** Le dossier des points (Documents\Gamer Room\Sauvegardes). */
  folder: string
  /** Jeux de la bibliothèque trouvés dans la liste de Ludusavi (null = liste pas encore lue). */
  knownGames: number | null
  totalGames: number
  /** Dernière fois que la liste de Ludusavi a été regardée sur Internet (ISO), ou null. */
  manifestCheckedAt: string | null
}

/** Réponse d'un retour en arrière. */
export interface RestoreResult {
  ok: boolean
  /** En cas d'échec : pourquoi, en français, pour le joueur (rien n'a été changé, ou tout a été remis comme avant). */
  message: string
  /** Fichiers remis et vérifiés un par un. */
  verifiedFiles: number
}

/** Au-delà, pas de point (une erreur dans la liste de Ludusavi qui viserait un très gros dossier). */
export const SAVE_MAX_BYTES = 2 * 1024 * 1024 * 1024
/**
 * Points automatiques et faits à la main gardés par jeu et par joueur, au départ (les épinglés et les « Avant le retour »
 * en plus). Réglable dans Paramètres › Sauvegardes (`savesKept`, un des SAVE_KEPT_CHOICES).
 */
export const SAVE_POINTS_KEPT = 10
export const SAVE_KEPT_CHOICES = [5, 10, 20, 50] as const
/** Le premier joueur (celui des parties déjà sur le PC). */
export const FIRST_PLAYER = 'compte-1'
/** Joueurs au plus (une rangée de « Qui joue ? »). */
export const MAX_PLAYERS = 8
/** La partie d'avant un retour en arrière est gardée au moins ce nombre de jours. */
export const BEFORE_RESTORE_DAYS = 30
