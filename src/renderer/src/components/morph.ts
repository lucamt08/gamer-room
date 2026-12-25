// Fenêtres qui « naissent » du bouton cliqué, comme les menus et les applis d'Apple :
// la bulle du bouton grandit (avec un petit rebond de ressort) jusqu'à devenir la fenêtre, puis son contenu
// apparaît. À la fermeture, la fenêtre se rétracte dans son bouton.
//
// Comment : on se souvient du dernier bouton activé (clic, Entrée, ou bouton choisi à la manette « .pad-focus »).
// À l'ouverture, morphIn() anime la fenêtre depuis la place et la taille de ce bouton. À la fermeture, React a
// déjà retiré la fenêtre : morphOut() en fait une copie « fantôme » (inerte) qui joue l'animation, puis disparaît.
// Sans bouton connu (raccourci clavier), la fenêtre apparaît simplement en grandissant au centre.
//
// DA principale (« html.da-classic ») : les fenêtres GLISSENT au lieu de naître de leur bouton (choix d'Isaac,
// docs/decisions/0036-…). Le volet arrive par la droite, le côté où il est collé ; le reste monte du bas.

/** Durée max entre l'appui sur un bouton et l'ouverture de sa fenêtre pour les relier (ms). */
const TRIGGER_MAX_AGE = 700
/** Rayon des coins d'une fenêtre (comme --radius-window dans styles.css). */
const WINDOW_RADIUS = 30

let lastTrigger: { el: HTMLElement; time: number } | null = null
/** Bouton d'origine de chaque fenêtre ouverte (pour y revenir à la fermeture). */
const origins = new WeakMap<Element, HTMLElement>()
/**
 * Les fenêtres ouvertes (le hub recule derrière tant qu'il y en a une).
 * Une LISTE de fenêtres et pas un simple compteur : en mode développement, React ouvre chaque fenêtre deux fois
 * pour la tester (StrictMode : ouverture, fausse fermeture, réouverture). Un compteur comptait alors une fenêtre
 * de trop, et le hub restait assombri après la fermeture. Dans une liste, une fenêtre ajoutée deux fois n'y est
 * qu'une fois.
 */
const openWindows = new Set<HTMLElement>()

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Durée de la glissade d'ouverture et de fermeture (DA principale). */
const SLIDE_IN_MS = 500
const SLIDE_OUT_MS = 300
/** Fondu d'apparition des fenêtres qui glissent sur place : court, pour que le verre soit flouté presque tout de suite. */
const FADE_IN_MS = 160

/**
 * Glissade de la DA principale : d'où la fenêtre arrive, et si elle apparaît en fondu.
 * Un verre (backdrop-filter) en fondu laisse voir le hub NET à travers lui : l'opacité mélange l'image floutée et
 * l'image nette. Avec un fondu de 0,5 s, la fenêtre paraissait « très transparente, puis floutée ». D'où :
 *  - le volet collé au bord droit sort de DERRIÈRE le bord de l'écran, sans fondu : flouté dès son 1er pixel ;
 *  - les autres fenêtres apparaissent sur place : un fondu, mais court (FADE_IN_MS), la glissade continue ensuite.
 */
interface Slide {
  /** La place d'où elle arrive (et où elle repart), en transform CSS. */
  from: string
  fade: boolean
}

/**
 * DA principale : de combien la fenêtre glisse (la place d'où elle arrive), ou null si elle doit naître de son
 * bouton (les autres DA). Une même fenêtre s'ouvre de plusieurs endroits (Paramètres : bandeau, étages, raccourci),
 * et la bulle partait parfois d'un bouton inattendu : une glissade est toujours la même.
 */
function slideFrom(el: HTMLElement): Slide | null {
  const root = document.documentElement
  if (!root.classList.contains('da-classic')) return null
  // (le petit lecteur de Musique et vocal, en haut à droite, glisse aussi depuis la droite)
  if (el.classList.contains('media-widget')) return { from: 'translateX(80px)', fade: true }
  const sidePanel =
    root.classList.contains('dav-win-side') && el.classList.contains('modal') && !el.classList.contains('search-modal')
  // (volet : 100 % de sa largeur = juste derrière le bord droit de l'écran, auquel il est collé)
  return sidePanel ? { from: 'translateX(100%)', fade: false } : { from: 'translateY(70px)', fade: true }
}

