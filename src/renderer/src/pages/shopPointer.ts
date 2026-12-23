// La SOURIS dans la page Magasin (shopStage.ts) :
//  - la molette : dans les lignes, un cran = une ligne ; déployée (ou dans une recherche), la page défile ;
//    de côté (molette penchée, pavé tactile, Maj) : la ligne glisse ;
//  - on attrape une ligne et on la fait glisser : elle suit la main, garde son élan, et s'arrête calée sur une carte ;
//  - une carte est choisie quand la souris passe dessus, seulement si elle BOUGE (sinon une souris immobile volerait le
//    choix de la manette) ; un clic ouvre la fiche.
import { clamp } from './shopMotion'
import type { ShopStage, StageRow } from './shopStage'

/** En dessous de ce chemin (px), c'est un clic ; au-delà, on fait glisser. */
const DRAG_FROM = 6
/** La vitesse de la main est mesurée sur ses dernières millisecondes. */
const SPEED_OVER_MS = 90
/** Un cran de molette : il faut ce chemin (un pavé tactile envoie plein de petits pas, on les additionne)… */
const WHEEL_STEP = 40
/** …et ce temps entre deux lignes (ms) : une vraie molette, puis un pavé tactile. */
const WHEEL_GAP_MS = 110
const TOUCHPAD_GAP_MS = 300

interface Grab {
  row: StageRow
  index: number
  id: number
  fromX: number
  fromShift: number
  dragging: boolean
  trail: { at: number; x: number }[]
}

export class ShopPointer {
  private grab: Grab | null = null
  /** On vient de faire glisser une ligne : le clic qui suit n'en est pas un. */
  private dragged = false
  private wheelSum = 0
  private lastWheel = 0
  private lastStep = 0
  private alignTimer = 0

  constructor(private readonly stage: ShopStage) {
    const { page } = stage.parts
    page.addEventListener('wheel', this.onWheel, { passive: false, capture: true })
    page.addEventListener('pointerdown', this.onDown)
    page.addEventListener('pointermove', this.onMove)
    page.addEventListener('pointerup', this.onUp)
    page.addEventListener('pointercancel', this.onUp)
    page.addEventListener('click', this.onClick, { capture: true })
  }

  dispose(): void {
    clearTimeout(this.alignTimer)
    const { page } = this.stage.parts
    page.removeEventListener('wheel', this.onWheel, { capture: true })
    page.removeEventListener('pointerdown', this.onDown)
    page.removeEventListener('pointermove', this.onMove)
    page.removeEventListener('pointerup', this.onUp)
    page.removeEventListener('pointercancel', this.onUp)
    page.removeEventListener('click', this.onClick, { capture: true })
  }

  private inBar(event: Event): boolean {
    return event.target instanceof Element && !!event.target.closest('.shp-bar')
  }

  // ---------- La molette ----------

  private readonly onWheel = (event: WheelEvent): void => {
    const { stage } = this
    // (la fiche d'un jeu défile toute seule ; sur les onglets, la molette passe de l'un à l'autre : WordRow.ts)
    if (stage.frozen || this.inBar(event)) return
    event.preventDefault()
    const row = stage.current
    if (!row || stage.empty || this.grab?.dragging || stage.isChanging) return
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1
    let across = event.deltaX * lines
    let down = event.deltaY * lines
    if (event.shiftKey && !across) [across, down] = [down, 0]
    stage.mouse.last = stage.mouseSettles = true

    if (stage.flat || stage.isOpen) {
      const speed = clamp(stage.screen.unit / 10.4, 0.8, 1.5)
      stage.scroll.target = clamp(stage.scroll.target + down * speed, 0, stage.depth())
      return stage.wake()
    }
    if (Math.abs(across) > Math.abs(down)) {
      row.shift.target = clamp(row.shift.target + across * 1.3, 0, stage.end(row))
      clearTimeout(this.alignTimer)
      this.alignTimer = window.setTimeout(() => this.align(row), 150)
      return stage.wake()
    }
    const now = performance.now()
    if (now - this.lastWheel > 200 || Math.sign(down) !== Math.sign(this.wheelSum)) this.wheelSum = 0
    this.lastWheel = now
    this.wheelSum += down
    if (Math.abs(this.wheelSum) < WHEEL_STEP || now - this.lastStep < (Math.abs(down) >= 60 ? WHEEL_GAP_MS : TOUCHPAD_GAP_MS)) return
    const next = stage.goingTo + Math.sign(this.wheelSum)
    this.wheelSum = 0
    this.lastStep = now
    if (next >= 0 && next < stage.rows.length) stage.goToRow(next)
  }

  /** La ligne s'arrête toujours bien calée sur une carte. */
  private align(row: StageRow, around = row.shift.target): void {
    const { step } = this.stage.screen
    const end = this.stage.end(row)
    row.shift.target = around > end - step / 2 ? end : clamp(Math.round(around / step) * step, 0, end)
    this.stage.wake()
  }

  // ---------- Attraper une ligne ----------

