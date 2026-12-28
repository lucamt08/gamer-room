// LE PASSAGE DE L'IMAGE d'une fenêtre à l'autre, pour les animations de lancement choisies dans les Paramètres : du hub au
// rideau, du rideau au jeu, et retour. (L'animation d'origine, elle, est dans curtain.ts.)
//
// Le hub et le rideau savent dessiner la même chose (renderer/src/film/). Celui qui a fini s'arrête sur une image fixe et
// donne sa « partition » ; l'autre dessine cette même image SANS qu'on le voie, et le dit ; alors seulement on les échange.
// Le passage ne se voit pas. Devant le jeu, la page du rideau est transparente : il s'ouvre et se referme vraiment sur lui.
//
// Chaque fonction rend FAUX quand ce n'est pas possible (rien n'est prêt, fenêtre trop lente, animation d'origine choisie…) :
// gameLauncher.ts fait alors comme toujours, avec les fondus de curtain.ts. Une animation ratée ne doit jamais empêcher de
// jouer, ni laisser le joueur devant un écran vide.
import type { BrowserWindow } from 'electron'
import type { FilmAnswer, FilmOrder, FilmScene } from '@shared/film'
import { curtainTools as tools } from '../curtain'
import { hideBacking, keepBackingUnder, placeBacking } from '../curtainBacking'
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
 * Electron fait toujours APPARAÎTRE une fenêtre transparente en fondu (mesuré : un quart de seconde), même si elle est
 * invisible à ce moment-là, et même quand les animations de Windows sont coupées. Compter sur le rideau avant la fin de ce
 * fondu montrerait ce qu'il y a derrière lui : le bureau. On l'affiche donc EN AVANCE, invisible (prepare), pendant que le hub
 * joue le départ : à l'arrivée, il est plein, sans rien attendre.
 */
const APPEAR_MS = 330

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
  void askFilm(window, { do: 'clear' }, 1_000)
}

/** Une scène où le jeu se voit à travers le rideau : la souris le traverse aussi, et la doublure noire reste prête. */
async function playOverGame(window: BrowserWindow, order: FilmOrder): Promise<FilmAnswer> {
  const hwnd = tools.hwndOf(window)
  window.setIgnoreMouseEvents(true)
  const guard = setInterval(() => keepBackingUnder(hwnd), 16)
  const answer = await askFilm(window, order, 5_000)
  clearInterval(guard)
  if (!window.isDestroyed()) window.setIgnoreMouseEvents(false)
  return answer
}

