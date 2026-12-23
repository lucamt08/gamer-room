// Ce qui BOUGE dans une rangée d'onglets « sans boîte » (WordTabs.tsx) : la place des mots, le trait sous celui qui est
// choisi, et le groupe (« Launchers ») qui se déplie puis se replie. React pose les mots dans la page une fois ; ici, on
// les déplace image par image, avec des ressorts (spring.ts). Les places sont calculées par rowLayout.ts.
//
// Le groupe se déplie :
//  - à la souris, quand elle s'y pose (pas quand elle ne fait que passer), et il se replie peu après qu'elle est sortie ;
//  - au clavier et à la manette, quand on arrive dessus (Tab, LB / RB) : on voit où l'on est, puis il se replie seul.
//
// Règle des mouvements : la place se libère D'ABORD (un mot qui part s'efface très vite, un mot qui traverse a fini de
// passer), un autre y arrive ensuite. Jamais deux mots l'un sur l'autre.

import { layoutRow, type RowAnchor, type RowSizes } from './rowLayout'
import { Spring, timeToLeave } from './spring'

const MOVE_SPEED = 13
const FADE_IN_SPEED = 24
const FADE_OUT_SPEED = 42
/** Le temps qu'un mot qui part laisse sa place (ms). */
const ROOM_FREE_MS = 95
/** La souris s'est posée sur le groupe : on le déplie (comme les tiroirs du bandeau, floors/HubBand.tsx). */
const SETTLE_MS = 80
/** La souris est sortie de la rangée : on attend un peu avant de replier. */
const LEAVE_MS = 320
/** Au clavier ou à la manette : dans le groupe, on laisse le temps de le voir ; en en sortant, il se replie vite. */
const STAY_MS = 1700
const EXIT_MS = 600
/** Le groupe vient de se déplier sous la souris : un clic tout de suite visait encore son nom. */
const MUTE_MS = 260
/** Un cran de molette à la fois. */
const WHEEL_MS = 110

/** Le numéro (`data-tab`) du nom du groupe. */
export const GROUP_TAB = -1

/** Un mot (ou une icône de la manette) : son élément, sa place, son opacité. */
interface Mover {
  el: HTMLElement
  x: Spring
  o: Spring
}

export interface RowParts {
  words: HTMLElement[]
  group: { first: number; last: number } | null
  groupEl: HTMLElement | null
  line: HTMLElement
  /** Les icônes de la manette, avant et après la rangée. */
  keys: HTMLElement[]
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

export class WordRow {
  /** On a choisi un onglet (clic) ; `step` : le suivant ou le précédent (molette). */
  onPick: (index: number) => void = () => {}
  onStep: (step: 1 | -1) => void = () => {}

  private words: Mover[] = []
  private groupWord: Mover | null = null
  private keys: Mover[] = []
  private line: { el: HTMLElement; x: Spring; width: Spring; o: Spring } | null = null
  private group: RowParts['group'] = null
  private active = 0
  private anchor: RowAnchor = 'left'
  private pad = false

  private open = false
  private wasOpen = false
  /** La souris est dans la rangée, et sur quel mot (null = aucun). */
  private inside = false
  private over: number | null = null
  private timer = 0
  private mutedUntil = 0
  private lastWheel = 0

  private sizes: RowSizes | null = null
  private em = 16
  private frame = 0
  private lastFrame = 0
  private readonly observer = new ResizeObserver(() => this.refresh())

  constructor(private readonly nav: HTMLElement) {
    nav.addEventListener('pointermove', this.onMove)
    nav.addEventListener('pointerleave', this.onLeave)
    nav.addEventListener('click', this.onClick)
    nav.addEventListener('wheel', this.onWheel, { passive: false })
  }

  dispose(): void {
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.nav.removeEventListener('pointermove', this.onMove)
    this.nav.removeEventListener('pointerleave', this.onLeave)
    this.nav.removeEventListener('click', this.onClick)
    this.nav.removeEventListener('wheel', this.onWheel)
  }

