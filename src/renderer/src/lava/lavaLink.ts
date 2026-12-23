// L'horloge du fond animé (lava/), que l'étagère (shelf3d/) suit dans le hub : la carte du jeu choisi flotte au rythme de
// la lave. Ce sont deux dessins séparés, posés l'un sur l'autre : sans ça, l'étagère a l'air « collée » devant.
//
// C'est un simple objet partagé (pas d'évènement) : la lave l'écrit à chaque image, l'étagère le lit quand elle dessine.
//
// (Jusqu'au 22/12/2026, ils échangeaient aussi de la LUMIÈRE : une petite photo du fond teintait toutes les cartes, et la
// lave faisait une grande lueur derrière celle du jeu choisi. Retiré : la lueur vient de la jaquette, cardAura.ts.)

export const lavaLink = {
  /** Horloge de la lave (secondes de lave : elle avance moins vite en « Ralenti »). */
  time: 0,
  /** Moment (comme performance.now()) où l'horloge a avancé pour la dernière fois : trop vieux = lave à l'arrêt. */
  timeAt: -Infinity
}

/** L'horloge de la lave avance-t-elle en ce moment ? (pas en « Fixe », pas quand le hub est caché) */
export function lavaClockRunning(now: number): boolean {
  return now - lavaLink.timeAt < 500
}