/** À appeler une fois au démarrage : retient les boutons activés à la souris et au clavier. */
export function watchMorphTriggers(): void {
  const remember = (target: EventTarget | null): void => {
    const button = (target as Element | null)?.closest?.('button, [role="button"]') as HTMLElement | null
    if (button) lastTrigger = { el: button, time: performance.now() }
  }
  document.addEventListener('pointerdown', (e) => remember(e.target), true)
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') remember(document.activeElement)
    },
    true
  )
}

/** Le bouton qui vient d'ouvrir une fenêtre : le dernier cliqué, sinon celui choisi à la manette. */
function takeTrigger(): HTMLElement | null {
  const recent = lastTrigger && performance.now() - lastTrigger.time < TRIGGER_MAX_AGE ? lastTrigger.el : null
  lastTrigger = null
  const el = recent ?? document.querySelector<HTMLElement>('.pad-focus')
  return el && el.isConnected && el.offsetWidth > 0 ? el : null
}

/**
 * Ressort (comme iOS) : renvoie l'avancement (0 → 1, avec un léger dépassement) à chaque 1/60 s.
 * `bounce` : 0 = aucun rebond, 1 = rebond marqué.
 */
function springCurve(bounce: number): number[] {
  const stiffness = 210
  const damping = 34 - bounce * 26
  let x = 0
  let v = 0
  const dt = 1 / 240
  const points: number[] = []
  for (let t = 0, i = 0; t < 2; t += dt, i++) {
    v += (-stiffness * (x - 1) - damping * v) * dt
    x += v * dt
    if (i % 4 === 0) points.push(x)
    if (t > 0.25 && Math.abs(x - 1) < 0.002 && Math.abs(v) < 0.02) break
  }
  points.push(1)
  return points
}

const mix = (a: number, b: number, p: number): number => a + (b - a) * p

/**
 * Images clés de la bulle : du rectangle `from` (le bouton) au rectangle `to` (la fenêtre), suivant le ressort.
 * La fenêtre est mise à l'échelle (rapide pour la carte graphique) ; ses coins sont recalculés à chaque image
 * pour rester bien ronds malgré l'étirement.
 */
function bubbleFrames(from: DOMRect, to: DOMRect, curve: number[]): Keyframe[] {
  const startRadius = Math.min(from.height, from.width) / 2
  return curve.map((p) => {
    const w = Math.max(1, mix(from.width, to.width, p))
    const h = Math.max(1, mix(from.height, to.height, p))
    const dx = mix(from.left + from.width / 2, to.left + to.width / 2, p) - (to.left + to.width / 2)
    const dy = mix(from.top + from.height / 2, to.top + to.height / 2, p) - (to.top + to.height / 2)
    const sx = w / to.width
    const sy = h / to.height
    const radius = Math.max(0, mix(startRadius, WINDOW_RADIUS, Math.min(1, p)))
    return {
      transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
      borderRadius: `${radius / sx}px / ${radius / sy}px`
    }
  })
}

function setHubReceded(): void {
  document.documentElement.classList.toggle('window-open', openWindows.size > 0)
}

/**
 * Le bouton qui vient d'être activé, pour montrer qu'on attend (il « respire ») pendant que la fenêtre d'un autre
 * programme se prépare (LauncherPanel.tsx). Ce panneau-là n'est pas animé ici : il apparaît sur place (styles.css).
 */
export function claimTrigger(): HTMLElement | null {
  return takeTrigger()
}

/** Durée d'une respiration (ms) : celle de `panel-trigger-wait` (styles.css) et d'`action-line-wait` (action-row.css) */
const BREATH_MS = 1_100
/** Les boutons qui respirent : depuis quand, et de quoi annuler leur arrêt */
const breathing = new Map<HTMLElement, { since: number; stop?: number }>()

/**
 * Ce bouton « respire » pendant qu'on attend. Renvoie de quoi l'arrêter : il finit d'abord sa respiration, sinon il se
 * rallume d'un coup, pile quand la fenêtre apparaît.
 */