  // ---------- Ce que React lui dit ----------

  /** Les mots de la page (à l'ouverture, puis quand une bibliothèque arrive, s'en va ou change de nom). */
  setParts(parts: RowParts, active: number): void {
    const first = this.words.length === 0
    const known = new Map([...this.words, ...this.keys, ...(this.groupWord ? [this.groupWord] : [])].map((m) => [m.el, m]))
    const mover = (el: HTMLElement): Mover => known.get(el) ?? { el, x: new Spring(0, MOVE_SPEED), o: new Spring(0, FADE_IN_SPEED) }
    this.words = parts.words.map(mover)
    this.keys = parts.keys.map(mover)
    this.groupWord = parts.groupEl ? mover(parts.groupEl) : null
    if (this.line?.el !== parts.line) {
      this.line = { el: parts.line, x: new Spring(0, MOVE_SPEED), width: new Spring(0, MOVE_SPEED), o: new Spring(0, FADE_IN_SPEED) }
    }
    this.group = parts.group
    if (!this.group) this.open = false
    this.active = active
    this.over = null
    this.observer.disconnect()
    for (const el of [this.nav, ...parts.words, ...(parts.groupEl ? [parts.groupEl] : [])]) this.observer.observe(el)
    this.measure()
    this.place(first)
  }

  /** L'onglet choisi a changé (Tab, LB / RB, clic, ou le hub lui-même). */
  setActive(active: number): void {
    if (active === this.active) return
    this.active = active
    if (this.inGroup(active)) this.open = true
    if (!this.inside) this.foldIn(this.inGroup(active) ? STAY_MS : EXIT_MS)
    this.place()
  }

  /** Où commence la rangée, et si l'on joue à la manette (ses icônes de chaque côté). */
  setLook(anchor: RowAnchor, pad: boolean): void {
    if (anchor === this.anchor && pad === this.pad) return
    this.anchor = anchor
    this.pad = pad
    // (à la manette, une souris oubliée sur un mot ne compte plus)
    if (pad && this.inside) this.onLeave()
    this.place()
  }

  // ---------- Mesurer et poser ----------

  private inGroup(index: number): boolean {
    return !!this.group && index >= this.group.first && index <= this.group.last
  }

  /** Relit les tailles dans la page ; vrai si elles ont changé. */
  private measure(): boolean {
    const style = getComputedStyle(this.nav)
    this.em = parseFloat(style.fontSize)
    const next: RowSizes = {
      widths: this.words.map((word) => word.el.offsetWidth),
      group: this.group,
      groupWidth: this.groupWord?.el.offsetWidth ?? 0,
      // (l'écart et les marges sont dans wordTabs.css : column-gap et padding, donnés ici en pixels)
      gap: parseFloat(style.columnGap) || 0,
      minGap: this.em * 1.7,
      rowWidth: this.nav.clientWidth,
      margin: parseFloat(style.paddingLeft) || 0
    }
    const changed = JSON.stringify(next) !== JSON.stringify(this.sizes)
    this.sizes = next
    return changed
  }

  /** L'écran a changé de taille, ou la police vient d'arriver : tout se repose à sa place, sans mouvement. */
  private refresh(): void {
    if (this.measure()) this.place(true)
  }

