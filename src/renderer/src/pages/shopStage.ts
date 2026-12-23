// La SCÈNE de la page Magasin (ShopPage.tsx) : tout ce qui y bouge. React pose les cartes et les noms dans la page une
// fois (ShopRows.tsx) ; ici, on les place et on les déplace, image par image. Choisi par Isaac le 22/12/2026 (maquette
// maquettes/magasin, « Le mélange », hors de Git).
//
// LES LIGNES : un grand jeu remplit le haut (celui qu'on regarde), les familles de jeux sont des lignes l'une sous
//   l'autre. Molette, Haut / Bas : la ligne suivante. On attrape une ligne à la souris et on la fait glisser
//   (shopPointer.ts).
// DÉPLOYER : « Tout voir », à côté du nom de la ligne (Y à la manette). La grande image se resserre et devient la grande
//   case, les jeux de la ligne s'écartent, le reste arrive dessous. « Replier » rejoue tout à l'envers. Seul ce bouton
//   transforme la page : la molette ne fait que défiler.
// LA SUITE : déployée, une ligne se prolonge presque sans fin. Près du bout (`onNearEnd`), la page demande d'autres jeux ;
//   ils prennent les places vides dessinées au bout (`ghosts`), sans que rien d'autre ne bouge (`addCards`).
// LA GRILLE (`flat`) : les résultats d'une recherche, simplement rangés.
// CE QUI CHARGE : une place vide, une lumière qui passe dessus et qui fait apparaître le jeu (shopLight.ts).
//
// COMMENT : trois ressorts (`at` : la ligne où l'on est ; `fold` : 0 = en ligne, 1 = déployée ; `scroll` : le défilement
// d'une ligne déployée), et un par ligne (`shift` : de combien elle a glissé). TOUTES les places en sont déduites
// (`draw`), donc rien n'est minuté et tout peut faire demi-tour. Mesures et rangement : shopLayout.ts.
import type { ShopGame } from '@shared/types'
import type { ShopRow } from './ShopRows'
import { NO_GAME } from './shopGhosts'
import {
  arrange,
  arrangeGrid,
  imageHeight,
  isWhole,
  measureScreen,
  neighbour,
  rowEnd,
  smallBottom,
  smallSpot,
  spotHeight,
  type Arranged,
  type Direction,
  type Screen,
  type SmallGrid,
  type Spot
} from './shopLayout'
import { forgetLight, unveil, waitLight } from './shopLight'
import { Glide, clamp, ease, isCalm, mix } from './shopMotion'
import { Underline } from './shopUnderline'

/** Au bout d'une ligne déployée : combien de rangées de places vides, tant qu'il y a une suite */
const GHOST_LINES = 3
/** Des jeux viennent d'arriver à la place des vides : la lumière attend leurs images, mais pas plus longtemps (ms) */
const PICTURES_WAIT_MS = 450
/** Des places vides montrées moins longtemps que ça n'ont pas été vues (ms) : les jeux sont là, sans cérémonie */
const GHOSTS_SEEN_MS = 200

/** Comment le grand jeu change : en fondu, vite (on déploie), ou d'un coup (la page est effacée à ce moment-là). */
export type FeatureLook = 'calm' | 'quick' | 'cut'

/** Ce que la page a besoin de savoir de la scène, pour dessiner les onglets et le grand jeu. */
export interface StageView {
  row: number
  open: boolean
  feature: ShopGame | null
  look: FeatureLook
}

/** Les morceaux de la page (posés par React). */
export interface StageParts {
  page: HTMLElement
  stage: HTMLElement
  back: HTMLElement
  cards: HTMLElement
  names: HTMLElement
  spotlight: HTMLElement
  bar: HTMLElement
  search: HTMLElement
}

export interface StageCard extends Arranged {
  el: HTMLElement
  image: HTMLElement
  picture: HTMLImageElement | null
  label: HTMLElement
  game: ShopGame
  row: number
  isBig: boolean
  /** Sa place à l'écran, à quel point elle se voit, et son texte */
  x: number
  y: number
  w: number
  h: number
  shown: number
  textShown: number
  /** Ce qui est déjà écrit dans la page (on n'écrit que ce qui change) */
  drawn: { w: number; image: number; text: string; textShown: number }
  /** Son image est demandée ; elle est arrivée (ou elle n'en a pas, ou elle manque) */
  asked: boolean
  ready: boolean
  /** Le jeu vient d'arriver à une place vide : son texte attend la lumière */
  veiled: boolean
}

export interface StageRow {
  id: string
  cards: StageCard[]
  name: HTMLElement | null
  nameShown: number
  shift: Glide
  col: number
  /** Une fois déployée : sa hauteur, et la grille de ses petites cartes (que sa suite continue) */
  height: number
  grid: SmallGrid | null
  /** Les places vides au bout (elle a une suite) : visibles seulement déployée */
  ghosts: StageCard[]
}

/** Où l'on en est, pour y revenir (après une recherche, quand la fenêtre change de taille, quand les prix changent). */
interface Memory {
  rowId: string
  open: boolean
  scroll: number
  gameId: string | undefined
  onBig: boolean
  places: Map<string, { gameId: string; col: number; steps: number; count: number }>
}

const newCard = (el: HTMLElement, game: ShopGame, row: number, col: number, isBig = false, picture = el.querySelector<HTMLImageElement>('img[data-src]')): StageCard => ({
  el,
  image: el.querySelector<HTMLElement>('.shp-card-image')!,
  picture,
  label: el.querySelector<HTMLElement>('.shp-card-text')!,
  game,
  row,
  col,
  isBig,
  spot: null,
  role: 'rest',
  travels: false,
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  shown: -1,
  textShown: 1,
  drawn: { w: -1, image: -1, text: '', textShown: -1 },
  asked: false,
  // (React garde la carte d'un jeu qui était déjà là, nouveaux prix ou recherche précisée : son image aussi est là)
  ready: !picture || (picture.complete && !!picture.src),
  veiled: false
})

