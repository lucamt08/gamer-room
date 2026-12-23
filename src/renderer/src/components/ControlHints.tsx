// Légende des contrôles : « [icône] Jouer · [icône] Infos… », discrète, dans un coin de l'écran (ou dans une
// fenêtre). Seulement À LA MANETTE (input/inputMode.ts) : une petite icône (PadGlyph.tsx) avec le bouton à presser allumé.
// À la souris et au clavier, aucune touche n'est écrite (choix d'Isaac, 22/12/2026) : tout se voit et se clique.
// Seule exception : `ControlKey`, dans quelques boutons où la touche évite de rester bloqué (Échap pour fermer la fenêtre
// d'un launcher, Entrée pour « Afficher le launcher »).

import { useInputMode } from '../input/inputMode'
import PadGlyph, { type PadGlyphName } from './PadGlyph'

/** Une ligne de la légende. */
export interface ControlHint {
  /** Ce que fait le contrôle (« Jouer », « Retour »…). */
  label: string
  /** Le contrôle à la manette ; absent = cette ligne n'est jamais montrée. */
  pad?: PadGlyphName
  /** Les touches du clavier qui font la même chose (« Entrée », « Ctrl+F »…) : jamais écrites à l'écran, notées ici. */
  keys?: string[]
}

interface Props {
  /** Les lignes ; `false` / `null` sont ignorées (pratique pour une ligne qui dépend d'une condition). */
  hints: (ControlHint | false | null | undefined)[]
  /** « corner » : posée dans le coin en bas à droite de l'écran. « inline » : à sa place, dans une fenêtre. */
  placement?: 'corner' | 'inline'
  className?: string
}

export default function ControlHints({ hints, placement = 'corner', className }: Props) {
  if (useInputMode() !== 'pad') return null
  const shown = hints.filter((hint): hint is ControlHint & { pad: PadGlyphName } => !!hint && !!hint.pad)
  if (shown.length === 0) return null
  return (
    <div className={`control-hints control-hints-${placement}${className ? ` ${className}` : ''}`}>
      {shown.map((hint) => (
        // (repère = l'icône et le mot : dans une autre langue, deux légendes peuvent porter le même mot)
        <span className="control-hint" key={`${hint.pad} ${hint.label}`}>
          <PadGlyph name={hint.pad} />
          <span className="control-hint-label">{hint.label}</span>
        </span>
      ))}
    </div>
  )
}

/**
 * Un seul contrôle, à mettre DANS un bouton (ex. « [B] Fermer » sur un bouton cliquable) : l'icône de la manette
 * ou la touche du clavier, selon l'appareil utilisé.
 */
export function ControlKey({ pad, keyName, size = 16 }: { pad: PadGlyphName; keyName: string; size?: number }) {
  return useInputMode() === 'pad' ? <PadGlyph name={pad} size={size} /> : <kbd className="key-cap">{keyName}</kbd>
}