  /** Donne sa cible à chaque morceau (`still` : il s'y pose sans mouvement). */
  private place(still = false): void {
    const { sizes, words, groupWord, line, group, active, open } = this
    if (!sizes || !line || !words[active]) return
    const layout = layoutRow(sizes, active, open, this.anchor)
    const activeInGroup = this.inGroup(active)
    const changed = open !== this.wasOpen
    this.wasOpen = open
    // Un mot qui sort de l'écran (trop de bibliothèques pour lui) s'efface
    const edge = sizes.margin / 2
    const fits = (x: number, width: number): boolean => x >= edge && x + width <= sizes.rowWidth - edge

    // En se repliant, les mots du groupe s'effacent d'abord ; ceux d'après (et le mot choisi) passent ensuite à leur place
    const moveDelay = (i: number): number => (changed && !open && group && i >= group.first ? ROOM_FREE_MS : 0)
    // « Launchers » est encore là : le mot choisi, qui prend sa place, attend qu'il soit effacé
    const takesGroupPlace = activeInGroup && !!groupWord && groupWord.o.value > 0.05
    // En se dépliant, un mot attend que ceux qui traversent sa place soient passés (le mot choisi, qui rejoint la sienne ;
    // les mots d'après, poussés par le groupe)
    const crossed = (i: number): number => {
      const end = layout.xs[i] + sizes.widths[i] + this.em * 0.6
      return Math.max(
        0,
        ...words.map((word, j) => {
          const from = word.x.value
          const to = layout.xs[j]
          const crosses = j !== i && word.o.value > 0.05 && (!this.inGroup(j) || j === active) && from < end && to >= end
          return crosses ? timeToLeave((to - end) / (to - from), MOVE_SPEED) : 0
        })
      )
    }
    words.forEach((word, i) => {
      const x = layout.xs[i]
      const shown = fits(x, sizes.widths[i])
      if (this.inGroup(i) && i !== active) {
        if (!open) return fade(word, 0)
        // Il se déplie : les mots arrivent l'un après l'autre, une fois le nom du groupe effacé
        const free = groupWord && groupWord.o.value > 0.05 ? ROOM_FREE_MS : 30
        const delay = changed ? Math.max(free + (i - group!.first) * 24, crossed(i)) : 0
        if (word.o.value < 0.05) word.x.set(x - this.em * 0.7)
        word.x.to(x, delay)
        return fade(word, shown ? 1 : 0, delay)
      }
      // Il n'était pas à l'écran : il apparaît directement à sa place, une fois qu'elle est libre
      const hidden = word.o.value < 0.05
      if (hidden) word.x.set(x)
      word.x.to(x, moveDelay(i))
      fade(word, shown ? 1 : 0, hidden && i === active ? Math.max(takesGroupPlace ? ROOM_FREE_MS : 0, crossed(i)) : 0)
    })
    if (groupWord) {
      const shown = !open && !activeInGroup && fits(layout.groupX, sizes.groupWidth)
      // (il revient une fois effacés les mots du groupe, ou celui qui tenait sa place)
      const hidden = groupWord.o.value < 0.05
      if (hidden) groupWord.x.set(layout.groupX)
      else groupWord.x.to(layout.groupX)
      fade(groupWord, shown ? 1 : 0, shown && hidden ? ROOM_FREE_MS + 20 : 0)
    }
    line.x.to(layout.xs[active], moveDelay(active))
    line.width.to(sizes.widths[active], moveDelay(active))
    fade(line, fits(layout.xs[active], sizes.widths[active]) ? 1 : 0)

    const [before, after] = this.keys
    if (before && after) {
      const beforeWidth = before.el.offsetWidth
      before.x.to(Math.max(edge / 4, layout.start - beforeWidth - this.em * 1.1))
      // (plus loin après la rangée : le petit nombre du dernier mot dépasse de lui)
      after.x.to(Math.min(sizes.rowWidth - after.el.offsetWidth - edge / 4, layout.end + this.em * 2.3))
      for (const key of [before, after]) fade(key, this.pad ? 0.9 : 0)
    }

    if (still || reducedMotion.matches) {
      for (const spring of this.springs()) spring.finish()
      this.draw()
    } else this.wake()
  }

  // ---------- Dessiner ----------

  private *springs(): Generator<Spring> {
    for (const { x, o } of [...this.words, ...this.keys]) yield* [x, o]
    if (this.groupWord) yield* [this.groupWord.x, this.groupWord.o]
    if (this.line) yield* [this.line.x, this.line.width, this.line.o]
  }

