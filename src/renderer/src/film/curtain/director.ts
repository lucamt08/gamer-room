// LE METTEUR EN SCÈNE DU RIDEAU. Le rideau (une autre fenêtre, main/curtain.ts) prend la suite du hub : il montre la même
// image que lui, attend que le jeu soit prêt et s'ouvre dessus ; plus tard, il se referme et rend l'image au hub. Il fait ce
// que le processus principal lui demande (main/film/), avec la valise que le hub a préparée (hub/kit.ts).
//
// Sa page est transparente : pendant qu'il s'ouvre ou se referme, c'est le vrai jeu qu'on voit au travers. Au retour du hub, c'est la
// photo du jeu, encore figé : il s'ouvre dessus, et elle s'efface une fois le jeu revenu dessous.
import type { FilmAnswer, FilmCue, FilmKit, FilmShot, FilmText } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import { loadBigArt, loadLetters } from '../art'
import { filmNow } from '../clock'
import { statusOut } from '../common'
import { clearLayer, drawLayer, findLayer, paintArt, sizeLayer, tintLayer, type LayerParts } from '../draw'
import { cutAt, evaluate, FADE, OUT, P, plan, put } from '../engine'
import { nobody } from '../idle'
import type { Letters } from '../letters'
import { clamp, css, px, see } from '../paint'
import { hub, scr, size } from '../places'
import { checkEnd, liftNow, rest } from '../rest'
import { film, givePlan, onFilmFrame, paintNow, playScene, poseState, stopFilm, takePlan } from '../run'
import { fitShot, readShot } from '../../readShot'
import { Score } from '../score'
import { Veil, veilShown } from '../veil'
import { drawn, until, wait } from '../waits'

/** Ce que la page du rideau montre. */
export interface CurtainShow {
  /** L'animation tient le rideau. (Sinon : son contenu d'origine, CurtainApp.tsx.) */
  held: boolean
  /** C'est l'image de l'attente : le jeu démarre, ou il se ferme. */
  waiting: boolean
  text: FilmText | null
}
export const NOTHING: CurtainShow = { held: false, waiting: false, text: null }

/** Une photo de la boîte, posée dans la page. */
interface Photo {
  node: HTMLCanvasElement
  shot: FilmShot
}
/** Une valise déballée : tout est lu et calculé, il ne reste qu'à le poser. */
interface Bag {
  kit: FilmKit
  photos: Photo[]
  name: HTMLElement
  art: HTMLCanvasElement | null
  letters: Letters | null
}
interface Nodes {
  box: HTMLElement
  name: HTMLElement
  status: HTMLElement
  words: HTMLElement
  /** La photo du jeu figé. */
  shot: HTMLElement
}

const NO: FilmAnswer = { ok: false }
/** La pose de la boîte pendant l'attente. */
const WAITING_POSE: Record<StageStyle, FilmShot['pose']> = { line: 'slot', drape: 'poster', title: 'stage' }
/** L'image s'éteint avant un jeu qui tient l'écran à lui tout seul (main/gameScreen.ts) (ms). */
const TO_BLACK = 260
/** La photo du jeu s'efface sur le vrai jeu, reparti dessous (ms). */
const REVEAL = 180
/** (Fenêtre cachée : rien ne se dessine, on n'attend pas pour rien.) */
const shown = (): Promise<void> => Promise.race([drawn(), wait(300)])
const part = (name: string): HTMLElement => document.querySelector<HTMLElement>(`[data-film-part="${name}"]`)!

class CurtainDirector {
  private layer: LayerParts | null = null
  private nodes: Nodes | null = null
  private veil: Veil | null = null
  private bag: Promise<Bag | null> = Promise.resolve(null)
  /** La valise posée dans la page. */
  private worn: Bag | null = null
  /** Cette fenêtre est plus grande que le hub (il n'est pas en plein écran) : combien de fois. 1 : la même image, au pixel près. */
  private bigger = 1
  private tell: (show: CurtainShow) => void = () => {}
  private show = NOTHING
  /** Le petit texte ne revient plus : le rideau s'ouvre, ou passe la main. */
  private silent = true
  /** Un nouveau texte attend que l'ancien soit effacé. */
  private change: { at: number; apply: () => void } | null = null

