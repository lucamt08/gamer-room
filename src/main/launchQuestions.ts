// Un magasin a besoin du joueur PENDANT un lancement : sa petite fenêtre (« Ta manette n'est pas compatible… OK », « Lancer le jeu,
// ou son mode sans échec ? », se connecter…) s'ouvre cachée derrière l'écran de chargement, et sans réponse le jeu ne démarre jamais.
//
// launchDialogs.ts ne les voit pas : un magasin dessine ses fenêtres comme des pages web, Windows n'y trouve ni bouton ni texte. Elles
// sont donc LUES (windowReader/, questionCard/readQuestion.ts), et gameLauncher.ts les montre sur l'écran de chargement :
//  - une petite question : posée par Gamer Room (questionCard/) ;
//  - un mot de passe, un contrat, un choix compliqué : la vraie fenêtre ;
//  - « Lancement en cours… », une fenêtre qu'on ne comprend pas : elle reste derrière. (Le filet de sécurité de gameLauncher.ts
//    veille : 6 s sans signe de vie → « Afficher le launcher ».)
//
// Steam ouvre aussi des fenêtres sans rapport avec le jeu (promotions, liste d'amis…) : les siennes ne sont lues que quand son journal
// dit qu'il attend une réponse (steamLaunchLog.ts), ou, tant qu'il n'a pas reçu la demande, pour voir s'il attend un mot de passe.
//
// Le joueur s'est connecté : la demande de lancement, arrivée avant, s'est souvent perdue. `takeLogin()` dit quand la refaire.

import type { Game } from '@shared/types'
import { launchedByStore, storeName } from '@shared/launch'
import { storeOfWindowExe } from './knownLaunchers'
import { isDialogRect } from './launcherEmbed'
import { isLoginTitle } from './loginTitles'
import { loginTitleAge, loginWait, senseLogin, type LoginSign } from './loginWindow'
import { senseWindow } from './questionCard/questionAsk'
import { PassingWindows } from './passingWindows'
import { questionKey, type BoxSense } from './questionCard/readQuestion'
import { SteamLaunchLog } from './steamLaunchLog'
import { keepReader, whenReaderRests } from './windowReader'
import * as wm from './windowManager'

/** Une question lue une fois est relue tout de suite (ms) : une page web arrive à moitié dessinée */
const SURE_MS = 120
/** Steam attend depuis ce temps : ce n'est pas l'aller-retour habituel de moins d'une seconde (ms) */
const STEAM_WAITS_MS = 700
/** Une fenêtre à remplir est là depuis ce temps (ms) */
const FORM_MS = 2_000
/** Steam attend depuis ce temps, et rien ne se laisse lire : sa petite fenêtre, telle quelle (ms) */
const UNREADABLE_MS = 4_000
/** Il ne le demande plus depuis ce temps : le joueur est connecté (ms) */
const LOGGED_IN_MS = 3_000

/** Ce que le joueur doit voir : une petite question, un mot de passe à taper, ou autre chose à faire dans la vraie fenêtre. */
export interface LaunchNeed {
  hwnd: wm.Hwnd
  store: string
  why: 'question' | 'login' | 'form'
}

/** Ce qu'on sait d'une fenêtre du magasin */
interface Look {
  kind: BoxSense['kind'] | 'unread'
  /** Il faut s'y connecter : à quoi on le voit */
  sign: LoginSign | null
  /** Ce qui distingue cette question d'une autre */
  key: string
  /** Elle dit ça depuis quand, et combien de lectures de suite */
  since: number
  times: number
  reading: boolean
  /** Ce qui a déjà été montré au joueur : on ne le lui remontre pas (il l'a refermée, ou il y a répondu) */
  shown: string | null
}

export class LaunchQuestions {
  /** Le journal de Steam (null : un autre magasin) */
  readonly steam: SteamLaunchLog | null
  private readonly store: string | null
  private readonly looks = new Map<bigint, Look>()
  private readonly passing = new PassingWindows()
  /** La fenêtre où le joueur doit se connecter, et depuis quand elle ne le demande plus (0 : elle le demande) */
  private login: { hwnd: bigint; goneSince: number } | null = null
  /** Elle est (ou était) à l'écran : elle laissera la place dès que le jeu démarre (gameLauncher.ts) */
  loginShown = false

  /** `before` : les fenêtres déjà ouvertes au lancement ; `since` : l'heure du lancement. */
  constructor(
    private readonly game: Game,
    private readonly before: ReadonlySet<wm.Hwnd>,
    since: number
  ) {
    this.store = launchedByStore(game) ? storeName(game) : null
    this.steam = this.store === 'Steam' && game.steamAppId ? new SteamLaunchLog(game.steamAppId, since) : null
  }

  /** Le joueur est en train de se connecter au magasin */
  get loggingIn(): boolean {
    return this.login !== null
  }

