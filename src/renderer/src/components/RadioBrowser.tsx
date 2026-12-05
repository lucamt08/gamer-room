// Radios en ligne (fenêtre « Musique et vocal » → Radios) : gratuites, sans compte, sans rien installer.
// En haut, des choix rapides (les plus écoutées en France, des genres, les favoris) et une recherche par nom ;
// dessous, la liste. Un clic (ou A) joue la radio ; ★ l'ajoute aux favoris (gardés dans l'interface,
// localStorage). La radio continue quand on ferme la fenêtre (elle est jouée par main/radio.ts).
import { useEffect, useState } from 'react'
import type { RadioState, RadioStation } from '@shared/types'

/** Les choix rapides : 'top' = les plus écoutées d'un pays (code pays), 'tag' = un genre de l'annuaire. */
const CHOICES: { label: string; kind: 'top' | 'tag' | 'favorites'; text: string }[] = [
  { label: 'Populaires en France', kind: 'top', text: 'FR' },
  { label: 'Favoris', kind: 'favorites', text: '' },
  { label: 'Pop', kind: 'tag', text: 'pop' },
  { label: 'Rock', kind: 'tag', text: 'rock' },
  { label: 'Rap', kind: 'tag', text: 'hip-hop' },
  { label: 'Électro', kind: 'tag', text: 'electronic' },
  { label: 'Lo-fi', kind: 'tag', text: 'lofi' },
  { label: 'Jazz', kind: 'tag', text: 'jazz' },
  { label: 'Classique', kind: 'tag', text: 'classical' },
  { label: 'Jeux vidéo', kind: 'tag', text: 'video game music' }
]

const FAVORITES_KEY = 'radioFavorites'

function readFavorites(): RadioStation[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? (parsed as RadioStation[]) : []
  } catch {
    return []
  }
}

export default function RadioBrowser() {
  const [choice, setChoice] = useState(0)
  const [query, setQuery] = useState('')
  /** null = recherche en cours */
  const [stations, setStations] = useState<RadioStation[] | null>(null)
  const [favorites, setFavorites] = useState<RadioStation[]>(readFavorites)
  const [radio, setRadio] = useState<RadioState>({ station: null, playing: false })

  useEffect(() => {
    void window.api.radioState().then(setRadio)
    return window.api.onRadioState(setRadio)
  }, [])

  /** Charge la liste d'un choix rapide (ou d'une recherche par nom si `name` est donné). */
  const load = (index: number, name?: string): void => {
    setChoice(index)
    const picked = CHOICES[index]
    if (!name && picked?.kind === 'favorites') {
      setStations(readFavorites())
      return
    }
    setStations(null)
    const request = name ? window.api.searchRadios('name', name) : window.api.searchRadios(picked.kind as 'top' | 'tag', picked.text)
    request.then(setStations).catch(() => setStations([]))
  }

  useEffect(() => load(0), [])

  const toggleFavorite = (station: RadioStation): void => {
    const next = favorites.some((f) => f.id === station.id)
      ? favorites.filter((f) => f.id !== station.id)
      : [...favorites, station]
    setFavorites(next)
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
    if (CHOICES[choice]?.kind === 'favorites') setStations(next)
  }

  const current = radio.station

  return (
    <div className="radio-browser">
      {current && (
        <div className={`radio-current${radio.error ? ' radio-current-error' : ''}`}>
          <span className="radio-current-text">
            {radio.error ? 'Cette radio ne répond pas : ' : radio.playing ? 'En écoute : ' : 'Connexion à '}
            <strong>{current.name}</strong>
          </span>
          <button className="btn" onClick={() => void window.api.stopRadio()}>
            ■ Arrêter
          </button>
        </div>
      )}

      <form
        className="radio-search"
        onSubmit={(e) => {
          e.preventDefault()
          if (query.trim()) load(-1, query.trim())
        }}
      >
        <input
          type="search"
          value={query}
          placeholder="Chercher une radio par son nom (Entrée)"
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>

      <div className="radio-choices">
        {CHOICES.map((item, index) => (
          <button key={item.label} className={`btn radio-chip${index === choice ? ' btn-active' : ''}`} onClick={() => load(index)}>
            {item.kind === 'favorites' ? '★ ' : ''}
            {item.label}
          </button>
        ))}
      </div>

      <div className="radio-list">
        {stations === null && <p className="hint">Recherche des radios…</p>}
        {stations?.length === 0 && (
          <p className="hint">
            {CHOICES[choice]?.kind === 'favorites' ? 'Pas encore de favori : ★ à côté d’une radio.' : 'Aucune radio trouvée.'}
          </p>
        )}
        {stations?.map((station) => {
          const playing = current?.id === station.id
          const favorite = favorites.some((f) => f.id === station.id)
          return (
            <div key={station.id} className={`radio-row${playing ? ' radio-row-on' : ''}`}>
              <button className="btn radio-station" onClick={() => void window.api.playRadio(station)}>
                <span className="radio-logo" aria-hidden="true">
                  {station.logo ? <img src={station.logo} alt="" loading="lazy" /> : '📻'}
                </span>
                <span className="radio-name">{station.name}</span>
                <span className="radio-tags">{[...station.tags, station.country].filter(Boolean).join(' · ')}</span>
              </button>
              <button
                className={`btn btn-ghost radio-fav${favorite ? ' radio-fav-on' : ''}`}
                onClick={() => toggleFavorite(station)}
                aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                title={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                {favorite ? '★' : '☆'}
              </button>
            </div>
          )
        })}
      </div>
      <p className="hint">Radios de l’annuaire libre Radio Browser. La radio continue quand on ferme la fenêtre.</p>
    </div>
  )
}
