// Petites icônes des contrôles de la manette, pour les légendes (ControlHints.tsx).
// Pas de « A », « B », « croix » ou « rond » : les noms changent selon la manette (Xbox, PlayStation…).
// On dessine plutôt TOUT un groupe de boutons, et on allume celui qu'il faut presser :
//   - les 4 boutons de droite en losange (en bas = valider, à droite = retour…) ;
//   - la croix directionnelle (une ou plusieurs flèches allumées) ;
//   - les deux sticks (celui de gauche ou de droite allumé ; « clic » = enfoncé) ;
//   - les boutons du dessus, vus d'en haut (gâchettes LT / RT et boutons LB / RB) ;
//   - les deux petits boutons du milieu (Menu ☰ et Affichage ⧉), et le bouton central (Xbox / PS).
// Les couleurs viennent du texte (currentColor) : allumé = plein, éteint = juste un contour pâle.
// Touches changées par le joueur (menu « Mes manettes ») : l'icône montre le bouton qui fait MAINTENANT l'action
// (input/padRemap.ts, remappedGlyph), sauf avec `raw` (le menu « Mes manettes » lui-même).

import { remappedGlyph, usePadRemapVersion } from '../input/padRemap'

/** Le contrôle à montrer. */
export type PadGlyphName =
  // 4 boutons de droite : en bas (A / croix), à droite (B / rond), à gauche (X / carré), en haut (Y / triangle)
  | 'face-down'
  | 'face-right'
  | 'face-left'
  | 'face-up'
  // Croix directionnelle (ou stick gauche) : une direction, les deux horizontales, les deux verticales, ou tout
  | 'dpad-up'
  | 'dpad-down'
  | 'dpad-left'
  | 'dpad-right'
  | 'dpad-h'
  | 'dpad-v'
  | 'dpad'
  // Sticks : bouger, ou cliquer (enfoncer)
  | 'stick-left'
  | 'stick-right'
  | 'stick-left-click'
  // Boutons du dessus : un seul, ou la paire (LB + RB, LT + RT)
  | 'lb'
  | 'rb'
  | 'lt'
  | 'rt'
  | 'lb-rb'
  | 'lt-rt'
  // Boutons du milieu
  | 'menu'
  | 'view'
  | 'guide'

interface Props {
  name: PadGlyphName
  /** Hauteur en pixels (la largeur suit). */
  size?: number
  /** Dessiner CE bouton, même si le joueur a changé les touches. */
  raw?: boolean
}

/** Opacité des parties « éteintes » (juste là pour situer celle qui est allumée). */
const OFF = 0.38

export default function PadGlyph({ name: asked, size = 20, raw = false }: Props) {
  usePadRemapVersion() // (redessinée quand les touches changent)
  const name = raw ? asked : remappedGlyph(asked)
  const wide = name.startsWith('l') || name.startsWith('r') || name.startsWith('stick')
  const width = wide ? size * (34 / 24) : size
  return (
    <svg
      className="pad-glyph"
      width={width}
      height={size}
      viewBox={wide ? '0 0 34 24' : '0 0 24 24'}
      aria-hidden="true"
      focusable="false"
    >
      {draw(name)}
    </svg>
  )
}

/** Une partie de l'icône : pleine si allumée, sinon un contour pâle. */
function part(on: boolean): { fill: string; stroke: string; strokeWidth: number; opacity: number } {
  return on
    ? { fill: 'currentColor', stroke: 'currentColor', strokeWidth: 1.2, opacity: 1 }
    : { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, opacity: OFF }
}

