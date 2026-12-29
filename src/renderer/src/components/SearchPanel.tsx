// Fenêtre « Rechercher » : taper le nom d'un jeu pour le retrouver dans TOUTE la bibliothèque.
// La recherche pardonne les fautes de frappe et les abréviations (voir shared/fuzzySearch.ts).
//
// Ouverture : bouton « Rechercher » en haut, Ctrl+F au clavier, clic du stick gauche (L3) à la manette.
// À la manette, le clavier virtuel s'ouvre tout de suite (voir VirtualKeyboard.tsx) ; « OK » descend
// dans les résultats.
// Résultats : les jeux les plus ressemblants d'abord. A / Entrée / clic = aller au jeu sur l'étagère,
// le bouton ▶ à droite (droite à la manette) = le lancer directement.
// Sans rien taper : les jeux joués récemment.
// DA principale : en plein écran, avec le jeu visé en grand à côté de la liste (fullpage/windows.css), et « Ajouter un jeu »
// dessous : on cherche souvent un jeu qui n'est pas encore là.
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { groupDuplicates, originLabel } from '@shared/duplicates'
import { fuzzySearch } from '@shared/fuzzySearch'
import Modal from './Modal'
import { InstallIcon, PlayIcon } from './PlayButton'
import ControlHints from './ControlHints'
import { openVirtualKeyboard } from '../input/virtualKeyboard'
import { useLook } from '../theme/look'

interface Props {
  /** Tous les jeux (les doublons sont regroupés ici : un seul résultat par jeu). */
  games: Game[]
  /** Ouverte à la manette : le clavier virtuel s'ouvre tout de suite. */
  withKeyboard: boolean
  /** Un jeu est déjà en cours de lancement / de partie : pas de bouton ▶. */
  running: boolean
  onClose: () => void
  /** Aller au jeu sur l'étagère. */
  onPick: (game: Game) => void
  /** Lancer le jeu directement. */
  onPlay: (game: Game) => void
  /** « Il manque un jeu ? Ajouter un jeu » (absent : pas proposé). */
  onAddGame?: () => void
}

/** Nombre de jeux joués récemment proposés quand on n'a encore rien tapé. */
const RECENT_COUNT = 8

const SearchPanel = forwardRef<HTMLDivElement, Props>(function SearchPanel(
  { games, withKeyboard, running, onClose, onPick, onPlay, onAddGame },
  ref
) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Un seul exemplaire par jeu (comme sur l'étagère)
  const candidates = useMemo(() => groupDuplicates(games).visible, [games])
  const recent = useMemo(
    () =>
      candidates
        .filter((g) => g.lastPlayedAt)
        .sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
        .slice(0, RECENT_COUNT),
    [candidates]
  )
  const typed = query.trim() !== ''
  const results = useMemo(
    () => (typed ? fuzzySearch(candidates, (g) => g.name, query) : recent),
    [typed, candidates, query, recent]
  )

  // Ouverte à la manette : clavier virtuel tout de suite
  useEffect(() => {
    if (withKeyboard && inputRef.current) openVirtualKeyboard(inputRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Le jeu visé (sa ligne est choisie, ou sous la souris) : sa jaquette est montrée en grand à côté. */
  const [aimed, setAimed] = useState<string | null>(null)
  const pages = useLook().style === 'classic'
  const large = pages ? (results.find((g) => g.id === aimed) ?? results[0]) : undefined

  let status: string
  if (!typed) status = recent.length > 0 ? t('Joués récemment') : t('Tape le nom d’un jeu, même approximatif.')
  else if (results.length === 0) status = t('Aucun jeu ne ressemble à « {query} ».', { query: query.trim() })
  else status = tn(results.length, '{n} jeu trouvé', '{n} jeux trouvés')

  return (
    <Modal title={t('Rechercher un jeu')} onClose={onClose} ref={ref} className="search-modal">
      <input
        ref={inputRef}
        className="search-input"
        type="search"
        placeholder={t('Nom du jeu…')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // Entrée au vrai clavier : le premier résultat
        onKeyDown={(e) => {
          // (isComposing : en japonais ou en chinois, Entrée choisit d'abord les caractères)
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && results[0]) onPick(results[0])
        }}
        data-vk-next
        data-vk-label={t('Rechercher un jeu')}
        autoComplete="off"
        spellCheck={false}
      />
      <p className="hint search-status">{status}</p>
      <div className="search-body">
        <ul className="search-results">
          {results.map((game) => (
            <li
              key={game.id}
              onFocusCapture={() => setAimed(game.id)}
              onPointerMove={(e) => (e.movementX || e.movementY) && setAimed(game.id)}
            >
              <button type="button" className="search-result" onClick={() => onPick(game)}>
                {game.coverFile ? (
                  <img className="search-thumb" src={`cover://img/${encodeURIComponent(game.coverFile)}`} alt="" loading="lazy" />
                ) : (
                  <span className="search-thumb search-thumb-empty" />
                )}
                <span className="search-name">{game.name}</span>
                <span className="hint">
                  {originLabel(game)}
                  {game.installed === false && ` · ${t('non installé')}`}
                </span>
              </button>
              <button
                type="button"
                className="btn search-play"
                onClick={() => onPlay(game)}
                disabled={running}
                title={game.installed === false ? t('Installer') : t('Jouer')}
                aria-label={`${game.installed === false ? t('Installer') : t('Jouer à')} ${game.name}`}
              >
                {game.installed === false ? <InstallIcon /> : <PlayIcon />}
              </button>
            </li>
          ))}
        </ul>
        {large?.coverFile && <img key={large.id} className="search-large" src={`cover://img/${encodeURIComponent(large.coverFile)}`} alt="" />}
      </div>
      {onAddGame && (
        <button type="button" className="search-add" onClick={onAddGame}>
          <span>{typed && results.length === 0 ? t('Il n’est pas dans Gamer Room ?') : t('Il manque un jeu ?')}</span> <b>{t('Ajouter un jeu')}</b>
        </button>
      )}
      <ControlHints
        placement="inline"
        className="search-help"
        hints={[
          { pad: 'face-down', keys: [t('Entrée')], label: t('Aller au jeu') },
          { pad: 'dpad-right', keys: ['→'], label: t('Puis valider : jouer') },
          { pad: 'face-right', keys: [t('Échap')], label: t('Fermer') }
        ]}
      />
    </Modal>
  )
})

export default SearchPanel
