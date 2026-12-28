// Les jeux qui tiennent l'écran À EUX TOUT SEULS : plein écran « exclusif », ou fenêtre « toujours au-dessus » (Baldur's Gate 3,
// Divinity: Original Sin 2…). Pour les autres jeux, holdOf dit « null », et rien de tout ça ne leur arrive.
//
// Rien ne se voit par-dessus un tel jeu : ni le menu en jeu, ni le rideau, ni même le Gestionnaire des tâches. Même quand Windows ne le dit
// pas « exclusif » : notre fenêtre a beau être au-dessus de la sienne, avec la main, l'écran montre toujours la dernière image du jeu (filmé
// avec Baldur's Gate 3, 27/12/2026). Le figer et poser simplement le menu dessus ne marche donc pas. Il faut qu'il RENDE l'écran, et lui
// seul peut le faire : en apprenant qu'il n'a plus la main, il range sa fenêtre (souvent, il la réduit). Donc :
//  - figé AVANT, il ne le rend jamais : le menu s'ouvrait sans que personne le voie ;
//  - figé PENDANT qu'il se range, il finit à son réveil, alors qu'on lui rend la main : il se perd. Baldur's Gate 3 croyait ensuite que
//    sa fenêtre avait la taille d'une fenêtre réduite, et revenait en 640 × 480, tout l'écran de Windows avec lui (27/12/2026). On ne le
//    fige donc que quand il a FINI (watchTidying), et on ne lui rend pas la main avant non plus ;
//  - au retour, il rouvre d'abord une fenêtre ORDINAIRE, avec ses bordures, et ne reprend l'écran qu'un tiers de seconde après. On voyait
//    l'image du jeu se décaler, puis reprendre sa place (27/12/2026). Elle reste donc cachée sous notre image (rideau, photo du menu) :
//    un jeu « toujours au-dessus » passe devant tout seul, au moment où il reprend l'écran. Un jeu exclusif, non : Windows le lui refuse
//    si une fenêtre le couvre. Pour lui, notre image n'est plus au-dessus de rien AVANT son retour ;
//  - revenu, il le rend tout seul dès qu'une autre fenêtre se montre, se cache ou change de place, même derrière lui. Tout ce que Gamer
//    Room doit bouger l'est donc AVANT son retour, tant qu'il est figé.
// D'où deux attentes : qu'il ait fini de se ranger (watchTidying), puis qu'il soit vraiment revenu (waitGameInPlace).
//
// Le mieux est qu'il n'en arrive jamais là : un jeu figé AVANT de perdre la main, et qui l'a déjà retrouvée quand il repart, n'a rien
// remarqué (openHubDuringGame, gameOverlay.ts). Baldur's Gate 3 n'entre dans cet état qu'après s'être réduit une première fois.
// Toute l'histoire : docs/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md.

import * as wm from './windowManager'

/** Comment un jeu tient l'écran. `exclusive` : Windows ne montre que lui, et le dit. Sinon : sa fenêtre est « toujours au-dessus ». */
export interface ScreenHold {
  exclusive: boolean
}

/** Temps laissé au jeu pour rendre l'écran (ms). Exclusif : l'écran change parfois de réglage, c'est plus long. */
const GIVE_MAX_EXCLUSIVE = 1_500
const GIVE_MAX = 700
/** … et, s'il ne le rend pas : on demande à Windows de réduire sa fenêtre, et on lui laisse encore ce temps (ms). */
const SHRINK_MAX = 1_000
/** Un jeu exclusif a rendu l'écran quand plus rien ne change pendant ce temps : réduit ; ou pas (ms). (Les autres : tout de suite.) */
const CALM_SMALL = 100
const CALM = 300
/**
 * … mais, pas encore réduit, il va peut-être le faire : Baldur's Gate 3 attend jusqu'à une demi-seconde, sans répondre. Il a FINI quand
 * plus rien ne change pendant ce temps : la première fois ; pour un jeu qu'on a déjà vu rester en place ; ou qu'on a déjà vu se réduire (ms).
 */
const CALM_FIRST = 1_500
const CALM_STAYS = 300
const CALM_SHRINKS = 4_000
/** Il ne répond pas, et rien n'a bougé depuis ce temps : il charge, il n'a même pas encore appris qu'il n'a plus la main (ms). */
const SILENT_MAX = 3_000
/** Temps laissé au jeu pour répondre à « es-tu là ? » (ms). */
const ANSWER_MAX = 250