  /** À appeler régulièrement tant que le jeu n'est pas là. Renvoie la fenêtre qui a besoin du joueur, ou null. (Montrée : noteShown) */
  look(pathOf: (pid: number) => string | null): LaunchNeed | null {
    if (!this.store) return null
    const steamWaits = this.steam?.waitingFor() ?? 0
    const answers = !this.steam || steamWaits >= STEAM_WAITS_MS
    keepReader()
    if (this.steam?.taken && !answers) return null
    const windows = wm.listAppWindows(true).filter((w) => w.pid !== process.pid && storeOfWindowExe(pathOf(w.pid)) === this.store)
    // Une question d'abord, puis le reste ; et les nouvelles fenêtres avant les autres
    let best: { need: LaunchNeed; rank: number } | null = null
    for (const w of windows) {
      const small = isDialogRect(w.rect)
      if (this.store === 'Battle.net' && small && !isLoginTitle(w.title) && this.passing.has(BigInt(w.hwnd))) continue
      const fresh = !this.before.has(w.hwnd)
      const look = this.looks.get(BigInt(w.hwnd)) ?? { kind: 'unread', sign: null, key: '', since: 0, times: 0, reading: false, shown: null }
      this.looks.set(BigInt(w.hwnd), look)
      if (!look.reading) void this.read(w, look, !answers ? 'password' : small ? 'window' : this.steam ? 'any' : 'password')
      const why = this.needOf(look, small, fresh, steamWaits)
      const rank = why === null ? 0 : (why === 'question' ? 4 : 2) + (fresh ? 1 : 0)
      if (why && look.shown !== look.key && rank > (best?.rank ?? 0)) best = { need: { hwnd: w.hwnd, store: this.store, why }, rank }
    }
    return best?.need ?? null
  }

  /** Le joueur la voit : elle ne lui sera pas montrée deux fois. (Il l'a refermée, ou il y a répondu.) */
  noteShown(need: LaunchNeed): void {
    const look = this.looks.get(BigInt(need.hwnd))
    if (look) look.shown = look.key
    if (need.why !== 'login') return
    this.login = { hwnd: BigInt(need.hwnd), goneSince: 0 }
    this.loginShown = true
  }

  private needOf(look: Look, small: boolean, fresh: boolean, steamWaits: number): LaunchNeed['why'] | null {
    const age = Date.now() - look.since
    if (look.sign) return age >= loginWait(look.sign, true) ? 'login' : null
    if (look.kind === 'question') return look.times >= 2 ? 'question' : null
    if (!small || !fresh) return null
    if (look.kind === 'form' || look.kind === 'long') return age >= FORM_MS ? 'form' : null
    return look.kind === 'silent' && steamWaits >= UNREADABLE_MS ? 'form' : null
  }

  private async read(w: wm.WindowInfo, look: Look, what: 'window' | 'any' | 'password'): Promise<void> {
    const hwnd = BigInt(w.hwnd)
    look.reading = true
    try {
      for (let again = true; again; ) {
        const onlyLogin = what === 'password' || isLoginTitle(w.title)
        let sense: BoxSense = onlyLogin ? { kind: 'empty' } : await senseWindow(hwnd, what, this.store, this.game.name)
        look.sign = onlyLogin ? await senseLogin(hwnd, w.title, this.store) : sense.kind === 'login' ? 'password' : null
        if (look.sign) sense = { kind: 'login' }
        const key = sense.kind === 'question' ? questionKey(sense.question) : sense.kind
        // (Battle.net vient d'être ouvert pour ce jeu : le temps passé à attendre devant cette fenêtre compte déjà)
        const age = look.sign === 'title' ? loginTitleAge(hwnd, w.title) : 0
        if (key !== look.key) Object.assign(look, { key, kind: sense.kind, since: Date.now() - age, times: 0 })
        look.times++
        again = sense.kind === 'question' && look.times === 1
        if (again) await new Promise((resolve) => setTimeout(resolve, SURE_MS))
      }
    } finally {
      look.reading = false
    }
  }

  /** Le joueur vient de se connecter au magasin (vrai une seule fois). */
  takeLogin(): boolean {
    if (!this.login) return false
    const { hwnd } = this.login
    const still = wm.isWindowShown(hwnd) && this.looks.get(hwnd)?.kind === 'login'
    if (still) this.login.goneSince = 0
    else this.login.goneSince ||= Date.now()
    if (still || Date.now() - this.login.goneSince < LOGGED_IN_MS) return false
    this.login = null
    const look = this.looks.get(hwnd)
    if (look) look.shown = null // (mauvais mot de passe : il le redemandera)
    return true
  }

  /** Le lancement s'arrête : les petites questions montrées au joueur ne restent pas ouvertes chez le magasin. */
  closeAsked(): void {
    for (const [hwnd, look] of this.looks) {
      if (look.shown === null || look.kind !== 'question' || !wm.isWindowShown(hwnd)) continue
      if (isDialogRect(wm.getWindowScreenRect(hwnd))) void whenReaderRests().then(() => wm.requestCloseWindow(hwnd))
    }
  }
}
