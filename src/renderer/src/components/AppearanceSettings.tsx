// Rubrique « Apparence » des Paramètres (SettingsPanel.tsx), une ligne par réglage, chacune avec sa page :
//  - Style du hub (DA d'origine, nouvelle DA, Cinéma ou Pop) ;
//  - DA principale : le carrousel (3D ou à plat, sa place) et ce qu'il y a derrière lui (CarouselSettings.tsx) ;
//  - DA principale : l'animation de lancement d'un jeu (LaunchAnimationSettings.tsx) ;
//  - DA principale : ses « versions au choix » (forme des fenêtres, allure du menu en jeu : theme/da-classic.css) ;
//  - le FOND de la DA choisie (chaque DA a ses propres fonds ; pour la DA d'origine, son fond animé : lampe à lave,
//    ondes… et son mouvement) ;
//  - les couleurs : celle des boutons, et celle du fond animé (ColorChoice.tsx) ;
//  - interrupteur : ambiance sonore (DA Cinéma).
// Tout s'applique tout de suite, pour le voir en vrai, et s'enregistre tout seul. Seul le style du hub attend la
// fermeture des Paramètres : le hub se recharge alors pour passer à l'autre DA (SettingsPanel.tsx).
import type { Settings } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { backgroundColorName, buttonColorName } from '@shared/palettes'
import { BACKGROUND_STYLES } from '../lava/backgroundStyles'
import { BackdropPage, CarouselPage, backdropLabel, carouselSummary } from './CarouselSettings'
import ColorChoice from './ColorChoice'
import { LaunchAnimationPage, launchAnimationLabel } from './LaunchAnimationSettings'
import { ChoiceList, type Choice, type SettingsContext, type SettingsItem } from './settingsItems'

const MOTIONS: { id: Settings['backgroundMotion']; label: string; hint: string }[] = [
  { id: 'normal', get label() { return t('Animé') }, get hint() { return t('Ça bouge en continu.') } },
  { id: 'slow', get label() { return t('Ralenti') }, get hint() { return t('Plus lent et plus léger pour la carte graphique.') } },
  { id: 'still', get label() { return t('Fixe') }, get hint() { return t('Une image immobile : le plus économe.') } }
]

const STYLES: Choice<Settings['homeStyle']>[] = [
  { id: 'classic', get label() { return t('Gamer Room (original)') }, get hint() { return t("L'étagère en 3D, son fond animé et les étages en dessous.") } },
  { id: 'console', get label() { return t('Nouvelle DA (test)') }, get hint() { return t('Un accueil de console : jaquettes plates, sections, fiche en carte.') } },
  {
    id: 'cinema',
    get label() { return t('Cinéma (test)') },
    get hint() { return t('Le jeu choisi en plein écran comme une affiche, un bandeau de vignettes, des sons feutrés.') }
  },
  {
    id: 'pop',
    get label() { return t('Pop (test)') },
    get hint() { return t('Un fond uni, de grandes tuiles carrées, une barre de boutons ronds, des petits sons clairs.') }
  }
]

/**
 * DA principale : les réglages qui ont deux versions. La première est celle du départ.
 *  - la forme des fenêtres : theme/da-classic.css (classes « dav-win-… » posées par theme/look.ts) ;
 *  - le menu en jeu (appui long sur le bouton Xbox / PS) : gamemenu/. Ce qu'on met dedans se choisit dans le menu
 *    lui-même (« Personnaliser »).
 */
