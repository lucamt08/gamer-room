// LE PASSAGE DE L'IMAGE d'une fenêtre à l'autre, pour les animations de lancement choisies dans les Paramètres : du hub au
// rideau, du rideau au jeu, et retour. (L'animation d'origine, elle, est dans curtain.ts.)
//
// Le hub et le rideau savent dessiner la même chose (renderer/src/film/). Celui qui a fini s'arrête sur une image fixe et
// donne sa « partition » ; l'autre dessine cette même image SANS qu'on le voie, et le dit ; alors seulement on les échange.
// Le passage ne se voit pas. Devant le jeu, la page du rideau est transparente : il s'ouvre et se referme vraiment sur lui.
//
// Un jeu FIGÉ (presque tous) est remplacé par sa photo (gamePhoto.ts), au fond du rideau, et le fond noir passe entre les deux
// (curtainBacking.ts) : rien ne peut gêner l'animation, ni un jeu qui prend toute la carte graphique, ni un écran ralenti par un jeu
// arrêté. À l'aller, le rideau se referme sur elle. Au RETOUR, il s'ouvre dessus : le jeu ne se réveille qu'ensuite, dessous, et elle
// s'efface sur lui quand il est vraiment revenu.
//
// Chaque fonction rend FAUX quand ce n'est pas possible (rien n'est prêt, fenêtre trop lente, animation d'origine choisie…) :
// gameLauncher.ts fait alors comme toujours, avec les fondus de curtain.ts. Une animation ratée ne doit jamais empêcher de
// jouer, ni laisser le joueur devant un écran vide.
import type { BrowserWindow } from 'electron'
import type { FilmAnswer, FilmOrder, FilmScene } from '@shared/film'
import { curtainTools as tools, isGameOverCurtain } from '../curtain'
import { hideBacking, isGameShaded, keepBackingUnder, placeBacking, shadeGame } from '../curtainBacking'
import { getHub } from '../hub'
import * as wm from '../windowManager'
import { askFilm, NO } from './askFilm'
import { filmStyle } from './filmChoice'
import { lastKit } from './filmKit'

/** Hub dans une petite fenêtre : le rideau montre la même image en plus grand. On passe de l'un à l'autre par un fondu (ms). */
const BIGGER_FADE_MS = 320
/** Un autre programme est à l'écran quand le jeu se ferme : le noir le recouvre en fondu (ms). */
const BLACK_FADE_MS = 240
/** L'image du rideau s'allume dans le noir : le temps qu'elle se voie (ms). */
const LIT_MS = 420
/** Le temps que Windows montre vraiment une image dessinée (ms). */
const ON_SCREEN_MS = 40
/** Le jeu a disparu depuis ce temps : le rideau le dit (ms). (Un jeu qui change de fenêtre la rouvre avant.) */
const GONE_MS = 900
/**
 * Le temps que Windows montre vraiment une fenêtre qu'on vient d'afficher. Compter sur le rideau avant montrerait ce qu'il y a derrière
 * lui : le bureau. On l'affiche donc EN AVANCE, invisible (prepare), pendant que le hub joue le départ : à l'arrivée, il est plein, sans
 * rien attendre. (Il était de 330 ms : Electron faisait apparaître toute fenêtre transparente en fondu. C'est coupé, voir index.ts.)
 */
const APPEAR_MS = 120

