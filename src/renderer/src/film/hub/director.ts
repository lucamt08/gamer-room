// LE METTEUR EN SCÈNE DU HUB : il prend l'image en main au début d'une animation de lancement, joue ses scènes, et rend le
// hub exactement comme il l'a trouvé. App.tsx (par useHubFilm.ts) lui dit ce que fait le joueur ; le processus principal lui
// donne les autres ordres (« montre l'image de l'autre fenêtre », « le jeu est fermé »… : orders.ts).
import type { FilmKit, FilmScene, FilmState } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import type { Game } from '@shared/types'
import { loadArt } from '../../home/useShowcase'
import { loadBigArt, loadLetters } from '../art'
import { filmShelf } from '../box'
import { filmNow } from '../clock'
import { filmColors, type FilmColors } from '../colors'
import { infosIn } from '../common'
import { cutAt, evaluate, FADE, lin, OUT, P, plan, put } from '../engine'
import { clearLayer, drawLayer, findLayer, paintArt, sizeLayer, tintLayer, type LayerParts } from '../draw'
import { hurry, idle } from '../idle'
import { lineUnder, size, type State } from '../places'
import { css, see } from '../paint'
import { rehearse } from '../rehearse'
import { checkEnd } from '../rest'
import { aimScene, film, onFilmFrame, paintNow, playScene, poseState, stopFilm } from '../run'
import { Score } from '../score'
import { Veil, veilShown } from '../veil'
import { until } from '../waits'
import { logoOf, packKit } from './kit'
import { measureHub, type HubParts } from './measure'
import { moveHub, moveWords, releaseHub, type StageNodes } from './move'

/** Ce que App.tsx dit du hub. */
interface HubSetting {
  style: StageStyle
  /** Le fond animé est « Ondes », et rien ne le cache : il sait devenir un trait. */
  gathers: boolean
  /** Le fond est clair ou chargé (image du jeu, lampe à lave…) : une ombre douce derrière les infos. */
  scrim: boolean
}

const word = (name: string): HTMLElement => document.querySelector<HTMLElement>(`[data-film-word="${name}"]`)!
/** Les moments où le reste du hub (légendes, badges…) est là aussi. */
const HOME: State[] = ['hub', 'stage', 'back']
/** « Jouer » choisi directement dans le hub : la boîte vient d'abord sur le devant, puis part (ms). */
const FIRST_STEP_MS = 230
/** Une grande image ou des lettres pas encore prêtes au moment de lancer : on les attend au plus ce temps (ms). */
const PROPS_WAIT_MS = 450
/** …et au bout de celui-ci, on se dépêche (la boîte est déjà en route : pas tout de suite, une image sauterait). */
const PATIENCE_MS = 200

class HubDirector {
  setting: HubSetting = { style: 'line', gathers: false, scrim: false }
  private layer: LayerParts | null = null
  private words: (StageNodes & { scrim: HTMLElement }) | null = null
  private parts: HubParts | null = null
  private veil: Veil | null = null
  private game: Game | null = null
  private colors: FilmColors | null = null
  private art: FilmKit['art'] = { hero: null, coverFile: null }
  /** Les affaires du jeu (couleurs, grande image, lettres) : en route, prêtes, ou impossibles à avoir. */
  private props: 'coming' | 'ready' | 'none' = 'none'
  /** Ce qui est préparé : quel jeu, avec quel logo, pour quelle taille d'écran… (voir `prepare`) */
  private made = ''
  /** Les infos affichées sont encore celles du jeu d'avant (on vient de s'arrêter sur un autre). */
  private waiting = false
  /** La suite d'une scène à peine commencée. */
  private soon: { at: number; scene: FilmScene } | null = null
  /** « Jouer » (ou « Reprendre ») est choisi, et rien ne l'a annulé depuis. */
  private going = false
  /** La valise du rideau, en train d'être préparée ou déjà envoyée. */
  private kit: Promise<boolean> | null = null
  focus = 0

  /** Le hub est là, avec son calque. Rend de quoi tout défaire. */
  mount(): () => void {
    this.layer = findLayer()
    this.words = { eyebrow: word('eyebrow'), info: word('info'), back: word('back'), scrim: word('scrim') }
    sizeLayer()
    if (this.setting.style === 'title') {
      this.veil = new Veil(this.layer.veil as HTMLCanvasElement)
      this.veil.resize()
    }
    const stopFrame = onFilmFrame((t) => this.paint(t))
    const resized = (): void => {
      sizeLayer()
      this.veil?.resize()
      this.measureAgain()
    }
    window.addEventListener('resize', resized)
    return () => {
      stopFrame()
      window.removeEventListener('resize', resized)
      if (film.on) this.finish()
      this.veil?.dispose()
      this.veil = null
      this.layer = null
      this.game = null
      this.made = ''
      this.props = 'none'
    }
  }

