// La recherche de musique du Lecteur (MediaPanel.tsx) : le champ « Rechercher un titre, un artiste… » en haut de la
// fenêtre, et ses résultats, qui prennent la place des onglets tant qu'il y a du texte (B ou la croix l'efface).
// On cherche dans tout le catalogue d'Apple Music (main/appleMusicWeb.ts) : titres, albums, playlists. Un clic (ou A)
// lance le résultat ; un titre est suivi des titres trouvés après lui, pour que la musique continue.
// À la manette : A sur le champ ouvre le clavier virtuel (comme tous les champs, input/virtualKeyboard.ts), et « OK »
// descend dans les résultats (data-vk-next). Au clavier : Entrée y descend aussi.
// Apple Music pas démarré : il démarre tout seul, en arrière-plan, dès qu'on tape (MediaPanel.tsx). Pas connecté : un
// bouton pour s'y connecter (sa page, une seule fois).
import { forwardRef, type ReactElement } from 'react'
import type { AppleWebStatus, MusicSearchItem, MusicSearchResult } from '@shared/types'
import { t } from '@shared/i18n'
import { Equalizer, MusicMini, type Controls, type Track } from './MusicNow'
import { ClearIcon, PlayIcon, SearchIcon } from './musicIcons'
import { MIN_SEARCH_LENGTH, type MusicSearchState } from './useMusicSearch'
import { formatTime } from './useSpotify'

interface FieldProps {
  value: string
  onChange: (text: string) => void
  onClear: () => void
  /** Entrée : descendre dans les résultats */
  onSubmit: () => void
}

/** Le champ de recherche, toujours en haut du Lecteur */
export const MusicSearchField = forwardRef<HTMLInputElement, FieldProps>(function MusicSearchField(
  { value, onChange, onClear, onSubmit },
  ref
) {
  return (
    <div className={`music-search-field${value ? ' has-text' : ''}`}>
      <SearchIcon />
      <input
        ref={ref}
        type="search"
        placeholder={t('Rechercher un titre, un artiste…')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            onSubmit()
          }
        }}
        data-vk-next
        data-vk-label={t('Rechercher une musique')}
        aria-label={t('Rechercher une musique')}
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <button type="button" className="btn btn-ghost music-search-clear" onClick={onClear} aria-label={t('Effacer la recherche')} title={t('Effacer la recherche')}>
          <ClearIcon />
        </button>
      )}
    </div>
  )
})

/** Les groupes de résultats, dans l'ordre, et combien on en montre */
const GROUPS: { key: keyof MusicSearchResult; label: string; shown: number }[] = [
  { key: 'songs', get label() { return t('Titres') }, shown: 6 },
  { key: 'albums', get label() { return t('Albums') }, shown: 4 },
  { key: 'playlists', get label() { return t('Playlists') }, shown: 4 }
]

/** La petite ligne sous le nom : « Artiste · 3:18 », « Album · Artiste », « Playlist · Apple Music » */
function detail(item: MusicSearchItem): string {
  if (item.kind === 'song') return item.durationMs ? `${item.subtitle} · ${formatTime(item.durationMs)}` : item.subtitle
  if (item.kind === 'album') return t('Album · {subtitle}', { subtitle: item.subtitle })
  return t('Playlist · {subtitle}', { subtitle: item.subtitle })
}

/** Ce résultat est-il ce qui joue en ce moment ? */
function isPlaying(item: MusicSearchItem, track: Track | null): boolean {
  if (!track?.controlled || !track.playing) return false
  // (un titre : par son numéro, car deux résultats ont souvent le même nom et le même artiste ; sinon par son nom)
  if (item.kind === 'song') return track.itemId ? track.itemId === item.id : track.title === item.title && track.artist === item.subtitle
  return track.contextUri === item.id
}

