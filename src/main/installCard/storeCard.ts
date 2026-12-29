// La carte « Installer » de Gamer Room (Steam, Epic, Riot, Battle.net) : un MIROIR de la boîte « Installer » du magasin, cachée derrière
// le hub (docs/fonctionnalites/installations.md). Elle ne montre que ce que dit cette boîte, et chaque choix y est fait tout de suite.
//
//  1. Dès le clic, la carte est à l'écran, sans rien à choisir encore : « Steam prépare l'installation… ».
//  2. Le magasin ouvre sa boîte (chez Riot et Battle.net, il faut d'abord appuyer sur le bouton de leur page : storeDoor.ts). Elle est
//     lue (windowReader/), comprise (storeRules.ts), et la carte montre ses vraies valeurs. Relue ensuite souvent : elle suit.
//  3. Le joueur choisit un disque, un dossier, une case : c'est fait dans la boîte, puis relu (answerBox.ts). Refusé ? La carte le
//     dit, et montre toujours ce qui est VRAIMENT choisi.
//  4. « Installer » : si la boîte dit la même chose que la carte, on appuie. Une autre boîte peut suivre (contrat, clé du jeu…).
//  5. Tout ce que Gamer Room ne comprend pas est pour le joueur : la carte se retire, et la VRAIE fenêtre est montrée, comme
//     avant (launcherEmbed.ts, qui s'occupe de tout ce qui touche aux fenêtres).

import { normalize } from 'node:path'
import type { Game } from '@shared/types'
import { FOLDER, type InstallCard, type InstallChoice, type InstallPlace } from '@shared/install'
import { isLoginTitle } from '../loginTitles'
import { PassingWindows } from '../passingWindows'
import * as wm from '../windowManager'
import { pressNode, readWindow, warmReader, whenReaderRests } from '../windowReader'
import type { WindowNode } from '../windowReader/windowNodes'
import { chooseDrive, chooseFolder, closeFolderWindows, dismissBox, pressInstall, setOption, until, wait, type BoxToAnswer } from './answerBox'
import { isBoxOf, isSameGame } from './boxGame'
import { seeChosenDrive } from './chosenDrive'
import { CreatedFolders } from './createdFolders'
import { driveOf, folderPerDrive, lastSteamDrive, readDrive, steamDrives } from './places'
import { riotFolderIn } from './riotBox'
import { isButton, type StoreBox } from './storeBoxes'
import { StoreDoor } from './storeDoor'
import { noteRead, RULES, type CardStore } from './storeRules'

/** Une boîte ouverte depuis ce temps, et toujours pas comprise : elle est pour le joueur (ms) */
const PUZZLED_MS = 1_200
/** Sa fenêtre est prête, mais toujours rien à comprendre après ce temps : elle est montrée telle quelle (ms). Une page à charger : plus */
const PATIENCE_MS = 2_500
const PAGE_PATIENCE_MS = 5_000
/** Sa boîte est ouverte mais encore vide (Battle.net) : on lui laisse ce temps pour se remplir (ms) */
const BUSY_MS = 15_000
/** Sa boîte est comprise : on regarde si elle a changé toutes les … (ms). Sa taille n'est pas encore écrite : plus souvent, au début */
const MIRROR_MS = 900
const SIZE_COMES_MS = 10_000
/** Sa boîte ne se lit plus : sa page se redessine peut-être. Après ce temps, elle est vraiment fermée (ms) */
const GONE_MS = 700
/** Steam : temps laissé à sa fenêtre pour se dessiner, avant de renoncer à y voir quel disque est choisi (ms) */
const PHOTO_MS = 400
/**
 * Lire une fenêtre qui se ferme peut figer son programme (windowReader/index.ts). Donc :
 *  - la vraie fenêtre est à l'écran, le joueur peut la fermer à tout moment : on n'y regarde que toutes les ASIDE_MS…
 *  - … et pas du tout pendant CLICKED_MS après un de ses clics ;
 *  - la boîte de Battle.net est une fenêtre à part : on la laisse se fermer (CLOSING_MS au plus) avant de relire ;
 *  - il demande de se connecter : rien n'est lu chez lui, et pendant encore AFTER_LOGIN_MS après.
 */
