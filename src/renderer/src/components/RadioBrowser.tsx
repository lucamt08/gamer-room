// Radios en ligne (page « Toutes les radios » ; DA de test : fenêtre « Musique et vocal ») : gratuites, sans compte,
// sans rien installer.
// En haut, des choix rapides (les plus écoutées du pays, des genres, les favoris) et une recherche par nom ;
// dessous, la liste. Un clic (ou A) joue la radio ; ★ l'ajoute aux favoris (gardés dans l'interface,
// localStorage). La radio continue quand on ferme la fenêtre (elle est jouée par main/radio.ts).
import { useEffect, useState } from 'react'
import type { RadioState, RadioStation } from '@shared/types'
import { later, t } from '@shared/i18n'
import Picture from '../floors/Picture'
import { rich } from '../i18n/rich'

/** Les choix rapides : 'top' = les plus écoutées du pays du joueur (main/radio.ts), 'tag' = un genre de l'annuaire. */
const CHOICES: { label: string; kind: 'top' | 'tag' | 'favorites'; text: string }[] = [
  { get label() { return t('Populaires dans ton pays') }, kind: 'top', text: 'top' },
  { get label() { return t('Favoris') }, kind: 'favorites', text: '' },
  { get label() { return t('Pop') }, kind: 'tag', text: 'pop' },
  { get label() { return t('Rock') }, kind: 'tag', text: 'rock' },
  { get label() { return t('Rap') }, kind: 'tag', text: 'hip-hop' },
  { get label() { return t('Électro') }, kind: 'tag', text: 'electronic' },
  { label: 'Lo-fi', kind: 'tag', text: 'lofi' },
  { label: 'Jazz', kind: 'tag', text: 'jazz' },
  { get label() { return t('Classique') }, kind: 'tag', text: 'classical' },
  { get label() { return t('Jeux vidéo') }, kind: 'tag', text: 'video game music' }
]

const FAVORITES_KEY = 'radioFavorites'

export function readFavorites(): RadioStation[] {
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
            {rich(radio.error ? later('Cette radio ne répond pas : {radio}') : radio.playing ? later('En écoute : {radio}') : later('Connexion à {radio}'), {
              radio: <strong>{current.name}</strong>
            })}
          </span>
          <button className="btn" onClick={() => void window.api.stopRadio()}>
            {t('■ Arrêter')}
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
          placeholder={t('Chercher une radio par son nom (Entrée)')}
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
        {stations === null && <p className="hint">{t('Recherche des radios…')}</p>}
        {stations?.length === 0 && (
          <p className="hint">
            {CHOICES[choice]?.kind === 'favorites' ? t('Pas encore de favori : ★ à côté d’une radio.') : t('Aucune radio trouvée.')}
          </p>
        )}
        {stations?.map((station) => {
          const playing = current?.id === station.id
          const favorite = favorites.some((f) => f.id === station.id)
          return (
            <div key={station.id} className={`radio-row${playing ? ' radio-row-on' : ''}`}>
              <button className="btn radio-station" onClick={() => void window.api.playRadio(station)}>
                <span className="radio-logo" aria-hidden="true">
                  <Picture src={station.logo} className="" lazy instead="📻" />
                </span>
                <span className="radio-name">{station.name}</span>
                <span className="radio-tags">{[...station.tags, station.country].filter(Boolean).join(' · ')}</span>
              </button>
              <button
                className={`btn btn-ghost radio-fav${favorite ? ' radio-fav-on' : ''}`}
                onClick={() => toggleFavorite(station)}
                aria-label={favorite ? t('Retirer des favoris') : t('Ajouter aux favoris')}
                title={favorite ? t('Retirer des favoris') : t('Ajouter aux favoris')}
              >
                {favorite ? '★' : '☆'}
              </button>
            </div>
          )
        })}
      </div>
      <p className="hint">{t('Radios de l’annuaire libre Radio Browser. La radio continue quand on ferme la fenêtre.')}</p>
    </div>
  )
}