  /** La page est là. `tell` : ce qu'elle doit montrer. Rend de quoi tout défaire. */
  mount(tell: (show: CurtainShow) => void): () => void {
    this.layer = findLayer()
    this.nodes = { box: part('box'), name: part('name'), status: part('status'), words: part('words'), shot: part('shot') }
    this.tell = tell
    sizeLayer()
    // (la valise arrive presque toujours pendant que le rideau est rangé : elle est déballée sans perdre de temps)
    nobody.looks = () => !film.on
    const stopFrame = onFilmFrame((t) => this.paint(t))
    return () => {
      stopFrame()
      nobody.looks = () => false
      this.drop()
      this.veil?.dispose()
      this.veil = null
      this.layer = null
      this.nodes = null
      this.worn = null
    }
  }

  // --- La valise ---------------------------------------------------------------------------------------------------------

  /** Une nouvelle valise : elle est déballée tout de suite, bien avant qu'on en ait besoin. */
  unpack(kit: FilmKit): void {
    this.bag = this.open(kit).catch((error: unknown) => {
      console.error('[animation de lancement] Valise illisible', error)
      return null
    })
    void this.bag.then((bag) => {
      if (bag && !film.on) this.putOn(bag)
    })
  }
  private async open(kit: FilmKit): Promise<Bag> {
    const photos = await Promise.all(
      kit.shots.map(async (shot): Promise<Photo> => {
        // (dessinée, et pas une balise d'image : les règles de sécurité de la page refusent une image née ici)
        const picture = await createImageBitmap(new Blob([shot.png], { type: 'image/png' }))
        const node = document.createElement('canvas')
        node.width = picture.width
        node.height = picture.height
        node.getContext('2d')!.drawImage(picture, 0, 0)
        picture.close()
        return { node, shot }
      })
    )
    const name = await this.nameOf(kit.logo)
    const art = kit.style === 'drape' ? await loadBigArt(kit.art) : null
    const letters = kit.style === 'title' ? await loadLetters(kit.logo, Number(kit.size.logoW), Number(kit.size.logoH)) : null
    return { kit, photos, name, art, letters }
  }
  /** Le logo du jeu, ou son nom écrit, exactement comme dans le hub. */
  private async nameOf(logo: FilmKit['logo']): Promise<HTMLElement> {
    const node = logo.url ? new Image() : document.createElement('div')
    for (const key in logo.css) node.style.setProperty(key, logo.css[key])
    if (node instanceof HTMLImageElement) {
      node.src = logo.url!
      await node.decode()
    } else {
      node.textContent = logo.look?.lines.join('\n') ?? logo.text
      if (logo.look) await document.fonts.load(`${logo.look.weight} 20px ${logo.look.family}`, logo.text).catch(() => [])
    }
    return node
  }