const ASIDE_MS = 1_000
const CLICKED_MS = 1_000
const CLOSING_MS = 900
const AFTER_LOGIN_MS = 1_000
/** « Installer » est appuyé : on regarde ce que fait le magasin toutes les … (ms) */
const FOLLOW_MS = 120
/** Sa boîte est partie, et rien d'autre ne vient pendant ce temps : il a tout ce qu'il lui faut (ms) */
const CALM_MS = 1_200
/** Sa boîte est toujours là après ce temps : il n'a pas entendu, on réessaie UNE fois (ms) */
const OBEY_MS = 2_500
/** Bouton grisé, ou rond qui tourne (il travaille) : on lui laisse ce temps (ms) */
const WORKING_MS = 12_000
/** Annulé avant que la boîte arrive : on l'attend encore ce temps pour l'annuler aussi (ms). Le magasin démarrait : plus long */
const LATE_BOX_MS = 6_000
const LATE_BOX_STARTING_MS = 25_000
/** Epic EMPILE ses boîtes « Installer » : une boîte d'avant réapparaît quand on annule celle du dessus */
const MAX_BOXES = 6

export interface StoreCardHost {
  /** Les fenêtres du magasin en ce moment, la plus probable d'abord */
  windows: () => bigint[]
  /** Une fenêtre qui n'est elle-même qu'une boîte ? (Sinon : la grande fenêtre du magasin) */
  isBox: (hwnd: bigint) => boolean
  /** Une fenêtre du magasin a pris la main, cachée derrière Gamer Room : la lui reprendre */
  keepFocus: () => void
  /** La carte a changé : l'interface doit le savoir */
  changed: () => void
  /** Gamer Room ne comprend pas ce que demande le magasin : montrer sa vraie fenêtre (`hwnd` : laquelle, si on le sait) */
  giveUp: (why: string, hwnd: bigint | null) => void
  /** Le magasin a tout ce qu'il lui faut : l'installation commence */
  done: () => void
}

/** La boîte du magasin, telle que lue la dernière fois */
interface OpenBox {
  hwnd: bigint
  box: StoreBox
}

/** Jeux dont la boîte a été annulée AVANT d'arriver : elle peut encore venir, pendant qu'une autre carte est ouverte */
const abandoned: { store: CardStore; name: string; until: number }[] = []

export class StoreCard {
  private card: InstallCard
  /** Sa boîte : c'est toujours elle qui a raison. Depuis quand elle est là, et depuis quand on ne la trouve plus (0 : elle est là) */
  private box: OpenBox | null = null
  private boxSince = 0
  private goneAt = 0
  /** Sa boîte est ouverte, mais encore vide, depuis… (0 : non) */
  private busyAt = 0
  /** Une boîte ouverte qu'on ne comprend pas : où, et depuis quand */
  private unknown: { hwnd: bigint; since: number } | null = null
  /** Les autres boîtes ouvertes chez le magasin EN MÊME TEMPS que la sienne (une annonce…) : elles n'ont rien à voir avec nous */
  private readonly others = new Set<string>()

  /** Steam : le disque choisi dans sa boîte (null : pas encore su) */
  private drive: string | null = null
  /** Les autres : le dossier à leur donner pour chaque disque, et ceux qu'on a créés pour ça */
  private readonly folders: Map<string, string>
  private readonly created = new CreatedFolders()
  /** Le nom et la place libre des disques, d'après Windows */
  private readonly drives = new Map<string, Pick<InstallPlace, 'name' | 'freeBytes'>>()

  /** Ce que le joueur vient de choisir, pas encore fait. `id` : la ligne où il a cliqué ; `place` : un disque (Steam), un dossier (les autres) */
  private wantedPlace: { id: string; place: string } | null = null
  private readonly wantedOptions = new Map<string, boolean>()
  /** Il a cliqué sur « Installer » */
  private ordered = false
  /** « Installer » a été appuyé dans la boîte du magasin */
  private pressed = false

  private readonly openedAt = Date.now()
  /** Depuis quand aucune boîte n'est comprise */
  private lostAt = Date.now()
  private readAt = 0
  /** Ne rien lire avant cette heure (le joueur vient de cliquer dans la vraie fenêtre) */
  private restUntil = 0
  /** Quand la fenêtre de connexion de Battle.net était encore là (0 : pas vue) */
  private loginAt = 0
  private readonly passing = new PassingWindows()
  /** Une lecture, ou des choix à faire, en cours (jamais les deux ensemble) */
  private reading: Promise<void> | null = null
  private working: Promise<void> | null = null
  /** Terminé (validé, annulé, ou retiré) : on ne touche plus à rien */
  private over = false
  /** Retiré : pourquoi, et quelle fenêtre montrer */
  private leaving: { why: string; hwnd: bigint | null } | null = null
  /** Annulé avant que la boîte arrive : ne plus l'attendre (voir stopWaiting) */
  private hurried = false
  /** Riot, Battle.net : le bouton « Installer » de la page du jeu, à appuyer pour que la boîte s'ouvre */
  private readonly door: StoreDoor | null