const VERSIONS: {
  key: 'classicWindowForm' | 'gameMenu'
  title: string
  choices: { id: string; label: string; hint: string }[]
}[] = [
  {
    key: 'classicWindowForm',
    get title() { return t('Forme des fenêtres') },
    choices: [
      { id: 'side', get label() { return t('Volet sur le côté') }, get hint() { return t('La fenêtre arrive par la droite et prend toute la hauteur.') } },
      { id: 'full', get label() { return t('Plein écran') }, get hint() { return t('La fenêtre prend tout l’écran, comme les réglages d’une console.') } }
    ]
  },
  {
    key: 'gameMenu',
    get title() { return t('Menu en jeu') },
    choices: [
      { id: 'volet', get label() { return t('Le volet') }, get hint() { return t('Un panneau à gauche, avec de vrais boutons : musique, son, amis, succès…') } },
      { id: 'trait', get label() { return t('Un seul trait') }, get hint() { return t('Plus minimaliste : des mots et un trait lumineux, rien d’autre.') } }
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
 * en CSS (theme/da-windows.css, classes « look-preview-<DA>-<fond> ») avec les couleurs choisies.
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
  classic: { key: 'classicBackground', get title() { return t('Fond animé') }, choices: BACKGROUND_STYLES },
  console: {
    key: 'consoleBackground',
    get title() { return t('Fond de la « Nouvelle DA »') },
    choices: [
      { id: 'gradient', get label() { return t('Dégradé') }, get hint() { return t('Sombre, éclairé dans les coins par la couleur des boutons.') } },
      { id: 'dark', get label() { return t('Sombre') }, get hint() { return t('Presque noir, sans couleur : seule la grande image du jeu ressort.') } }
    ]
  },
  cinema: {
    key: 'cinemaBackground',
    get title() { return t('Fond de « Cinéma »') },
    choices: [
      { id: 'poster', get label() { return t('Affiche') }, get hint() { return t('La grande image du jeu choisi, nette, sur tout l’écran.') } },
      { id: 'blurred', get label() { return t('Affiche floue') }, get hint() { return t('La jaquette du jeu, floutée : des couleurs, sans détails. Plus calme.') } },
      { id: 'dark', get label() { return t('Salle obscure') }, get hint() { return t('Pas d’image : le noir, un faisceau de lumière et les poussières.') } }
    ]
  },
  pop: {
    key: 'popBackground',
    get title() { return t('Fond de « Pop »') },
    choices: [
      { id: 'dark', get label() { return t('Sombre') }, get hint() { return t('Un fond uni et sombre, à peine teinté.') } },
      { id: 'light', get label() { return t('Blanc') }, get hint() { return t('Un fond blanc, avec les textes en foncé.') } },
      { id: 'color', get label() { return t('Couleur') }, get hint() { return t('Un fond uni, de la couleur des boutons.') } },
      { id: 'gradient', get label() { return t('Dégradé') }, get hint() { return t('La couleur des boutons, en dégradé.') } }
    ]
  }
}

/** Les lignes de la rubrique Apparence. */
export function appearanceItems(ctx: SettingsContext): SettingsItem[] {
  const { settings, update } = ctx
  const { homeStyle } = settings
  const motion = settings.backgroundMotion
  const backgrounds = BACKGROUNDS[homeStyle]
  const background = backgrounds ? settings[backgrounds.key] : ''
  const classic = homeStyle === 'classic'
  const motionLabel = MOTIONS.find((m) => m.id === motion)?.label ?? ''
  const items: SettingsItem[] = []

  items.push({
    kind: 'page',
    id: 'style',
    label: t('Style du hub'),
    value: STYLES.find((s) => s.id === homeStyle)?.label,
    render: () => (
      <>
        <ChoiceList label={t('Style du hub')} choices={STYLES} value={homeStyle} onChange={(id) => update({ homeStyle: id })} />
        <p className="hint">{t('Le hub change de style quand tu fermes les paramètres.')}</p>
      </>
    )
  })

  // DA principale : le carrousel (3D ou à plat, sa place) et le fond derrière lui (CarouselSettings.tsx)
  if (classic) {
    items.push(
      { kind: 'page', id: 'carousel', label: t('Carrousel'), value: carouselSummary(settings), render: () => <CarouselPage {...ctx} /> },
      {
        kind: 'page',
        id: 'backdrop',
        label: t('Derrière le carrousel'),
        value: backdropLabel(settings),
        render: () => <BackdropPage {...ctx} />
      },
      {
        kind: 'page',
        id: 'launchAnimation',
        label: t('Animation de lancement'),
        value: launchAnimationLabel(settings),
        render: () => <LaunchAnimationPage {...ctx} />
      }
    )
    // Ses versions au choix (forme des fenêtres, menu en jeu) : une page chacune
    for (const version of VERSIONS) {
      const value = settings[version.key]
      items.push({
        kind: 'page',
        id: version.key,
        label: version.title,
        value: version.choices.find((c) => c.id === value)?.label,
        render: () => (
          <ChoiceList
            label={version.title}
            choices={version.choices}
            value={value}
            onChange={(id) => update({ [version.key]: id } as Partial<Settings>)}
          />
        )
      })
    }
  }

  // Le fond de la DA choisie (chaque DA a les siens) ; pour la DA d'origine, avec son mouvement
  if (backgrounds) {
    const choice = backgrounds.choices.find((c) => c.id === background)
    items.push({
      kind: 'page',
      id: 'background',
      label: backgrounds.title,
      value: classic ? `${choice?.label ?? ''} · ${motionLabel.toLocaleLowerCase(locale())}` : choice?.label,
      render: () => (
        <>
          <div className="palette-list" role="radiogroup" aria-label={backgrounds.title}>
            {backgrounds.choices.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={background === c.id}
                className={`palette-card${background === c.id ? ' palette-card-active' : ''}`}
                onClick={() => update({ [backgrounds.key]: c.id } as Partial<Settings>)}
              >
                <span className={`look-preview look-preview-${homeStyle}-${c.id}`} aria-hidden="true">
                  <span />
                </span>
                {c.label}
              </button>
            ))}
          </div>
          <p className="hint">
            {choice?.hint}
            {classic && ` ${t('Ses couleurs se choisissent dans « Couleurs ».')}`}
            {classic &&
              settings.hubBackdrop !== 'motion' &&
              ` ${t('Avec une image du jeu derrière le carrousel, ce fond se voit surtout au lancement d’un jeu.')}`}
          </p>
          {classic && <MotionChoice title={t('Mouvement')} {...ctx} />}
        </>
      )
    })
  }

  // DA Cinéma : les poussières de lumière bougent (ou pas)
  if (homeStyle === 'cinema') {
    items.push({
      kind: 'page',
      id: 'motion',
      label: t('Poussières de lumière'),
      value: motionLabel,
      render: () => <MotionChoice title={t('Poussières de lumière')} {...ctx} />
    })
  }

  // Les couleurs : les boutons d'un côté, le fond animé de l'autre
  const buttons = buttonColorName(settings.buttonColor)
  items.push({
    kind: 'page',
    id: 'colors',
    label: t('Couleurs'),
    value: classic ? `${buttons} · ${backgroundColorName(settings.backgroundColor)}` : buttons,
    render: () => <ColorChoice settings={settings} onChange={update} />
  })

  if (homeStyle === 'cinema') {
    items.push({
      kind: 'switch',
      id: 'ambience',
      label: t('Ambiance sonore'),
      hint: t('Une nappe très douce sur l’accueil (son volume suit celui du « clic », rubrique Général → Son).'),
      on: settings.homeAmbience,
      onChange: (homeAmbience) => update({ homeAmbience })
    })
  }
  return items
}

/** Le mouvement du fond : animé, ralenti ou fixe. */
function MotionChoice({ title, settings, update }: SettingsContext & { title: string }) {
  const motion = settings.backgroundMotion
  return (
    <>
      <h3 className="form-section">{title}</h3>
      <div className="tabs" role="radiogroup" aria-label={title}>
        {MOTIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={motion === m.id}
            className={`tab${motion === m.id ? ' tab-active' : ''}`}
            onClick={() => update({ backgroundMotion: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="hint">
        {MOTIONS.find((m) => m.id === motion)?.hint}
        {settings.homeStyle === 'classic' && ` ${t('Le fond s’arrête tout seul pendant les parties.')}`}
      </p>
    </>
  )
}
