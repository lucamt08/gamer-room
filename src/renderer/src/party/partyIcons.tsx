// Icônes de la partie vocale, dessinées (traits arrondis, couleur du texte) : nettes à toutes les tailles.
import type { ReactElement } from 'react'

const svg = (path: ReactElement): ReactElement => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
)

export const ICON_PARTY = svg(<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1zM17 19c0 1.5-2 2-4 2" />)
export const ICON_MIC = svg(<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4" />)
export const ICON_MIC_OFF = svg(
  <path d="M9 9v2a3 3 0 0 0 4.5 2.6M15 10V6a3 3 0 0 0-5.7-1.3M6 11a6 6 0 0 0 9.5 4.9M18 11a6 6 0 0 1-.3 1.9M12 17v4M4 4l16 16" />
)
export const ICON_LEAVE = svg(<path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H10" />)
export const ICON_ADD_FRIEND = svg(<path d="M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 12-5M19 14v6M16 17h6" />)
export const ICON_PROFILE = svg(<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />)
export const ICON_BACK = svg(<path d="M15 5l-7 7 7 7" />)
export const ICON_CHEVRON = svg(<path d="M9 5l7 7-7 7" />)
export const ICON_CODE = svg(<path d="M4 7h16v10H4zM8 11v2M12 11v2M16 11v2" />)
export const ICON_KEYPAD = svg(<path d="M6 5h.01M12 5h.01M18 5h.01M6 11h.01M12 11h.01M18 11h.01M6 17h.01M12 17h.01M18 17h.01" />)
export const ICON_COPY = svg(<path d="M9 9h10v11H9zM5 15V4h10" />)
export const ICON_PASTE = svg(<path d="M8 5H6v15h12V5h-2M9 3h6v4H9zM9 12h6M9 16h4" />)
export const ICON_INFINITE = svg(<path d="M7 9a3 3 0 1 0 0 6c2 0 3-1.5 5-3s3-3 5-3a3 3 0 1 1 0 6c-2 0-3-1.5-5-3S9 9 7 9z" />)
export const ICON_CHECK = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const ICON_CLOSE = svg(<path d="M6 6l12 12M18 6L6 18" />)
export const ICON_TRASH = svg(<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />)
export const ICON_JOIN = svg(<path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M9 8l4 4-4 4M13 12H4" />)
export const ICON_ERASE = svg(<path d="M9 6h11v12H9l-5-6zM13 10l4 4M17 10l-4 4" />)