  constructor(
    private readonly store: CardStore,
    private readonly game: Game,
    private readonly host: StoreCardHost
  ) {
    this.folders = store === 'Steam' ? new Map() : folderPerDrive(store, game.storeId ?? '')
    this.door = store === 'Riot Client' || store === 'Battle.net' ? new StoreDoor(store, game) : null
    this.card = {
      status: 'waiting',
      expected: { places: store === 'Steam' ? steamDrives().length : this.folders.size, options: RULES[store].options },
      places: [],
      place: null,
      folder: null,
      anyFolder: store !== 'Steam',
      options: [],
      changing: [],
      refused: null,
      notes: [],
      diskBytes: null,
      downloadBytes: null
    }
    // (Annulé puis redemandé : cette fois, sa boîte est la bienvenue)
    for (const old of [...abandoned]) {
      if (Date.now() > old.until || (old.store === store && isSameGame(old.name, game.name))) abandoned.splice(abandoned.indexOf(old), 1)
    }
    for (const drive of this.folders.keys()) this.readDrive(drive) // (en avance : la carte les écrira quand la boîte sera là)
    warmReader()
  }

  get view(): InstallCard {
    return this.card
  }

  /**
   * La boîte du magasin est comprise (ou on est en train d'y répondre) : sa fenêtre reste cachée. Pareil quand elle vient de s'ouvrir et
   * se remplit, et quand le bouton « Installer » de sa page est là, sans rien devant : sa boîte va s'ouvrir.
   */
  get understood(): boolean {
    if (this.box || this.working) return true
    if (this.unknown || this.isLoggingIn) return false
    return !!this.door?.isThere || (this.busyAt !== 0 && Date.now() - this.busyAt < BUSY_MS)
  }

  /** Temps laissé au magasin pour qu'on y comprenne quelque chose, avant de montrer sa vraie fenêtre (ms) */
  get patience(): number {
    return this.door ? PAGE_PATIENCE_MS : PATIENCE_MS
  }

  /** Aucune boîte comprise depuis ce temps (ms) */
  get lostFor(): number {
    return this.understood ? 0 : Date.now() - this.lostAt
  }

  /** « Installer » est appuyé chez le magasin : il n'y a plus rien à annuler */
  get isPressed(): boolean {
    return this.pressed
  }

  /** Une boîte est ouverte depuis un moment, et Gamer Room ne la comprend pas : sa fenêtre (sinon null) */
  get puzzledBy(): bigint | null {
    return this.unknown && Date.now() - this.unknown.since >= PUZZLED_MS ? this.unknown.hwnd : null
  }

  /**
   * Riot, Battle.net : la suite se passe sur la page du jeu, dans leur grande fenêtre. (Steam et Epic ouvrent leur boîte tout de
   * suite : si rien ne vient après une réponse du joueur, c'est qu'ils ont renoncé.)
   */
  get hasPage(): boolean {
    return this.door !== null
  }

  /** On n'a encore rien demandé au magasin : une boîte ouverte chez lui n'est pas la sienne, la carte reviendra après */
  get hasNotAsked(): boolean {
    return !!this.door && !this.door.wasPressed
  }

  /** Battle.net demande au joueur de se connecter (ou vient juste de finir) */
  private get isLoggingIn(): boolean {
    return Date.now() - this.loginAt < AFTER_LOGIN_MS
  }

  /** Pareil, en regardant ses fenêtres maintenant. */
  private asksLogin(): boolean {
    if (this.store === 'Battle.net' && this.host.windows().some((hwnd) => isLoginTitle(wm.getWindowTitle(hwnd)))) this.loginAt = Date.now()
    return this.isLoggingIn
  }

  /** Le joueur vient de cliquer dans la vraie fenêtre : elle est peut-être en train de se fermer. */
  noteClick(): void {
    this.restUntil = Date.now() + CLICKED_MS
  }

  /** La carte revient à l'écran (question répondue, joueur connecté…) : la boîte qui était devant elle n'y est plus. */
  comeBack(): void {
    this.unknown = null
    // (Il a peut-être changé quelque chose dans la vraie fenêtre : elle est relue d'abord)
    this.drive = null
    this.readAt = 0
    this.change({ status: 'waiting' })
  }

