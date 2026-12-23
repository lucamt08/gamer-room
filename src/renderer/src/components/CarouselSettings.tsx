// Paramètres → Apparence, DA principale : le carrousel et ce qu'il y a derrière lui (réglages : shared/carousel.ts).
// Deux pages de la rubrique Apparence (AppearanceSettings.tsx) :
//  - « Carrousel » : en 3D ou à plat, PUIS sa place (comme dans la maquette qui a servi à choisir,
//    maquettes/carrousel-fond) ;
//  - « Derrière le carrousel » : une image du jeu choisi, ou le fond animé (ses couleurs : ColorChoice.tsx).
// Les petits aperçus sont dessinés en CSS (carouselSettings.css), avec les couleurs de la palette.
// Chaque choix s'applique et s'enregistre tout de suite (App.tsx, applySettings).
import type { Settings } from '@shared/types'
import type { CarouselPlace, CarouselStyle, HubBackdrop } from '@shared/carousel'
import { GAME_BACKGROUND } from '@shared/palettes'
import type { Choice, SettingsContext } from './settingsItems'
import './carouselSettings.css'

const STYLES: Choice<CarouselStyle>[] = [
  { id: '3d', label: 'En 3D', hint: 'Les jaquettes tournées, en profondeur, comme une étagère.' },
  { id: 'flat', label: 'À plat', hint: 'Les jaquettes posées à plat, en ligne.' }
]

const PLACES: Choice<CarouselPlace>[] = [
  { id: 'bottom-left', label: 'En bas à gauche', hint: 'Le jeu choisi en premier, les suivants à sa droite. Ses infos au-dessus.' },
  { id: 'top-left', label: 'En haut à gauche', hint: 'Sous la barre du haut, le jeu choisi en premier. Ses infos en bas à gauche.' },
  { id: 'bottom-center', label: 'En bas, au milieu', hint: 'Le jeu choisi au milieu, les autres des deux côtés. Ses infos en haut à gauche.' },
  { id: 'top-center', label: 'En haut, au milieu', hint: 'Sous la barre du haut, le jeu choisi au milieu. Ses infos en bas à gauche.' },
  { id: 'center', label: 'Au milieu, en grand', hint: 'La place du début : le carrousel en grand, ses infos dessous.' }
]

const BACKDROPS: Choice<HubBackdrop>[] = [
  {
    id: 'animated',
    label: 'Image animée',
    hint: 'Une vraie image animée du jeu, faite par la communauté SteamGridDB. La grande image d’abord, puis l’animation dès qu’elle est chargée. Sans image animée pour ce jeu (ou si ce n’est qu’un extrait de vidéo), la grande image reste.'
  },
  {
    id: 'trailer',
    label: 'Bande-annonce',
    hint: 'La grande image du jeu, puis après 3 s sa bande-annonce Steam, sans le son.'
  },
  { id: 'image', label: 'Image du jeu', hint: 'La grande image du jeu, fixe.' },
  {
    id: 'blurred',
    label: 'Jaquette floutée',
    hint: 'La jaquette du jeu, agrandie et floue : des couleurs, sans détails. Marche pour tous les jeux.'
  },
  {
    id: 'motion',
    label: 'Fond animé',
    hint: 'Pas d’image : le fond animé (lampe à lave, ondes… réglé dans « Fond animé »), de la couleur choisie dans « Couleurs ».'
  }
]

/** Valeur de la ligne « Carrousel » : « En 3D · En bas à gauche ». */
export function carouselSummary(settings: Settings): string {
  const style = STYLES.find((s) => s.id === settings.carouselStyle)?.label ?? ''
  const place = PLACES.find((p) => p.id === settings.carouselPlace)?.label.toLowerCase() ?? ''
  return `${style} · ${place}`
}

/** Valeur de la ligne « Derrière le carrousel ». */
export function backdropLabel(settings: Settings): string {
  return BACKDROPS.find((b) => b.id === settings.hubBackdrop)?.label ?? ''
}

/** Page « Carrousel » : 3D ou à plat, puis sa place. */
export function CarouselPage({ settings, update }: SettingsContext) {
  const { carouselStyle, carouselPlace } = settings
  return (
    <>
      <h3 className="form-section">En 3D ou à plat</h3>
      <div className="tabs" role="radiogroup" aria-label="Carrousel en 3D ou à plat">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={carouselStyle === s.id}
            className={`tab${carouselStyle === s.id ? ' tab-active' : ''}`}
            onClick={() => update({ carouselStyle: s.id })}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="hint">{STYLES.find((s) => s.id === carouselStyle)?.hint}</p>

      <h3 className="form-section">Place</h3>
      <div className="palette-list" role="radiogroup" aria-label="Place du carrousel">
        {PLACES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={carouselPlace === p.id}
            className={`palette-card${carouselPlace === p.id ? ' palette-card-active' : ''}`}
            onClick={() => update({ carouselPlace: p.id })}
          >
            {/* Aperçu : un petit écran, le carrousel à sa place (3 jaquettes, celle du jeu choisi plus grande) */}
            <span className={`carousel-preview carousel-preview-${p.id} carousel-preview-${carouselStyle}`} aria-hidden="true">
              <span className="carousel-preview-row">
                <span />
                <span />
                <span />
              </span>
            </span>
            {p.label}
          </button>
        ))}
      </div>
      <p className="hint">{PLACES.find((p) => p.id === carouselPlace)?.hint}</p>
    </>
  )
}

/** Page « Derrière le carrousel » : une image du jeu choisi, ou le fond animé. */
export function BackdropPage({ settings, update }: SettingsContext) {
  const { hubBackdrop } = settings
  return (
    <>
      <div className="palette-list" role="radiogroup" aria-label="Derrière le carrousel">
        {BACKDROPS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={hubBackdrop === b.id}
            className={`palette-card${hubBackdrop === b.id ? ' palette-card-active' : ''}`}
            onClick={() => update({ hubBackdrop: b.id })}
          >
            <span className={`backdrop-preview backdrop-preview-${b.id}`} aria-hidden="true">
              <span />
            </span>
            {b.label}
          </button>
        ))}
      </div>
      <p className="hint">
        {BACKDROPS.find((b) => b.id === hubBackdrop)?.hint}{' '}
        {hubBackdrop === 'motion'
          ? settings.backgroundColor === GAME_BACKGROUND
            ? 'Quand tu fais défiler les jeux, il reste tel quel : seules ses couleurs glissent vers celles du nouveau jeu.'
            : 'Quand tu fais défiler les jeux, il reste tel quel.'
          : 'Quand tu fais défiler les jeux, l’image se met en retrait (elle s’assombrit), et le nouveau jeu n’arrive qu’une fois arrêté : pas de clignotement.'}
      </p>
    </>
  )
}
