// Les CLIPS : les 30 dernières secondes d'une partie, gardées en vidéo (comme le bouton « Partager » d'une console).
// Pendant qu'on joue, une fenêtre cachée de Gamer Room filme l'écran du jeu en continu et ne garde que la dernière
// minute (main/clips/, renderer/src/clips/clipRecorder.ts). « Enregistrer les 30 dernières secondes », dans le menu
// en jeu, en fait un fichier ; on peut alors le PUBLIER dans son carnet (shared/carnet.ts : CarnetPost).
//
// Ce fichier : les types communs au main, à la fenêtre qui filme, au menu en jeu et au carnet.

/** Durée d'un clip, en secondes. */
export const CLIP_SECONDS = 30

/** Un clip rangé sur ce PC (userData/clips/ : la vidéo et son image ; userData/clips.json : la liste). */
export interface Clip {
  /** 12 lettres et chiffres (sert aussi de nom de fichier). */
  id: string
  /** Le jeu filmé : son nom simplifié (comme dans le carnet), son nom, son numéro Steam. */
  key: string
  name: string
  steamAppId: number | null
  /** Moment de l'enregistrement (millisecondes). */
  at: number
  /**
   * Le fichier contient un peu plus que le clip (de 30 à 60 s : voir clipRecorder.ts). Le clip, c'est le passage
   * de `start` à `end`, en secondes depuis le début du fichier : le lecteur ne joue que ça.
   */
  start: number
  end: number
}

/** Un clip tel que l'interface l'affiche : avec les adresses de sa vidéo et de son image. */
export interface ClipView extends Clip {
  /** cover://clip/<id>.webm */
  video: string
  /** cover://clip/<id>.jpg */
  poster: string
  /** Publié dans le carnet (numéro de la publication), ou null. */
  postId: string | null
}

/** Où en est l'enregistrement, pour le menu en jeu. */
export type ClipStatus =
  /** Réglage coupé : rien n'est filmé. */
  | 'off'
  /** Allumé, mais pas encore assez d'images (le jeu vient de démarrer) ou la capture a échoué. */
  | 'waiting'
  /** Prêt : on peut enregistrer les dernières secondes. */
  | 'ready'

/** Ordres du main à la fenêtre qui filme. */
export type ClipCommand =
  /** Commence à filmer cet écran (`sourceId` : son nom pour Chromium). */
  | { kind: 'start'; sourceId: string }
  /** Le menu en jeu s'ouvre : on arrête de filmer (le clip finira ICI, pas sur le menu). */
  | { kind: 'freeze' }
  /** Le menu est refermé : on refilme. */
  | { kind: 'resume' }
  /** Fais un fichier des dernières secondes. */
  | { kind: 'save'; id: string }
  /** La partie est finie : on arrête tout. */
  | { kind: 'stop' }

/** Nouvelles de la fenêtre qui filme. */
export type ClipEvent =
  | { kind: 'recording' }
  | { kind: 'error'; message: string }
  /** Le fichier demandé : la vidéo, le passage à jouer, une image (640 px) et une vignette (320 px) en JPEG. */
  | { kind: 'clip'; id: string; bytes: Uint8Array; start: number; end: number; poster: string; thumb: string }
  /** Rien à enregistrer (pas assez d'images). */
  | { kind: 'empty'; id: string }

/** Ce que le menu en jeu reçoit quand le clip est enregistré (null : raté). */
export interface ClipSaved {
  clip: ClipView
  /** Secondes gardées (30, ou moins si la partie venait de commencer). */
  seconds: number
}