  /** Les affaires de ce jeu sont posées. Faux : il manque quelque chose, un simple fondu fera le passage. */
  private async wear(gameId: string): Promise<boolean> {
    const bag = await Promise.race([this.bag, wait(900).then(() => null)])
    // (« Le titre » sans lettres ne montrerait rien : ni nom, ni noir)
    if (!bag || !this.layer || bag.kit.gameId !== gameId || (bag.kit.style === 'title' && !bag.letters)) return false
    this.putOn(bag)
    return true
  }
  private putOn(bag: Bag): void {
    const { layer, nodes } = this
    const [w, h, ratio] = bag.kit.screen
    // (à un pixel près : Windows arrondit parfois autrement la taille de deux fenêtres qui couvrent le même écran)
    const same = Math.abs(w - window.innerWidth) < 2 && Math.abs(h - window.innerHeight) < 2 && ratio === window.devicePixelRatio
    const bigger = same ? 1 : window.innerHeight / h
    if (!layer || !nodes || (this.worn === bag && this.bigger === bigger)) return
    this.worn = bag
    this.bigger = bigger
    const { kit, photos } = bag
    sizeLayer()
    Object.assign(size, kit.size)
    Object.assign(hub, kit.hub)
    film.style = kit.style
    tintLayer(layer, kit.colors.halo)
    paintArt(layer, bag.art)
    const { u } = scr
    for (const { node, shot } of photos) {
      const [left, top, wide, high] = [shot.x, shot.y, shot.w, shot.h].map((n) => n * bigger)
      node.style.cssText = `left:${left}px;top:${top}px;width:${wide}px;height:${high}px;transform-origin:${shot.at.x * u - left}px ${shot.at.y * u - top}px`
    }
    nodes.box.replaceChildren(...photos.map((photo) => photo.node))
    if (kit.logo.url) {
      bag.name.style.width = `${size.logoW * u}px`
      bag.name.style.height = `${size.logoH * u}px`
    }
    bag.name.style.transformOrigin = '0 0'
    see(bag.name, 0)
    nodes.name.replaceChildren(bag.name)
    if (kit.style === 'title' && bag.letters) {
      this.veil ??= new Veil(layer.veil as HTMLCanvasElement)
      this.veil.resize()
      void this.veil.setLetters(bag.letters, kit.colors.tint)
    }
  }

  // --- L'image ----------------------------------------------------------------------------------------------------------

  private look(more: Partial<CurtainShow>): void {
    this.show = { ...this.show, ...more }
    this.tell(this.show)
  }
  /** L'animation prend le rideau. */
  private hold(waiting: boolean, text: FilmText | null = null): void {
    document.documentElement.classList.add('film-held')
    this.look({ held: true, waiting, text })
  }
  private photo: { src: string; image: Promise<HTMLImageElement | null> } | null = null
  /** Lit une photo du jeu (une seule fois : d'avance, ou au moment de la poser). */
  private readPhoto(src: string): Promise<HTMLImageElement | null> {
    if (this.photo?.src !== src) this.photo = { src, image: readShot(src) }
    return this.photo.image
  }
  /** Pose la photo du jeu tout au fond (rien : l'enlève). Faux : il n'y en a pas. */
  private async setPhoto(src?: string): Promise<boolean> {
    const box = this.nodes?.shot
    if (!src) {
      this.photo = null
      box?.replaceChildren()
      return false
    }
    const image = await Promise.race([this.readPhoto(src), wait(1500).then(() => null)])
    if (!box || !image) return false
    fitShot(image)
    box.style.opacity = '1'
    box.replaceChildren(image)
    return true
  }

  /** Elle le rend : son contenu d'origine revient. */
  drop(): void {
    void this.setPhoto()
    if (!this.show.held) return
    stopFilm()
    this.silent = true
    this.change?.apply()
    this.change = null
    if (this.layer) clearLayer(this.layer)
    if (this.nodes) for (const node of [this.nodes.box, this.nodes.status]) see(node, 0)
    if (this.worn) see(this.worn.name, 0)
    document.documentElement.classList.remove('film-held')
    this.look({ held: false, waiting: false, text: null })
  }