export function breathe(button: HTMLElement): () => void {
  const breath = breathing.get(button) ?? { since: performance.now() }
  window.clearTimeout(breath.stop) // (il allait s'arrêter : il continue)
  breathing.set(button, breath)
  button.classList.add('panel-trigger-waiting')
  return () => {
    const left = BREATH_MS - ((performance.now() - breath.since) % BREATH_MS)
    breath.stop = window.setTimeout(() => {
      button.classList.remove('panel-trigger-waiting')
      breathing.delete(button)
    }, left)
  }
}

/** Ouverture d'une fenêtre (`el` = la boîte de la fenêtre, déjà à sa place finale), depuis le bouton qui vient d'être activé. */
export function morphIn(el: HTMLElement, plain = false): void {
  openWindows.add(el)
  setHubReceded()
  // Déjà en train de s'ouvrir : React (mode développement) refait l'ouverture une 2e fois pour tester, on ignore
  if (el.getAnimations().length > 0) return
  const trigger = takeTrigger()
  // `plain` : la fenêtre gère elle-même son apparition (ex. la fiche d'un jeu, avec sa cascade : GameDetails.tsx)
  if (plain) return
  if (reducedMotion()) return
  // DA principale : la fenêtre glisse jusqu'à sa place, en apparaissant (le bouton reste où il est)
  const slide = slideFrom(el)
  if (slide) {
    el.animate([{ transform: slide.from }, { transform: 'none' }], {
      duration: SLIDE_IN_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    })
    if (slide.fade) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN_MS, easing: 'ease-out' })
    return
  }
  const content = Array.from(el.children) as HTMLElement[]
  if (!trigger) {
    // Pas de bouton d'origine : la fenêtre grandit doucement au centre
    el.animate(
      [
        { opacity: 0, transform: 'scale(0.92)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'none', filter: 'none' }
      ],
      { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    )
    return
  }
  origins.set(el, trigger)
  const curve = springCurve(0.35)
  const duration = curve.length * (1000 / 60)
  el.animate(bubbleFrames(trigger.getBoundingClientRect(), el.getBoundingClientRect(), curve), { duration, easing: 'linear' })
  // Le contenu apparaît quand la bulle a presque fini de grandir (sinon on le verrait déformé)
  for (const child of content) {
    child.animate(
      [
        { opacity: 0, filter: 'blur(10px)' },
        { opacity: 1, filter: 'none' }
      ],
      { duration: 380, delay: duration * 0.28, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
    )
  }
  // Le bouton « devient » la fenêtre : il s'efface pendant qu'elle est ouverte
  trigger.style.opacity = '0'
}

/**
 * Fermeture : appelée au moment où React retire la fenêtre (`root` = ce qui est retiré, ex. le fond sombre
 * avec la fenêtre dedans ; `el` = la boîte de la fenêtre). Une copie inerte joue l'animation de retour.
 */
export function morphOut(root: HTMLElement, el: HTMLElement, flight?: (ghost: HTMLElement) => Promise<void>): void {
  openWindows.delete(el)
  setHubReceded()
  if (!root.isConnected) return
  // Mesures et copie tout de suite (juste après, la fenêtre n'est plus dans la page)
  const rootRect = root.getBoundingClientRect()
  const elRect = el.getBoundingClientRect()
  const ghost = root.cloneNode(true) as HTMLElement
  queueMicrotask(() => {
    // Toujours dans la page : fausse fermeture de React (mode développement), la fenêtre reste ouverte
    if (el.isConnected) {
      openWindows.add(el)
      setHubReceded()
      return
    }
    playClose(ghost, rootRect, elRect, root, el, flight)
  })
}

function playClose(
  ghost: HTMLElement,
  rootRect: DOMRect,
  elRect: DOMRect,
  root: HTMLElement,
  el: HTMLElement,
  flight?: (ghost: HTMLElement) => Promise<void>
): void {
  const trigger = origins.get(el)
  origins.delete(el)
  const restoreTrigger = (): void => {
    if (trigger) trigger.style.opacity = ''
  }
  if (reducedMotion()) {
    restoreTrigger()
    return
  }
  ghost.classList.add('morph-ghost')
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${rootRect.left}px`,
    top: `${rootRect.top}px`,
    width: `${rootRect.width}px`,
    height: `${rootRect.height}px`,
    margin: '0',
    pointerEvents: 'none'
  })
  document.body.appendChild(ghost)
  // Le fond de la copie (l'assombrissement) s'efface ; son flou seulement s'il en a un. Animer le flou
  // (backdrop-filter) d'un PARENT empêche le verre de la fenêtre de flouter : Chromium ne lui laisse plus voir le
  // hub derrière, et le volet repartait transparent.
  const clearBackdrop: Keyframe =
    getComputedStyle(ghost).backdropFilter !== 'none'
      ? { background: 'rgba(0, 0, 0, 0)', backdropFilter: 'none' }
      : { background: 'rgba(0, 0, 0, 0)' }
  // Fermeture « sur mesure » de la fenêtre (ex. la jaquette qui retourne sur l'étagère) : elle anime la copie
  if (flight) {
    ghost.animate([{}, clearBackdrop], { duration: 380, easing: 'ease-out', fill: 'forwards' })
    const done = (): void => ghost.remove()
    flight(ghost).then(done, done)
    return
  }
  // La copie de la fenêtre dans la copie du fond (même chemin d'enfants que l'original)
  const ghostEl = root === el ? ghost : findSame(root, el, ghost)

  const finish = (): void => {
    ghost.remove()
    restoreTrigger()
  }
  if (ghost !== ghostEl) {
    const fade = { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' } as const
    ghost.animate([{}, clearBackdrop], fade)
  }
  // Le contenu s'estompe PENDANT que la bulle rétrécit (il rapetisse avec elle, de plus en plus flou) :
  // avant, il disparaissait en 0,14 s et on voyait une bulle vide se refermer
  const fadeContent = (duration: number): void => {
    for (const child of Array.from(ghostEl.children)) {
      child.animate(
        [
          { opacity: 1, filter: 'blur(0px)' },
          { opacity: 0.85, filter: 'blur(3px)', offset: 0.35 },
          { opacity: 0, filter: 'blur(12px)' }
        ],
        { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      )
    }
  }

  // DA principale : la fenêtre repart par où elle est arrivée (en s'effaçant, sauf le volet : derrière le bord)
  const slide = slideFrom(el)
  if (slide) {
    restoreTrigger()
    const frames = slide.fade
      ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: slide.from }]
      : [{ transform: 'none' }, { transform: slide.from }]
    ghostEl
      .animate(frames, {
        duration: SLIDE_OUT_MS,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'forwards'
      })
      .finished.then(finish, finish)
    return
  }
  const target = trigger && trigger.isConnected && trigger.offsetWidth > 0 ? trigger.getBoundingClientRect() : null
  if (!target) {
    fadeContent(200)
    ghostEl
      .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)', filter: 'blur(6px)' }], {
        duration: 260,
        easing: 'ease-in',
        fill: 'forwards'
      })
      .finished.then(finish, finish)
    return
  }
  // La bulle rétrécit tout de suite vers le bouton, en ralentissant à l'arrivée (1 = fenêtre, 0 = bouton).
  // (on ne rejoue pas la courbe d'ouverture à l'envers : la fenêtre resterait grande la moitié du temps)
  const steps = 28
  const curve = Array.from({ length: steps + 1 }, (_, i) => Math.pow(1 - i / steps, 2.6))
  const duration = 533
  // Le bouton réapparaît pendant que la bulle rentre dedans
  window.setTimeout(restoreTrigger, duration * 0.7)
  fadeContent(380)
  ghostEl
    .animate(
      bubbleFrames(target, elRect, curve).map((frame, i, all) => ({
        ...frame,
        opacity: i === all.length - 1 ? 0 : 1
      })),
      { duration, easing: 'linear', fill: 'forwards' }
    )
    .finished.then(finish, finish)
}

/** Dans `copy` (copie de `root`), l'élément qui correspond à `el` (descendant de `root`). */
function findSame(root: Element, el: Element, copy: Element): HTMLElement {
  const path: number[] = []
  for (let node: Element | null = el; node && node !== root; node = node.parentElement) {
    path.unshift(Array.prototype.indexOf.call(node.parentElement!.children, node))
  }
  let result: Element = copy
  for (const index of path) result = result.children[index] ?? result
  return result as HTMLElement
}