/** Du hub au rideau. `give` : la réponse du hub, arrivé à son image fixe. */
async function toCurtain(state: 'load' | 'still', give: FilmAnswer, wanted: () => boolean): Promise<boolean> {
  const window = tools.window()
  // Invisible d'abord, au-dessus de tout, avec la même image déjà dessinée… puis on échange
  prepare(window)
  const posed = await askFilm(window, { do: 'pose', state, gameId, plan: give.plan }, 2_000)
  if (posed.ok) await solid()
  if (!posed.ok || !wanted()) {
    leave(window)
    return false
  }
  at = 'curtain'
  image = state
  closing = false
  bigger = !!posed.bigger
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
async function throughBlack(state: 'load' | 'still', wanted: () => boolean): Promise<boolean> {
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
  const posed = packed ? await askFilm(window, { do: 'pose', state, gameId, lit: true }, 2_000) : NO
  if (!posed.ok) return false
  bigger = !!posed.bigger
  await wait(LIT_MS)
  return true
}

/** Du rideau au hub, qui joue la suite. `show` : montre le hub (sous le rideau) et lui dit où en est la partie. */
async function toHub(state: 'load' | 'still' | 'black', scene: FilmScene, show?: () => void): Promise<boolean> {
  const window = tools.window()
  wm.setTopmost(tools.hwndOf(window), true) // (le hub va se montrer : dessous)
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

/** Le jeu est prêt, et il a la main : le rideau s'ouvre dessus, puis se range derrière lui. `game` : null s'il est dans une fenêtre. */
export async function filmOpen(game: wm.Hwnd | null): Promise<boolean> {
  if (where() !== 'curtain') {
    at = 'nobody' // (l'animation d'origine s'en charge)
    return false
  }
  restHub()
  const done = await tools.enqueue(async () => {
    const window = tools.window()
    const hwnd = tools.hwndOf(window)
    // (un jeu qui n'a encore rien dessiné laisse voir ce qu'il y a derrière lui : ce sera du noir)
    if (game) placeBacking(window.getBounds(), game)
    const played = await playOverGame(window, { do: 'play', scene: image === 'still' ? 'reopen' : 'open' })
    if (!played.ok) return false
    at = 'game'
    if (!game) {
      leave(window)
      return true
    }
    // Le rideau est vide : il passe derrière le jeu sans que ça se voie, et redevient noir. (Jeu déjà refermé : devant.)
    const there = wm.windowExists(game)
    if (there) {
      wm.setTopmost(hwnd, false)
      wm.placeBehind(hwnd, game)
    }
    await askFilm(window, { do: 'black' }, 1_500)
    if (!there) wm.setTopmost(hwnd, false)
    tools.set('backdrop')
    return true
  })
  if (!done) at = 'nobody'
  return !!done
}

/** Le rideau se referme sur le jeu : pour montrer le hub pendant la partie (`cover`), ou pour fermer le jeu (`close`). */
export async function filmCover(id: string, scene: 'cover' | 'close', game: wm.Hwnd | null): Promise<boolean> {
  if (!canPlay()) return false
  // (demandé pendant que le rideau s'ouvrait encore sur ce jeu : il finit, puis il se referme)
  const done = await tools.enqueue(async () => {
    if (!filmReady(id)) return false
    const window = tools.window()
    const hwnd = tools.hwndOf(window)
    const behind = window.isVisible()
    if (behind && !(game && wm.isWindowShown(game) && !wm.isMinimized(game))) {
      // Le jeu s'est réduit, ou a disparu : c'est le rideau, noir, que le joueur voit déjà
      if (!(await askFilm(window, { do: 'black' }, 1_500)).ok) return false
    } else {
      // Le rideau, vide, passe devant le jeu : rien ne change à l'écran
      // (jeu dans une fenêtre : le rideau était caché. Il apparaît pendant qu'il se referme : rien à attendre.)
      if (!behind) prepare(window)
      if (!(await askFilm(window, { do: 'empty', gameId: id }, 1_800)).ok) {
        if (!behind) leave(window)
        return false
      }
      if (behind && game) placeBacking(window.getBounds(), game)
      window.setOpacity(1)
    }
    tools.set('backdrop')
    wm.setTopmost(hwnd, true)
    const text = scene === 'close' ? 'closing' : undefined
    const played = await playOverGame(window, { do: 'play', scene, gameId: id, text })
    if (!played.ok) return false
    await solid()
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

/** « Reprendre » : le hub joue le départ, puis le rideau montre la même image. */
export async function filmLeave(id: string, wanted: () => boolean): Promise<boolean> {
  if (!canPlay() || tools.state() === 'covering') return false
  gameId = id
  at = 'hub'
  const ready = tools.window()
  if (tools.state() === 'hidden') prepare(ready)
  const give = await askFilm(getHub(), { do: 'handover', state: 'still' }, 5_000)
  const done = wanted() && (await tools.enqueue(() => (give.ok ? toCurtain('still', give, wanted) : throughBlack('still', wanted))))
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
    if (inFront) wm.setTopmost(tools.hwndOf(window), true)
    else prepare(window)
    const black = await askFilm(window, { do: 'black' }, 1_500)
    if (!inFront) window.setIgnoreMouseEvents(false)
    if (!black.ok) return false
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
