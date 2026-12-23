// Comment remplir une pastille de couleur (Paramètres → Apparence → « Couleurs », premier démarrage).

/** Un fond animé en petit : ses 4 couleurs, éclairées du bas comme dans une lampe à lave. */
export function backgroundFill([dark, deep, light, bright]: string[]): string {
  return `radial-gradient(circle at 50% 112%, ${bright} 6%, ${light} 38%, ${deep} 68%, ${dark})`
}

/** « Normal » : plusieurs couleurs à la fois, en parts égales. */
export function slices(colors: string[]): string {
  const part = 100 / colors.length
  return `conic-gradient(from -45deg, ${colors.map((c, i) => `${c} ${i * part}% ${(i + 1) * part}%`).join(', ')})`
}