/** Qui montre l'image en ce moment. */
let at: 'nobody' | 'hub' | 'curtain' | 'game' = 'nobody'
/** L'image que montre le rideau : celle du chargement, ou celle où il passe la main au hub pendant une partie. */
let image: 'load' | 'still' = 'load'
/** Celle du chargement raconte aussi la fin d'une partie (« Fermeture de… »). */
let closing = false
/** Le rideau est plus grand que le hub (voir BIGGER_FADE_MS). */
let bigger = false
let gameId = ''
/** « Jouer » vient d'être choisi, l'image est encore dans le hub. */
let leavingHub = false
let abandon = (): void => {}
/** Depuis quand le rideau se voit derrière le jeu disparu (0 : il est caché). */
let bareSince = 0
/** Quand la fenêtre du rideau a été affichée (voir APPEAR_MS). */
let shownAt = 0
/** La photo du jeu figé est posée au fond du rideau. */
let onPhoto = false
/** … et la doublure noire est derrière le vrai jeu, prête s'il disparaissait pendant qu'elle s'efface. */
let backed = false

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const canPlay = (): boolean => filmStyle() !== null && tools.ready() && getHub() !== null
/** (Le rideau d'origine a repris la main entre-temps : l'animation ne tient plus rien.) */
const where = (): typeof at => ((at === 'hub' ? tools.state() === 'hidden' : tools.held()) ? at : 'nobody')
/** Le rideau est-il ce que le joueur voit ? (rien ne le cache) */
const seen = (window: BrowserWindow): boolean => window.isVisible() && !wm.isFullyCovered(tools.hwndOf(window))
/** Le hub ne prend pas tout l'écran, comme le rideau : passer de l'un à l'autre d'un coup se verrait. */
function hubIsSmaller(window: BrowserWindow): boolean {
  const hub = getHub()
  if (!hub) return true
  const [a, b] = [hub, window].map((one) => wm.getWindowScreenRect(tools.hwndOf(one)))
  return (['left', 'top', 'right', 'bottom'] as const).some((side) => Math.abs(a[side] - b[side]) > 1)
}
/** Le rideau a ce qu'il lui faut pour ce jeu. (Une autre animation choisie depuis : il jouerait encore l'ancienne.) */
function kitFits(id: string): boolean {
  const kit = lastKit()
  return kit?.gameId === id && kit.style === filmStyle()
}
/** L'animation peut-elle se refermer sur ce jeu ? */
export const filmReady = (id: string): boolean => canPlay() && kitFits(id) && where() !== 'curtain' && tools.state() !== 'covering'

/** Le hub vient d'être caché : son animation lui rend tout. */
export const restHub = (): void => void askFilm(getHub(), { do: 'clear' }, 1_000)

/** Le rideau est là, au-dessus de tout, mais invisible (et la souris le traverse) : prêt à servir. */
function prepare(window: BrowserWindow): void {
  window.setOpacity(0)
  window.setIgnoreMouseEvents(true)
  tools.fit(window)
  if (!window.isVisible()) {
    window.showInactive()
    shownAt = Date.now()
  }
  wm.setTopmost(tools.hwndOf(window), true)
}
/** Il est vraiment plein : ce qu'il y a dessous peut changer (voir APPEAR_MS). */
const solid = (): Promise<void> => wait(Math.max(0, shownAt + APPEAR_MS - Date.now()))
/** Il était prêt, et n'a pas servi. */
function putAway(window: BrowserWindow): void {
  if (window.isDestroyed() || tools.state() !== 'hidden') return
  wm.setTopmost(tools.hwndOf(window), false)
  window.hide()
  window.setIgnoreMouseEvents(false)
}

/** Le rideau s'en va d'un coup : il y a déjà la même image dessous, ou il ne montre rien. */
function leave(window: BrowserWindow): void {
  window.setOpacity(0)
  wm.setTopmost(tools.hwndOf(window), false)
  window.hide()
  window.setIgnoreMouseEvents(false)
  tools.set('hidden')
  hideBacking()
  onPhoto = false
  void askFilm(window, { do: 'clear' }, 1_000)
}

/** Le rideau ne montre plus rien devant le jeu : il passe derrière lui sans que ça se voie, et redevient noir. (null : jeu dans une fenêtre.) */
async function goBehind(window: BrowserWindow, game: wm.Hwnd | null): Promise<void> {
  at = 'game'
  onPhoto = false
  if (!game) return leave(window)
  const hwnd = tools.hwndOf(window)
  const there = wm.windowExists(game) // (déjà refermé : le rideau reste devant, le temps d'être noir)
  // (il a pris l'écran pour lui tout seul pendant ce temps-là, par-dessus le rideau : plus rien ne bouge, voir gameScreen.ts)
  const over = there && isGameOverCurtain(game)
  if (there && !over) {
    wm.setTopmost(hwnd, false)
    wm.tuckBehindGame(hwnd, game)
  }
  await askFilm(window, { do: 'black' }, 1_500)
  if (!there) wm.setTopmost(hwnd, false)
  tools.set('backdrop')
  if (over) tools.lowerOnceGiven(game)
}