  /** À appeler souvent : regarde si la boîte du magasin est là, et ce qu'elle dit. `aside` : c'est la vraie fenêtre qui est à l'écran. */
  look(aside: boolean): void {
    if (this.over || this.reading || this.working || Date.now() < this.restUntil) return
    if (Date.now() - this.readAt < this.readEvery(aside)) return
    if (this.asksLogin()) return
    this.readAt = Date.now()
    this.reading = this.readBoxes(aside)
      .catch((error) => console.error('[installer] Erreur en lisant la boîte du magasin', error))
      .finally(() => {
        this.reading = null
      })
  }

  private readEvery(aside: boolean): number {
    if (!this.box || this.goneAt) return aside ? ASIDE_MS : 0
    return this.box.box.diskBytes === null && Date.now() - this.boxSince < SIZE_COMES_MS ? 0 : MIRROR_MS
  }

  /** Le joueur choisit un disque, un dossier ou une case dans la carte : c'est fait tout de suite chez le magasin. */
  choose(choice: InstallChoice): void {
    if (this.over || this.ordered || !this.box) return
    if ('option' in choice) {
      if (!this.box.box.options.some((o) => o.id === choice.option)) return
      this.wantedOptions.set(choice.option, choice.checked)
    } else {
      const wanted = this.placeFor(choice)
      if (!wanted || ('drive' in choice && this.card.place === choice.drive)) return
      this.wantedPlace = wanted
    }
    this.change({ refused: null })
    this.show()
    this.work()
  }

  /** Ce qu'il faut choisir chez le magasin pour ce disque, ou ce dossier. null : il n'en veut pas. */
  private placeFor(choice: { drive: string } | { folder: string }): { id: string; place: string } | null {
    if (this.store === 'Steam') return 'drive' in choice ? { id: choice.drive, place: choice.drive } : null
    if ('drive' in choice) {
      const place = this.folders.get(choice.drive)
      return place ? { id: choice.drive, place } : null
    }
    const folder = normalize(choice.folder)
    return { id: FOLDER, place: this.store === 'Riot Client' ? riotFolderIn(folder) : folder }
  }

  /** Le joueur a cliqué sur « Installer » dans la carte. (Un choix est en train d'être fait ? Juste après.) */
  give(): void {
    if (this.over || this.ordered || !this.box || this.card.place === null) return
    console.log(`[installer] "${this.game.name}" : installation demandée`)
    this.ordered = true
    this.show()
    this.work()
  }

  /** Quitte la carte pour la vraie fenêtre du magasin (« Voir la fenêtre de Steam », ou launcherEmbed.ts la retire). */
  leave(why: string, hwnd: bigint | null = this.box?.hwnd ?? null): void {
    if (this.over) return
    this.over = true
    this.leaving = { why, hwnd }
    if (!this.working) this.leaveNow()
  }

  /** (Un choix était en train d'être fait : sa fenêtre de dossier, invisible, doit d'abord se refermer.) */
  private leaveNow(): void {
    if (!this.leaving) return
    const { why, hwnd } = this.leaving
    this.leaving = null
    this.host.giveUp(why, hwnd)
  }

  /**
   * Le joueur annule : la boîte du magasin aussi (Epic refuse de fermer sa fenêtre tant qu'elle est ouverte ; chez Steam, elle
   * peut être dans sa grande fenêtre). Pas encore ouverte : on l'attend, sinon elle arriverait toute seule par-dessus Gamer Room.
   * null : rien à annuler. `starting` : le magasin est en train de démarrer.
   */
  cancel(starting: boolean): Promise<void> | null {
    if (this.pressed || (this.over && !this.leaving)) return null
    this.over = true
    this.leaving = null
    return this.cancelBoxes(starting).catch((error) => console.error('[installer] Annulation impossible', error))
  }

  /** Le joueur veut déjà installer autre chose chez ce magasin : la carte suivante annulera cette boîte, si elle arrive. */
  stopWaiting(): void {
    this.hurried = true
  }

  // --- Lire --------------------------------------------------------------------------------------------------

