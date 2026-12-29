// Les icônes des tuiles de l'accueil : de simples dessins au trait (SVG), dessinés pour Gamer Room.
// Pas de logos de marques (Steam, Spotify…) : ce sont des marques déposées. La couleur suit le texte (currentColor).

export type TileIconName =
  | 'grid'
  | 'clock'
  | 'plus'
  | 'pc'
  | 'list'
  | 'search'
  | 'note'
  | 'radio'
  | 'play'
  | 'headset'
  | 'speaker'
  | 'gear'
  | 'palette'
  | 'mouse'
  | 'pad'
  | 'shelves'
  | 'fullscreen'
  | 'news'
  | 'gift'
  | 'tag'
  | 'calendar'
  | 'store'
  | 'download'
  | 'trophy'
  | 'resume'
  | 'stop'
  | 'image'
  | 'info'
  | 'chevron-down'
  | 'users'
  | 'spark'
  | 'pencil'
  | 'book'
  | 'star'
  | 'globe'
  | 'save'
  | 'chat'
  | 'disk'

/** Le dessin de chaque icône (aussi utilisé par les étages du hub, floors/FloorIcon.tsx). */
export const TILE_ICON_PATHS: Record<TileIconName, string> = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
  plus: 'M12 5v14M5 12h14',
  pc: 'M3 5h18v11H3zM9 20h6M12 16v4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  note: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  radio: 'M4 9h16v11H4zM7 9l10-5M8 15a2 2 0 1 0 4 0 2 2 0 0 0-4 0M15 13h2M15 16h2',
  play: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.6 8l6 4-6 4z',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM17 8a5 5 0 0 1 0 8M19.5 5.5a9 9 0 0 1 0 13',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  palette: 'M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2 0-1.5-1-2 0-3s2.5 0 4 0a3 3 0 0 0 3-3 9 9 0 0 0-9-10zM7.5 11h.01M10 7h.01M15 7.5h.01',
  mouse: 'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 7v4',
  pad: 'M7 8h10a5 5 0 0 1 4.7 6.6l-1 2.7a2 2 0 0 1-3.3.7L15 16H9l-2.4 2a2 2 0 0 1-3.3-.7l-1-2.7A5 5 0 0 1 7 8zM8 11v3M6.5 12.5h3M15 12h.01M17 13.5h.01',
  shelves: 'M4 4v16M20 4v16M4 9h16M4 15h16M7 6v3M10 6v3M8 12v3M14 12v3M16 18v-3',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4',
  gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1-3-5-4-5-1.5S10 7 12 7zM12 7c1-3 5-4 5-1.5S14 7 12 7z',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  store: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8',
  resume: 'M7 5l12 7-12 7z',
  stop: 'M6 6l12 12M18 6L6 18',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  'chevron-down': 'M6 9l6 6 6-6',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.4 3.8 5.5 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.5-3.8-9s1.3-6.6 3.8-9z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  save: 'M6 3h9l4 4v14H6zM9 3v5h6V3M9 14h7v7',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  disk: 'M4 5h16v14H4zM4 12h16M7 15.5h.01M10 15.5h.01',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM18.5 15.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a5.5 5.5 0 0 1 3 6'
}

export default function TileIcon({ name, size = 48 }: { name: TileIconName; size?: number }) {
  return (
    <svg
      className="tile-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TILE_ICON_PATHS[name]} />
    </svg>
  )
}