/** Une scène où le jeu se voit à travers le rideau : la souris le traverse aussi (sauf s'il n'y a que sa photo), et la doublure noire reste prête. */
async function playOverGame(window: BrowserWindow, order: FilmOrder): Promise<FilmAnswer> {
  const hwnd = tools.hwndOf(window)
  window.setIgnoreMouseEvents(!isGameShaded())
  const guard = setInterval(() => keepBackingUnder(hwnd), 16)
  const answer = await askFilm(window, order, 5_000)
  clearInterval(guard)
  if (!window.isDestroyed()) window.setIgnoreMouseEvents(false)
  return answer
}

/** Du hub au rideau. `give` : la réponse du hub, arrivé à son image fixe. `photo` : celle du jeu, à glisser dessous. */
async function toCurtain(state: 'load' | 'still', give: FilmAnswer, wanted: () => boolean, photo?: string): Promise<boolean> {
  const window = tools.window()
  // Invisible d'abord, au-dessus de tout, avec la même image déjà dessinée… puis on échange
  prepare(window)
  const posed = await askFilm(window, { do: 'pose', state, gameId, plan: give.plan, photo }, 3_000)
  if (posed.ok) await solid()
  if (!posed.ok || !wanted()) {
    leave(window)
    return false
  }
  at = 'curtain'
  image = state
  closing = false
  bigger = !!posed.bigger
  onPhoto = !!posed.photo
  tools.set('covering')
  window.setIgnoreMouseEvents(false)
  if (bigger) await tools.fade(window, 0, 1, BIGGER_FADE_MS)
  else window.setOpacity(1)
  await wait(ON_SCREEN_MS)
  return true
}

/**
 * Le hub n'est pas devant ce jeu (choisi dans la recherche…), ou il n'est pas prêt : l'écran passe au noir, le hub va s'y
 * mettre dessous, et l'image du rideau s'allume. Elle est alors là comme si le hub l'avait donnée.
 */
async function throughBlack(state: 'load' | 'still', wanted: () => boolean, photo?: string): Promise<boolean> {
  const window = tools.window()
  prepare(window)
  if (!(await askFilm(window, { do: 'black' }, 1_500)).ok || !wanted()) {
    leave(window)
    return false
  }
  // (à partir d'ici, une annulation attend son tour : l'image sera là, et elle rentrera d'elle-même dans le hub)
  at = 'curtain'
  image = state
  closing = false
  tools.set('covering')
  window.setIgnoreMouseEvents(false)
  await tools.fade(window, 0, 1, BLACK_FADE_MS)
  await solid()
  const packed = kitFits(gameId) || (await askFilm(getHub(), { do: 'pose', state, gameId, pack: true }, 5_000)).ok
  const posed = packed ? await askFilm(window, { do: 'pose', state, gameId, lit: true, photo }, 3_000) : NO
  if (!posed.ok) return false
  bigger = !!posed.bigger
  onPhoto = !!posed.photo
  await wait(LIT_MS)
  return true
}

/** Du rideau au hub, qui joue la suite. `show` : montre le hub (sous le rideau) et lui dit où en est la partie. */
async function toHub(state: 'load' | 'still' | 'black', scene: FilmScene, show?: () => void): Promise<boolean> {
  const window = tools.window()
  wm.putOnTop(tools.hwndOf(window)) // (le hub va se montrer : dessous)
  tools.set('covering')
  hideBacking()
  const giving = state === 'black' ? NO : askFilm(window, { do: 'give' }, 4_000)
  show?.()
  const give = await giving
  const posed = await askFilm(getHub(), { do: 'pose', state, gameId, plan: bigger ? undefined : give.plan }, 4_000)
  if (!posed.ok) return false
  await wait(ON_SCREEN_MS)
  if (bigger || hubIsSmaller(window)) await tools.fade(window, 1, 0, BIGGER_FADE_MS)
  leave(window)
  at = 'hub'
  await askFilm(getHub(), { do: 'play', scene }, 1_000)
  return true
}

/** « Jouer » : le hub joue le départ, puis le rideau montre l'image du chargement, et prend la main. `wanted` : pas annulé. */
export async function filmLaunch(id: string, wanted: () => boolean): Promise<boolean> {
  at = 'nobody'
  if (!canPlay()) return false
  at = 'hub'
  gameId = id
  leavingHub = true
  const ready = tools.window()
  prepare(ready)
  const dropped = new Promise<FilmAnswer>((resolve) => (abandon = () => resolve(NO)))
  const give = await Promise.race([askFilm(getHub(), { do: 'handover', state: 'load' }, 5_000), dropped])
  const done = wanted() && (await tools.enqueue(() => (give.ok ? toCurtain('load', give, wanted) : throughBlack('load', wanted))))
  leavingHub = false
  if (!done) {
    putAway(ready)
    if (wanted()) at = 'nobody'
    return false
  }
  if (wanted()) {
    const window = tools.window()
    wm.bringToFront(tools.hwndOf(window))
    window.focus()
  }
  return true
}