  private readonly onDown = (event: PointerEvent): void => {
    this.dragged = false
    const { stage } = this
    const { screen: s } = stage
    if (event.button !== 0 || stage.frozen || stage.empty || stage.flat || stage.fold.value || stage.isOpen || this.inBar(event)) return
    if (event.target instanceof Element && event.target.closest('.shp-name, .shp-spot')) return
    if (event.clientY < s.barTop + 5 * s.unit) return
    const index = stage.rows.findIndex((_, i) => {
      const y = s.rowTop + (i - stage.at.value) * s.rowStep
      return event.clientY > y - 0.5 * s.unit && event.clientY < y + s.cardH
    })
    const row = stage.rows[index]
    if (!row) return
    this.grab = {
      row,
      index,
      id: event.pointerId,
      fromX: event.clientX,
      fromShift: row.shift.value,
      dragging: false,
      trail: [{ at: performance.now(), x: event.clientX }]
    }
  }

  private readonly onMove = (event: PointerEvent): void => {
    const { stage } = this
    stage.mouse.x = event.clientX
    stage.mouse.y = event.clientY
    if (this.grab) return this.drag(event, this.grab)
    if (event.movementX === 0 && event.movementY === 0) return
    stage.mouse.last = true
    if (stage.frozen || stage.empty || stage.isChanging || !stage.current) return
    // (tant que ça file sous la souris, rien n'est choisi)
    if (Math.abs(stage.scroll.velocity) > 60 || Math.abs(stage.at.velocity) > 0.6 || Math.abs(stage.current.shift.velocity) > 60) return
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>('.shp-card') : null
    if (card) stage.hover(stage.cardOf(card))
  }

  private drag(event: PointerEvent, grab: Grab): void {
    if (event.pointerId !== grab.id) return
    const { stage } = this
    const { row } = grab
    if (!grab.dragging) {
      if (Math.abs(event.clientX - grab.fromX) < DRAG_FROM) return
      grab.dragging = this.dragged = true
      // (la ligne part de là où elle est : pas de petit saut)
      grab.fromX = event.clientX
      grab.fromShift = row.shift.value
      stage.held = row
      stage.parts.page.setPointerCapture(grab.id)
      stage.parts.page.classList.add('is-dragging')
      clearTimeout(this.alignTimer)
      if (grab.index !== stage.row) stage.goToRow(grab.index, row.cards[row.col])
      return
    }
    grab.trail.push({ at: performance.now(), x: event.clientX })
    if (grab.trail.length > 12) grab.trail.shift()
    // (au bout, elle résiste)
    const end = stage.end(row)
    const soft = (past: number): number => (past * 0.4) / (1 + past / (30 * stage.screen.unit))
    const x = grab.fromShift - (event.clientX - grab.fromX)
    row.shift.set(x < 0 ? -soft(-x) : x > end ? end + soft(x - end) : x)
    stage.wake()
  }

  private readonly onUp = (event: PointerEvent): void => {
    const { grab, stage } = this
    if (!grab || event.pointerId !== grab.id) return
    this.grab = null
    if (!grab.dragging) return
    stage.held = null
    stage.parts.page.classList.remove('is-dragging')
    stage.mouseSettles = true
    // L'élan de la main : la ligne continue, et vise la carte où elle s'arrêterait toute seule
    const now = performance.now()
    const recent = grab.trail.filter((point) => now - point.at < SPEED_OVER_MS)
    const first = recent[0]
    const last = recent[recent.length - 1]
    const speed = recent.length > 1 ? (-(last.x - first.x) / Math.max(8, last.at - first.at)) * 1000 : 0
    const { shift } = grab.row
    shift.velocity = clamp(speed, -230 * stage.screen.across, 230 * stage.screen.across)
    this.align(grab.row, shift.value + shift.velocity * 0.24)
  }

  /** On lâche tout (la page s'en va pendant qu'on tenait une ligne). */
  release(): void {
    if (!this.grab) return
    const { row, dragging } = this.grab
    this.grab = null
    this.stage.held = null
    this.stage.parts.page.classList.remove('is-dragging')
    if (dragging) this.align(row)
  }

  // ---------- Cliquer ----------

  private readonly onClick = (event: MouseEvent): void => {
    const { stage } = this
    if (stage.frozen || stage.empty) return
    if (this.dragged) {
      this.dragged = false
      event.stopPropagation()
      return
    }
    const el = event.target instanceof Element ? event.target.closest<HTMLElement>('.shp-card') : null
    const card = el && stage.cardOf(el)
    if (!card || stage.isChanging) return
    // (pendant qu'une ligne se déploie, un 2e clic rapide n'ouvre pas le jeu qui passe sous la souris)
    if (stage.isOpen ? stage.fold.value < 0.97 : stage.fold.value || card.isBig) return
    if (!stage.flat && !stage.isOpen) {
      // Une carte d'une autre ligne, ou coupée par le bord : on l'amène d'abord
      if (card.row !== stage.row) return stage.goToRow(card.row, card)
      if (!stage.whole(card)) {
        const { step, margin, inner, cardW } = stage.screen
        const row = stage.rows[card.row]
        this.align(row, card.col * step - (card.x < margin ? 0 : inner - cardW))
        return stage.choose(card)
      }
    }
    stage.choose(card)
    stage.confirm()
  }
}
