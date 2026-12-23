// L'accueil de la DA « Cinéma » : le jeu choisi prend TOUT l'écran, comme une affiche de film.
//
//  - en haut à gauche : « Jeux » / « Bibliothèque », puis le bandeau de petites vignettes (CinemaStrip.tsx) ;
//  - en haut à droite : rechercher, son, paramètres, plein écran, et l'heure ;
//  - en bas à gauche : le logo du jeu (ou son nom), une ligne d'infos, le bouton Jouer et « ⋯ » (la fiche) ;
//  - en bas à droite : une petite carte (temps de jeu, dernière partie), qui arrive en dernier.
// Changer de jeu se fait en plusieurs temps, comme un fondu de cinéma : le bandeau glisse d'un coup sec, les infos
// disparaissent, la grande image change en fondu, puis les infos reviennent (les délais sont dans cinema.css).
// « Bas » : les infos s'effacent, l'image s'assombrit et les sections (les mêmes que la « Nouvelle DA ») montent.
// À la manette, le cadre va partout, de haut en bas : les boutons du haut (« haut » depuis le bandeau), le bandeau,
// Jouer et « ⋯ » (« bas »), puis les sections. L'ordre des boutons du haut est celui de TOP_BUTTONS (AppConsole.tsx).
// La navigation est dans AppConsole.tsx : ce composant ne fait qu'afficher.

import { useEffect, useState } from 'react'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { locale, t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'
import PadGlyph from '../components/PadGlyph'
import type { HomeProps } from '../home/homeProps'
import { hoursText, lastPlayedText } from '../home/GameCard'
import TabStrip from '../home/TabStrip'
import TileRow from '../home/TileRow'
import TileIcon, { type TileIconName } from '../home/TileIcon'
import CinemaStrip from './CinemaStrip'
import '../home/home.css'
import './cinema.css'

/** L'heure, ex. « 22:37 ». */
const timeNow = (): string => new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export default function HomeCinema(props: HomeProps) {
  const { zone, game, showcase, sections } = props
  const down = zone === 'sections'
  const section = sections[props.sectionIndex] ?? sections[0]

  const [time, setTime] = useState(timeNow)
  const lang = useLanguage() // (l'heure s'écrit autrement selon la langue)
  useEffect(() => {
    setTime(timeNow())
    const timer = window.setInterval(() => setTime(timeNow()), 5000)
    return () => clearInterval(timer)
  }, [lang])

  // Bouton du haut choisi à la manette : 0 = Jeux, 1 = Bibliothèque, puis les ronds de droite (2 à 5)
  const topFocus = zone === 'top' ? props.topIndex : -1
  const focusClass = (on: boolean): string => (on ? ' cinema-focus pad-focus' : '')
  // Bouton choisi sous le jeu : 0 = Jouer, 1 = « ⋯ »
  const actionFocus = zone === 'actions' ? props.actionIndex : -1

  /** Un bouton rond du coin en haut à droite (son nom apparaît dessous au survol, ou quand il est choisi). */
  const topButton = (index: number, icon: TileIconName, label: string, run: () => void) => (
    <button
      type="button"
      tabIndex={-1}
      className={`cinema-top-btn${focusClass(topFocus === index)}`}
      data-label={label}
      aria-label={label}
      onClick={run}
    >
      <TileIcon name={icon} size={22} />
    </button>
  )

  return (
    <div
      className={`home cinema${down ? ' cinema-down' : ''}`}
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 20) props.onScrollTo(e.deltaY > 0)
      }}
    >
      {/* Voile sombre posé sur la grande image quand on descend dans les sections */}
      <div className="cinema-dim" />

      <nav className="cinema-tabs">
        <button
          type="button"
          tabIndex={-1}
          className={`cinema-tab cinema-tab-active${focusClass(topFocus === 0)}`}
          onClick={() => props.onScrollTo(false)}
        >
          {t('Jeux')}
        </button>
        <button type="button" tabIndex={-1} className={`cinema-tab${focusClass(topFocus === 1)}`} onClick={props.onOpenLibrary}>
          {t('Bibliothèque')}
        </button>
      </nav>

      <div className="cinema-top">
        {topButton(2, 'search', t('Rechercher'), props.onSearch)}
        {topButton(3, 'speaker', t('Sortie du son'), props.onSound)}
        {topButton(4, 'gear', t('Paramètres'), props.onSettings)}
        {topButton(5, 'fullscreen', t('Plein écran'), props.onFullscreen)}
        <span className="cinema-time">{time}</span>
      </div>

      {props.games.length > 0 ? (
        <CinemaStrip
          games={props.games}
          focus={zone === 'row' ? props.rowIndex : -1}
          anchor={props.rowIndex}
          playingId={props.playingId}
          installProgress={props.installProgress}
          onPick={props.onPickGame}
        />
      ) : (
        <p className="cinema-empty">{t('Ta bibliothèque est vide : descends dans « Bibliothèque » pour ajouter les jeux de ce PC.')}</p>
      )}

      {/* Le jeu choisi (la clé fait disparaître l'ancien d'un coup, puis le nouveau revient en fondu) */}
      {game && (
        <section className="cinema-info" key={game.id}>
          {showcase.logo && showcase.gameId === game.id ? (
            <img className="cinema-logo" src={showcase.logo} alt={game.name} draggable={false} />
          ) : (
            <h1 className="cinema-name">{game.name}</h1>
          )}
          <p className="cinema-meta">{showcase.meta}</p>
          <div className="cinema-actions">
            <button
              type="button"
              tabIndex={-1}
              className={`cinema-play${focusClass(actionFocus === 0)}`}
              onClick={props.onPlay}
            >
              {/* (le bouton Menu ☰ lance le jeu de partout ; cadre posé dessus : c'est A, la légende du coin le dit) */}
              {props.padUi && actionFocus !== 0 && <PadGlyph name="menu" size={18} />}
              {props.playLabel}
            </button>
            <button
              type="button"
              tabIndex={-1}
              className={`cinema-more${focusClass(actionFocus === 1)}`}
              onClick={props.onDetails}
              title={t('Fiche du jeu')}
              aria-label={t('Fiche du jeu')}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </section>
      )}

      {game && (
        <aside className="cinema-card" key={`card-${game.id}`}>
          <div className="cinema-card-stat">
            <span className="cinema-card-label">{t('Temps de jeu')}</span>
            <span className="cinema-card-value">{hoursText(totalPlaytimeSeconds(game))}</span>
          </div>
          <div className="cinema-card-stat">
            <span className="cinema-card-label">{t('Dernière partie')}</span>
            <span className="cinema-card-value">{lastPlayedText(game.lastPlayedAt)}</span>
          </div>
        </aside>
      )}

      <div className="cinema-sections">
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
  )
}
