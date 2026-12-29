// Les icônes du Carnet, DESSINÉES pour Gamer Room : des tracés un peu irréguliers, comme au stylo, plutôt que les
// icônes qu'on voit dans toutes les applis (choix d'Isaac dans la maquette du Carnet, piste « Détails »).
// Toutes prennent la couleur du texte (currentColor) : elles suivent la palette et la DA.
import type { ReactElement } from 'react'

/** Le contour de l'étoile et du cœur dessinés (aussi pour les étoiles des notes, Stars.tsx). */
export const STAR_PATH =
  'M12.2 2.5c1 2 1.9 4 2.9 6 2.2.3 4.3.5 6.4.9-1.6 1.5-3.2 3.1-4.8 4.6.4 2.2.8 4.3 1.1 6.5-2-1.1-3.9-2.2-5.9-3.2-2 1-3.9 2.2-5.9 3.2.3-2.2.7-4.4 1.1-6.6C5.6 12.4 4 10.9 2.5 9.4c2.2-.3 4.4-.6 6.6-1 .9-2 2-4 3.1-5.9z'
export const HEART_PATH =
  'M12 20.3c-1.3-.8-7.6-5-8.8-9.4-.9-3.4 1.2-6.4 4.3-6.4 2.1 0 3.5 1.3 4.6 3.1 1-1.9 2.5-3.3 4.8-3.3 3.1.1 5 3 4.1 6.4-1.1 4.3-7.6 8.6-9 9.6z'
const PILE_PATH = 'M7.1 3.7c3.3-.3 6.6-.2 9.8.1.3 5.4.3 10.9.1 16.3-1.8-1.3-3.5-2.6-5.2-3.8-1.7 1.2-3.4 2.5-5.1 3.9-.3-5.5-.2-11 .4-16.5z'

/** Un tracé au trait (le contour). */
const line = (children: ReactElement | ReactElement[]): ReactElement => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
/** Un tracé plein (« allumé »). */
const filled = (d: string): ReactElement => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} fill="currentColor" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
)