/** « Reprendre » : le hub, encore là sous le rideau, va se cacher. Le jeu, figé dessous, ne doit pas se retrouver sous le rideau transparent. */
export function filmShade(game: wm.Hwnd): void {
  if (where() !== 'curtain' || image !== 'still' || !onPhoto) return // (comme filmReopen, qui l'enlève)
  const window = tools.window()
  shadeGame(tools.hwndOf(window), game, window.getBounds())
}

/**
 * « Reprendre » : le rideau s'ouvre sur la photo du jeu, toujours figé derrière. (Hub déjà caché.) `game` : sa fenêtre, si elle prend
 * l'écran (ni réduite, ni petite). Faux : pas de photo, il s'ouvrira sur le vrai jeu (filmOpen).
 */
export async function filmReopen(game: wm.Hwnd | null): Promise<boolean> {
  if (where() !== 'curtain' || image !== 'still' || !onPhoto) return false
  const done = await tools.enqueue(async () => {
    const window = tools.window()
    const played = await askFilm(window, { do: 'play', scene: 'reopen' }, 5_000)
    // (maintenant, sous la photo et le jeu figé : plus tard, certains jeux s'en vont dès qu'une fenêtre bouge, voir gameScreen.ts)
    if (game) placeBacking(window.getBounds(), game)
    else hideBacking()
    backed = game !== null
    return played.ok
  })
  if (!done) onPhoto = false
  return !!done
}

/** Le jeu est revenu, sous sa photo : elle s'efface sur lui, et le rideau se range derrière. (null : il est dans une fenêtre.) */
export async function filmReveal(game: wm.Hwnd | null): Promise<boolean> {
  if (where() !== 'curtain' || !onPhoto) return false
  await tools.enqueue(async () => {
    const window = tools.window()
    if (game && !backed) placeBacking(window.getBounds(), game)
    await playOverGame(window, { do: 'reveal' })
    await goBehind(window, game)
  })
  return true
}

/**
 * « Reprendre », ou fin du chargement, avec un jeu qui tient l'écran à lui tout seul (gameScreen.ts) : le rideau lui laisse la place.
 * `opened` : il montre déjà la photo du jeu (filmReopen), elle l'attend. Sinon son image s'éteint, et c'est sur du noir que le jeu revient.
 *  - D'habitude, le rideau n'est plus au-dessus de rien : Windows ne rend pas l'écran à un jeu exclusif si une fenêtre le couvre.
 *  - `above` : ce jeu-là saura passer devant tout seul. Le rideau, noir, reste au-dessus de lui jusque-là.
 *  - `over` : il vient de prendre l'écran, par-dessus le rideau, qui devient son fond sans bouger (curtain.ts).
 */
export async function filmStepAside(opened: boolean, over: wm.Hwnd | null = null, above = false): Promise<boolean> {
  if (where() !== 'curtain') return false
  return !!(await tools.enqueue(async () => {
    const window = tools.window()
    if (!opened && !over && !(await askFilm(window, { do: 'black', slowly: true }, 2_500)).ok) return false
    at = 'game'
    tools.set('backdrop')
    if (over) tools.lowerOnceGiven(over)
    else if (!above) wm.setTopmost(tools.hwndOf(window), false)
    return true
  }))
}

