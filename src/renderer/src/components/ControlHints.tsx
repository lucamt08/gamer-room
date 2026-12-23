// Légende des contrôles : « [icône] Jouer · [icône] Infos… », discrète, dans un coin de l'écran (ou dans une
// fenêtre). Elle ne montre QUE les contrôles de l'appareil utilisé en ce moment (input/inputMode.ts) :
//  - à la manette : une petite icône (PadGlyph.tsx) avec le bouton à presser allumé ;
//  - au clavier / à la souris : les touches (Entrée, Échap…) et les icônes de la souris (clic, molette).
// Une ligne sans contrôle pour l'appareil actuel n'est pas affichée.

import { Fragment } from 'react'
import { useInputMode } from '../input/inputMode'
import PadGlyph, { type PadGlyphName } from './PadGlyph'
import { later, t } from '@shared/i18n'

/** Une ligne de la légende. */
export interface ControlHint {
  /** Ce que fait le contrôle (« Jouer », « Retour »…). */
  label: string
  /** Le contrôle à la manette ; absent = rien à la manette pour cette ligne. */
  pad?: PadGlyphName
  /**
   * Les touches au clavier (« Entrée », « Ctrl+F »…), ou « clic » / « molette » pour la souris. Plusieurs = au
   * choix (« Échap » ou « clic »). Absent = rien au clavier pour cette ligne.
   */
  keys?: string[]
  /** Texte différent au clavier, si besoin. */
  keyLabel?: string
}

interface Props {
  /** Les lignes ; `false` / `null` sont ignorées (pratique pour une ligne qui dépend d'une condition). */
  hints: (ControlHint | false | null | undefined)[]
  /** « corner » : posée dans le coin en bas à droite de l'écran. « inline » : à sa place, dans une fenêtre. */
  placement?: 'corner' | 'inline'
  className?: string
}

export default function ControlHints({ hints, placement = 'corner', className }: Props) {
  const mode = useInputMode()
  const shown = hints.filter((hint): hint is ControlHint => !!hint && (mode === 'pad' ? !!hint.pad : !!hint.keys?.length))
  if (shown.length === 0) return null
  return (
    // (la clé change avec le mode : la légende réapparaît en fondu au lieu de changer d'un coup)
    <div key={mode} className={`control-hints control-hints-${placement}${className ? ` ${className}` : ''}`}>
      {shown.map((hint) => (
        // (repère = la touche et le mot : dans une autre langue, deux légendes peuvent porter le même mot)
        <span className="control-hint" key={`${mode === 'pad' ? hint.pad : hint.keys?.join()} ${hint.label}`}>
          {mode === 'pad' ? (
            <PadGlyph name={hint.pad!} />
          ) : (
            hint.keys!.map((key, index) => (
              <Fragment key={key}>
                {index > 0 && <span className="control-hint-or">/</span>}
                <KeyCap name={key} />
              </Fragment>
            ))
          )}
          <span className="control-hint-label">{mode === 'pad' ? hint.label : (hint.keyLabel ?? hint.label)}</span>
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
  return useInputMode() === 'pad' ? <PadGlyph name={pad} size={size} /> : <KeyCap name={keyName} />
}

/** Les icônes de la souris : leur nom (pour un lecteur d'écran) est traduit à l'affichage. */
const MOUSE_KEYS = [later('clic'), later('clic droit'), later('molette')]

/** Une touche du clavier (son nom arrive déjà traduit), ou une icône de la souris (« clic », « clic droit », « molette »). */
function KeyCap({ name }: { name: string }) {
  if (MOUSE_KEYS.includes(name)) {
    const left = name === 'clic'
    const right = name === 'clic droit'
    return (
      <svg className="pad-glyph" width={14} height={20} viewBox="0 0 14 20" aria-label={t(name)}>
        <rect x={1} y={1} width={12} height={18} rx={6} fill="none" stroke="currentColor" strokeWidth={1.3} />
        <path d="M1 8h12M7 1v7" stroke="currentColor" strokeWidth={1.1} opacity={0.6} />
        {left && <path d="M7 1.6v6.4H1.6V7a5.4 5.4 0 0 1 5.4-5.4z" fill="currentColor" />}
        {right && <path d="M7 1.6v6.4h5.4V7A5.4 5.4 0 0 0 7 1.6z" fill="currentColor" />}
        {name === 'molette' && <rect x={5.6} y={3} width={2.8} height={4.4} rx={1.4} fill="currentColor" />}
      </svg>
    )
  }
  return <kbd className="key-cap">{name}</kbd>
}
