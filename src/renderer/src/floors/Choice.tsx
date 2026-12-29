// CE QU'ON PEUT CHOISIR dans le menu sous le hub (HubFloors.tsx). Une seule règle partout : pas de boîte, et UN trait de
// couleur sous ce qui est choisi. C'est un vrai bouton, et ce qui est choisi, c'est ce qui a le focus : la souris, le clavier
// et la manette passent par le même chemin. Allure : hubMenu.css.
import type { ReactElement, ReactNode } from 'react'
import { Swap } from '../gamemenu/parts'

interface Props {
  /** Son nom à lui : en revenant sur sa ligne, on retombe dessus. */
  k: string
  /** À quoi il sert, donc sa couleur (theme/roles.css). */
  role?: 'nav' | 'act' | 'on' | 'note' | 'social' | 'price'
  /** Ce que fait « Valider », écrit dans la légende de la manette (sans lui : « Ouvrir »). */
  verb?: string
  /** C'est lui qu'on prend en arrivant sur la ligne. */
  first?: boolean
  className?: string
  onPress: () => void
  onAim?: () => void
  children: ReactNode
}

export function Choice({ k, role = 'nav', verb, first, className = '', onPress, onAim, children }: Props): ReactElement {
  return (
    <button
      type="button"
      className={`hm-choice${className ? ` ${className}` : ''}`}
      data-k={k}
      data-role={role}
      data-verb={verb}
      data-first={first ? '' : undefined}
      onClick={onPress}
      onFocus={onAim}
    >
      {children}
    </button>
  )
}

/** Un mot : son trait est dessous, de sa longueur. */
export const Underlined = ({ children }: { children: ReactNode }): ReactElement => <span className="hm-underline">{children}</span>

/** Ce qu'on vise, dit en une phrase, toujours au même endroit. */
export function Says({ id, children }: { id: string; children: ReactNode }): ReactElement {
  return (
    <div className="hm-says">
      <Swap id={id}>
        <p>{children}</p>
      </Swap>
    </div>
  )
}
