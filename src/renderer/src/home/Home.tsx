// L'ACCUEIL de Gamer Room : un seul écran, qu'on parcourt à la manette sans ouvrir de menu.
//
// En haut (« rangée ») : le logo du jeu choisi et une ligne d'infos sur sa grande image de fond (HomeBackdrop),
// puis « Jeux récents », une rangée de jaquettes plates. Une petite flèche ⌄ en bas montre qu'il y a une suite.
// « Bas » (ou la molette, ou un clic sur ⌄) fait glisser tout l'écran vers le haut : le logo s'efface, la rangée
// monte, et les SECTIONS apparaissent dessous (Nouveautés, Bibliothèque, Musique, Paramètres : sections.ts),
// chacune avec sa rangée de tuiles (TileRow). LB / RB changent de section, « haut » remonte à la rangée.
// La navigation elle-même est dans App.tsx (onAction) : ce composant ne fait qu'afficher.

import CoverRow from './CoverRow'
import TabStrip from './TabStrip'
import TileRow from './TileRow'
import StatusPill from './StatusPill'
import type { HomeProps } from './homeProps'
import './home.css'
import { t } from '@shared/i18n'

// (ce que l'accueil reçoit est décrit dans homeProps.ts : les trois DA d'AppConsole.tsx reçoivent la même chose)
export default function Home(props: HomeProps) {
  const { zone, game, showcase, sections } = props
  const down = zone === 'sections'
  const section = sections[props.sectionIndex] ?? sections[0]

  return (
    <div
      className={`home${down ? ' home-down' : ''}`}
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 20) props.onScrollTo(e.deltaY > 0)
      }}
    >
      <StatusPill
        onSearch={props.onSearch}
        onSound={props.onSound}
        onFullscreen={props.onFullscreen}
        focus={zone === 'top' ? props.topIndex : -1}
      />

      {/* Le jeu choisi : son logo (ou son nom), et la ligne d'infos */}
      <header className="home-showcase" key={game?.id ?? 'none'}>
        {game &&
          (showcase.logo && showcase.gameId === game.id ? (
            <img className="home-logo" src={showcase.logo} alt={game.name} draggable={false} />
          ) : (
            <h1 className="home-name">{game.name}</h1>
          ))}
        {game && <p className="home-meta">{showcase.meta}</p>}
      </header>

      <div className="home-slide">
        <h2 className="home-row-title">{t('Jeux récents')}</h2>
        {props.games.length > 0 ? (
          <CoverRow
            games={props.games}
            focus={zone === 'row' ? props.rowIndex : -1}
            anchor={props.rowIndex}
            playingId={props.playingId}
            installProgress={props.installProgress}
            onPick={props.onPickGame}
          />
        ) : (
          <p className="home-empty">
            {t('Ta bibliothèque est vide : descends dans « Bibliothèque » pour ajouter les jeux de ce PC.')}
          </p>
        )}

        <div className="home-sections">
          <TabStrip
            labels={sections.map((s) => s.label)}
            active={props.sectionIndex}
            padUi={props.padUi}
            onPick={props.onPickSection}
            dim={!down}
          />
          {section && <TileRow section={section} focus={down ? props.tileIndex : -1} onPick={props.onPickTile} />}
        </div>
      </div>

      <button
        type="button"
        tabIndex={-1}
        className="home-chevron"
        onClick={() => props.onScrollTo(true)}
        aria-label={t('Voir les sections')}
      >
        ⌄
      </button>
    </div>
  )
}