export class ShopStage {
  /** La page est prévenue : ce qu'elle montre a changé ; on ouvre la fiche d'un jeu ; le choix a bougé (son). */
  onView: (view: StageView) => void = () => {}
  onOpen: (card: StageCard) => void = () => {}
  onTick: () => void = () => {}
  /** On approche du bout de cette ligne déployée : il faut sa suite. (Dit plusieurs fois.) */
  onNearEnd: (row: number) => void = () => {}

  screen: Screen
  rows: StageRow[] = []
  flat = false
  /** Il n'y a que des places vides : rien ne répond encore. */
  empty = false
  row = 0
  /** La fiche d'un jeu est ouverte par-dessus : plus rien ne répond ici. */
  frozen = false
  /** La souris : où elle est, et si c'est elle qui a servi en dernier. */
  readonly mouse = { x: -1, y: -1, last: false }
  /** Elle vient de servir : la carte qui s'arrête sous elle sera choisie. */
  mouseSettles = false
  /** La ligne qu'on tient à la souris (elle ne suit plus son ressort) */
  held: StageRow | null = null

  readonly at = new Glide(10.7, 0.0015)
  readonly fold = new Glide(7.5, 0.002)
  readonly scroll = new Glide(13, 0.4)

  chosen: StageCard | null = null
  /** Une ligne demandée pendant qu'on replie : elle attend son tour. */
  private waiting: number | null = null
  private big: StageCard | null = null
  private bigSpot: Spot | null = null
  private feature: ShopGame | null = null
  private look: FeatureLook = 'cut'
  private memory: Memory | null = null
  private underline: Underline | null = null
  private changing: Animation | null = null
  private view: StageView | null = null

  private frame = 0
  private lastFrame = 0
  private running = false
  /** Rien ne bouge : on pose tout au pixel près (textes et images nets). */
  private still = false
  private featureTimer = 0
  private previewTimer = 0
  private glideTimer = 0
  private veilTimer = 0
  private lineTimer = 0
  /** Quand les places vides ont été posées */
  private emptySince = 0
  /** Les jeux arrivés à des places vides, qui attendent la lumière */
  private veiled: StageCard[] = []
  private readonly observer = new ResizeObserver(() => this.resize())

  constructor(readonly parts: StageParts) {
    this.screen = measureScreen(parts.page.clientWidth, parts.page.clientHeight, 0)
    this.observer.observe(parts.page)
  }

  dispose(): void {
    this.stop()
    clearTimeout(this.featureTimer)
    clearTimeout(this.previewTimer)
    clearTimeout(this.glideTimer)
    clearTimeout(this.veilTimer)
    clearTimeout(this.lineTimer)
    this.changing?.cancel()
    this.observer.disconnect()
  }

  // ---------- Où l'on en est ----------

  /** Une ligne est déployée (ou en train de l'être). */
  get isOpen(): boolean {
    return this.fold.target === 1
  }
  get current(): StageRow | undefined {
    return this.rows[this.row]
  }
  /** La page est occupée à changer de catégorie. */
  get isChanging(): boolean {
    return this.changing !== null
  }
  get isResting(): boolean {
    return !this.frame && !this.changing
  }
  end(row: StageRow): number {
    return rowEnd(row.cards.length, this.screen)
  }
  whole(card: StageCard): boolean {
    return isWhole(card.col, this.rows[card.row].shift.target, this.screen)
  }
  /** Jusqu'où l'on descend dans une ligne déployée (ou dans les résultats). */
  depth(): number {
    return Math.max(0, (this.flat ? this.gridTop : this.screen.openTop) + (this.current?.height ?? 0) - 90 * this.screen.unit)
  }
  private get gridTop(): number {
    return 19.4 * this.screen.unit
  }

  private tell(): void {
    const next: StageView = { row: this.row, open: this.isOpen, feature: this.feature, look: this.look }
    const old = this.view
    if (old && old.row === next.row && old.open === next.open && old.feature === next.feature && old.look === next.look) return
    this.view = next
    this.onView(next)
  }

  // ---------- Les cartes ont changé (React vient de les poser) ----------

  /** `empty` : ce ne sont que des places vides (on attend Internet). */
  setRows(rows: ShopRow[], flat: boolean, empty = false): void {
    this.stop()
    clearTimeout(this.featureTimer)
    clearTimeout(this.veilTimer)
    clearTimeout(this.lineTimer)
    this.changing?.cancel()
    this.changing = null
    if (!this.flat && !this.empty && this.rows.length) this.memory = this.snapshot()
    // Les jeux arrivent là où il y avait des places vides : c'est la lumière qui les fait apparaître
    const arriving = this.empty && !empty && this.flat === flat && rows.length > 0
    const veil = arriving && performance.now() - this.emptySince > GHOSTS_SEEN_MS
    if (empty) this.emptySince = performance.now()
    this.empty = empty
    this.veiled = []
    const { parts } = this
    // (les onglets montent ou redescendent pendant que les cartes sont remplacées)
    if (flat !== this.flat) this.glideBar()
    this.flat = flat
    this.waiting = null
    this.held = null
    this.chosen = null

    const cards = [...parts.cards.querySelectorAll<HTMLElement>('.shp-card')]
    const names = [...parts.names.querySelectorAll<HTMLElement>('.shp-name')]
    let next = 0
    const oldNames = this.rows.length
    this.rows = rows.map((row, r) => ({
      id: row.id,
      cards: row.games.map((game, c) => newCard(cards[next++], game, r, c)),
      name: names[r] ?? null,
      nameShown: -1,
      shift: new Glide(10.2, 0.4),
      col: 0,
      height: 0,
      grid: null,
      ghosts: Array.from({ length: row.ghosts ?? 0 }, (_, i) => newCard(cards[next++], NO_GAME, r, row.games.length + i))
    }))
    this.rows.forEach(({ name }, r) => name && (empty || (veil && r < oldNames)) && waitLight(name, 0.06))
    const bigEl = parts.back.querySelector<HTMLElement>('.shp-big')
    this.big = bigEl && rows.length && !flat ? newCard(bigEl, rows[0].games[0], 0, -1, true) : null
    if (bigEl && !this.big) bigEl.style.visibility = 'hidden'
    const [line, oldLine] = parts.cards.querySelectorAll<HTMLElement>('.shp-line')
    this.underline = new Underline(line, oldLine)

    if (!rows.length) {
      this.row = 0
      for (const glide of [this.at, this.fold, this.scroll]) glide.set(0)
      this.measure()
      this.placeAround(0)
      this.markOpen()
      this.tell()
    } else if (flat) this.showGrid()
    else this.restore(this.memory, arriving)
    if (!veil) return
    // (le trait ne souligne pas une place vide : il se tracera quand le jeu sera là)
    this.underline.clear()
    this.underline.draw()
    this.veil(this.rows.flatMap((row) => row.cards.filter((card) => card.shown > 0)))
  }