  private paint(t: number): void {
    const { layer, nodes } = this
    if (!layer || !nodes || !this.show.held) return
    if (this.change && t >= this.change.at) this.changed(t)
    drawLayer(layer, t, true)
    if (see(layer.veil, veilShown() ? 1 : 0)) this.veil?.draw(t)
    this.moveBox(nodes.box)
    if (this.worn) this.moveName(this.worn.name)
    if (see(nodes.status, P.sa)) {
      css(nodes.status, 'transform', `translate3d(${px(P.sx * scr.u)}px,${px(P.sy * scr.u)}px,0)`)
      nodes.status.classList.toggle('is-left', P.sal > 0.5)
      nodes.words.classList.toggle('is-live', see(nodes.words, P.can) && P.can > 0.5)
    }
  }
  private moveBox(box: HTMLElement): void {
    const { u } = scr
    const y = P.by + liftNow()
    // (hors de l'écran : pas dessinée)
    if (!see(box, P.bk > 0.5 && y > -P.bh && y < 1440 + P.bh ? P.ba : 0)) return
    // Dans la fente, on ne voit que ce qui dépasse
    css(box, 'clip-path', P.sl > 0.5 ? `inset(0 0 ${px((1440 - P.ty - P.th / 2) * u)}px 0)` : 'none')
    const pose = P.bry > 5.5 ? 'stage' : WAITING_POSE[film.style]
    for (const { node, shot } of this.worn?.photos ?? []) {
      if (!see(node, shot.pose === pose ? 1 : 0)) continue
      const { at } = shot
      const k = P.bh / at.h
      css(node, 'transform', `translate3d(${px((P.bx - at.x) * u)}px,${px((y - at.y) * u)}px,0)${Math.abs(k - 1) < 1e-4 ? '' : ` scale(${k.toFixed(5)})`}`)
    }
  }
  private moveName(name: HTMLElement): void {
    // (« Le titre » : le voile dessine les lettres lui-même)
    if (!see(name, P.la * clamp((1 - P.vt) * 2), !film.scene)) return
    const { u } = scr
    const k = P.ls * (this.worn?.kit.logo.url ? 1 : this.bigger)
    css(name, 'transform', `translate3d(${px(P.lx * u)}px,${px((P.ly + liftNow()) * u)}px,0)${k === 1 ? '' : ` scale(${k.toFixed(4)})`}`)
  }

  // --- Le petit texte ----------------------------------------------------------------------------------------------------

  /** L'attente commence : le texte arrive, et la lumière respire. */
  private startWaiting(at: number): void {
    this.silent = false
    const { sx, sy, sal } = rest('load', film.style)
    for (const [name, value] of Object.entries({ sx, sy, sal })) plan(name, value, at - 1, 0)
    plan('sa', 1, at, 340, FADE)
    if (P.tpu < 0.5) plan('tpu', 1, Math.max(at - 120, filmNow()), 340, FADE)
    this.setPercent(this.percent)
    this.setWords(this.words, at)
  }
  /** Un autre texte : l'ancien s'efface d'abord. `onlyNumber` : seul un nombre a changé (« 12 % »), il change sur place. */
  changeText(apply: () => void, onlyNumber = false): void {
    const t = filmNow()
    if (!film.on || P.sa < 0.05 || (onlyNumber && !this.change)) {
      this.change = null
      return apply()
    }
    // (il est déjà en train de s'effacer pour de bon : le nouveau est posé quand il a disparu)
    if (!this.change && !this.silent) plan('sa', 0, t, 140, FADE)
    this.change = { at: this.change?.at ?? t + 142, apply }
  }
  private changed(t: number): void {
    this.change?.apply()
    this.change = null
    if (!this.silent) plan('sa', 1, t + 30, 240, FADE)
  }
  private words = 1200
  /** Les mots sous le texte (« Annuler »…) : dans `after` ms si l'attente dure encore. null : aucun. */
  setWords(after: number, from = filmNow()): void {
    this.words = after
    if (this.silent || !film.on) return
    if (P.can < 0.99) plan('can', 1, from + after, 300, FADE)
  }
  private percent: number | undefined
  /** L'avancement d'une mise à jour (0 à 100) : le trait se remplit. undefined : on ne sait pas, il respire. */
  setPercent(percent: number | undefined): void {
    this.percent = percent
    if (this.silent || !film.on) return
    const t = filmNow()
    if (percent === undefined) {
      if (P.tp < 0) return
      plan('tpu', 1, t, 300, FADE)
      plan('tp', -1, t + 310, 0)
    } else {
      if (P.tp < 0) plan('tp', 0, t, 0)
      plan('tp', clamp(percent / 100), t + 1, 600, OUT)
      plan('tpu', 0, t, 300, FADE)
    }
  }

  // --- Les ordres --------------------------------------------------------------------------------------------------------