  private paint(t: number): void {
    const { layer, words } = this
    if (!layer || !words) return
    drawLayer(layer, t, false)
    if (see(layer.veil, veilShown() ? 1 : 0)) this.veil?.draw(t)
    moveHub(this.parts, this.setting.gathers)
    moveWords(words)
    see(words.scrim, this.setting.scrim ? P.sh : 0)
    // (le reste du hub, légendes, badges et poignée « Menu », n'est là qu'avec « Jouer »)
    const coming = film.scene === 'home' || film.scene === 'wake'
    document.documentElement.classList.toggle('film-away', (coming || !HOME.includes(film.state)) && P.pa < 0.5)
    if (this.soon && t >= this.soon.at) {
      const { scene } = this.soon
      this.soon = null
      void this.go(scene)
    }
  }

  /** L'animation tient déjà ce jeu (sur le devant, ou en route). */
  holds(gameId: string): boolean {
    return film.on && film.gameId === gameId && film.state !== 'hub'
  }

  /** Prend l'image. `waiting` : les infos affichées ne sont pas encore les siennes. Faux : le hub n'est pas prêt (rien n'a changé). */
  take(game: Game, waiting = film.on && this.waiting): boolean {
    const { layer } = this
    const shelf = filmShelf()
    if (!layer || !shelf) return false
    const parts = film.on ? this.parts : measureHub()
    if (!parts) return false
    this.waiting = waiting
    if (!film.on) {
      this.parts = parts
      this.sizeWords()
    }
    this.prepare(game, parts, !film.on)
    film.style = this.setting.style
    film.gameId = game.id
    shelf.setFilmed(true)
    document.documentElement.classList.add('film-on')
    return true
  }
  /** Rend le hub à lui-même. */
  finish(): void {
    this.soon = null
    this.kit = null
    stopFilm()
    filmShelf()?.setFilmed(false)
    if (this.layer) clearLayer(this.layer)
    releaseHub(this.parts, this.words)
    if (this.words) see(this.words.scrim, 0)
    this.parts = null
    document.documentElement.classList.remove('film-on', 'film-away')
  }

  /** Le carrousel ne bouge plus : l'animation de ce jeu est préparée maintenant, dans les temps morts. `stop` : le joueur fait autre chose. */
  async warm(game: Game, stop: () => boolean): Promise<void> {
    const busy = (): boolean => film.on || !this.layer || stop()
    await idle()
    const parts = busy() ? null : measureHub()
    if (!parts) return
    this.waiting = false
    this.prepare(game, parts, true)
    await until(() => this.props !== 'coming' || busy(), 5000)
    if (!busy()) await rehearse(this.layer!, this.setting.style, busy)
  }

  /**
   * Les affaires de ce jeu : ses couleurs, et selon l'animation sa grande image ou ses lettres. Refaites seulement si quelque
   * chose a changé. `again` : s'il manquait quelque chose la dernière fois (coupure d'Internet…), on réessaie.
   */
  private prepare(game: Game, parts: HubParts, again = false): void {
    const { style } = this.setting
    const logo = style === 'title' && !this.waiting ? logoOf(parts, game.name) : null
    const made = JSON.stringify([style, game.id, game.coverFile, window.innerWidth, window.innerHeight, this.waiting, logo && [logo.url, logo.look, Math.round(size.logoW), Math.round(size.logoH)]])
    if (this.made === made && !(again && this.props === 'none')) return
    this.made = made
    this.game = game
    this.kit = null
    this.props = 'coming'
    // (le logo affiché est encore celui d'un autre jeu : on attend le sien, `infosReady`)
    if (this.waiting) return
    void this.load(game, logo, () => this.made === made && !!this.layer)
      .catch(() => false)
      .then((ok) => {
        if (this.made === made) this.props = ok ? 'ready' : 'none'
      })
  }
  /** `current` : ce jeu est toujours celui qu'on prépare. Rend faux s'il manque quelque chose (un logo qui ne se lit pas…). */
  private async load(game: Game, logo: FilmKit['logo'] | null, current: () => boolean): Promise<boolean> {
    const { style } = this.setting
    const art: FilmKit['art'] = { hero: null, coverFile: game.coverFile ?? null }
    const colors = await filmColors(game)
    if (style === 'drape') art.hero = (await loadArt(game.id)).hero
    const picture = style === 'drape' ? await loadBigArt(art) : null
    const letters = logo && (await loadLetters(logo, size.logoW, size.logoH))
    if (!current()) return false
    this.colors = colors
    this.art = art
    tintLayer(this.layer!, colors.halo)
    paintArt(this.layer!, picture)
    if (style !== 'title') return true
    if (!letters || !this.veil) return false
    await this.veil.setLetters(letters, colors.tint, idle)
    return true
  }
  /**
   * Tout est prêt pour ce jeu (presque toujours depuis longtemps) ; sinon on attend, au plus `most` ms. Faux : pas à temps, ou
   * impossible. L'animation montrerait l'image ou le NOM D'UN AUTRE JEU : un simple passage par le noir la remplace.
   * `patience` : si le joueur attend, le temps qu'on laisse aux temps morts avant de se dépêcher (ms). Un PC lent n'en a presque pas.
   */
  async dressed(most: number, patience = most): Promise<boolean> {
    const came = (): boolean => this.props !== 'coming'
    if (!(await until(came, patience)) && patience < most) {
      hurry(true)
      await until(came, most - patience)
      hurry(false)
    }
    return this.props === 'ready'
  }