  /** Cherche la boîte « Installer » de CE jeu dans une fenêtre du magasin. `busy` : elle est là, vide. `others` : le titre des autres. */
  private async readIn(hwnd: bigint): Promise<{ box: StoreBox | null; busy: boolean; others: string[] }> {
    const { kind, understand } = RULES[this.store]
    let box: StoreBox | null = null
    let busy = false
    const others: string[] = []
    // (Battle.net : sa boîte est une fenêtre à part. La grande, avec toute sa page, serait bien trop longue à lire)
    // (Ni une petite qui vient d'arriver toute seule : elle ne fait peut-être que passer. Celle qu'on a demandée : tout de suite)
    if (kind === 'window' && (!this.host.isBox(hwnd) || (this.passing.has(hwnd) && !this.door?.wasPressed))) return { box, busy, others }
    const roots = [...this.folders.values(), ...(this.wantedPlace ? [this.wantedPlace.place] : [])]
    for (const nodes of (await readWindow(hwnd, kind))?.boxes ?? []) {
      const understood = understand(nodes, roots)
      if (understood && 'busy' in understood) busy ||= isBoxOf(this.game, { game: understood.busy })
      else if (understood && !box && isBoxOf(this.game, understood)) box = understood
      else if (understood && (this.isAbandoned(understood.game) || this.door?.openedWrongBox())) await this.dismiss(hwnd, understood.cancel)
      else if (kind !== 'window' || asksSomething(nodes)) others.push(nodes[0]?.name ?? '')
    }
    return { box, busy, others }
  }

  /** Annule cette boîte, et la laisse se fermer. */
  private async dismiss(hwnd: bigint, cancel: number | null): Promise<void> {
    await dismissBox(hwnd, cancel)
    await this.letClose(hwnd)
  }

  /** On vient de répondre à sa boîte. Si c'est une fenêtre à part, elle se ferme : rien n'est lu pendant ce temps. */
  private async letClose(hwnd: bigint): Promise<void> {
    if (RULES[this.store].kind !== 'window') return
    const end = Date.now() + CLOSING_MS
    while (wm.isWindowShown(hwnd) && Date.now() < end) await wait(40)
  }

  /** La boîte d'un jeu que le joueur vient d'annuler ? (Annulé veut dire annulé, même si elle arrive en retard.) */
  private isAbandoned(name: string): boolean {
    return abandoned.some((a) => a.store === this.store && Date.now() < a.until && isSameGame(a.name, name))
  }

  /** Regarde les fenêtres du magasin : sa boîte « Installer » (`busy` : encore vide), ou (`unknown`) une boîte qu'on ne connaît pas. */
  private async survey(): Promise<{ box: OpenBox | null; busy: bigint | null; unknown: bigint | null }> {
    let box: OpenBox | null = null
    let busy: bigint | null = null
    const unknown: { hwnd: bigint; title: string }[] = []
    for (const hwnd of this.asksLogin() ? [] : this.host.windows()) {
      const seen = await this.readIn(hwnd)
      if (seen.box) box ??= { hwnd, box: seen.box }
      if (seen.busy) busy ??= hwnd
      for (const title of seen.others) unknown.push({ hwnd, title })
    }
    if (box) for (const { title } of unknown) this.others.add(title)
    return { box, busy, unknown: box ? null : (unknown.find(({ title }) => !this.others.has(title))?.hwnd ?? null) }
  }

  private async readBoxes(aside: boolean): Promise<void> {
    const seen = await this.survey()
    if (this.over || this.working) return
    this.busyAt = seen.busy === null ? 0 : this.busyAt || Date.now()
    if (!seen.box) return this.missBox(seen, aside)
    if (!this.box) {
      console.log(`[installer] Boîte « Installer » de ${this.store} lue, ${Date.now() - this.openedAt} ms après le clic`) // pas-a-traduire
      this.boxSince = Date.now()
    }
    noteRead(this.store)
    this.unknown = null
    this.goneAt = 0
    this.box = seen.box
    if (this.store === 'Steam' && this.drive === null) await this.findDrive(seen.box.hwnd)
    if (!this.over && !this.working) this.show()
  }

  /** Sa boîte n'est pas là. */
  private async missBox(seen: { busy: bigint | null; unknown: bigint | null }, aside: boolean): Promise<void> {
    if (this.box) {
      // (Elle y était : sa page se redessine, ou elle a été fermée chez le magasin. launcherEmbed.ts ferme la carte si rien ne vient)
      this.goneAt ||= Date.now()
      if (Date.now() - this.goneAt < GONE_MS) return
      this.lose()
    }
    if (seen.unknown === null) {
      this.unknown = null
      if (seen.busy === null && this.door) await this.openBox(this.door, aside)
    } else if (this.unknown?.hwnd !== seen.unknown) this.unknown = { hwnd: seen.unknown, since: Date.now() }
  }