  async obey(cue: FilmCue): Promise<FilmAnswer> {
    if (!this.layer) return NO
    if (cue.do === 'pose') {
      if (!(await this.wear(cue.gameId))) return NO
      const photo = await this.setPhoto(cue.photo)
      this.silent = true
      this.hold(cue.state === 'load')
      const bigger = this.bigger !== 1
      if (cue.plan && !bigger) takePlan(cue.state, cue.plan)
      else poseState(cue.state)
      if (cue.lit) {
        put('va', 1)
        plan('va', 0, filmNow() + 60, 520, FADE)
      }
      paintNow()
      if (cue.state === 'load') this.startWaiting(filmNow() + (cue.lit ? 520 : 240))
      await shown()
      return { ok: true, bigger, photo }
    }
    if (cue.do === 'empty' || cue.do === 'black') {
      // (« vide » : il va se refermer sur le jeu. Il lui faut sa valise.)
      if (cue.do === 'empty' && !(await this.wear(cue.gameId))) return NO
      const photo = cue.do === 'empty' && (await this.setPhoto(cue.photo))
      this.silent = true
      if (cue.do === 'black' && cue.slowly && film.on) {
        plan('va', 1, filmNow(), TO_BLACK, FADE)
        paintNow()
        await wait(TO_BLACK + 20)
      }
      this.hold(false)
      poseState(cue.do === 'empty' ? 'game' : 'black')
      paintNow()
      if (cue.do === 'black') void this.setPhoto() // (cachée par le noir : elle ne sert plus)
      await shown()
      // (plus rien ne bouge : rien ne se redessine)
      if (film.state === (cue.do === 'empty' ? 'game' : 'black')) stopFilm()
      return { ok: true, photo }
    }
    if (cue.do === 'play') {
      if (cue.gameId && !(await this.wear(cue.gameId))) return NO
      const waits = cue.scene === 'close'
      this.silent = !waits
      this.hold(waits, cue.text ?? null)
      const played = playScene(cue.scene, true)
      if (waits) this.startWaiting(film.end - 160)
      paintNow()
      // (« Quitter » : dès qu'on ne voit plus le jeu, il peut se fermer, pendant que l'animation se termine)
      if (waits) await until(() => P.ga < 0.5, 2000)
      else if (!(await played)) return NO
      if (waits) await shown()
      else checkEnd(film.state, film.style)
      return { ok: true, state: film.state, bigger: this.bigger !== 1 }
    }
    if (cue.do === 'give') {
      // (toujours une image qui ne bouge plus)
      await until(() => !film.scene, 2500)
      if (!film.on) return NO
      this.silent = true
      const t = filmNow()
      evaluate(t)
      cutAt(t)
      const end = t + statusOut(new Score(t, true), 0)
      while (filmNow() < end) await wait(8)
      evaluate(filmNow())
      return { ok: true, state: film.state, plan: givePlan() }
    }
    if (cue.do === 'photo') return { ok: (await this.readPhoto(cue.src)) !== null }
    if (cue.do === 'reveal') {
      const box = this.nodes?.shot
      if (!box) return NO
      // (invisible pour de bon AVANT l'animation : à sa fin, rien ne revient le temps d'une image)
      box.style.opacity = '0'
      await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: REVEAL }).finished
      void this.setPhoto()
      return { ok: true }
    }
    if (cue.do === 'clear') {
      this.drop()
      return { ok: true }
    }
    return NO
  }
}

export const curtainDirector = new CurtainDirector()

/** Écoute les ordres et les valises. Rend de quoi arrêter. */
export function listenToCues(): () => void {
  const stopKit = window.api.onFilmKit((kit) => curtainDirector.unpack(kit))
  const stopCue = window.api.onFilmCue((cue) => {
    void curtainDirector
      .obey(cue)
      .catch((error: unknown): FilmAnswer => {
        console.error('[animation de lancement]', error)
        return NO
      })
      .then((answer) => window.api.filmReply({ id: cue.id, ...answer }))
  })
  return () => {
    stopKit()
    stopCue()
  }
}