  /** « Infos » et « Retour » ont la hauteur de « Jouer » : les trois mots sont sur la même ligne. */
  private sizeWords(): void {
    if (!this.words || !this.parts) return
    for (const node of [this.words.info, this.words.back]) css(node, 'height', `${this.parts.play.h}px`)
    const u = this.parts.play.h / size.playH
    size.info = this.words.info.offsetWidth / u
    size.back = this.words.back.offsetWidth / u
  }
  /** Quelque chose a changé de taille (fenêtre, langue, téléchargement qui avance…) : on repart des nouvelles mesures. */
  measureAgain(): void {
    if (!film.on) return
    const parts = measureHub()
    if (!parts) return
    this.parts = parts
    this.kit = null
    this.sizeWords()
    // (en route vers le carrousel, un autre jeu est peut-être déjà choisi)
    if (this.game && film.state !== 'hub') this.prepare(this.game, parts)
    if (film.scene) aimScene(this.focus)
    else poseState(film.state, this.focus)
    paintNow()
    // (la valise est refaite quand plus rien ne change : un téléchargement qui avance change le texte sans arrêt)
    window.clearTimeout(this.repack)
    this.repack = window.setTimeout(() => {
      if (film.on && !film.scene && (film.state === 'stage' || film.state === 'back')) void this.packed()
    }, 400)
  }
  private repack = 0

  /** La suite d'une scène (la même promesse, si elle est relancée en route). */
  private whenDone = new Map<FilmScene, () => void>()
  /** Joue une scène à partir de ce qui est à l'écran. */
  async go(scene: FilmScene, then?: () => void): Promise<void> {
    // (tout sauf l'avant-lancement remplace la suite prévue ; tout sauf le départ l'annule)
    if (scene !== 'pre') this.soon = null
    if (scene !== 'pre' && scene !== 'launch') this.going = false
    // (annulé alors que la boîte vient seulement sur le devant : elle va déjà à l'avant-lancement, on la laisse finir)
    if (scene === 'cancel' && film.scene === 'pre') return
    if (then) this.whenDone.set(scene, then)
    if (!(await playScene(scene, film.state === 'back' || film.state === 'still'))) return
    checkEnd(film.state, film.style, this.focus)
    const next = this.whenDone.get(scene)
    this.whenDone.delete(scene)
    if (film.state === 'stage' || film.state === 'back') void this.packed()
    next?.()
  }

  /** Avant-lancement. `waiting` : les infos du jeu ne sont pas encore là (on vient de s'arrêter dessus). */
  open(game: Game, waiting: boolean, failed: () => void): void {
    const fresh = !film.on
    if (!this.take(game, waiting)) return failed()
    if (fresh) poseState('hub')
    this.focus = 0
    void this.go('pre')
    if (waiting) {
      cutLine()
      evaluate(filmNow())
    }
    paintNow()
  }
  /** L'avant-lancement est là, sans animation (retour au hub pendant une partie, quand le rideau n'a pas pu l'amener). */
  show(game: Game): void {
    if (!this.take(game)) return
    this.focus = 0
    poseState('back')
    paintNow()
  }
  /** Un autre jeu est choisi pendant que le hub revient : le nom dessiné à part (« Le titre ») s'efface avec les infos. */
  nameLeaves(): void {
    if (film.on && P.vt > 0.003) plan('vt', 0, filmNow(), 90, lin)
  }
  /** Les infos du jeu viennent d'arriver, ou ont changé. */
  infosReady(): void {
    if (!film.on) return
    const { waiting } = this
    this.waiting = false
    this.measureAgain()
    if (waiting && !size.gauge) plan('ta', 1, filmNow() + 60, 300, FADE)
  }
  /** Retour au carrousel. */
  close(then: () => void): void {
    if (!film.on) return then()
    void this.go('preOut', () => {
      this.finish()
      then()
    })
  }

