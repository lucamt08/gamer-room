// Les dessins du menu en jeu : un trait rond, de la même épaisseur partout, qui prend la couleur du texte. (Les petits
// boutons du Lecteur du hub ont les mêmes formes : components/musicIcons.tsx.) Taille : celle du texte (1em).
import type { ReactElement } from 'react'

const SHAPES = {
  play: <path d="M6.8 5.6v12.8a1 1 0 0 0 1.5.86l10.1-6.4a1 1 0 0 0 0-1.72L8.3 4.74a1 1 0 0 0-1.5.86Z" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" />
    </>
  ),
  previous: (
    <>
      <rect x="4.5" y="5" width="2.6" height="14" rx="1.1" />
      <path d="M19.5 6.3v11.4a1 1 0 0 1-1.55.83L9.6 12.83a1 1 0 0 1 0-1.66l8.35-5.7a1 1 0 0 1 1.55.83Z" />
    </>
  ),
  next: (
    <>
      <rect x="16.9" y="5" width="2.6" height="14" rx="1.1" />
      <path d="M4.5 6.3v11.4a1 1 0 0 0 1.55.83l8.35-5.7a1 1 0 0 0 0-1.66l-8.35-5.7a1 1 0 0 0-1.55.83Z" />
    </>
  ),
  resume: <path d="M6.5 5.2v13.6a.9.9 0 0 0 1.37.77l11-6.8a.9.9 0 0 0 0-1.54l-11-6.8a.9.9 0 0 0-1.37.77Z" />,
  music: (
    <>
      <path d="M9 17.5V6.2l10-2v11.3" />
      <circle cx="6.6" cy="17.5" r="2.4" />
      <circle cx="16.6" cy="15.5" r="2.4" />
    </>
  ),
  playlists: (
    <>
      <path d="M3.5 6h12M3.5 11h12M3.5 16h6.5" />
      <path d="M14.5 18.3v-5.8l6-1.4v5.6" />
      <circle cx="12.9" cy="18.3" r="1.6" />
      <circle cx="18.9" cy="16.7" r="1.6" />
    </>
  ),
  voice: <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1zM17 19c0 1.5-2 2-4 2" />,
  mic: <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4" />,
  micOff: <path d="M9 9v2a3 3 0 0 0 4.5 2.6M15 10V6a3 3 0 0 0-5.7-1.3M6 11a6 6 0 0 0 9.5 4.9M18 11a6 6 0 0 1-.3 1.9M12 17v4M4 4l16 16" />,
  friends: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M2.8 19.5c.5-3.6 3-5.6 6.2-5.6s5.7 2 6.2 5.6M16 5a3.3 3.3 0 0 1 0 6.2M17.7 14.3c2 .7 3.2 2.5 3.5 5.2" />
    </>
  ),
  volume: (
    <>
      <path d="M4 9.5v5h3.2L12 18.6V5.4L7.2 9.5Z" />
      <path d="M15.6 9a4.2 4.2 0 0 1 0 6M18.3 6.4a8 8 0 0 1 0 11.2" />
    </>
  ),
  muted: (
    <>
      <path d="M4 9.5v5h3.2L12 18.6V5.4L7.2 9.5Z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  output: (
    <>
      <path d="M4 16v-4a8 8 0 0 1 16 0v4" />
      <rect x="3.5" y="14" width="3.8" height="6" rx="1.7" />
      <rect x="16.7" y="14" width="3.8" height="6" rx="1.7" />
    </>
  ),
  speaker: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="2.6" />
      <circle cx="12" cy="14.2" r="3.5" />
      <path d="M12 7h.01" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="M8.5 20.5h7" />
    </>
  ),
  clip: (
    <>
      <rect x="3" y="6.5" width="12.5" height="11" rx="2.6" />
      <path d="M15.5 10.5l5-3v9l-5-3z" />
    </>
  ),
  trophies: <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0ZM7.5 5.5H4.3c0 3.2 1.2 4.9 3.5 5.3M16.5 5.5h3.2c0 3.2-1.2 4.9-3.5 5.3M12 14v3.5M8.5 20h7" />,
  note: <path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8Z" />,
  star: <path d="m12 3.3 2.65 5.5 6.05.85-4.4 4.25 1.07 6.05L12 17.1l-5.37 2.85 1.07-6.05-4.4-4.25 6.05-.85Z" />,
  save: <path d="M5 4h11l3.5 3.5V20H5zM8.5 4v5h6.5V4M8 20v-6.5h8.5V20" />,
  download: <path d="M12 4v11M7.5 10.8 12 15.3l4.5-4.5M5 19.5h14" />,
  full: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  hub: <path d="M4 11.2 12 4.5l8 6.7V20h-5.5v-5.5h-5V20H4z" />,
  heart: <path d="M12 20.3c-1.3-.8-7.6-5-8.8-9.4-.9-3.4 1.2-6.4 4.3-6.4 2.1 0 3.5 1.3 4.6 3.1 1-1.9 2.5-3.3 4.8-3.3 3.1.1 5 3 4.1 6.4-1.1 4.3-7.6 8.6-9 9.6z" />,
  quit: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  minus: <path d="M5.5 12h13" />,
  grip: <path d="M5 9.5h14M5 14.5h14" />,
  left: <path d="M14.5 5 7.5 12l7 7" />,
  right: <path d="M9.5 5l7 7-7 7" />,
  sliders: (
    <>
      <path d="M3 7h9M17 7h4M3 17h4M12 17h9" />
      <circle cx="14.5" cy="7" r="2.4" />
      <circle cx="9.5" cy="17" r="2.4" />
    </>
  ),
  shuffle: <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />,
  repeat: <path d="M17 2.5 20.5 6 17 9.5M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5" />,
  repeatOne: <path d="M17 2.5 20.5 6 17 9.5M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5M11 11l1.4-1v4.4" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m20 20-4.6-4.6" />
    </>
  ),
  less: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  heartFull: <path d="M12 20.3c-1.3-.8-7.6-5-8.8-9.4-.9-3.4 1.2-6.4 4.3-6.4 2.1 0 3.5 1.3 4.6 3.1 1-1.9 2.5-3.3 4.8-3.3 3.1.1 5 3 4.1 6.4-1.1 4.3-7.6 8.6-9 9.6z" />
} satisfies Record<string, ReactElement>

export type IconName = keyof typeof SHAPES

/** Dessinés pleins (les autres : un trait). */
const FULL = new Set<IconName>(['play', 'pause', 'previous', 'next', 'star', 'heartFull'])

export function Icon({ name, className }: { name: IconName; className?: string }): ReactElement {
  const full = FULL.has(name)
  return (
    <svg
      className={`gm-svg${className ? ` ${className}` : ''}`}
      viewBox="0 0 24 24"
      fill={full ? 'currentColor' : 'none'}
      stroke={full ? 'none' : 'currentColor'}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SHAPES[name]}
    </svg>
  )
}
