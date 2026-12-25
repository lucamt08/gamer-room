// Garde-fou du VERRE, seulement en développement (npm run dev) : signale dans la console (« [verre] … ») tout ce qui
// empêche un verre de flouter. Rien n'est fait dans l'appli installée.
//
// Le verre (backdrop-filter : .glass, .modal, les tiroirs du bandeau…) floute ce qui est DERRIÈRE lui. Mais Chromium
// ne lui laisse voir que l'intérieur du premier PARENT qui a une opacité < 1, un filter, un mask, un clip-path, un
// mix-blend-mode (ou un will-change sur l'un d'eux) : le reste de l'écran n'est plus flouté, le verre paraît
// TRANSPARENT. Pendant le fondu d'un tel parent, on voit « transparent, puis flouté » (docs/fonctionnalites/apparence.md).
// Ce piège est revenu plusieurs fois (bandeau à demi effacé, hub assombri par un filter derrière une fenêtre) : ce
// garde-fou montre le parent fautif et le verre touché, dès que ça arrive.
//
// Deux façons de le voir :
//  - au départ d'une transition (opacity, filter…) sur un élément qui contient un verre visible ;
//  - en passant régulièrement sur tous les verres à l'écran (quand l'interface n'a rien d'autre à faire).
// Un long fondu (opacity) sur le verre LUI-MÊME est signalé aussi : il laisse voir le fond net à travers lui.
// (pas-a-traduire: tout le fichier, ses messages vont dans la console des développeurs)

/** Propriétés d'un parent qui empêchent le verre de voir derrière lui. */
const BREAKING = ['opacity', 'filter', 'clip-path', 'mask', 'mix-blend-mode']
/** Fondu le plus long accepté sur un verre (ms) : celui des fenêtres qui apparaissent sur place (morph.ts). */
const MAX_GLASS_FADE_MS = 200
/** Taille (largeur et hauteur, px) à partir de laquelle un verre est surveillé. */
const MIN_GLASS_PX = 100
/** Tous les combien on repasse sur les verres à l'écran (ms). */
const AUDIT_EVERY_MS = 1500

/** Les verres à l'écran, retrouvés au plus une fois par passage (chercher dans toute la page coûte un peu). */
let glassCache: { list: HTMLElement[]; time: number } | null = null
/** Ce qui a déjà été signalé (une seule fois chaque problème). */
const reported = new Set<string>()

const isGlass = (el: Element): boolean => getComputedStyle(el).backdropFilter !== 'none'

function visibleGlasses(): HTMLElement[] {
  const now = performance.now()
  if (glassCache && now - glassCache.time < 500) return glassCache.list
  const list: HTMLElement[] = []
  for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
    if (!isGlass(el)) continue
    // (seulement les fenêtres, menus et tiroirs : sur un petit bouton en verre — Jouer, l'étiquette Steam… — le flou
    // perdu ne se voit presque pas, et ils sont dans les infos du jeu, qui s'effacent souvent)
    const box = el.getBoundingClientRect()
    if (box.width < MIN_GLASS_PX || box.height < MIN_GLASS_PX) continue
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    list.push(el)
  }
  glassCache = { list, time: now }
  return list
}

/** Ce qui, dans le style de ce parent, empêche le verre de flouter (null : rien). */
function breakerOf(el: Element): string | null {
  const s = getComputedStyle(el)
  const opacity = Number(s.opacity)
  if (opacity < 1 && opacity > 0) return `opacity: ${s.opacity}`
  if (s.filter !== 'none') return `filter: ${s.filter}`
  if (s.clipPath !== 'none') return `clip-path: ${s.clipPath}`
  if (s.maskImage && s.maskImage !== 'none') return `mask: ${s.maskImage.slice(0, 40)}`
  if (s.mixBlendMode !== 'normal') return `mix-blend-mode: ${s.mixBlendMode}`
  const willChange = s.willChange.split(',').map((p) => p.trim())
  if (willChange.some((p) => BREAKING.includes(p))) return `will-change: ${s.willChange}`
  return null
}

/** Un nom lisible pour un élément : balise, id et quelques classes. */
function describe(el: Element): string {
  const classes = [...el.classList].slice(0, 3).map((c) => `.${c}`).join('')
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${classes}`
}

function report(key: string, message: string, ...elements: Element[]): void {
  if (reported.has(key)) return
  reported.add(key)
  console.warn(`[verre] ${message} (règle : docs/fonctionnalites/apparence.md, « Verre »)`, ...elements)
}

/** Les parents de ce verre qui l'empêchent de flouter, en ce moment. */
function checkAncestors(glass: HTMLElement): void {
  for (let el = glass.parentElement; el && el !== document.documentElement; el = el.parentElement) {
    const why = breakerOf(el)
    if (!why) continue
    report(
      `${describe(el)}|${why.split(':')[0]}|${describe(glass)}`,
      `${describe(glass)} ne floute pas : son parent ${describe(el)} a ${why}. ` +
        `Mettre cet effet sur ses voisins ou sur le contenu du verre, jamais sur un parent.`,
      el,
      glass
    )
  }
}

function longestDurationMs(el: Element): number {
  const s = getComputedStyle(el)
  const ms = (v: string): number => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000)
  const durations = s.transitionDuration.split(',').map(ms)
  const props = s.transitionProperty.split(',').map((p) => p.trim())
  let longest = 0
  props.forEach((p, i) => {
    if (p === 'opacity' || p === 'all') longest = Math.max(longest, durations[i % durations.length] ?? 0)
  })
  return longest
}

function onTransition(e: TransitionEvent): void {
  const target = e.target
  if (!(target instanceof HTMLElement)) return
  const prop = e.propertyName.replace(/^-webkit-/, '')
  if (!BREAKING.some((p) => prop === p || prop.startsWith(`${p}-`))) return
  // Un fondu sur le verre lui-même (sauf le cadre d'une fenêtre d'un autre programme, LauncherPanel.tsx : derrière lui, le
  // hub est déjà flou, on ne voit rien de net au travers)
  if (prop === 'opacity' && isGlass(target)) {
    if (target.closest('.launcher-panel')) return
    const ms = longestDurationMs(target)
    if (ms > MAX_GLASS_FADE_MS) {
      report(
        `fade|${describe(target)}`,
        `${describe(target)} (un verre) apparaît ou disparaît en fondu de ${Math.round(ms)} ms : on voit le fond NET à ` +
          `travers lui. Le faire glisser, se dérouler, ou un fondu de ${MAX_GLASS_FADE_MS} ms au plus.`,
        target
      )
    }
    return
  }
  // Un parent qui se met à changer : les verres qu'il contient. (Regardé un peu après le départ : au tout début,
  // une transition qui part de « rien » — opacity 1, filter none — n'a encore rien changé.)
  window.setTimeout(() => {
    for (const glass of visibleGlasses()) {
      if (glass !== target && target.contains(glass)) checkAncestors(glass)
    }
  }, 120)
}

/** À appeler une fois au démarrage de chaque fenêtre de l'interface (ne fait rien hors développement). */
export function watchGlass(): void {
  if (!import.meta.env.DEV) return
  document.addEventListener('transitionrun', onTransition, true)
  const audit = (): void => {
    for (const glass of visibleGlasses()) checkAncestors(glass)
    window.setTimeout(() => window.requestIdleCallback(audit, { timeout: AUDIT_EVERY_MS }), AUDIT_EVERY_MS)
  }
  window.requestIdleCallback(audit)
}