/** Temps laissé à un jeu pour lire ce que Windows lui a envoyé pendant qu'il était figé (ms). */
const WAKE_MAX = 250
/** Il s'est réduit, ou il n'a pas la main : on la lui redonne, mais pas sans arrêt (ms, et nombre de fois). */
const ASK_AGAIN = 400
const ASK_TIMES = 3
/** … et jamais au milieu d'un mouvement : un jeu qui tenait l'écran s'y perdrait (ms sans rien changer). */
const ASK_CALM = 250
/** Jeu qui tenait l'écran : on attend qu'il le reprenne, au plus ce temps (il ne le reprend pas toujours) (ms). */
const HOLD_AGAIN_MAX = 2_500
/** Et on ne l'attend jamais plus que ça : un jeu qui tient l'écran, un jeu comme les autres (ms). */
const BACK_MAX_HOLD = 5_000
const BACK_MAX = 1_500
/** Plus rien ne bouge pendant ce temps : il est en place (ms). */
const SETTLED_HOLD = 200
/** Windows rouvre une fenêtre réduite avec sa propre animation (elle grandit) : le temps qu'elle se joue (ms). */
const RESTORE_HOLD = 260

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
/** Sa fenêtre est « toujours au-dessus », ou Windows ne montre que lui. */
const holdsNow = (game: wm.Hwnd): boolean => wm.isScreenHeldExclusively() || (!wm.isMinimized(game) && wm.isTopmost(game))
/** Une fenêtre du jeu a-t-elle la main, à l'écran ? */
export function gameHasHand(game: wm.Hwnd): boolean {
  const front = wm.getForegroundWindow()
  return front !== null && wm.getWindowPid(front) === wm.getWindowPid(game) && !wm.isMinimized(game)
}
/** Il est resté figé plus de quelques secondes : Windows a posé une copie de sa fenêtre à sa place, et la retire dès qu'il répond. */
function standsIn(): boolean {
  const front = wm.getForegroundWindow()
  return front !== null && wm.isGhostWindow(front)
}

/** Ce jeu tient-il l'écran à lui tout seul en ce moment ? (null : non, c'est un jeu comme les autres) */
export function holdOf(game: wm.Hwnd): ScreenHold | null {
  if (!wm.coversItsScreen(game)) return null
  const exclusive = wm.isScreenHeldExclusively()
  return exclusive || wm.isTopmost(game) ? { exclusive } : null
}

/** La taille de l'écran où est le jeu, et celle de sa fenêtre. Pour le journal : elles doivent être les mêmes avant et après un passage. */
export function sizesOf(game: wm.Hwnd): string {
  const size = (r: wm.Rect | null): string => (r ? `${r.right - r.left} × ${r.bottom - r.top}` : '?')
  return `écran ${size(wm.getMonitorRectForWindow(game))}, jeu ${size(wm.getWindowScreenRect(game))}` // pas-a-traduire
}

/** Un coup d'œil à la fenêtre du jeu. */
interface Look {
  small: boolean
  holds: boolean
  /** Rien n'a changé depuis ce temps (ms) ; et combien de fois elle a changé depuis le premier coup d'œil. */
  calm: number
  changes: number
  /** Combien de fois le jeu a répondu depuis le dernier changement. (Occupé à ranger sa fenêtre, il ne répond pas.) */
  answers: number
}

/** Suit la fenêtre du jeu : chaque appel est un nouveau coup d'œil. Rien n'est demandé au jeu, à part « es-tu là ? ». */
function follow(game: wm.Hwnd): () => Look {
  let seen: string | null = null
  let since = Date.now()
  let changes = -1
  let answers = 0
  let asking = false
  return () => {
    const small = wm.isMinimized(game)
    const holds = holdsNow(game)
    const looks = `${wm.windowShape(game)} ${holds}`
    if (looks !== seen) {
      seen = looks
      since = Date.now()
      changes++
      answers = 0
    }
    if (!asking) {
      asking = true
      const asked = changes
      void wm.answersWithin(game, ANSWER_MAX).then((yes) => {
        asking = false
        if (yes && asked === changes) answers++
      })
    }
    return { small, holds, calm: Date.now() - since, changes, answers }
  }
}