/** Le jeu est prêt, et il a la main : le rideau s'ouvre dessus, puis se range derrière lui. `game` : null s'il est dans une fenêtre. */
export async function filmOpen(game: wm.Hwnd | null): Promise<boolean> {
  if (where() === 'game' && tools.state() === 'backdrop') {
    // Le jeu tient l'écran à lui tout seul, et il l'a repris : le rideau est déjà sous lui (filmStepAside). On ne touche plus à AUCUNE
    // fenêtre : un tel jeu rend l'écran dès que l'une d'elles bouge, même derrière lui (Baldur's Gate 3, 25/12/2026)
    onPhoto = false
    const window = tools.window()
    if (!game) leave(window)
    // (il devait passer devant tout seul, et il est resté dessous : on ne verrait que du noir)
    else if (wm.isShownAbove(tools.hwndOf(window), game)) await tools.enqueue(() => goBehind(window, game))
    else await askFilm(window, { do: 'black' }, 1_500)
    return true
  }
  if (where() !== 'curtain') {
    at = 'nobody' // (l'animation d'origine s'en charge)
    return false
  }
  restHub()
  const done = await tools.enqueue(async () => {
    const window = tools.window()
    // (un jeu qui n'a encore rien dessiné laisse voir ce qu'il y a derrière lui : ce sera du noir)
    if (game) placeBacking(window.getBounds(), game)
    const played = await playOverGame(window, { do: 'play', scene: image === 'still' ? 'reopen' : 'open' })
    if (!played.ok) return false
    await goBehind(window, game)
    return true
  })
  if (!done) at = 'nobody'
  return !!done
}

interface CoverMore {
  /** Le menu en jeu est ouvert : c'est par-dessus lui que le rideau se referme (il montre la photo du jeu). */
  menu?: boolean
  /** Le jeu est figé, et voici sa photo : le rideau la montre à sa place. */
  photo?: string
  /**
   * Ce jeu-là tient l'écran à lui tout seul (gameScreen.ts), il doit d'abord le rendre : ceci le lui fait rendre, sous sa photo. Faux :
   * il le garde, le rideau retourne derrière lui.
   */
  take?: () => Promise<boolean>
}

/** Le rideau se referme sur le jeu : pour montrer le hub pendant la partie (`cover`), ou pour fermer le jeu (`close`). */
export async function filmCover(id: string, scene: 'cover' | 'close', game: wm.Hwnd | null, { menu, photo, take }: CoverMore = {}): Promise<boolean> {
  if (!canPlay()) return false
  // (demandé pendant que le rideau s'ouvrait encore sur ce jeu : il finit, puis il se referme)
  const done = await tools.enqueue(async () => {
    if (!filmReady(id)) return false
    const window = tools.window()
    const hwnd = tools.hwndOf(window)
    const behind = window.isVisible()
    const isThere = (): boolean => game !== null && wm.isWindowShown(game) && !wm.isMinimized(game)
    const there = isThere()
    let onShot = false
    if (behind && onPhoto) {
      // (le jeu n'est pas revenu : sa photo est toujours à l'écran, c'est sur elle qu'il se referme)
    } else if (behind && !there && !menu) {
      // Le jeu s'est réduit, ou a disparu : c'est le rideau, noir, que le joueur voit déjà
      if (!(await askFilm(window, { do: 'black' }, 1_500)).ok) return false
    } else {
      // Le rideau, vide ou avec la photo du jeu, passe devant lui : rien ne change à l'écran (jeu dans une fenêtre : il était caché)
      if (!behind) prepare(window)
      const empty = await askFilm(window, { do: 'empty', gameId: id, photo }, 2_500)
      onShot = !!empty.photo
      if (!empty.ok || (take && !onShot)) {
        if (!behind) leave(window)
        else if (empty.ok) await askFilm(window, { do: 'black' }, 1_500)
        return false
      }
      if (behind && game && there && !isGameShaded()) placeBacking(window.getBounds(), game)
      if (onShot) await wait(ON_SCREEN_MS) // (jusque-là, il était noir)
      window.setOpacity(1)
    }
    tools.set('backdrop')
    // Le jeu est figé, il ne remarque rien : le rideau lui prend la main tout de suite. Sans elle, Windows refuse parfois de le laisser
    // passer devant (voir putOnTop) ; et c'est toujours la main de Gamer Room quand le hub arrivera dessous.
    if (onShot && !take) wm.bringToFront(hwnd)
    wm.putOnTop(hwnd, there ? game : null)
    if (take) {
      await solid()
      if (!(await take())) {
        await goBehind(window, game)
        return false
      }
    }
    if (onShot && isThere()) shadeGame(hwnd, game!, window.getBounds())
    const text = scene === 'close' ? 'closing' : undefined
    const played = await playOverGame(window, { do: 'play', scene, gameId: id, text })
    if (!played.ok) return false
    await solid()
    onPhoto = false
    at = 'curtain'
    image = scene === 'close' ? 'load' : 'still'
    closing = scene === 'close'
    bigger = !!played.bigger
    gameId = id
    tools.set('covering')
    hideBacking()
    return true
  })
  return !!done
}

