// Écran de lancement, 1re partie : l'animation elle-même (voir docs/fonctionnalites/ecran-de-lancement.md).
//
// Ce fichier est chargé AVANT le reste de l'interface (index.html) : il ne dépend que de la police, des couleurs
// de la palette et de ses propres styles (intro.css). L'animation démarre donc dès que la fenêtre s'affiche, sans
// attendre les centaines de fichiers de l'appli (avant, la fenêtre restait noire pendant ce temps).
// L'écran est posé À CÔTÉ de l'interface React (hors de #root). Quand l'appli est prête, c'est LaunchIntro.tsx
// (2e partie) qui l'ouvre sur le hub, puis le retire.
//
// Le déroulé (en ms depuis le début ; les mêmes moments sont écrits dans les @keyframes de intro.css) :
//   0      un point de lumière apparaît au centre…
//   250    …s'étire en un trait, qui se coupe en deux : deux « Joy-Con » qui s'écartent ;
//   750    le titre monte, lettre par lettre, entre les deux ;
//   1250   les Joy-Con reviennent s'enclencher contre le titre : CLIC, puis DING (onde + halo).
import '../i18n/language' // (la langue et ses textes, avant tout affichage)
import '@fontsource-variable/outfit'
import '../theme/theme' // (pose les couleurs de la palette)
import './intro.css'
import { playIntroClick, playIntroDing } from './introSound'
import { t } from '@shared/i18n'

/** Moments des sons (ms depuis le début de l'animation), calés sur intro.css. */
export const TIMES = { click: 1250, ding: 1310 }
/** Durée de l'animation entière, onde et halo du ding compris (ms) : ensuite, plus rien ne bouge (le hub se prépare dessous, LaunchIntro.tsx), puis la sortie. */
export const INTRO_MS = 2250
/** Petite attente après l'apparition de la fenêtre (elle passe en plein écran à ce moment-là). */
const START_DELAY_MS = 30
/** Au plus, le temps qu'on fait attendre le reste de l'interface (si la fenêtre tarde à s'afficher). */
const HOLD_APP_MAX_MS = 1500

const TITLE = 'GAMER ROOM'

let markStarted = (): void => {}

/** L'écran de lancement en cours (null : pas d'écran, ex. fenêtre du rideau ou du menu en jeu). */
export const intro: {
  element: HTMLElement
  /** Début de l'animation (performance.now), 0 tant qu'elle n'a pas commencé. */
  startedAt: number
  /** Animations réduites (réglage de Windows) : titre directement, sans mouvement ni son. */
  still: boolean
  /** Annule les sons programmés (s'ils n'ont pas encore sonné). */
  cancelSounds: () => void
} | null = window.location.hash === '' ? build() : null

/**
 * L'animation tourne et sa 1re image est à l'écran (tout de suite s'il n'y a pas d'écran de lancement).
 * main.tsx l'attend avant de monter l'interface, dont le démarrage bloque la page ~1 s. Sans cette attente, il
 * passait parfois AVANT l'animation, qui démarrait alors 1,2 s plus tard (écran noir). Une fois partie,
 * l'animation ne craint plus rien : elle tourne sur la carte graphique (voir intro.css).
 */
export const introStarted: Promise<void> = intro
  ? Promise.race([
      new Promise<void>((resolve) => (markStarted = resolve)),
      new Promise<void>((resolve) => setTimeout(resolve, HOLD_APP_MAX_MS))
    ])
  : Promise.resolve()

/** Fabrique l'écran (les mêmes éléments que styles dans intro.css) et le lance dès que la fenêtre est visible. */
function build(): NonNullable<typeof intro> {
  const element = document.createElement('div')
  element.className = 'intro'
  element.setAttribute('role', 'status')
  element.setAttribute('aria-label', t('Gamer Room démarre'))
  const letters = [...TITLE]
    .map((letter, i) => `<span class="intro-letter" style="--i: ${i}">${letter === ' ' ? '&nbsp;' : letter}</span>`)
    .join('')
  element.innerHTML = `
    <div class="intro-glow"></div>
    <div class="intro-stage">
      <div class="intro-dot"></div>
      <div class="intro-line"></div>
      <div class="intro-ring"></div>
      <div class="intro-row">
        <span class="intro-pad intro-pad-left"></span>
        <h1 class="intro-title" data-text="${TITLE}">${letters}</h1>
        <span class="intro-pad intro-pad-right"></span>
      </div>
      <div class="intro-wait"></div>
    </div>`
  document.body.append(element)

  const state = {
    element,
    startedAt: 0,
    still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    cancelSounds: () => {}
  }
  if (state.still) element.classList.add('intro-still')

  // Volume des sons : celui du clic des jaquettes (Paramètres → Son), lu tout de suite
  const volume: Promise<number> = window.api
    .getSettings()
    .then((s) => (s.scrollSound ? s.scrollSoundVolume / 10 : 0))
    .catch(() => 0)

  const start = async (): Promise<void> => {
    // La police du titre doit être chargée avant de mesurer sa largeur (sinon les Joy-Con se posent à côté)
    await Promise.race([document.fonts.load(`800 64px 'Outfit Variable'`), new Promise((r) => setTimeout(r, 400))])
    const title = element.querySelector<HTMLElement>('.intro-title')!
    element.style.setProperty('--half', `${title.offsetWidth / 2}px`)
    element.classList.add('intro-playing')
    state.startedAt = performance.now()
    // (deux images : la 1re pose l'animation, la 2e prouve qu'elle est à l'écran)
    requestAnimationFrame(() => requestAnimationFrame(() => markStarted()))
    if (state.still) return
    // Sons programmés TOUT DE SUITE sur l'horloge de la carte son, à l'instant exact du clic et du ding : un
    // minuteur serait retardé si l'appli est occupée à ce moment-là (elle se charge pendant l'intro)
    const v = await volume
    const late = (performance.now() - state.startedAt) / 1000 // (le temps de lire le volume)
    const click = playIntroClick(v, Math.max(0, TIMES.click / 1000 - late))
    const ding = playIntroDing(v, Math.max(0, TIMES.ding / 1000 - late))
    state.cancelSounds = () => (click(), ding())
  }
  // La fenêtre est créée cachée et montrée une fois prête (main/hub.ts) : on attend qu'elle soit à l'écran
  const startWhenVisible = (): void => {
    if (document.visibilityState !== 'visible') return
    document.removeEventListener('visibilitychange', startWhenVisible)
    setTimeout(() => void start(), START_DELAY_MS)
  }
  document.addEventListener('visibilitychange', startWhenVisible)
  startWhenVisible()
  return state
}
