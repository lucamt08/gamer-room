// Onglet « Apparence » des Paramètres : style du hub (DA d'origine, nouvelle DA, Cinéma ou Pop), le FOND de la DA
// choisie (chaque DA a ses propres fonds ; pour la DA d'origine, son fond animé : lampe à lave, ondes…), la palette de
// couleurs, et le mouvement du fond (fond animé de la DA d'origine, avec sa case « Grain » ; poussières de lumière
// de la DA Cinéma).
// DA d'origine : aussi ses « versions au choix » (forme des fenêtres, allure du menu en jeu : theme/da-classic.css).
// La palette et le fond s'appliquent tout de suite pour les voir en vrai ; ils ne sont gardés qu'avec
// « Enregistrer » (sinon SettingsPanel remet les anciens en se fermant).
import type { Settings } from '@shared/types'
import { PALETTES } from '@shared/palettes'
import { applyPalette } from '../theme/theme'
import { BACKGROUND_STYLES } from '../lava/backgroundStyles'

interface Props {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

const MOTIONS: { id: Settings['backgroundMotion']; label: string; hint: string }[] = [
  { id: 'normal', label: 'Animé', hint: 'Ça bouge en continu.' },
  { id: 'slow', label: 'Ralenti', hint: 'Plus lent et plus léger pour la carte graphique.' },
  { id: 'still', label: 'Fixe', hint: 'Une image immobile : le plus économe.' }
]

const STYLES: { id: Settings['homeStyle']; label: string; hint: string }[] = [
  { id: 'classic', label: 'Gamer Room (original)', hint: "L'étagère en 3D, son fond animé et les étages en dessous." },
  { id: 'console', label: 'Nouvelle DA (test)', hint: 'Un accueil de console : jaquettes plates, sections, fiche en carte.' },
  {
    id: 'cinema',
    label: 'Cinéma (test)',
    hint: 'Le jeu choisi en plein écran comme une affiche, un bandeau de vignettes, des sons feutrés.'
  },
  {
    id: 'pop',
    label: 'Pop (test)',
    hint: 'Un fond uni, de grandes tuiles carrées, une barre de boutons ronds, des petits sons clairs.'
  }
]

/**
 * DA principale : les réglages qui ont deux versions (choisies dans la maquette de la DA, le « + »). La première
 * est celle du départ. Leur allure : theme/da-classic.css (classes « dav-… » posées par theme/look.ts).
 */
const VERSIONS: {
  key: 'classicWindowForm' | 'classicOverlayLayout'
  title: string
  choices: { id: string; label: string; hint: string }[]
}[] = [
  {
    key: 'classicWindowForm',
    title: 'Forme des fenêtres',
    choices: [
      { id: 'side', label: 'Volet sur le côté', hint: 'La fenêtre arrive par la droite et prend toute la hauteur.' },
      { id: 'full', label: 'Plein écran', hint: 'La fenêtre prend tout l’écran, comme les réglages d’une console.' }
    ]
  },
  {
    key: 'classicOverlayLayout',
    title: 'Menu en jeu',
    choices: [
      { id: 'words', label: 'Grosses lettres', hint: 'Pas de panneau : de grands mots sur un dégradé sombre.' },
      { id: 'rail', label: 'Rail d’icônes', hint: 'Une colonne d’icônes rondes à gauche ; celle choisie déplie son nom.' }
    ]
  }
]

/** Un fond au choix : son identifiant (settings.json), son nom et une phrase qui le décrit. */
interface BackgroundChoice {
  id: string
  label: string
  hint: string
}

/**
 * Les fonds de chaque DA de test : le réglage où le choix est rangé, et les choix. Leur petit aperçu est dessiné
 * en CSS (theme/da-windows.css, classes « look-preview-<DA>-<fond> ») avec les couleurs de la palette.
 * Pour ajouter un fond : une ligne ici, sa valeur dans shared/types.ts, son aperçu et son style (classe « bg-<id> »
 * posée sur <html> par theme/look.ts).
 */
const BACKGROUNDS: Partial<
  Record<
    Settings['homeStyle'],
    {
      key: 'classicBackground' | 'consoleBackground' | 'cinemaBackground' | 'popBackground'
      title: string
      choices: BackgroundChoice[]
    }
  >
> = {
  // DA principale : ses fonds bougent (lava/backgroundStyles.ts, où on en ajoute), aperçus dans theme/da-windows.css
  classic: { key: 'classicBackground', title: 'Fond animé', choices: BACKGROUND_STYLES },
  console: {
    key: 'consoleBackground',
    title: 'Fond de la « Nouvelle DA »',
    choices: [
      { id: 'gradient', label: 'Dégradé', hint: 'Sombre, éclairé dans les coins par les deux couleurs de la palette.' },
      { id: 'dark', label: 'Sombre', hint: 'Presque noir, sans couleur : seule la grande image du jeu ressort.' }
    ]
  },
  cinema: {
    key: 'cinemaBackground',
    title: 'Fond de « Cinéma »',
    choices: [
      { id: 'poster', label: 'Affiche', hint: 'La grande image du jeu choisi, nette, sur tout l’écran.' },
      { id: 'blurred', label: 'Affiche floue', hint: 'La jaquette du jeu, floutée : des couleurs, sans détails. Plus calme.' },
      { id: 'dark', label: 'Salle obscure', hint: 'Pas d’image : le noir, un faisceau de lumière et les poussières.' }
    ]
  },
  pop: {
    key: 'popBackground',
    title: 'Fond de « Pop »',
    choices: [
      { id: 'dark', label: 'Sombre', hint: 'Un fond uni et sombre, teinté par la palette.' },
      { id: 'light', label: 'Blanc', hint: 'Un fond blanc, avec les textes en foncé.' },
      { id: 'color', label: 'Couleur', hint: 'Un fond uni de la couleur de la palette.' },
      { id: 'gradient', label: 'Dégradé', hint: 'Un dégradé entre les deux couleurs de la palette.' }
    ]
  }
}

export default function AppearanceSettings({ settings, onChange }: Props) {
  const { palette, homeStyle } = settings
  const motion = settings.backgroundMotion
  const backgrounds = BACKGROUNDS[homeStyle]
  const background = backgrounds ? settings[backgrounds.key] : ''
  // Ce qui bouge en fond : la lampe à lave (DA d'origine) ou les poussières de lumière (DA Cinéma). Les autres DA
  // ont un fond immobile : pas de réglage à montrer.
  const motionTitle = homeStyle === 'classic' ? 'Mouvement du fond' : homeStyle === 'cinema' ? 'Poussières de lumière' : null

  return (
    <>
      <h3 className="form-section">Style du hub</h3>
      <div className="tabs tabs-wrap" role="radiogroup" aria-label="Style du hub">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={homeStyle === s.id}
            className={`tab${homeStyle === s.id ? ' tab-active' : ''}`}
            onClick={() => onChange({ homeStyle: s.id })}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="hint">{STYLES.find((s) => s.id === homeStyle)?.hint} Le hub se recharge quand tu enregistres.</p>

      {/* Le fond de la DA choisie (chaque DA a les siens) */}
      {backgrounds && (
        <>
          <h3 className="form-section">{backgrounds.title}</h3>
          <div className="palette-list" role="radiogroup" aria-label={backgrounds.title}>
            {backgrounds.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={background === choice.id}
                className={`palette-card${background === choice.id ? ' palette-card-active' : ''}`}
                onClick={() => onChange({ [backgrounds.key]: choice.id } as Partial<Settings>)}
              >
                <span className={`look-preview look-preview-${homeStyle}-${choice.id}`} aria-hidden="true">
                  <span />
                </span>
                {choice.label}
              </button>
            ))}
          </div>
          <p className="hint">{backgrounds.choices.find((c) => c.id === background)?.hint}</p>
        </>
      )}