const ICONS = {
  feed: line(<path d="M4.2 10.9c2.5-2.4 5.1-4.6 7.9-6.8 2.7 2.2 5.3 4.4 7.8 6.8.1 3.1.1 6.2-.1 9.3h-5.1v-5.5H9.4v5.5H4.3c-.2-3.1-.2-6.2-.1-9.3z" />),
  pile: line(<path d={PILE_PATH} />),
  pileOn: filled(PILE_PATH),
  bell: line([
    <path key="a" d="M6.1 16.5c.1-1.8 0-3.6.1-5.4.2-3.4 2.6-5.8 5.9-5.9 3.2 0 5.7 2.6 5.8 5.8.1 1.8 0 3.7.1 5.5l1.6 2H4.5z" />,
    <path key="b" d="M10 20.8c1.3.4 2.7.4 4-.1" />
  ]),
  pen: line([
    <path key="a" d="M4.3 19.8c.2-1.3.5-2.6.9-3.8L15.6 5.2c1-.9 2.5-.8 3.3.2.8 1 .7 2.4-.2 3.3L8.4 19.1c-1.3.4-2.7.6-4.1.7z" />,
    <path key="b" d="M14 6.8l3.4 3.3" />
  ]),
  heart: line(<path d={HEART_PATH} />),
  heartOn: filled(HEART_PATH),
  react: line([
    <path key="a" d="M19.8 11.2c.2 4.3-3.6 7.6-8 7.4-1.2 0-2.4-.3-3.4-.8l-3.9 1.5 1.1-3.6C4.6 14.4 4 12.9 4.1 11.2 4.3 7 8 4 12.2 4.1c4.2.1 7.5 3 7.6 7.1z" />,
    <path key="b" d="M9.1 12.8c.8 1 1.8 1.5 2.9 1.4 1.1 0 2-.6 2.7-1.5" />,
    <path key="c" d="M9.4 9.4h.01M14.6 9.3h.01" strokeWidth="2.6" />
  ]),
  send: line([<path key="a" d="M20.6 3.4L3.7 10.2l6.5 3.4 3.4 6.8z" />, <path key="b" d="M20.6 3.4l-10.3 10.1" />]),
  check: line(<path d="M4.8 12.9c1.6 1.2 3 2.6 4.3 4.2 2.6-3.9 5.6-7.3 9.4-10.3" />),
  plus: line(<path d="M12.2 5c-.2 4.7-.3 9.3-.1 14M5 12.2c4.7-.3 9.3-.3 14 0" />),
  trash: line([
    <path key="a" d="M4.6 6.9c4.9-.3 9.9-.3 14.8 0M9.6 6.7c0-1.1.2-2.2.5-3.2 1.3-.1 2.6-.1 3.9 0 .3 1 .4 2.1.4 3.2" />,
    <path key="b" d="M6.4 7.1c.3 4.3.6 8.6 1.1 12.9 2.9.3 5.9.3 8.9 0 .5-4.3.8-8.6 1.1-12.9" />
  ]),
  hide: line([
    <path key="a" d="M2.6 12.1c2.3-4.2 5.5-6.5 9.4-6.6 4 .1 7.2 2.4 9.5 6.5-2.3 4.2-5.5 6.4-9.5 6.5-3.9-.1-7.1-2.3-9.4-6.4z" />,
    <path key="b" d="M4.3 4.4c5.2 5 10.3 10.1 15.4 15.3" />
  ]),
  close: line(<path d="M6.2 6.1c3.9 3.8 7.8 7.8 11.6 11.8M17.9 6c-4 3.9-7.8 7.9-11.7 12" />),
  back: line(<path d="M15.2 5c-2.4 2.3-4.7 4.6-7 7 2.2 2.4 4.5 4.8 6.8 7.1" />),
  down: line(<path d="M6.2 9.4c2 2 3.9 4 5.9 6.1 2-2.1 3.9-4.1 5.8-6.2" />),
  pin: line(<path d="M8 3.6c2.7-.2 5.3-.2 8 .1M9.6 3.7l-.6 6-3 3 .1 1.6c4-.2 8-.2 11.9 0v-1.7l-3-3-.5-6M12 14.4l.1 6.1" />),
  dice: line([
    <path
      key="a"
      d="M4.2 7.9c-.1-2.3 1.4-3.8 3.7-3.8 2.8-.1 5.5-.1 8.3 0 2.2.1 3.6 1.5 3.7 3.7.1 2.8.1 5.5 0 8.3-.1 2.2-1.5 3.7-3.7 3.8-2.8.1-5.5.1-8.3 0-2.3 0-3.7-1.5-3.8-3.8 0-2.7 0-5.5.1-8.2z"
    />,
    <path key="b" d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01" strokeWidth="2.8" />
  ]),
  search: line([<path key="a" d="M11 4.6c3.6-.1 6.4 2.7 6.4 6.2.1 3.6-2.8 6.5-6.4 6.5-3.5 0-6.4-2.9-6.4-6.4 0-3.5 2.9-6.3 6.4-6.3z" />, <path key="b" d="M15.8 15.9l4.4 4.3" />]),
  more: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <circle cx="5" cy="12.2" r="2" />
      <circle cx="12" cy="11.8" r="2" />
      <circle cx="19" cy="12.1" r="2" />
    </svg>
  ),
  moods: line([
    <path key="a" d="M12 3.6c4.8 0 8.5 3.7 8.5 8.4 0 4.8-3.8 8.5-8.5 8.5-4.7-.1-8.4-3.8-8.5-8.5 0-4.7 3.8-8.4 8.5-8.4z" />,
    <path key="b" d="M8.5 14.2c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2" />,
    <path key="c" d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" />
  ]),
  eye: line([
    <path key="a" d="M2.6 12.1c2.3-4.2 5.5-6.5 9.4-6.6 4 .1 7.2 2.4 9.5 6.5-2.3 4.2-5.5 6.4-9.5 6.5-3.9-.1-7.1-2.3-9.4-6.4z" />,
    <path key="b" d="M12 9c1.7 0 3 1.4 3 3.1 0 1.6-1.4 2.9-3 2.9s-3-1.3-3-3c0-1.6 1.3-3 3-3z" />
  ]),
  // (le carnet public : un globe tracé à la main)
  globe: line([
    <path key="a" d="M12 3.4c4.8-.1 8.7 3.8 8.6 8.6.1 4.8-3.8 8.7-8.6 8.6-4.8.1-8.7-3.8-8.6-8.6-.1-4.8 3.8-8.7 8.6-8.6z" />,
    <path key="b" d="M3.7 12.1c5.5-.3 11-.3 16.7 0" />,
    <path key="c" d="M12.1 3.5c-2.6 2.4-3.9 5.3-3.9 8.5 0 3.3 1.3 6.2 3.9 8.6 2.4-2.4 3.7-5.3 3.8-8.6-.1-3.2-1.4-6.1-3.8-8.5z" />
  ]),
  medal: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M8 3h8l-1.5 5h-5zM12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.6 4.5v15l12.5-7.5z" fill="currentColor" />
    </svg>
  )
} satisfies Record<string, ReactElement>

export type IconName = keyof typeof ICONS

/** Une icône du Carnet (`<Icon name="pen" />`). */
export function Icon({ name }: { name: IconName }) {
  return ICONS[name]
}