  /** Sa boîte n'est plus là : plus rien à montrer, ni à choisir. */
  private lose(): void {
    this.box = null
    this.drive = null
    this.goneAt = 0
    this.lostAt = Date.now()
    this.ordered = false
    this.wantedPlace = null
    this.wantedOptions.clear()
    this.change({ status: 'waiting', changing: [], refused: null })
  }

  /** Relit cette boîte. (Sa page se redessine parfois un instant : on insiste un peu avant de la croire fermée.) */
  private async readAgain(hwnd: bigint): Promise<StoreBox | null> {
    const end = Date.now() + GONE_MS
    while (!this.over && wm.isWindowShown(hwnd)) {
      const { box } = await this.readIn(hwnd)
      if (box || Date.now() > end) return box
      await wait(60)
    }
    return null
  }

  /** Riot, Battle.net : pas encore de boîte. On appuie sur le bouton « Installer » de la page du jeu, dès qu'il est là. */
  private async openBox(door: StoreDoor, aside: boolean): Promise<void> {
    const wasThere = door.isThere
    // (Battle.net : dans sa page seulement. Ses autres fenêtres ne font peut-être que passer)
    const pages = this.host.windows().filter((hwnd) => this.store !== 'Battle.net' || !this.host.isBox(hwnd))
    const problem = await door.knock(pages, !aside)
    if (wasThere && !door.isThere) this.lostAt = Date.now()
    if (problem) this.leave(problem)
  }

  /** Steam : quel disque est choisi dans sa boîte ? Pas moyen de le voir : on appuie sur celui de sa dernière installation, et il l'est. */
  private async findDrive(hwnd: bigint): Promise<void> {
    const { drives } = this.box!.box
    const letters = drives.map((d) => d.letter)
    const seen = await until(async () => {
      if (this.over || letters.length === 1) return letters[0]
      const now = await this.readAgain(hwnd) // (la fenêtre a pu bouger : où sont ses lignes, maintenant ?)
      return now ? seeChosenDrive(hwnd, now.drives) : null
    }, PHOTO_MS)
    if (seen || this.over) {
      this.drive = seen
      return
    }
    const likely = [lastSteamDrive(), drives.find((d) => d.starred)?.letter].find((letter) => !!letter && letters.includes(letter)) ?? letters[0]
    console.log('[installer] Disque choisi par Steam pas reconnu sur la photo : Gamer Room en choisit un')
    if ((await chooseDrive(this.target(hwnd), likely)) === null) this.drive = likely
  }

  // --- Montrer -----------------------------------------------------------------------------------------------

  /** La carte montre ce que dit la boîte du magasin… et, tout de suite, ce que le joueur vient d'y changer (`changing`). */
  private show(): void {
    if (!this.box) return
    const { box } = this.box
    const wanted = this.wantedPlace && driveOf(`${this.wantedPlace.place}\\`)
    const place = box.folder ? driveOf(box.folder.shown) : this.drive
    this.change({
      status: this.ordered ? 'sending' : 'ready',
      places: this.placesOf(box),
      place: wanted ?? place,
      folder: box.folder?.shown ?? null,
      options: box.options.map(({ id, label, checked }) => ({ id, label, checked: this.wantedOptions.get(id) ?? checked })),
      changing: [...(wanted ? [wanted, FOLDER] : []), ...this.wantedOptions.keys()],
      notes: box.notes ?? [],
      diskBytes: box.diskBytes,
      downloadBytes: box.downloadBytes
    })
  }

  /** Steam : les disques de sa boîte. Les autres n'écrivent qu'un dossier : celui-là, et les autres disques du PC. */
  private placesOf(box: StoreBox): InstallPlace[] {
    if (!box.folder) return box.drives.map(({ letter, name, freeBytes }) => ({ id: letter, name, freeBytes }))
    // (Celui-là est peut-être un autre que prévu : c'est lui qu'il faudra redonner)
    if (!this.wantedPlace) this.folders.set(driveOf(box.folder.shown), normalize(box.folder.path))
    return [...this.folders.keys()].sort().map((id) => ({ id, ...(this.drives.get(id) ?? this.readDrive(id)) }))
  }