  /** Il y aura moins de jeux que de places vides : celles en trop s'effacent. Donne de quoi les remettre. */
  fadeExtra(count: number, ms: number): () => void {
    const extra = (this.current?.cards ?? []).filter((card) => card.col >= count && card.shown > 0)
    const fades = extra.map((card) => card.el.animate({ opacity: 0 }, { duration: ms, easing: 'ease-out', fill: 'forwards' }))
    return () => fades.forEach((fade) => fade.cancel())
  }

  /**
   * La SUITE d'une ligne vient d'arriver (React a posé ses cartes), ou ses places vides : rien ne s'arrête, rien d'autre
   * ne bouge. `rows` : les mêmes lignes qu'avant, avec plus de jeux au bout.
   */
  addCards(rows: ShopRow[]): void {
    if (rows.length !== this.rows.length) return
    const elements = this.parts.cards.querySelectorAll<HTMLElement>('.shp-card')
    const arrived: StageCard[] = []
    let next = 0
    rows.forEach((from, r) => {
      const row = this.rows[r]
      const places = new Map(row.ghosts.map((card) => [card.el, card]))
      const had = row.cards.length
      const count = from.games.length + (from.ghosts ?? 0)
      row.ghosts = []
      for (let c = had; c < count; c++) {
        const el = elements[next + c]
        const game = from.games[c] ?? NO_GAME
        // (une place vide qui reçoit son jeu reste la même carte, au même endroit)
        const place = places.get(el)
        const card = place && game === NO_GAME ? place : newCard(el, game, r, c)
        if (place && card !== place) Object.assign(card, { x: place.x, y: place.y, w: place.w, h: place.h, shown: place.shown, drawn: place.drawn })
        if (game === NO_GAME) {
          row.ghosts.push(card)
          continue
        }
        row.cards.push(card)
        // (la ligne est déployée : elle continue la grille des petites)
        if (r === this.row && this.isOpen && row.grid) card.spot = smallSpot(row.grid.count++, row.grid)
        if (card.shown > 0) arrived.push(card)
      }
      next += count
      if (r === this.row && this.isOpen) this.placeGhosts(row)
    })
    if (arrived.length) this.veil(arrived)
    this.scroll.target = Math.min(this.scroll.target, this.depth())
    this.wake()
  }

  /** Les places vides, au bout de la grille : des rangées entières. */
  private placeGhosts(row: StageRow): void {
    const { grid, ghosts } = row
    if (!grid) return
    const count = Math.min(ghosts.length, GHOST_LINES * grid.perLine - (grid.count % grid.perLine))
    ghosts.forEach((card, i) => (card.spot = i < count ? smallSpot(grid.count + i, grid) : null))
    if (grid.count + count) row.height = smallBottom(grid.count + count, grid)
  }

  // ---------- Ce qui charge (shopLight.ts) ----------

  /** Ces jeux viennent d'arriver à la place des vides. La lumière attend leurs images un instant, puis dévoile tout. */
  private veil(cards: StageCard[]): void {
    this.unveilAll()
    this.veiled = cards
    for (const card of cards) {
      card.veiled = true
      this.light(card)
      this.loadPicture(card)
    }
    this.veilTimer = window.setTimeout(() => this.unveilAll(), PICTURES_WAIT_MS)
    this.checkVeil()
  }
  private checkVeil(): void {
    if (this.veiled.length && this.veiled.every((card) => card.ready || !card.shown)) this.unveilAll()
  }
  private unveilAll(): void {
    clearTimeout(this.veilTimer)
    const cards = this.veiled
    this.veiled = []
    let line = 0
    for (const card of cards) {
      card.veiled = false
      const x = card.x / (100 * this.screen.across)
      // (une image pas encore arrivée : la lumière continue sur elle, elle se dévoilera à son tour)
      if (card.ready) unveil(card.image, x, true)
      const there = unveil(card.label, x, true, 110)
      if (card === this.chosen) line = there
    }
    if (cards.length && !this.underline?.isPlaced) {
      this.lineTimer = window.setTimeout(() => {
        if (!this.underline || this.underline.isPlaced) return
        this.underline.moveTo(this.chosen)
        this.wake()
      }, line * 0.7)
    }
    if (cards.length) for (const row of this.rows) if (row.name) unveil(row.name, 0.06, true)
  }

  /** La carte se voit, ou ne se voit plus : la lumière passe sur ce qui lui manque. */
  private light(card: StageCard): void {
    const { image, label, isBig } = card
    if (isBig) return
    const nothing = card.game === NO_GAME
    const x = card.x / (100 * this.screen.across)
    if (card.shown > 0 && (nothing || card.veiled || !card.ready)) waitLight(image, x)
    else forgetLight(image)
    if (card.shown > 0 && (nothing || card.veiled)) waitLight(label, x)
    else forgetLight(label)
  }

  private pictureHere(card: StageCard, ok: boolean): void {
    card.ready = true
    if (ok) card.picture?.classList.add('is-loaded')
    if (card.veiled) this.checkVeil()
    else unveil(card.image, card.x / (100 * this.screen.across))
  }

