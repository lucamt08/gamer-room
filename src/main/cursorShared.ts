// Ce que le processus principal (cursorMover.ts) et le fil du curseur (cursorWorker.ts) se partagent :
// une petite mémoire commune (SharedArrayBuffer) de nombres, lue et écrite des deux côtés sans attendre.
// Ici : la place de chaque nombre dans cette mémoire.

export const SLOT = {
  /** 1 = le curseur suit le stick gauche, 0 = rien */
  enabled: 0,
  /** La fenêtre où le curseur reste (pixels réels de l'écran) */
  left: 1,
  top: 2,
  right: 3,
  bottom: 4,
  /** Stick gauche des manettes PlayStation (lues par le processus principal), de -1 à 1, y vers le haut */
  sonyX: 5,
  sonyY: 6,
  /** Dernière position donnée au curseur par le fil (pour ne pas la prendre pour la vraie souris) */
  lastX: 7,
  lastY: 8,
  /** Moment (Date.now()) du dernier déplacement fait par le fil */
  lastMoveAt: 9
} as const

export const SLOT_COUNT = 10