  /** Lit le nom et la place libre d'un disque : la carte les écrira dès qu'ils arrivent. */
  private readDrive(id: string): Pick<InstallPlace, 'name' | 'freeBytes'> {
    const unknown = { name: null, freeBytes: null }
    this.drives.set(id, unknown)
    void readDrive(id).then((found) => {
      this.drives.set(id, found)
      if (!this.over) this.show()
    })
    return unknown
  }

  /** Change la carte, et ne prévient l'interface que si quelque chose est différent. */
  private change(patch: Partial<InstallCard>): void {
    const next = { ...this.card, ...patch }
    if (JSON.stringify(next) === JSON.stringify(this.card)) return
    this.card = next
    this.host.changed()
  }

  // --- Répondre ----------------------------------------------------------------------------------------------

  private target(hwnd: bigint): BoxToAnswer {
    return { store: this.store, hwnd, read: () => this.readAgain(hwnd), stopped: () => this.over, keepFocus: () => this.host.keepFocus() }
  }

  /** Fait ce que le joueur a choisi, une chose à la fois. (Il change d'avis entre-temps ? Seul son dernier choix compte.) */
  private work(): void {
    this.working ??= this.doAll()
      .catch((error) => {
        console.error('[installer] Erreur en répondant au magasin', error)
        this.leave('erreur') // pas-a-traduire
      })
      .finally(() => {
        this.working = null
        this.leaveNow()
      })
  }

  private async doAll(): Promise<void> {
    await this.reading
    while (!this.over && this.box && (this.wantedPlace || this.wantedOptions.size > 0)) await this.doNext(this.box.hwnd)
    if (!this.over && this.box && this.ordered) await this.send(this.box.hwnd)
  }

  /** Fait UN choix dans la boîte du magasin, la relit, et montre ce qu'elle dit maintenant. */
  private async doNext(hwnd: bigint): Promise<void> {
    const startedAt = Date.now()
    const target = this.target(hwnd)
    const wanted = this.wantedPlace
    let id: string
    let problem: string | null
    /** Il n'a pas changé d'avis pendant ce temps-là */
    let isLast: boolean
    if (wanted) {
      id = wanted.id
      problem = this.store === 'Steam' ? await chooseDrive(target, wanted.place) : await chooseFolder(target, wanted.place, this.created)
      if (!problem && this.store === 'Steam') this.drive = wanted.place
      if (!problem && this.store !== 'Steam') this.folders.set(driveOf(wanted.place), wanted.place)
      isLast = this.wantedPlace === wanted
      if (isLast) this.wantedPlace = null
    } else {
      const [option, checked] = [...this.wantedOptions][0]
      id = option
      problem = await setOption(target, option, checked)
      isLast = this.wantedOptions.get(option) === checked
      if (isLast) this.wantedOptions.delete(option)
    }
    if (this.over) return
    const box = await this.readAgain(hwnd)
    if (this.over) return
    if (!box) return this.lose()
    // (« folder » plutôt que le dossier : son chemin peut porter le nom du joueur)
    console.log(`[installer] ${id} : ${problem ? `refusé par ${this.store}, ${problem}` : `fait chez ${this.store}`} (${Date.now() - startedAt} ms)`) // pas-a-traduire
    this.box = { hwnd, box }
    if (problem && isLast) {
      this.ordered = false // (il a peut-être déjà cliqué sur « Installer » : pas ailleurs que là où il voulait)
      this.change({ refused: id })
    }
    this.show()
    if (wanted) await this.created.clean(box.folder?.shown ?? null)
  }

  /** « Installer » : sa boîte dit toujours ce que la carte montrait au joueur ? Alors on appuie. */
  private async send(hwnd: bigint): Promise<void> {
    const startedAt = Date.now()
    const seen = this.card
    const target = this.target(hwnd)
    // (Steam : ses mots ne disent pas quel disque est choisi. On rappuie sur celui de la carte : s'il l'est déjà, ça ne change rien)
    const problem = this.store === 'Steam' ? await chooseDrive(target, seen.place!) : null
    if (this.over) return
    if (problem) return this.leave(problem, hwnd)
    const box = await this.readAgain(hwnd)
    if (this.over) return
    if (!box) return this.lose()
    this.box = { hwnd, box }
    if (this.store === 'Steam') this.drive = seen.place
    this.show()
    if (choicesOf(this.card) !== choicesOf(seen)) {
      console.log(`[installer] La boîte de ${this.store} a changé toute seule : au joueur de regarder avant de valider`) // pas-a-traduire
      this.ordered = false
      return this.show()
    }
    const stuck = await pressInstall(target)
    if (this.over) return
    if (stuck) return this.leave(stuck, hwnd)
    this.pressed = true
    console.log(`[installer] Boîte de ${this.store} validée en ${Date.now() - startedAt} ms`) // pas-a-traduire
    await this.follow(hwnd)
  }