  /** Les onglets vont changer de hauteur d'un coup : ils y glissent. */
  private glideBar(): void {
    const { bar } = this.parts
    bar.classList.add('is-gliding')
    clearTimeout(this.glideTimer)
    this.glideTimer = window.setTimeout(() => bar.classList.remove('is-gliding'), 560)
  }

  /** Relit les tailles, et range la ligne où l'on est. */
  private measure(): void {
    const { page, names } = this.parts
    const old = this.screen.step
    this.screen = measureScreen(page.clientWidth, page.clientHeight, this.rows[0]?.cards[0]?.label.offsetHeight ?? 0)
    if (this.flat) {
      if (this.current) this.current.height = arrangeGrid(this.current.cards, this.screen)
      return
    }
    // (« Tout voir » et « Replier » n'ont pas la même longueur : la flèche suit le mot)
    this.rows[0]?.name?.querySelectorAll<HTMLElement>('.shp-all-words > span').forEach((word, i) => {
      names.style.setProperty(i ? '--fold-word' : '--all-word', `${word.offsetWidth}px`)
    })
    for (const row of this.rows) row.shift.set(clamp((row.shift.target / old) * this.screen.step, 0, this.end(row)))
    this.arrangeRow()
  }

  /** Qui irait où si l'on déployait la ligne où l'on est. */
  private arrangeRow(): void {
    const row = this.current
    if (!row?.cards.length) return
    const { big, height, grid } = arrange(row.cards, row.col, row.shift.target, this.screen)
    this.bigSpot = big
    row.height = height
    row.grid = grid
    this.placeGhosts(row)
  }

  /** La fenêtre a changé de taille : tout se repose à sa place. */
  private resize(): void {
    const { clientWidth, clientHeight } = this.parts.page
    const { across, unit } = this.screen
    if (!clientWidth || (Math.abs(clientWidth - across * 100) < 1 && Math.abs(clientHeight - unit * 100) < 1)) return
    if (!this.rows.length) {
      this.measure()
      return this.placeAround(0)
    }
    this.stop()
    if (this.flat) {
      this.measure()
      this.scroll.set(clamp(this.scroll.target, 0, this.depth()))
      return this.draw(true)
    }
    this.restore(this.snapshot())
  }

  private snapshot(): Memory {
    const at = this.current
    return {
      rowId: at?.id ?? '',
      open: this.isOpen,
      scroll: this.isOpen && at?.height ? this.scroll.target / at.height : 0,
      gameId: this.chosen?.game.id,
      onBig: !!this.chosen?.isBig,
      places: new Map(
        this.rows.map((row) => [row.id, { gameId: row.cards[row.col].game.id, col: row.col, steps: row.shift.target / this.screen.step, count: row.cards.length }])
      )
    }
  }

  /** Pose la page là où elle en était, sans mouvement. `arriving` : les jeux arrivent, le grand jeu apparaît en fondu. */
  private restore(memory: Memory | null, arriving = false): void {
    this.waiting = null
    this.held = null
    this.row = Math.max(0, this.rows.findIndex((row) => row.id === memory?.rowId))
    this.at.set(this.row)
    this.fold.set(memory?.open ? 1 : 0)
    this.scroll.set(0)
    for (const row of this.rows) {
      const place = memory?.places.get(row.id)
      if (!place) continue
      const same = row.cards.findIndex((card) => card.game.id === place.gameId)
      row.col = same >= 0 ? same : Math.min(place.col, row.cards.length - 1)
      row.shift.set(place.steps * this.screen.step)
    }
    this.measure()
    const row = this.current!
    if (!this.whole(row.cards[row.col])) {
      row.shift.set(clamp((row.col - 1) * this.screen.step, 0, this.end(row)))
      this.arrangeRow()
    }
    this.showFeature(row.cards[row.col].game, arriving ? 'calm' : 'cut', true)
    // (l'accueil a été retéléchargé : la suite de la ligne n'est plus là, on revient en haut)
    const shorter = row.cards.length < (memory?.places.get(row.id)?.count ?? 0)
    this.scroll.set(clamp(shorter ? 0 : (memory?.scroll ?? 0) * row.height, 0, this.isOpen ? this.depth() : 0))
    this.markOpen()
    this.draw(true)
    const again = row.cards.find((card) => card.spot && card.game.id === memory?.gameId)
    this.choose(this.isOpen ? ((!memory?.onBig && again) || this.big) : row.cards[row.col], true)
    this.draw(true)
    this.tell()
    this.wake()
  }

  /** Les résultats d'une recherche. */
  private showGrid(): void {
    this.row = 0
    for (const glide of [this.at, this.fold, this.scroll]) glide.set(0)
    this.measure()
    this.markOpen()
    this.draw(true)
    this.choose(this.rows[0].cards[0], true)
    this.draw(true)
    this.tell()
    this.wake()
  }

  /** En partant dans une recherche puis en choisissant un onglet : c'est là qu'on reviendra. */
  comeBackTo(row: number, id: string): void {
    if (!this.flat || !this.memory) return this.goToRow(row)
    this.memory = { ...this.memory, rowId: id, open: false, scroll: 0, gameId: undefined, onBig: false }
  }

  // ---------- Dessiner ----------

