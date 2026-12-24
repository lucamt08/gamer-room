// La taille d'un mot pour qu'il tienne dans une largeur : les grands chiffres du menu sous le carrousel (« 63 » heures est
// écrit plus gros que « 1 240 »). Mesuré une fois pour toutes, dans la police des titres.
let pen: CanvasRenderingContext2D | null = null
const known = new Map<string, number>()

/** `size` : la taille voulue ; `room` : la place (dans la même unité) ; `spacing` : l'espace entre les lettres, en em. */
export function fitText(text: string, size: number, room: number, weight: number, spacing: number): number {
  const key = `${text}|${weight}|${spacing}`
  let width = known.get(key)
  if (width === undefined) {
    pen ??= document.createElement('canvas').getContext('2d')
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-title').trim() || 'sans-serif'
    if (!pen) return size
    pen.font = `${weight} 100px ${font}`
    width = pen.measureText(text).width / 100 + text.length * spacing
    // (la police n'est pas encore chargée : on remesurera la prochaine fois)
    if (document.fonts.check(`${weight} 20px ${font}`)) known.set(key, width)
  }
  return Math.min(size, room / Math.max(0.1, width))
}