interface ResultsProps {
  query: string
  search: MusicSearchState
  /** Apple Music : null (pas encore su), fermé, ouvert sans compte, connecté */
  appleState: AppleWebStatus['state'] | null
  /** Apple Music est en train de démarrer (en arrière-plan) */
  appleStarting: boolean
  track: Track | null
  controls: Controls
  /** Lance un résultat (`songs` : tous les titres trouvés, pour la suite) */
  onPlay: (item: MusicSearchItem, songs: MusicSearchItem[]) => void
  /** Démarre Apple Music (en arrière-plan), ou montre sa page pour se connecter */
  onStartApple: () => void
}

export function MusicSearchResults({
  query,
  search,
  appleState,
  appleStarting,
  track,
  controls,
  onPlay,
  onStartApple
}: ResultsProps): ReactElement {
  const text = query.trim()
  const result = search.result
  const total = result ? result.songs.length + result.albums.length + result.playlists.length : 0

  // La ligne du haut (toujours là, même hauteur : la liste ne saute pas quand elle change)
  const waiting = appleStarting && appleState !== 'connected'
  let status: string
  if (waiting) status = t('Apple Music démarre en arrière-plan…')
  else if (appleState !== 'connected') status = t('Recherche avec Apple Music')
  else if (text.length < MIN_SEARCH_LENGTH) status = t('Continue d’écrire…')
  else if (search.loading) status = t('Recherche de « {text} »…', { text })
  else if (search.error) status = search.error
  else if (result && total === 0) status = t('Rien trouvé pour « {resultFor} »', { resultFor: search.resultFor })
  else status = t('Résultats pour « {texte} »', { texte: search.resultFor || text })

  return (
    <div className="music-search">
      <p className={`hint music-search-status${search.loading || waiting ? ' is-loading' : ''}`} aria-live="polite">
        {(search.loading || waiting) && <span className="music-search-spin" aria-hidden="true" />}
        {status}
      </p>

      {waiting ? (
        <div className="music-rows music-search-results" />
      ) : appleState !== 'connected' ? (
        <div className="music-empty music-search-empty">
          <b>{appleState === 'signed-out' ? t('Connecte-toi à Apple Music') : t('Démarre Apple Music pour chercher')}</b>
          <p className="hint">
            {appleState === 'signed-out'
              ? t('Une seule fois : ensuite, tu cherches et tu lances ta musique ici.')
              : t('Il tourne en arrière-plan : tu cherches et tu lances ta musique ici, sans quitter le hub.')}
          </p>
          <button className="btn btn-primary" onClick={onStartApple}>
            {appleState === 'signed-out' ? t('Me connecter') : t('Démarrer Apple Music')}
          </button>
        </div>
      ) : (
        <div className="music-rows music-search-results">
          {result &&
            text.length >= MIN_SEARCH_LENGTH &&
            GROUPS.map((group) => {
              const items = result[group.key].slice(0, group.shown)
              if (items.length === 0) return null
              return (
                <section key={group.key} className="music-search-group">
                  <h3 className="music-search-cap">{group.label}</h3>
                  {items.map((item) => (
                    <button
                      key={`${item.kind}-${item.id}`}
                      className={`btn music-row music-result music-result-${item.kind}`}
                      onClick={() => onPlay(item, result.songs)}
                      title={t('Jouer « {title} »', { title: item.title })}
                    >
                      <span className="music-row-cover">
                        {item.image ? (
                          <img className="music-art-img" src={item.image} alt="" loading="lazy" draggable={false} />
                        ) : (
                          <span className="music-art-empty" aria-hidden="true">
                            ♪
                          </span>
                        )}
                      </span>
                      <span className="music-row-text">
                        <b>{item.title}</b>
                        <small>{detail(item)}</small>
                      </span>
                      {isPlaying(item, track) && <Equalizer className="music-row-eq" />}
                      <span className="music-row-play" aria-hidden="true">
                        <PlayIcon size={16} />
                      </span>
                    </button>
                  ))}
                </section>
              )
            })}
        </div>
      )}

      <MusicMini track={track} controls={controls} />
    </div>
  )
}