  /** Pose une carte. `shown` : à quel point elle se voit ; `textShown` : son texte. */
  private put(card: StageCard, x: number, y: number, w: number, image: number, text: number, shown = 1, textShown = 1): void {
    const { screen, still } = this
    const h = image + screen.text * text
    // (loin de l'écran, et déjà cachée : il n'y a rien à écrire. Une ligne déployée peut avoir mille cartes)
    if (card.shown === 0 && (!shown || y > 150 * screen.unit || y + h < -50 * screen.unit)) return
    // (son image est demandée un peu avant qu'on la voie)
    if (y < 150 * screen.unit && y + h > -50 * screen.unit && x < 100 * screen.across + 2 * screen.step) this.loadPicture(card)
    if (still) [x, y, w, image] = [x, y, w, image].map(Math.round)
    if (shown < 0.004 || y > 100 * screen.unit || y + h < 0 || x > 100 * screen.across || x + w < 0) shown = 0
    Object.assign(card, { x, y, w, h, textShown: textShown * shown })
    if (shown !== card.shown) {
      const turned = !shown !== !card.shown || card.shown < 0
      card.el.style.opacity = shown === 1 ? '' : shown.toFixed(3)
      card.shown = shown
      if (turned) {
        card.el.style.visibility = shown ? 'visible' : 'hidden'
        this.light(card)
      }
    }
    if (!shown) return
    const { drawn } = card
    card.el.style.transform = `translate(${x}px,${y}px)`
    if (w !== drawn.w) card.el.style.width = `${(drawn.w = w)}px`
    if (image !== drawn.image) card.image.style.height = `${(drawn.image = image)}px`
    const key = `${text.toFixed(4)}|${w.toFixed(1)}`
    if (key !== drawn.text) {
      drawn.text = key
      card.label.style.transform = text === 1 ? '' : `scale(${text})`
      card.label.style.width = `${w / text}px`
    }
    if (textShown !== drawn.textShown) card.label.style.opacity = String((drawn.textShown = textShown))
  }

  private loadPicture(card: StageCard): void {
    const { picture } = card
    if (!picture || card.asked || card.ready) return
    card.asked = true
    picture.onload = () => this.pictureHere(card, true)
    picture.onerror = () => this.pictureHere(card, false)
    if (!picture.src) picture.src = picture.dataset.src!
  }

  /** TOUTE la page, d'après les ressorts. */
  private draw(still = false): void {
    this.still = still
    const open = this.current
    if (!open) return
    if (this.flat) return this.drawGrid(open)
    const { screen: s, parts } = this
    const u = s.unit
    const z = this.fold.value
    const top = mix(s.rowTop, s.openTop, z)
    // Les cartes s'effacent sous les onglets ; déployées, sous le nom de la ligne, qui reste là
    const underTabs = mix(s.barTop, s.barTopOpen, z) + 4 * u
    const edge = mix(underTabs, top - 2.3 * u, Math.max(ease(z, 0.5, 1), Math.min(1, (this.scroll.value * ease(z)) / (1.2 * u))))
    parts.cards.style.setProperty('--shp-edge', `${edge}px`)
    parts.names.style.setProperty('--shp-edge', `${underTabs}px`)
    parts.back.style.setProperty('--shp-haze', String(1 - ease(z, 0.1, 0.56)))

    // (les lignes du dessous sont poussées par celle qui se déploie)
    const push = (open.height - s.cardH) * ease(z, 0, 0.42)
    this.rows.forEach((row, r) => {
      const y = top + (r - this.at.value) * s.rowStep + (r > this.row ? push : 0)
      let shown = mix(1, 0.5, Math.min(1, Math.abs(r - this.at.value)))
      if (row !== open) shown *= 1 - (r < this.row ? ease(z, 0, 0.2) : ease(z, 0.1, 0.45))
      if (row === open && z) this.drawOpening(row, y, z)
      else {
        // (déjà passée sous les onglets : on ne la voit plus, et la souris ne doit pas la trouver)
        const visible = y + s.cardH > underTabs + u ? shown : 0
        for (const card of row.cards) this.put(card, s.margin + card.col * s.step - row.shift.value, y, s.cardW, imageHeight(s.cardW), 1, visible)
        for (const card of row.ghosts) this.put(card, 0, 0, s.cardW, 0, 1, 0)
      }
      this.drawName(row, y - s.headH, shown, underTabs)
    })
    this.drawBig(z, top + (this.row - this.at.value) * s.rowStep - this.scroll.value * ease(z))
    this.placeAround(z)
    this.underline?.draw()
  }

  private drawName(row: StageRow, y: number, shown: number, underTabs: number): void {
    if (!row.name) return
    const { unit: u, margin } = this.screen
    const visible = y + 4 * u > underTabs + 0.6 * u && y < 100 * u && shown > 0.004 ? shown : 0
    if (visible !== row.nameShown) {
      row.nameShown = visible
      row.name.style.visibility = visible ? 'visible' : 'hidden'
      row.name.style.opacity = String(visible)
    }
    if (visible) row.name.style.transform = `translate(${margin}px,${this.still ? Math.round(y) : y}px)`
  }

  /** La ligne où l'on est, entre la ligne (z = 0) et déployée (z = 1). Chaque carte part et arrive à son heure. */
  private drawOpening(row: StageRow, rowY: number, z: number): void {
    const { screen: s } = this
    const image = imageHeight(s.cardW)
    const y = rowY - this.scroll.value * ease(z)
    const height = mix(s.cardH, row.height, ease(z, 0, 0.75))
    for (const card of row.cards) {
      const x = card.col * s.step - row.shift.value
      const { spot } = card
      // Le jeu regardé : c'est la grande image du haut qui devient sa case, sa petite carte s'efface
      if (!spot) {
        this.put(card, s.margin + x, y, s.cardW, image, 1, 1 - ease(z, 0, 0.2))
        continue
      }
      let across = 1
      let down = 1
      let shown = 1
      if (!card.travels) {
        shown = card.role === 'rest' ? clamp((height - spotHeight(spot, s) - spot.y) / (3 * s.unit) + 1, 0, 1) : ease(z, 0.6, 0.9)
      } else if (card.role === 'high') across = ease(z, 0.26, 0.74)
      else if (card.role === 'low') {
        // (celles du bas descendent d'abord : leur place est libre quand celles du haut s'écartent)
        down = ease(z, 0, 0.42)
        across = ease(z, 0.18, 0.74)
      } else if (x > s.inner / 2) {
        down = ease(z, 0, 0.64)
        across = ease(z, 0.3, 0.78)
      } else {
        down = ease(z, 0, 0.42)
        across = ease(z, 0.18, 0.8)
      }
      this.put(card, s.margin + mix(x, spot.x, across), y + spot.y * down, mix(s.cardW, spot.w, across), mix(image, spot.h, across), mix(1, spot.text, across), shown)
    }
    for (const card of row.ghosts) {
      const { spot } = card
      const shown = spot ? clamp((height - spotHeight(spot, s) - spot.y) / (3 * s.unit) + 1, 0, 1) : 0
      if (spot) this.put(card, s.margin + spot.x, y + spot.y, spot.w, spot.h, spot.text, shown)
      else this.put(card, 0, 0, s.cardW, 0, 1, 0)
    }
  }

