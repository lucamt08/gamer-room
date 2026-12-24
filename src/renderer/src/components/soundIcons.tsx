// Icônes du son (haut-parleur, haut-parleur barré), dessinées en traits arrondis de la couleur du texte.
// Partagées par la barre du haut (TopBar.tsx), la fenêtre « Son » (AudioPicker.tsx) et le menu en jeu (OverlayPanel.tsx).
import type { ReactElement } from 'react'

const svg = (path: ReactElement): ReactElement => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
)

/** Haut-parleur avec ses ondes. */
export const ICON_SOUND = svg(
  <>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </>
)

/** Haut-parleur barré (son coupé). */
export const ICON_MUTED = svg(
  <>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </>
)