/** Le hub est prêt sous le rideau, pendant la partie : il prend la suite, et son avant-lancement arrive. */
export async function filmArrive(): Promise<boolean> {
  if (where() !== 'curtain' || image !== 'still') return false
  return !!(await tools.enqueue(() => toHub('still', 'arrive')))
}

/** « Reprendre » : le hub joue le départ, puis le rideau montre la même image. `photo` : celle du jeu, figé depuis que le hub est là. */
export async function filmLeave(id: string, wanted: () => boolean, photo?: string): Promise<boolean> {
  if (!canPlay() || tools.state() === 'covering') return false
  gameId = id
  at = 'hub'
  const ready = tools.window()
  if (tools.state() === 'hidden') prepare(ready)
  if (photo) void askFilm(ready, { do: 'photo', src: photo }, 3_000) // (lue pendant que le hub joue le départ : elle sera prête)
  const give = await askFilm(getHub(), { do: 'handover', state: 'still' }, 5_000)
  const done = wanted() && (await tools.enqueue(() => (give.ok ? toCurtain('still', give, wanted, photo) : throughBlack('still', wanted, photo))))
  if (!done) putAway(ready)
  if (!done && wanted()) at = 'nobody'
  return !!done
}

/**
 * Fin de la partie, ou du lancement : tout rentre dans le hub, d'où qu'en soit l'image. `show` : montre le hub et lui dit que
 * la partie est finie.
 */
export async function filmHome(show: () => void): Promise<boolean> {
  if (!canPlay()) return false
  if (where() === 'hub') {
    // L'image n'a pas quitté le hub (lancement annulé en route, ou hub ouvert pendant la partie) : il repart de là
    abandon()
    show()
    void askFilm(getHub(), { do: 'play', scene: leavingHub ? 'cancel' : 'preOut' }, 1_000)
    at = 'nobody'
    return true
  }
  const done = await tools.enqueue(async () => {
    const now = where()
    if (now === 'nobody' || (now === 'curtain' && image === 'still')) return false
    const window = tools.window()
    const inFront = tools.state() === 'covering' || seen(window)
    if (now === 'curtain' && inFront) return toHub('load', closing ? 'home' : 'cancel', show)
    // Le jeu a disparu : le rideau, noir, est derrière lui. (Caché par un autre programme : il le recouvre en fondu.)
    if (!inFront) prepare(window)
    const black = await askFilm(window, { do: 'black' }, 1_500)
    if (!inFront) window.setIgnoreMouseEvents(false)
    if (!black.ok) return false
    wm.putOnTop(tools.hwndOf(window))
    if (!inFront) {
      await tools.fade(window, 0, 1, BLACK_FADE_MS)
      await solid()
    }
    return toHub('black', 'wake', show)
  })
  at = 'nobody'
  return !!done
}

/**
 * À appeler chaque seconde pendant la partie. Le jeu a fermé sa fenêtre, mais ses programmes tournent encore (sauvegarde…) :
 * le joueur voit le rideau, noir. Il le dit alors (« … s'est fermé »), toujours DERRIÈRE : si le jeu rouvre une fenêtre, elle
 * passe devant, et le rideau redevient noir.
 */
export function filmWatch(alive: boolean): void {
  const now = where()
  if (tools.state() !== 'backdrop' || (now !== 'game' && now !== 'curtain')) {
    bareSince = 0
    return
  }
  const window = tools.window()
  if (!seen(window)) {
    bareSince = 0
    if (now === 'curtain') {
      void tools.enqueue(async () => {
        if (where() !== 'curtain' || tools.state() !== 'backdrop') return
        await askFilm(window, { do: 'black' }, 1_500)
        at = 'game'
      })
    }
    return
  }
  bareSince ||= Date.now()
  // (plus aucun de ses programmes ne tourne : la partie finit dans un instant, le hub arrive)
  if (now === 'curtain' || !alive || Date.now() - bareSince < GONE_MS) return
  void tools.enqueue(async () => {
    if (where() !== 'game' || tools.state() !== 'backdrop') return
    const played = await askFilm(window, { do: 'play', scene: 'close', gameId, text: 'closed' }, 5_000)
    if (!played.ok) return
    at = 'curtain'
    image = 'load'
    closing = true
    bigger = !!played.bigger
  })
}