/** Ce qu'un jeu fait de sa fenêtre en perdant la main, vu pendant cette partie : il la réduit, ou il la laisse en place. */
export type TidyHabit = 'shrinks' | 'stays'

/** Un jeu qui a perdu la main range sa fenêtre (voir watchTidying). */
export interface Tidying {
  /** Nos fenêtres peuvent se montrer à sa place. Faux : il garde l'écran. */
  given: Promise<boolean>
  /** Il a fini : on peut le figer, ou lui rendre la main. Faux : ça n'a plus d'importance. */
  done: Promise<boolean>
}

interface TidyingOptions {
  /** Comment il tenait l'écran (null : comme les autres jeux, ou on ne l'a pas encore vu). */
  hold: ScreenHold | null
  /** Ce qu'on a déjà vu de lui (null : rien encore), et ce qu'on vient de voir. */
  habit: TidyHabit | null
  learn: (habit: TidyHabit) => void
  /** Il n'a plus la main depuis longtemps : il a eu tout son temps. */
  rested: boolean
  /** Ça compte toujours (le joueur n'est pas déjà reparti dans le jeu). */
  still: () => boolean
}

/**
 * Le jeu vient de perdre la main, et il n'est pas figé : suit le rangement de sa fenêtre jusqu'au bout. Baldur's Gate 3 sort d'abord de
 * son plein écran, reste ainsi un tiers de seconde sans répondre, PUIS se réduit. On reconnaît la fin à des signes : il est réduit, et il
 * répond ; ou il est toujours là, il répond, et plus rien ne bouge depuis assez longtemps.
 */
export function watchTidying(game: wm.Hwnd, options: TidyingOptions): Tidying {
  let tellGiven: (given: boolean) => void = () => {}
  let tellDone: (done: boolean) => void = () => {}
  const given = new Promise<boolean>((resolve) => (tellGiven = resolve))
  const done = new Promise<boolean>((resolve) => (tellDone = resolve))
  const run = async (): Promise<void> => {
    const start = Date.now()
    const look = follow(game)
    const isGiven = watchGiving(game, options.hold)
    let told = false
    while (options.still() && wm.windowExists(game)) {
      const now = look()
      const answer = told ? null : isGiven(now)
      if (answer !== null) {
        told = true
        tellGiven(answer)
      }
      if (hasFinished(game, now, options)) {
        if (!options.rested) {
          console.log(`[écran] Le jeu a fini de se ranger en ${Date.now() - start} ms (${now.small ? 'il s’est réduit' : 'il reste en place'})`)
          if (now.small || !options.habit) options.learn(now.small ? 'shrinks' : 'stays')
        }
        return tellDone(true)
      }
      await sleep(20)
    }
  }
  run()
    .catch((error: unknown) => console.error('[écran] Erreur pendant que le jeu se range', error))
    .finally(() => {
      tellGiven(false)
      tellDone(false)
    })
  return { given, done }
}

/** A-t-il rendu l'écran ? À demander à chaque coup d'œil : oui, non (il le garde), ou null : pas encore. */
function watchGiving(game: wm.Hwnd, hold: ScreenHold | null): (now: Look) => boolean | null {
  const start = Date.now()
  let shrinkAsked = 0
  return (now) => {
    const spent = Date.now() - start
    if (!now.holds) {
      // (Exclusif : l'écran change parfois de réglage. Sinon nos fenêtres se voient déjà, et cachent la fin de son rangement.)
      if (hold?.exclusive !== false && now.calm < (now.small ? CALM_SMALL : CALM)) return null
      if (hold) console.log(`[écran] Le jeu a rendu l'écran en ${spent - now.calm} ms${now.small ? ' (il s’est réduit)' : ''}`)
      return true
    }
    if (spent <= (hold?.exclusive ? GIVE_MAX_EXCLUSIVE : GIVE_MAX)) return null
    const alone = wm.isScreenHeldExclusively()
    // On demande à Windows de le réduire. Jamais tant qu'il ne répond pas : la demande attendrait, et tomberait au pire moment
    if (alone && !shrinkAsked && now.answers > 0) {
      console.warn("[écran] Le jeu ne rend pas l'écran tout seul : Gamer Room demande à Windows de réduire sa fenêtre")
      wm.minimizeWithoutFocus(game)
      shrinkAsked = Date.now()
    }
    if (alone && (shrinkAsked ? Date.now() - shrinkAsked <= SHRINK_MAX : spent <= SILENT_MAX)) return null
    // (« toujours au-dessus » sans se ranger : nos fenêtres se voient quand même, il suffit de les remonter)
    console.warn(`[écran] Le jeu garde l'écran après ${spent} ms (exclusif : ${alone})`)
    return false
  }
}