  /** L'horloge ne tourne que tant que quelque chose bouge. */
  private wake(): void {
    if (this.frame) return
    this.lastFrame = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (): void => {
    const now = performance.now()
    // (40 ms au plus : après une image en retard, on avance d'une image, on ne saute pas à la fin)
    const dt = Math.min(0.04, Math.max(0.001, (now - this.lastFrame) / 1000))
    this.lastFrame = now
    let moving = false
    for (const spring of this.springs()) if (spring.step(dt, now)) moving = true
    this.draw()
    this.frame = moving ? requestAnimationFrame(this.tick) : 0
  }

  private draw(): void {
    for (const { el, x, o } of [...this.words, ...this.keys, ...(this.groupWord ? [this.groupWord] : [])]) {
      el.style.translate = `${x.value.toFixed(2)}px 0`
      el.style.opacity = o.value.toFixed(3)
    }
    // (un mot effacé, ou qui s'efface, ne prend plus la souris)
    for (const { el, o } of [...this.words, ...(this.groupWord ? [this.groupWord] : [])]) {
      el.style.pointerEvents = o.target > 0.05 && o.value > 0.05 ? '' : 'none'
    }
    const { line } = this
    if (!line) return
    line.el.style.width = `${Math.max(0, line.width.value).toFixed(2)}px`
    line.el.style.translate = `${line.x.value.toFixed(2)}px 0`
    line.el.style.opacity = line.o.value.toFixed(3)
  }

  // ---------- Déplier, replier ----------

  private setOpen(open: boolean): void {
    clearTimeout(this.timer)
    if (open === this.open || !this.group) return
    this.open = open
    this.place()
  }

  private foldIn(delay: number): void {
    clearTimeout(this.timer)
    if (this.open) this.timer = window.setTimeout(() => this.setOpen(false), delay)
  }

  // ---------- La souris ----------

  private tabOf(event: Event): number | null {
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-tab]')
    return el ? Number(el.dataset.tab) : null
  }

  /** Le mot sous la souris s'éclaire et montre son nombre (`data-over`, wordTabs.css). */
  private setOver(over: number | null): void {
    if (over === this.over) return
    this.over = over
    for (const { el } of [...this.words, ...(this.groupWord ? [this.groupWord] : [])]) {
      el.toggleAttribute('data-over', over !== null && Number(el.dataset.tab) === over)
    }
  }

  private readonly onMove = (event: PointerEvent): void => {
    // (seulement si elle BOUGE : un mot qui arrive sous une souris immobile ne vole pas le choix)
    if (this.pad || (event.movementX === 0 && event.movementY === 0)) return
    this.inside = true
    const over = this.tabOf(event)
    this.setOver(over)
    clearTimeout(this.timer)
    if (this.open || over === null || !(over === GROUP_TAB || this.inGroup(over))) return
    this.timer = window.setTimeout(() => {
      this.mutedUntil = performance.now() + MUTE_MS
      this.setOpen(true)
    }, SETTLE_MS)
  }

  private readonly onLeave = (): void => {
    this.inside = false
    this.setOver(null)
    clearTimeout(this.timer)
    this.foldIn(LEAVE_MS)
  }

  private readonly onClick = (event: MouseEvent): void => {
    const index = this.tabOf(event)
    if (index === null) return
    if (index === GROUP_TAB) return this.setOpen(true)
    if (performance.now() >= this.mutedUntil) this.onPick(index)
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    const now = performance.now()
    if (Math.abs(event.deltaY) < 8 || now - this.lastWheel < WHEEL_MS) return
    this.lastWheel = now
    this.onStep(event.deltaY > 0 ? 1 : -1)
  }
}

/** Un fondu : partir est plus rapide qu'arriver, pour laisser la place. */
function fade(mover: { o: Spring }, target: number, delay = 0): void {
  if (target !== mover.o.target) mover.o.speed = target < mover.o.target ? FADE_OUT_SPEED : FADE_IN_SPEED
  mover.o.to(target, delay)
}