  /** Le grand jeu : tout le haut de l'écran (z = 0), puis la grande case (z = 1). `y` : le haut de la ligne. */
  private drawBig(z: number, y: number): void {
    const { big, bigSpot: spot, screen: s } = this
    if (!big || !spot) return
    const width = Math.min(76 * s.across, 146 * s.unit)
    // À gauche et en bas, ses bords sont fondus : ils bougent d'abord. En haut et à droite, elle touche le bord de
    // l'écran : elle ne le quitte que quand son cadre devient net (--shp-net : 0 = fondue, 1 = nette).
    const net = ease(z, 0.56, 0.99)
    const late = ease(z, 0.5, 1)
    const left = mix(100 * s.across - width, s.margin + spot.x, ease(z, 0, 0.74))
    const top = mix(0, y + spot.y, late)
    big.image.style.setProperty('--shp-net', String(net))
    big.el.classList.toggle('is-back', z < 0.5)
    const right = mix(100 * s.across, s.margin + spot.x + spot.w, late)
    const bottom = mix(66 * s.unit, y + spot.y + spot.h, ease(z, 0, 0.86))
    this.put(big, left, top, right - left, bottom - top, spot.text, 1, ease(z, 0.8, 1))
  }

  private drawGrid(row: StageRow): void {
    const { screen: s, gridTop, parts } = this
    parts.cards.style.setProperty('--shp-edge', `${15.6 * s.unit}px`)
    for (const card of row.cards) {
      const y = gridTop + card.spot!.y - this.scroll.value
      this.put(card, s.margin + card.spot!.x, y, s.cardW, imageHeight(s.cardW), 1, y + s.cardH > 16 * s.unit ? 1 : 0)
    }
    this.placeAround(1)
    this.underline?.draw()
  }

  /** Autour des cartes : le grand titre, qui s'efface en montant, et les onglets. */
  private placeAround(z: number): void {
    const { screen: s, parts, flat, still } = this
    // (dans une recherche, ou quand il n'y a rien à montrer : la barre reste en haut)
    const high = flat || !this.rows.length
    const bar = high ? s.barTopOpen : mix(s.barTop, s.barTopOpen, z)
    parts.bar.style.translate = `0 ${still || high ? Math.round(bar) : bar}px`
    // (« Rechercher » s'efface pendant que la grande image passe derrière lui)
    parts.search.style.opacity = z === 0 || z === 1 ? '' : String(Math.max(1 - ease(z, 0.04, 0.2), ease(z, 0.8, 1)))
    const shown = high ? 0 : 1 - ease(z, 0, 0.42)
    parts.spotlight.style.translate = `0 ${bar - s.barTop}px`
    parts.spotlight.style.opacity = String(shown)
    parts.spotlight.style.visibility = shown > 0.004 ? '' : 'hidden'
  }

  // ---------- Avancer ----------

  /** Quelque chose doit bouger. (L'heure n'est notée qu'au départ : la reprendre à chaque image ralentirait tout.) */
  wake(): void {
    if (this.frame) return
    if (!this.running) this.lastFrame = performance.now()
    this.running = true
    this.frame = requestAnimationFrame(this.tick)
  }
  private stop(): void {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.running = false
  }

  private readonly tick = (now: number): void => {
    this.frame = 0
    // (34 ms au plus : après une image en retard, on avance d'une image, on ne saute pas à la fin)
    const dt = clamp((now - this.lastFrame) / 1000, 0.001, 0.034)
    this.lastFrame = now
    let moving = false
    for (const glide of [this.at, this.fold, this.scroll]) if (glide.step(dt)) moving = true
    for (const row of this.rows) if (row !== this.held && row.shift.step(dt)) moving = true
    // Presque repliée : elle se pose, et une ligne demandée entre-temps peut partir
    if (this.fold.target === 0 && this.fold.value && this.fold.value < 0.02) {
      this.fold.set(0)
      this.scroll.set(0)
    }
    if (this.waiting !== null && !this.fold.value) {
      const row = this.waiting
      this.waiting = null
      moving = true
      this.goToRow(row)
    }
    const drawing = this.underline?.step(dt)
    this.draw(!moving && !this.held)
    this.lookAhead()
    if (moving || drawing) return this.wake()
    this.running = false
    if (!this.held) this.settle()
  }

  /** Une ligne déployée approche de son bout : sa suite est demandée d'avance. */
  private lookAhead(): void {
    const { grid, ghosts } = this.current ?? {}
    if (this.flat || !this.isOpen || this.fold.value < 1 || this.changing || !grid || !ghosts?.length) return
    const left = this.screen.openTop + smallBottom(grid.count, grid) - this.scroll.target - 100 * this.screen.unit
    if (left < 130 * this.screen.unit) this.onNearEnd(this.row)
  }

  /** Tout est posé. La souris choisit ce qui s'est arrêté sous elle ; sinon, le jeu choisi doit rester à l'écran. */
  private settle(): void {
    if (this.mouse.last && this.mouseSettles) this.chooseUnderMouse()
    this.mouseSettles = false
    if (!this.flat && !this.isOpen && this.chosen && !this.whole(this.chosen)) {
      const seen = this.current!.cards.filter((card) => this.whole(card))
      if (seen.length) this.choose(this.chosen.col < seen[0].col ? seen[0] : seen[seen.length - 1])
    }
    // On s'arrête un moment sur une ligne : les images qu'on verrait en la déployant sont demandées d'avance
    clearTimeout(this.previewTimer)
    this.previewTimer = window.setTimeout(() => {
      if (this.flat || this.isOpen) return
      for (const card of this.current?.cards ?? []) if (card.spot && card.spot.y < 75 * this.screen.unit) this.loadPicture(card)
    }, 600)
  }

