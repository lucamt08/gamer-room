// La page « Tous les jeux » : toute une bibliothèque en grille de jaquettes plates, sur tout l'écran.
// On y arrive par les tuiles de la section « Bibliothèque » de l'accueil (ou LT à la manette).
//  - en haut, une bande de verre avec les bibliothèques en onglets (LB / RB, Maj+Tab / Tab, ou un clic) ;
//  - dessous : « Mes jeux (N jeux) », la recherche, et trois boutons qui changent de choix à chaque appui :
//    installés en premier, tri (A – Z, joués récemment…), filtre (installés, jamais lancés…), voir libraryView.ts ;
//  - puis la grille. A ouvre la fiche du jeu, Menu ☰ le lance, B revient à l'accueil.
// Navigation (App.tsx) : « haut » depuis la première rangée monte sur la recherche et les boutons.

import { useEffect, useRef, type RefObject } from 'react'
import type { Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import { t, tn } from '@shared/i18n'
import CoverCard from './CoverCard'
import TabStrip from './TabStrip'
import TileIcon from './TileIcon'
import { FILTER_LABELS, SORT_LABELS, type LibraryChoices } from './libraryView'

/** Les éléments de la barre au-dessus de la grille, dans l'ordre (gauche → droite). */
export const TOOLBAR = ['search', 'installedFirst', 'sort', 'filter'] as const
export type ToolbarItem = (typeof TOOLBAR)[number]

interface Props {
  libraryLabels: string[]
  libraryIndex: number
  onLibrary: (index: number) => void
  games: Game[]
  choices: LibraryChoices
  onQuery: (query: string) => void
  /** Bouton de la barre appuyé (clic, ou A à la manette). */
  onToolbar: (item: ToolbarItem) => void
  /** Où est le cadre : un jeu de la grille, ou un élément de la barre. */
  focus: { zone: 'grid'; index: number } | { zone: 'toolbar'; index: number }
  onPickGame: (index: number) => void
  playingId: string | null
  downloads: Downloads
  padUi: boolean
  /** La grille (App.tsx y compte les colonnes pour haut / bas). */
  gridRef: RefObject<HTMLDivElement | null>
  /** Le champ de recherche (App.tsx y ouvre le clavier virtuel). */
  searchRef: RefObject<HTMLInputElement | null>
}

export default function LibraryPage(props: Props) {
  const { games, choices, focus, gridRef, searchRef } = props
  const scroller = useRef<HTMLDivElement>(null)

  // La jaquette choisie reste visible : la page défile doucement jusqu'à elle
  useEffect(() => {
    if (focus.zone !== 'grid') {
      scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const card = gridRef.current?.children[focus.index] as HTMLElement | undefined
    card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [focus.zone, focus.index, gridRef])

  const toolbarFocus = (item: ToolbarItem): boolean => focus.zone === 'toolbar' && TOOLBAR[focus.index] === item
  const choiceButton = (item: Exclude<ToolbarItem, 'search'>, label: string) => (
    <button
      type="button"
      tabIndex={-1}
      className={`library-choice glass${toolbarFocus(item) ? ' pad-focus' : ''}`}
      onClick={() => props.onToolbar(item)}
    >
      {label}
      <span className="library-choice-arrow" aria-hidden="true">
        ⌄
      </span>
    </button>
  )

  return (
    <div className="library-page">
      <div className="library-page-band glass">
        <TabStrip labels={props.libraryLabels} active={props.libraryIndex} padUi={props.padUi} onPick={props.onLibrary} />
      </div>
      <div className="library-page-scroll" ref={scroller}>
        <div className="library-page-head">
          <h2 className="library-page-title">{t('Mes jeux')}</h2>
          <span className="library-page-count">
            ({tn(games.length, '{n} jeu', '{n} jeux')})
          </span>
          <label className={`library-search glass${toolbarFocus('search') ? ' pad-focus' : ''}`}>
            <TileIcon name="search" size={18} />
            <input
              ref={searchRef}
              type="search"
              placeholder={t('Rechercher des jeux…')}
              value={choices.query}
              onChange={(e) => props.onQuery(e.target.value)}
              spellCheck={false}
            />
          </label>
          {choiceButton('installedFirst', choices.installedFirst ? t('Installés en premier') : t('Tout mélangé'))}
          {choiceButton('sort', SORT_LABELS[choices.sort])}
          {choiceButton('filter', FILTER_LABELS[choices.filter])}
        </div>
        {games.length === 0 ? (
          <p className="library-page-empty">
            {choices.query ? t('Aucun jeu ne contient « {query} ».', { query: choices.query }) : t('Aucun jeu ici pour le moment.')}
          </p>
        ) : (
          <div className="library-grid" ref={gridRef}>
            {games.map((game, index) => (
              <CoverCard
                key={game.id}
                game={game}
                focused={focus.zone === 'grid' && focus.index === index}
                playing={game.id === props.playingId}
                download={props.downloads[game.id]}
                onClick={() => props.onPickGame(index)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