  /** « Jouer » : tout part vers l'image du chargement. Faux : ce n'est pas possible d'ici (un simple fondu le fera). */
  async launch(game: Game): Promise<boolean> {
    const fresh = !film.on
    if (!this.take(game)) return false
    this.going = true
    if (fresh) {
      poseState('hub')
      void this.go('pre')
      paintNow()
    }
    if (!(await this.dressed(PROPS_WAIT_MS, PATIENCE_MS))) return false
    if (!this.going || !film.on || film.gameId !== game.id) return false
    if (fresh) this.soon = { at: filmNow() + FIRST_STEP_MS, scene: 'launch' }
    else void this.go('launch')
    paintNow()
    return true
  }
  /** « Reprendre » : le jeu va revenir. `game` : demandé du carrousel, sans avant-lancement. Faux : pas possible d'ici. */
  async leave(game: Game | null): Promise<boolean> {
    const fresh = !film.on
    if (fresh ? !game || !this.take(game) : film.state !== 'back' && film.state !== 'stage') return false
    if (fresh) {
      this.going = true
      poseState('hub')
      void this.go('pre')
      paintNow()
      if (!(await this.dressed(PROPS_WAIT_MS, PATIENCE_MS))) return false
      if (!this.going || !film.on) return false
      this.soon = { at: filmNow() + FIRST_STEP_MS, scene: 'leave' }
    } else if (this.props === 'none') return false
    else void this.go('leave')
    paintNow()
    return true
  }

  /** La valise du rideau, envoyée dès qu'elle est prête (une seule fois). */
  packed(): Promise<boolean> {
    const kit = (this.kit ??= this.pack())
    // (pas possible cette fois : la prochaine demande réessaiera)
    void kit.then((sent) => {
      if (!sent && this.kit === kit) this.kit = null
    })
    return kit
  }
  private async pack(): Promise<boolean> {
    if (!(await this.dressed(6000))) return false
    const { game, parts, colors, art } = this
    if (!game || !parts || !colors || !film.on) return false
    const kit = await packKit(film.style, game, parts, colors, art)
    if (!kit || this.game !== game) return false
    window.api.sendFilmKit(kit)
    return true
  }
  /** L'image d'arrivée est là : plus rien ne bouge. */
  async arrived(state: FilmState, most: number): Promise<boolean> {
    // (annulé en route : on ne l'attend plus)
    const dropped = (): boolean => !film.on || (film.state !== state && !this.soon)
    const there = (): boolean => film.state === state && !film.scene && !this.soon
    await until(() => dropped() || there(), most)
    return !dropped() && there()
  }

  /** Un autre mot est choisi : le trait glisse jusqu'à lui. */
  moveFocus(index: number): void {
    this.focus = index
    if (!film.on || (film.state !== 'stage' && film.state !== 'back')) return
    const t = filmNow()
    const line = lineUnder('stage', index)
    plan('tx', line.x, t, 460, OUT)
    plan('tw', line.w, t, 460, OUT)
    if (size.gauge) plan('ta', index === 0 ? 0 : 1, t, 200, FADE)
  }
  /** La grande fiche du jeu s'ouvre par-dessus (« Infos ») : les infos s'effacent ; elles reviennent avec elle. */
  setCovered(on: boolean): void {
    if (!film.on || (film.state !== 'stage' && film.state !== 'back')) return
    const t = filmNow()
    evaluate(t)
    cutAt(t)
    if (on) {
      for (const name of ['la', 'fa', 'pa', 'ta']) plan(name, 0, t, 170, FADE)
      plan('inf', 0, t, 150, lin)
    } else {
      infosIn(new Score(t, false), 'stage', 160)
      if (!size.gauge || this.focus > 0) plan('ta', 1, t + 240, 300, FADE)
    }
  }
}

/** Le trait attend. */
function cutLine(): void {
  put('ta', 0)
}

export const hubDirector = new HubDirector()