  // ---------- Choisir ----------

  choose(card: StageCard | null | undefined, jump = false): void {
    if (!card || this.empty) return
    if (card !== this.chosen) {
      this.chosen?.el.classList.remove('is-chosen')
      card.el.classList.add('is-chosen')
      this.chosen = card
      this.underline?.moveTo(card, jump)
      this.wake()
    }
    if (this.flat || this.isOpen || card.isBig) return
    // (pendant un repli, la grande case est encore à l'écran : elle ne change pas de jeu)
    if (!this.fold.value && card.row === this.row) this.current!.col = card.col
    this.showFeature(card.game, 'calm')
  }

  /** Le grand jeu suit le choix, une fois qu'on s'est arrêté dessus (`now` : tout de suite). */
  private showFeature(game: ShopGame, look: FeatureLook, now = false): void {
    clearTimeout(this.featureTimer)
    if (this.feature === game && look === 'calm') return
    const show = (): void => {
      this.feature = game
      this.look = look
      if (this.big) this.big.game = game
      this.tell()
    }
    if (look !== 'calm' || now) show()
    else this.featureTimer = window.setTimeout(show, Math.abs(this.at.target - this.at.value) > 0.05 ? 220 : 130)
  }

  chooseUnderMouse(): void {
    const under = document.elementFromPoint(this.mouse.x, this.mouse.y)?.closest<HTMLElement>('.shp-card')
    if (under) this.hover(this.cardOf(under))
  }
  cardOf(el: HTMLElement): StageCard | null {
    if (this.big?.el === el) return this.big
    for (const row of this.rows) for (const card of row.cards) if (card.el === el) return card
    return null
  }
  /** La souris passe sur une carte : elle est choisie (dans sa ligne seulement). */
  hover(card: StageCard | null): void {
    if (!card || (this.fold.value && this.fold.value < 0.9)) return
    if (card.isBig ? !this.isOpen : !this.flat && !this.isOpen && (card.row !== this.row || !this.whole(card))) return
    this.choose(card)
  }
  /** La souris est posée sur les lignes : la carte qui va arriver dessous dans la ligne `row`. */
  private cardComing(row: number): StageCard | null {
    const { mouse, screen: s } = this
    if (!mouse.last || mouse.y < s.rowTop || mouse.y > s.rowTop + s.cardH) return null
    const x = mouse.x - s.margin + this.rows[row].shift.target
    const card = this.rows[row].cards[Math.floor(x / s.step)]
    return card && x - card.col * s.step < s.cardW && this.whole(card) ? card : null
  }

  // ---------- Aller quelque part ----------

  /** Va à une ligne. `card` : la carte à y choisir (sinon, celle qu'on y avait laissée). */
  goToRow(index: number, card: StageCard | null = null): void {
    if (this.flat || this.empty || !this.rows.length) return
    const row = clamp(index, 0, this.rows.length - 1)
    if (this.fold.value && !this.isOpen) {
      this.waiting = row
      return
    }
    this.row = row
    this.at.target = row
    this.arrangeRow()
    this.choose(card ?? this.cardComing(row) ?? this.current!.cards[this.current!.col])
    this.markOpen()
    this.tell()
    this.wake()
  }
  /** La ligne où l'on va (celle qui attend son tour comprise). */
  get goingTo(): number {
    return this.waiting ?? this.row
  }
  /** Montre cette ligne : on y va, ou, si une ligne est déployée, celle-là arrive déployée à sa place. */
  showRow(index: number): void {
    if (this.isOpen) this.changeOpen(index)
    else this.goToRow(index)
  }

  /** « Tout voir » / « Replier » (`index` : la ligne du bouton). */
  toggle(index = this.row): void {
    if (this.flat || this.empty || this.frozen || this.changing || !this.rows.length) return
    if (this.isOpen) return this.close()
    if (index !== this.row) this.goToRow(index)
    if (this.waiting === null) this.open()
  }

  private open(): void {
    const row = this.current!
    if (this.chosen && !this.chosen.isBig && !this.whole(this.chosen)) this.choose(row.cards.find((card) => this.whole(card)))
    // (en plein repli, on repart : chacun garde sa place)
    if (!this.fold.value) {
      this.scroll.set(0)
      this.arrangeRow()
    }
    this.fold.target = 1
    this.showFeature(row.cards[row.col].game, 'quick')
    this.choose(this.big)
    this.markOpen()
    this.wake()
  }