      {homeStyle === 'cinema' && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={settings.homeAmbience}
            onChange={(e) => onChange({ homeAmbience: e.target.checked })}
          />
          Ambiance sonore : une nappe très douce sur l'accueil (son volume suit celui du « clic », onglet Général)
        </label>
      )}

      <h3 className="form-section">Palette</h3>
      <div className="palette-list" role="radiogroup" aria-label="Palette">
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={palette === p.id}
            className={`palette-card${palette === p.id ? ' palette-card-active' : ''}`}
            onClick={() => {
              applyPalette(p.id)
              onChange({ palette: p.id })
            }}
          >
            <span className="palette-swatches" style={{ background: p.background }}>
              {p.lava.map((color) => (
                <span key={color} style={{ background: color }} />
              ))}
            </span>
            {p.name}
          </button>
        ))}
      </div>

      {/* DA principale : ses versions au choix */}
      {homeStyle === 'classic' && (
        <>
          <h3 className="form-section">Versions au choix</h3>
          {VERSIONS.map((version) => {
            const value = settings[version.key]
            return (
              <div key={version.key} className="version-row">
                <span className="version-title">{version.title}</span>
                <div className="tabs" role="radiogroup" aria-label={version.title}>
                  {version.choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      role="radio"
                      aria-checked={value === choice.id}
                      className={`tab${value === choice.id ? ' tab-active' : ''}`}
                      onClick={() => onChange({ [version.key]: choice.id } as Partial<Settings>)}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
                <span className="hint">{version.choices.find((c) => c.id === value)?.hint}</span>
              </div>
            )
          })}
        </>
      )}

      {motionTitle && (
        <>
          <h3 className="form-section">{motionTitle}</h3>
          <div className="tabs" role="radiogroup" aria-label={motionTitle}>
            {MOTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={motion === m.id}
                className={`tab${motion === m.id ? ' tab-active' : ''}`}
                onClick={() => onChange({ backgroundMotion: m.id })}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="hint">
            {MOTIONS.find((m) => m.id === motion)?.hint}
            {homeStyle === 'classic' && ' Le fond s’arrête tout seul pendant les parties.'}
          </p>
        </>
      )}

      {homeStyle === 'classic' && (
        <label className="checkbox">
          <input type="checkbox" checked={settings.filmGrain} onChange={(e) => onChange({ filmGrain: e.target.checked })} />
          Grain : un grain très léger et des coins d'écran un peu assombris, par-dessus le fond et les jeux
        </label>
      )}
    </>
  )
}
