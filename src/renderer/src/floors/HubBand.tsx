// Affichage du BANDEAU du hub (liste dans bandList.ts, navigation dans App.tsx) : en haut à droite, dans la barre du haut
// (TopBar.tsx). Des mots, et UN trait de couleur sous celui qu'on vise ; un clic (ou « Valider ») ouvre sa page. Tant qu'elle
// est ouverte, son mot garde son trait : c'est là qu'on la referme, d'un clic.
//  - « Musique » montre ce qui joue, avec sa pause ; « Amis », avec qui on parle ;
//  - au repos, à la manette : une petite rangée d'icônes discrètes (un point de couleur signale du neuf). Stick vers le haut :
//    les mots se déplient. Au clavier et à la souris, ils sont toujours écrits ;
//  - pas assez de place (petite fenêtre) : certains ne gardent que leur icône, jamais un mot coupé.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import type { VoiceParty } from '@shared/types'
import { closePage, useFullPage } from '../fullpage/pageState'
import { useMusic } from '../gamemenu/data/useMusic'
import { Icon } from '../gamemenu/icons'
import { Face } from '../gamemenu/parts'
import { WORD_OF_PAGE, WORD_OF_WINDOW, type BandEntry, type BandWord } from './bandList'
import FloorIcon from './FloorIcon'
import Picture from './Picture'
import './band.css'

interface Props {
  entries: BandEntry[]
  /** La case choisie (null : le bandeau dort, on est ailleurs dans le hub). */
  focus: number | null
  /** Allumé à la manette ou au clavier (stick vers le haut) : noms dépliés, le carrousel recule un peu. */
  awake: boolean
  /** On joue à la manette : au repos, seulement les icônes. */
  padUi: boolean
  /** La partie vocale où l'on est. */
  party: VoiceParty | null
  /** La fenêtre du hub qui est ouverte (App.tsx), et de quoi la fermer. */
  openWindow: string | undefined
  onCloseWindow: () => void
  /** Le hub est à l'écran (caché derrière un jeu : on n'écoute plus ce qui joue). */
  live: boolean
  /** Un petit message en bas de l'écran. */
  onSay: (text: string) => void
}

/** Pas la place pour tous les mots : lesquels ne gardent que leur icône, du premier à céder au dernier. */
const FOLD: BandWord[][] = [
  [],
  ['search', 'sound', 'settings'],
  ['search', 'sound', 'settings', 'friends'],
  ['search', 'sound', 'settings', 'friends', 'music', 'downloads']
]
/** Le mot d'une page qu'on vient d'ouvrir ne la referme pas tout de suite : c'est le deuxième clic d'un double-clic. */
const DOUBLE_CLICK_MS = 450

type Space = 'marginLeft' | 'marginRight' | 'paddingLeft' | 'paddingRight' | 'columnGap'
const spaces = (node: Element, ...names: Space[]): number => {
  const style = getComputedStyle(node)
  return names.reduce((sum, name) => sum + (parseFloat(style[name]) || 0), 0)
}
/** Quels mots se replient (rang dans FOLD), vu ce qu'il y a d'autre dans la barre du haut. */
function foldFor(nav: HTMLElement | null): number {
  const bar = nav?.closest<HTMLElement>('.topbar')
  if (!nav || !bar) return 0
  const others = [...bar.children].filter((node): node is HTMLElement => node !== nav && !node.classList.contains('spacer'))
  const room =
    bar.clientWidth -
    spaces(bar, 'paddingLeft', 'paddingRight') -
    (bar.children.length - 1) * spaces(bar, 'columnGap') -
    others.reduce((sum, one) => sum + one.offsetWidth + spaces(one, 'marginLeft', 'marginRight'), 0)
  const slots = [...nav.children].map((slot) => {
    const label = slot.querySelector<HTMLElement>('.band-label')!
    return {
      id: slot.querySelector<HTMLElement>('.band-pill')!.dataset.id as BandWord,
      icon: (slot as HTMLElement).offsetWidth - label.offsetWidth - spaces(label, 'marginRight'),
      word: label.firstElementChild!.scrollWidth
    }
  })
  const gaps = (slots.length - 1) * spaces(nav, 'columnGap')
  const fits = (folded: BandWord[]): boolean => slots.reduce((sum, slot) => sum + slot.icon + (folded.includes(slot.id) ? 0 : slot.word), gaps) <= room
  const k = FOLD.findIndex(fits)
  return k < 0 ? FOLD.length - 1 : k
}

