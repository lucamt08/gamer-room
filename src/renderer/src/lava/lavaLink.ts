// Le lien entre la lampe à lave (lava/) et l'étagère (shelf3d/), dans le hub.
//
// Ce sont deux dessins séparés, posés l'un sur l'autre : sans ce lien, ils ne savent rien l'un de l'autre, et
// l'étagère a l'air « collée » devant la lave. Ici, ils s'échangent juste ce qu'il faut pour ne faire qu'une image :
//
//  lave → étagère
//   - `light` : une toute petite photo de la lave (48 × 27 points), refaite plusieurs fois par seconde. Les cartes
//     s'en servent pour prendre la couleur de la lave qui passe derrière elles (bord en verre, reflet, brume) ;
//   - `time` : l'horloge de la lave. La carte du centre flotte à son rythme.
//
//  étagère → lave
//   - `card` : où est la carte du jeu choisi à l'écran, et `halo` : faut-il l'éclairer (0 à 1). La lave fait
//     elle-même la lueur aux couleurs de la jaquette à cet endroit.
//
// C'est un simple objet partagé (pas d'évènement) : chacun le lit quand il dessine son image.

/** Taille de la petite photo de la lave (points). Petite exprès : c'est de la lumière, pas une image nette. */
export const LIGHT_W = 48
export const LIGHT_H = 27

export const lavaLink = {
  /** Petite photo de la lave : 4 nombres (rouge, vert, bleu, opacité) par point, la ligne du BAS en premier. */
  light: new Uint8Array(LIGHT_W * LIGHT_H * 4),
  /** Augmente à chaque nouvelle photo (l'étagère sait ainsi qu'il faut la renvoyer à la carte graphique). */
  lightVersion: 0,
  /** Horloge de la lave (secondes de lave : elle avance moins vite en « Ralenti »). */
  time: 0,
  /** Moment (comme performance.now()) où l'horloge a avancé pour la dernière fois : trop vieux = lave à l'arrêt. */
  timeAt: -Infinity,
  /** La lave est-elle dessinée (carte graphique capable) ? Sinon l'étagère garde son ancienne lueur. */
  drawn: false,
  /**
   * La lave est-elle CACHÉE par une image du jeu (fond « Image animée », « Bande-annonce »… : components/HubBackdrop.tsx) ?
   * Alors elle est en pause : c'est le fond qui remplit `light` (la photo de son image), et l'étagère refait sa lueur
   * elle-même (l'image floue de la jaquette, comme sans lave).
   */
  covered: false,

  /** Nombre d'étagères à l'écran qui veulent la photo (0 : la lave ne la prend pas, ex. dans le rideau). */
  listeners: 0,
  /**
   * Carte du jeu choisi : centre et taille, en pixels de la fenêtre. null = pas d'étagère. `reach` : distance jusqu'à une
   * carte plus loin dans la rangée (pour le passage en plein écran, hubZoom/hubResized.ts : les cartes voisines aussi
   * tombent pile les unes sur les autres).
   */
  card: null as { x: number; y: number; width: number; height: number; reach: number } | null,
  /** Force de la lueur derrière cette carte (0 = aucune : mur de jaquettes, lancement ; 1 = normale). */
  halo: 0
}

/** L'horloge de la lave avance-t-elle en ce moment ? (pas en « Fixe », pas quand le hub est caché) */
export function lavaClockRunning(now: number): boolean {
  return now - lavaLink.timeAt < 500
}

// Prévenir la lave que l'étagère a changé quelque chose (place de la carte, force de la lueur, arrivée ou départ).
// Utile surtout en fond « Fixe » : la lave ne se redessine alors que si on le lui demande.
const listeners = new Set<() => void>()

/** La lave s'abonne : `callback` est appelé quand l'étagère change quelque chose. Renvoie de quoi se désabonner. */
export function onLinkChange(callback: () => void): () => void {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

/** L'étagère a changé quelque chose dans `lavaLink` : la lave se redessine. */
export function notifyLava(): void {
  for (const callback of listeners) callback()
}