/** Sa fenêtre est-elle rangée pour de bon ? */
function hasFinished(game: wm.Hwnd, now: Look, { habit, rested }: TidyingOptions): boolean {
  if (now.small) return now.answers > 0 && (rested || now.calm >= CALM_SMALL)
  // Toujours là : il faut qu'une de NOS fenêtres la cache (figé, on ne verrait que lui), et qu'il ne soit pas au milieu du geste
  if (wm.isScreenHeldExclusively() || wm.isAtMinimizedPlace(game) || !wm.hasOwnWindowAbove(game)) return false
  if (now.answers === 0) return now.changes === 0 && now.calm >= SILENT_MAX
  if (rested) return true
  return now.answers > 1 && now.calm >= (habit === 'stays' ? CALM_STAYS : habit === 'shrinks' ? CALM_SHRINKS : CALM_FIRST)
}

/**
 * Le jeu vient de repartir et de reprendre la main : attend qu'il soit VRAIMENT là (ni réduit, ni en train de le faire). S'il se
 * réduit, il est rouvert. Faux : il n'est pas revenu. `hold` : comment il tenait l'écran avant (null : un jeu comme les autres).
 * `makeRoom` : notre image est encore au-dessus de lui. S'il se réduit au lieu de passer devant elle, c'est qu'elle le gêne : elle s'écarte.
 */
export async function waitGameInPlace(
  game: wm.Hwnd,
  hold: ScreenHold | null,
  still: () => boolean,
  makeRoom?: () => unknown
): Promise<boolean> {
  const start = Date.now()
  const since = (): number => Date.now() - start
  // À son réveil, il lit d'abord ce qui l'attendait (« tu n'as plus la main ») : c'est là qu'il se réduit, s'il doit le faire.
  // (Deux questions : une réponse peut partir juste avant qu'il lise le reste)
  await wm.answersWithin(game, WAKE_MAX)
  await sleep(40)
  await wm.answersWithin(game, WAKE_MAX)
  const look = follow(game)
  /** La dernière fois qu'il n'avait pas la main ; et la dernière fois qu'on la lui a donnée. */
  let without = Date.now()
  let asked = Date.now()
  let times = 0
  let reopened = false
  let seen = false
  while (still() && wm.windowExists(game)) {
    const now = Date.now()
    const { small, holds, calm, answers } = look()
    if (!gameHasHand(game)) {
      reopened ||= small
      without = now
      if (small && seen && makeRoom) {
        console.log("[écran] Le jeu n'a pas pu reprendre l'écran sous notre image : elle s'écarte")
        await makeRoom()
        makeRoom = undefined
        continue
      }
      const resting = !hold || (calm >= ASK_CALM && answers > 0)
      if (now - asked >= ASK_AGAIN && resting && times < ASK_TIMES && !standsIn()) {
        times++
        asked = now
        console.log(`[écran] Le jeu ${small ? 's’est réduit' : 'n’a pas la main'} : on le remet devant (${times})`)
        wm.bringToFront(game)
      }
    } else {
      seen = true
      const wanted = hold ? SETTLED_HOLD : reopened ? RESTORE_HOLD : 0
      if (Math.min(calm, now - without) >= wanted && (!hold || holds || since() > HOLD_AGAIN_MAX)) {
        if (hold || reopened) console.log(`[écran] Le jeu est revenu en ${since()} ms${hold && !holds ? ' (sans reprendre l’écran pour lui)' : ''}`)
        return true
      }
    }
    if (since() > (hold ? BACK_MAX_HOLD : BACK_MAX)) {
      console.warn(`[écran] Le jeu n'est pas revenu après ${since()} ms (réduit : ${small}, exclusif : ${wm.isScreenHeldExclusively()})`)
      return !small
    }
    await sleep(30)
  }
  return false
}