  /**
   * « Installer » est appuyé. L'installation a-t-elle commencé ? C'est regardé à part, sans attendre les lectures : juste
   * après le clic, la grande fenêtre de Steam met parfois une demi-seconde à se lire (20 ms d'habitude).
   */
  private async follow(hwnd: bigint): Promise<void> {
    const since = Date.now()
    const { hasStarted } = RULES[this.store]
    const watch = setInterval(() => {
      if (!this.over && hasStarted(this.game, since)) this.finish()
    }, FOLLOW_MS)
    try {
      await this.followBoxes(hwnd)
    } finally {
      clearInterval(watch)
    }
  }

  /** La boîte doit partir. Une autre peut venir (contrat, clé du jeu) : elle est pour le joueur. */
  private async followBoxes(hwnd: bigint): Promise<void> {
    let pressedAt = Date.now()
    let triedAgain = false
    let goneSince = 0
    let unknownSince = 0
    await this.letClose(hwnd)
    while (!this.over) {
      await wait(FOLLOW_MS)
      if (this.over) return
      const { box, busy, unknown } = await this.survey()
      if (this.over) return
      const since = Date.now() - pressedAt
      if (box) {
        goneSince = unknownSince = 0
        if (since < OBEY_MS || (!box.box.install.enabled && since < WORKING_MS)) continue
        if (triedAgain) return this.leave("le magasin n'a pas obéi", box.hwnd) // pas-a-traduire
        triedAgain = true
        pressedAt = Date.now()
        await pressNode(box.hwnd, box.box.install.node)
        await this.letClose(box.hwnd)
      } else if (busy !== null) {
        goneSince = unknownSince = 0
        if (since >= WORKING_MS) return this.leave('le magasin travaille toujours', busy) // pas-a-traduire
      } else if (unknown !== null) {
        unknownSince ||= Date.now()
        if (Date.now() - unknownSince >= PUZZLED_MS) return this.leave('le magasin demande autre chose', unknown) // pas-a-traduire
      } else {
        unknownSince = 0
        goneSince ||= Date.now()
        if (Date.now() - goneSince >= CALM_MS) return this.finish()
      }
    }
  }

  private finish(): void {
    if (this.over) return
    this.over = true
    this.host.done()
  }

  private async cancelBoxes(starting: boolean): Promise<void> {
    await this.reading
    await this.working
    closeFolderWindows(this.store)
    let last = this.box?.hwnd ?? null
    // (Riot, Battle.net : sans appui sur le bouton de leur page, aucune boîte ne viendra)
    const late = this.door ? this.door.mayStillOpenFor : starting ? LATE_BOX_STARTING_MS : LATE_BOX_MS
    const end = Date.now() + (last !== null ? GONE_MS : late)
    for (let pressed = 0; pressed < MAX_BOXES; ) {
      if (this.hurried && pressed === 0) {
        abandoned.push({ store: this.store, name: this.game.name, until: end })
        break
      }
      const { box, busy } = await this.survey()
      const found = box?.hwnd ?? busy
      if (found !== null) {
        last = found
        pressed++
        await this.dismiss(found, box?.box.cancel ?? null)
      } else if (pressed > 0 || Date.now() > end) break
      await wait(starting && found === null ? 400 : 200)
    }
    if (last !== null) console.log(`[installer] Boîte de ${this.store} annulée`) // pas-a-traduire
    // (Ses fenêtres vont être fermées. Surtout ne pas arrêter le lecteur maintenant : c'est ce qui a figé Battle.net)
    await whenReaderRests()
    await this.created.clean(null)
  }
}

/** Ce que le joueur a choisi, tel qu'il le voit. */
function choicesOf({ place, folder, options }: InstallCard): string {
  return JSON.stringify([place, folder, options])
}

/**
 * Battle.net : cette petite fenêtre attend-elle vraiment une réponse ? Pas une page web ni un mot de passe (launcherEmbed.ts la
 * montre au joueur, puis la carte revient), ni son écran de chargement (aucun bouton).
 */
function asksSomething(nodes: WindowNode[]): boolean {
  return !nodes.some((n) => n.password || n.role === 'document') && nodes.some((n) => isButton(n) && n.name && n.enabled)
}