  close(): void {
    // (descendu très loin : on ne retraverse pas mille jeux, la page s'efface et revient repliée)
    if (this.scroll.value > 160 * this.screen.unit) {
      return this.leap(-1, () => {
        // (les onglets redescendent à vue, et le grand jeu revient une fois sa place libre)
        this.glideBar()
        if (!isCalm()) this.parts.spotlight.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 260, easing: 'ease-out', fill: 'backwards' })
        this.fold.set(0)
        this.scroll.set(0)
        this.arrangeRow()
        this.markOpen()
        this.choose(this.current!.cards[this.current!.col], true)
        this.tell()
      })
    }
    this.fold.target = 0
    this.choose(this.current!.cards[this.current!.col])
    this.markOpen()
    this.tell()
    this.wake()
  }

  /** « Tout voir » ou « Replier », et la ligne où l'on est (son bouton montre la touche de la manette). */
  private markOpen(): void {
    this.rows.forEach((row, r) => {
      row.name?.classList.toggle('is-open', r === this.row && this.isOpen)
      row.name?.classList.toggle('is-here', r === this.row)
    })
    this.parts.stage.classList.toggle('is-open', this.isOpen)
  }

  /** Une ligne est déployée et on en demande une autre : celle-ci s'efface, l'autre arrive à sa place, déployée. */
  private changeOpen(index: number): void {
    if (index < 0 || index >= this.rows.length || index === this.row) return
    const way = Math.sign(index - this.row)
    this.row = index
    this.tell()
    this.leap(way, () => {
      this.at.set(index)
      this.fold.set(1)
      this.scroll.set(0)
      this.arrangeRow()
      this.showFeature(this.current!.cards[this.current!.col].game, 'cut')
      this.markOpen()
      this.choose(this.big, true)
      this.underline?.moveTo(this.big, true)
    })
  }

  /** Un grand saut : la page s'efface, `change` la pose ailleurs, et elle revient (`way` : 1 par le bas, -1 par le haut). */
  private leap(way: number, change: () => void): void {
    const { stage, names } = this.parts
    const swap = (): void => {
      this.stop()
      // (« Tout voir » ou « Replier » est déjà écrit quand elle revient)
      names.classList.add('is-cut')
      change()
      void names.offsetWidth
      names.classList.remove('is-cut')
      this.draw(true)
      this.wake()
    }
    if (isCalm()) return swap()
    const opacity = getComputedStyle(stage).opacity
    this.changing?.cancel()
    const u = this.screen.unit
    const out = stage.animate(
      [
        { opacity, translate: '0' },
        { opacity: 0, translate: `0 ${-way * 1.2 * u}px` }
      ],
      { duration: 130, easing: 'ease-in', fill: 'forwards' }
    )
    this.changing = out
    out.onfinish = () => {
      swap()
      // (la sortie garde la page effacée : il faut la retirer, sinon elle revient après l'arrivée)
      out.cancel()
      const back = stage.animate(
        [
          { opacity: 0, translate: `0 ${way * 2.4 * u}px` },
          { opacity: 1, translate: '0' }
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      )
      this.changing = back
      back.onfinish = () => {
        this.changing = null
        this.wake()
      }
    }
  }

  // ---------- Les flèches et la manette ----------

  /** Une flèche ; faux : on est au bord, la page n'en fait rien. */
  move(direction: Direction): boolean {
    if (this.empty || !this.rows.length || !this.current) return false
    this.mouse.last = false
    if (this.changing) return true
    if (!this.flat && !this.isOpen) return this.moveInRows(direction)
    const all = this.reachable()
    // La molette a emmené la page loin du jeu choisi : on repart de ce qu'on VOIT
    if (!this.chosen?.spot && !this.chosen?.isBig) this.choose(all[0])
    if (!this.isSeen(this.chosen!)) {
      const first = all.filter((card) => this.isSeen(card)).sort((a, b) => this.spotOf(a).y - this.spotOf(b).y || this.spotOf(a).x - this.spotOf(b).x)[0]
      if (first) {
        this.choose(first)
        this.reveal(first)
        this.onTick()
        return true
      }
    }
    const boxes = all.map((card) => ({ card, spot: this.spotOf(card) }))
    const next = neighbour(boxes, boxes.find((box) => box.card === this.chosen)!, direction, this.screen)
    if (!next) return direction !== 'up'
    this.choose(next.card)
    this.reveal(next.card)
    this.onTick()
    return true
  }

  private moveInRows(direction: Direction): boolean {
    const { screen: s } = this
    const row = this.current!
    if (direction === 'up' || direction === 'down') {
      const next = this.goingTo + (direction === 'down' ? 1 : -1)
      if (next < 0) return false
      if (next < this.rows.length) {
        this.goToRow(next)
        this.onTick()
      }
      return true
    }
    const card = row.cards[row.col + (direction === 'right' ? 1 : -1)]
    if (!card || this.fold.value) return true
    // (la ligne avance pour garder un jeu d'avance devant celui qu'on choisit)
    const x = card.col * s.step
    if (x - s.step < row.shift.target) row.shift.target = Math.max(0, x - s.step)
    if (x + s.step + s.cardW > row.shift.target + s.inner) row.shift.target = Math.min(this.end(row), x + s.step + s.cardW - s.inner)
    this.choose(card)
    this.onTick()
    this.wake()
    return true
  }

  /** Les cartes qu'on peut choisir, déployée ou dans la grille. */
  private reachable(): StageCard[] {
    const cards = this.current!.cards.filter((card) => card.spot)
    return this.flat || !this.big ? cards : [this.big, ...cards]
  }
  private spotOf(card: StageCard): Spot {
    return card.isBig ? this.bigSpot! : card.spot!
  }
  private isSeen(card: StageCard): boolean {
    const { unit: u, openTop } = this.screen
    const top = this.flat ? this.gridTop : openTop
    const spot = this.spotOf(card)
    const y = top - this.scroll.target + spot.y
    return y > top - 5 * u && y + spotHeight(spot, this.screen) * 0.6 < 96 * u
  }
  /** Défile juste assez pour bien voir cette carte. */
  private reveal(card: StageCard): void {
    const { unit: u, openTop } = this.screen
    const spot = this.spotOf(card)
    const room = 84 * u - (this.flat ? this.gridTop : openTop)
    const bottom = spot.y + spotHeight(spot, this.screen)
    let y = !this.flat && card.role !== 'rest' ? 0 : this.scroll.target
    if (bottom - y > room) y = bottom - room
    if (spot.y < y) y = spot.y
    this.scroll.target = clamp(y, 0, this.depth())
    this.wake()
  }

  /** Ouvre la fiche du jeu choisi. */
  confirm(): void {
    if (this.chosen && !this.empty && !this.changing && !this.frozen) this.onOpen(this.source(this.chosen))
  }
  /** L'image d'où part la fiche : dans les lignes, c'est la grande image du haut, si elle montre déjà ce jeu. */
  private source(card: StageCard): StageCard {
    const shown = this.big?.image.querySelector<HTMLElement>('.shp-picture:last-child')?.dataset.game
    return !this.flat && !this.fold.value && this.big && shown === card.game.id ? { ...this.big, game: card.game } : card
  }
}