/** L'anneau qui se remplit autour de la flèche des téléchargements. */
function BandRing({ progress, waiting, paused }: NonNullable<BandEntry['ring']>): ReactElement {
  return (
    <svg className={`band-ring${waiting ? ' is-waiting' : ''}${paused ? ' is-paused' : ''}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle className="band-ring-track" cx="18" cy="18" r="16" />
      <circle className="band-ring-fill" cx="18" cy="18" r="16" pathLength={100} style={{ strokeDashoffset: 100 - progress }} />
    </svg>
  )
}

export default function HubBand({ entries, focus, awake, padUi, party, openWindow, onCloseWindow, live, onSay }: Props): ReactElement {
  const music = useMusic(onSay, live)
  const full = useFullPage()
  const openWord = full.open ? full.page && WORD_OF_PAGE[full.page.id] : openWindow && WORD_OF_WINDOW[openWindow]
  const openedAt = useRef(0)
  useEffect(() => {
    if (openWord) openedAt.current = performance.now()
  }, [openWord])

  // Des mots entiers, ou pas de mot : la place est mesurée (la fenêtre, le morceau en cours, qui est là)
  const nav = useRef<HTMLElement>(null)
  const [fold, setFold] = useState(0)
  const { track } = music
  const names = party?.members.map((one) => one.name).join(', ')
  const written = [padUi, track?.title, names, ...entries.map((entry) => `${entry.id}${entry.label}${entry.badge ?? ''}`)].join('|')
  useLayoutEffect(() => setFold(foldFor(nav.current)), [written])
  useEffect(() => {
    const measure = (): void => setFold(foldFor(nav.current))
    window.addEventListener('resize', measure)
    void document.fonts.ready.then(measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const press = (entry: BandEntry): void => {
    if (entry.id !== openWord) return entry.run()
    if (performance.now() - openedAt.current < DOUBLE_CLICK_MS) return
    if (full.open) void closePage()
    else onCloseWindow()
  }
  return (
    <nav ref={nav} className={`hub-band${awake || openWord ? ' is-awake' : ''}${padUi ? ' is-pad' : ''}`} aria-label={t('Rechercher, musique, amis, son, paramètres')}>
      {entries.map((entry, i) => {
        const chosen = openWord ? full.onWords && entry.id === openWord : focus === i
        const plays = entry.id === 'music' ? track : null
        const talks = entry.id === 'friends' ? party : null
        const folded = FOLD[fold].includes(entry.id)
        const label = plays ? plays.title : talks ? names || t('Ça sonne…') : entry.label
        return (
          <div key={entry.id} className={`band-slot${entry.ring ? ' band-slot-ring' : ''}${entry.leaving ? ' is-leaving' : ''}`}>
            <button
              type="button"
              tabIndex={-1}
              data-id={entry.id}
              aria-label={label}
              title={folded ? label : undefined}
              className={`band-pill${folded ? ' is-folded' : ''}${chosen ? ' is-chosen' : ''}${entry.id === openWord ? ' is-open' : ''}`}
              onClick={() => press(entry)}
            >
              {plays ? (
                <span className="band-cover"><Picture src={plays.image} className="" instead={<Icon name="music" />} /></span>
              ) : talks && talks.members.length > 0 ? (
                <span className="band-faces">
                  {talks.members.slice(0, 3).map((one) => (
                    <Face key={one.id} id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />
                  ))}
                </span>
              ) : (
                <span className="band-icon">
                  {entry.ring && <BandRing {...entry.ring} />}
                  <FloorIcon name={entry.icon} size={22} />
                  {entry.badge && <span className="band-dot" />}
                </span>
              )}
              {/* (le nom et la pastille se plient ensemble : seulement l'icône au repos, à la manette) */}
              <span className="band-label">
                <span className="band-label-inner">
                  <b className="band-name">{label}</b>
                  {!talks && entry.badge && <span className="band-badge">{entry.badge}</span>}
                </span>
              </span>
            </button>
            {plays && !padUi && (
              <button type="button" tabIndex={-1} className="band-play" aria-label={plays.playing ? t('Pause') : t('Lecture')} onClick={() => music.press('playPause')}>
                <Icon name={plays.playing ? 'pause' : 'play'} />
              </button>
            )}
          </div>
        )
      })}
    </nav>
  )
}