function draw(name: PadGlyphName) {
  // --- 4 boutons en losange ---
  if (name.startsWith('face-')) {
    const spots: [string, number, number][] = [
      ['face-up', 12, 4.6],
      ['face-right', 19.4, 12],
      ['face-down', 12, 19.4],
      ['face-left', 4.6, 12]
    ]
    return spots.map(([id, cx, cy]) => <circle key={id} cx={cx} cy={cy} r={3.7} {...part(id === name)} />)
  }

  // --- Croix directionnelle : 4 branches autour d'un centre ---
  if (name.startsWith('dpad')) {
    const lit = (dir: 'up' | 'down' | 'left' | 'right'): boolean =>
      name === 'dpad' ||
      name === `dpad-${dir}` ||
      (name === 'dpad-h' && (dir === 'left' || dir === 'right')) ||
      (name === 'dpad-v' && (dir === 'up' || dir === 'down'))
    return (
      <>
        <path d="M9 2.5h6v6.3l-3 2.6-3-2.6z" strokeLinejoin="round" {...part(lit('up'))} />
        <path d="M9 21.5h6v-6.3l-3-2.6-3 2.6z" strokeLinejoin="round" {...part(lit('down'))} />
        <path d="M2.5 9v6h6.3l2.6-3-2.6-3z" strokeLinejoin="round" {...part(lit('left'))} />
        <path d="M21.5 9v6h-6.3l-2.6-3 2.6-3z" strokeLinejoin="round" {...part(lit('right'))} />
      </>
    )
  }

  // --- Les deux sticks, côte à côte ---
  if (name.startsWith('stick')) {
    const left = name !== 'stick-right'
    const click = name === 'stick-left-click'
    const stick = (cx: number, on: boolean) => (
      <g key={cx}>
        <circle cx={cx} cy={12} r={7.6} fill="none" stroke="currentColor" strokeWidth={1.3} opacity={on ? 0.9 : OFF} />
        <circle cx={cx} cy={12} r={on && click ? 3.4 : 4.4} {...part(on)} />
        {/* Clic du stick : deux petits traits qui montrent qu'on l'enfonce */}
        {on && click && (
          <path d={`M${cx - 6} 2.2h12`} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        )}
      </g>
    )
    return (
      <>
        {stick(8.5, left)}
        {stick(25.5, !left)}
      </>
    )
  }

  // --- Boutons du dessus, vus d'en haut : gâchettes (en haut) et boutons (en dessous), à gauche et à droite ---
  if (name.startsWith('l') || name.startsWith('r')) {
    // (« lb-rb » allume les deux boutons, « lt-rt » les deux gâchettes)
    const lit = (id: 'lb' | 'rb' | 'lt' | 'rt'): boolean => name.split('-').includes(id)
    return (
      <>
        {/* gâchettes : arrondies vers le haut */}
        <path d="M3 11V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v4z" {...part(lit('lt'))} />
        <path d="M20 11V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v4z" {...part(lit('rt'))} />
        {/* boutons : longs et fins */}
        <rect x={2} y={14} width={13} height={6.5} rx={3.2} {...part(lit('lb'))} />
        <rect x={19} y={14} width={13} height={6.5} rx={3.2} {...part(lit('rb'))} />
      </>
    )
  }

  // --- Boutons du milieu ---
  if (name === 'menu') {
    return (
      <>
        <circle cx={12} cy={12} r={10} fill="currentColor" />
        <path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h9" stroke="var(--glyph-cut, #000)" strokeWidth={1.7} strokeLinecap="round" />
      </>
    )
  }
  if (name === 'view') {
    return (
      <>
        <circle cx={12} cy={12} r={10} fill="currentColor" />
        <rect x={6.8} y={7.2} width={7} height={6} rx={1.2} fill="none" stroke="var(--glyph-cut, #000)" strokeWidth={1.5} />
        <rect x={10.2} y={10.8} width={7} height={6} rx={1.2} fill="currentColor" stroke="var(--glyph-cut, #000)" strokeWidth={1.5} />
      </>
    )
  }
  // guide : le gros bouton rond du centre (Xbox / PS)
  return (
    <>
      <circle cx={12} cy={12} r={10} fill="currentColor" />
      <circle cx={12} cy={12} r={5} fill="none" stroke="var(--glyph-cut, #000)" strokeWidth={1.8} />
    </>
  )
}
