// Les dessins des boutons du Lecteur (MusicNow.tsx, MusicSearch.tsx, MusicPlaylists.tsx) : lecture, pause,
// précédent, suivant, aléatoire, loupe, croix. Dessinés ici, en traits simples (pas de symboles de texte comme ⏮ :
// leur taille et leur allure changent d'une police à l'autre). Ils prennent la couleur du texte (currentColor).
import type { ReactElement } from 'react'

interface IconProps {
  /** Taille en pixels (carré) */
  size?: number
}

/** Le cadre commun : 24 × 24, traits arrondis */
function Icon({ size = 22, children, filled = false }: IconProps & { children: ReactElement | ReactElement[]; filled?: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={filled ? 1.2 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function PlayIcon({ size }: IconProps): ReactElement {
  return (
    <Icon size={size} filled>
      <path d="M6.8 5.6v12.8a1 1 0 0 0 1.5.86l10.1-6.4a1 1 0 0 0 0-1.72L8.3 4.74a1 1 0 0 0-1.5.86Z" />
    </Icon>
  )
}

export function PauseIcon({ size }: IconProps): ReactElement {
  return (
    <Icon size={size} filled>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" />
    </Icon>
  )
}

/** Morceau précédent : une barre, puis un triangle vers la gauche */
export function PreviousIcon({ size }: IconProps): ReactElement {
  return (
    <Icon size={size} filled>
      <rect x="4.5" y="5" width="2.6" height="14" rx="1.1" />
      <path d="M19.5 6.3v11.4a1 1 0 0 1-1.55.83L9.6 12.83a1 1 0 0 1 0-1.66l8.35-5.7a1 1 0 0 1 1.55.83Z" />
    </Icon>
  )
}

/** Morceau suivant : le même, retourné */
export function NextIcon({ size }: IconProps): ReactElement {
  return (
    <Icon size={size} filled>
      <rect x="16.9" y="5" width="2.6" height="14" rx="1.1" />
      <path d="M4.5 6.3v11.4a1 1 0 0 0 1.55.83l8.35-5.7a1 1 0 0 0 0-1.66l-8.35-5.7a1 1 0 0 0-1.55.83Z" />
    </Icon>
  )
}

/** Aléatoire : deux flèches qui se croisent */
export function ShuffleIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <Icon size={size}>
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </Icon>
  )
}

/** La loupe du champ de recherche */
export function SearchIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <Icon size={size}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m20 20-4.6-4.6" />
    </Icon>
  )
}

/** Effacer la recherche */
export function ClearIcon({ size = 16 }: IconProps): ReactElement {
  return (
    <Icon size={size}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  )
}
