// Un magasin FERMÉ au moment où le joueur clique sur « Installer » : il démarre, et le panneau (launcherEmbed.ts) attend sa
// fenêtre d'installation. Ici : reconnaître un magasin qui démarre, et lui REDEMANDER sa fenêtre si elle ne vient pas.
//
// Le piège : Steam ouvre sa grande fenêtre en démarrant, et n'ouvre « Installer » dans une petite fenêtre À PART que si cette
// grande fenêtre ne se voit pas. Cachée derrière le hub, elle ne se voit pas (voir wakeHidden, launcherEmbed.ts)… sauf pendant
// l'instant où elle s'ouvre. S'il lit la demande pile à ce moment, la boîte s'ouvre DEDANS, là où le joueur ne la voit pas.
// Attendre plus longtemps ne sert à rien : on ferme cette grande fenêtre et on lui redemande (askStoreAgain).
// Pourquoi, et les mesures : docs/fonctionnalites/panneau-des-fenetres.md

import * as wm from './windowManager'
import { isWindowExeOfStore } from './knownLaunchers'

/** Un magasin démarré depuis moins que ce temps n'a peut-être pas fini d'ouvrir ses fenêtres (ms) */
const JUST_STARTED_MS = 15_000
/** On regarde ce que fait le magasin toutes les … (ms) : pas à chaque vérification du panneau, c'est du travail pour Windows */
const LOOK_EVERY_MS = 700

/** Les programmes de ce magasin qui tournent (leurs numéros) */
export function programsOf(store: string): number[] {
  return [...wm.snapshotProcesses().values()].filter((p) => isWindowExeOfStore(store, p.exeName)).map((p) => p.pid)
}

/**
 * Ce magasin est-il fermé, ou en train de démarrer ? (Démarré à l'instant : « Installer » annulé puis recliqué, ou le PC
 * vient de s'allumer et le magasin s'ouvre avec Windows. Lui aussi ouvre d'abord ses fenêtres de passage.)
 */
export function isStoreStarting(store: string): boolean {
  const programs = programsOf(store)
  if (programs.length === 0) return true
  const births = programs.map((pid) => wm.getProcessStartTime(pid)).filter((at) => at !== null)
  return births.length > 0 && Date.now() - Math.min(...births) < JUST_STARTED_MS
}

/** Suit un magasin : s'est-il arrêté en route ? (Le joueur l'a quitté depuis « Se connecter », il se fermait déjà, il a planté…) */
export class StoreLife {
  /** Il tournait déjà quand on lui a parlé */
  readonly wasOpen: boolean
  private seen: boolean
  private goneSince = 0
  private lookedAt = 0

  constructor(private readonly store: string) {
    this.seen = this.wasOpen = programsOf(store).length > 0
  }

  /** Arrêté depuis au moins `ms` ? (Jamais vrai avant son démarrage. Pour se mettre à jour, il ne s'absente qu'un instant.) */
  stoppedFor(ms: number): boolean {
    const now = Date.now()
    if (now - this.lookedAt >= LOOK_EVERY_MS) {
      this.lookedAt = now
      const running = programsOf(this.store).length > 0
      if (running) this.seen = true
      this.goneSince = running ? 0 : this.goneSince || now
    }
    return this.seen && this.goneSince !== 0 && now - this.goneSince >= ms
  }
}

/** La demande faite au magasin, et de quoi la refaire */
export interface StoreRequest {
  /** Ouvre le lien d'installation (comme un clic sur « Installer ») */
  ask: () => Promise<void>
  /** Le magasin peut-il répondre ? (Steam : un compte est connecté. Sinon, c'est le joueur qu'il attend.) */
  canAnswer: () => Promise<boolean>
}

/**
 * Le magasin est prêt, et n'a rien ouvert depuis ce temps : sa fenêtre ne viendra plus (ms). D'habitude, « Installer » arrive
 * moins d'une seconde après la grande fenêtre de Steam (vérifié sur 19 démarrages) : on ne redemande donc pas pour rien.
 */
const LOST_AFTER_MS = 2_500
/** Toujours rien : on redemande après ce temps (ms), et pas plus de MAX_TIMES fois */
const AGAIN_AFTER_MS = 4_000
const MAX_TIMES = 3
/** Toujours rien, ce temps après la dernière demande : la fenêtre ne viendra pas (ms) */
const HOPELESS_MS = 10_000

/** Guette une demande restée sans réponse, et la refait. */
export class LostRequestWatch {
  /** Combien de fois la demande a été refaite, et quand pour la dernière fois (0 = jamais) */
  times = 0
  askedAgainAt = 0
  /** Depuis quand le magasin peut répondre (0 = pas encore) */
  private readySince = 0
  private lookedAt = 0

  constructor(
    private readonly store: string,
    private readonly request: StoreRequest
  ) {}

  /** Le magasin peut répondre, et on n'a pas fini de lui redemander (ou la dernière demande vient de partir) */
  get stillAsking(): boolean {
    return this.readySince !== 0 && (this.times < MAX_TIMES || Date.now() - this.askedAgainAt < AGAIN_AFTER_MS)
  }

  /** Redemandé plusieurs fois, et toujours rien : ça ne sert plus à rien d'attendre */
  get hopeless(): boolean {
    return this.times >= MAX_TIMES && Date.now() - this.askedAgainAt > HOPELESS_MS
  }

  /** À appeler souvent, tant que la bonne fenêtre n'est pas venue. `quietSince` : quand le magasin a ouvert sa dernière fenêtre. */
  check(quietSince: number): void {
    if (this.times >= MAX_TIMES) return
    if (!this.readySince) return this.look()
    const wait = this.times === 0 ? LOST_AFTER_MS : AGAIN_AFTER_MS
    if (Date.now() - Math.max(quietSince, this.readySince, this.askedAgainAt) < wait) return
    this.times++
    this.askedAgainAt = Date.now()
    console.log(`[launcher-panel] ${this.store} est prêt mais n'a rien ouvert : on lui redemande sa fenêtre (${this.times} / ${MAX_TIMES})`)
    this.request.ask().catch((error) => console.warn('[launcher-panel] Demande refaite impossible', error))
  }

  private look(): void {
    if (Date.now() - this.lookedAt < LOOK_EVERY_MS) return
    this.lookedAt = Date.now()
    this.request
      .canAnswer()
      .then((ready) => {
        if (ready && !this.readySince) this.readySince = Date.now()
      })
      .catch(() => {}) // (on regardera de nouveau)
  }
}
