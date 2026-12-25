// Une question d'un magasin, posée par Gamer Room (« Ta manette n'est pas compatible… OK ») : sa fenêtre reste cachée derrière
// nous, et ce que le joueur répond dans la carte (components/QuestionCard.tsx) y est recopié.
//
//  1. Dès que le panneau a choisi la fenêtre à montrer (launcherEmbed.ts), elle est lue, pendant qu'elle se prépare : quand elle
//     est prête, on sait déjà ce qu'elle veut, et le joueur n'attend pas ;
//  2. une question simple (readQuestion.ts) : sa carte. Tout le reste : la vraie fenêtre, comme avant ;
//  3. la réponse : relue d'abord (elle a pu changer), cases et choix recopiés et vérifiés, PUIS son bouton ;
//  4. elle s'en va : c'est fini. Une autre arrive à sa place : la carte la pose. Rien ne se passe : la vraie fenêtre.
//
// Rien de ce qui est lu n'est écrit dans le journal.

import type { QuestionAnswer, QuestionCard } from '@shared/question'
import { pressNode, readWindow, selectNode, toggleNode, warmReader, whenReaderRests } from '../windowReader'
import type { BoxKind } from '../windowReader/windowNodes'
import * as wm from '../windowManager'
import { questionKey, readQuestion, type BoxSense, type StoreQuestion } from './readQuestion'

/** Relue toutes les … (ms) jusqu'à deux lectures pareilles : une page web arrive d'abord vide, puis à moitié dessinée */
const READ_MS = 90
/** … et pendant ce temps au plus (ms). Toujours pas comprise : sa vraie fenêtre */
const THINK_MS = 1_300
/** On sait ce qu'elle veut : regarde de temps en temps si elle a changé (ms) */
const WATCH_MS = 700
/** Bouton grisé (Steam laisse une seconde pour lire) : on attend qu'il s'allume, au plus (ms) */
const WAKE_MS = 4_000
/** Une case cochée qui ne se relit pas cochée : on répond quand même après ce temps (ms) */
const CHECK_MS = 600
/** Réponse donnée, et rien ne se passe après ce temps : le joueur finit dans la vraie fenêtre (ms) */
const OBEY_MS = 3_000
/** Répondue : une autre question peut venir au même endroit. On laisse ce temps au magasin… et celui-là s'il travaille (ms) */
const CALM_MS = 1_500
const BUSY_MS = 8_000
/** Annulée : temps laissé à sa fenêtre pour se fermer (ms) */
const CANCEL_MS = 1_200
/** Répondue : sa petite fenêtre est sûrement en train de se fermer. On ne la relit pas pendant ce temps (ms ; windowReader/index.ts) */
const CLOSING_MS = 700

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Le numéro de la dernière question posée (QuestionCard.id) */
let lastCard = 0

/** Lit cette fenêtre et dit ce qu'elle veut. (Plusieurs boîtes ouvertes dedans : la première qui pose une question.) */
export async function senseWindow(hwnd: bigint, box: BoxKind, store: string | null, game: string | null): Promise<BoxSense> {
  if (!wm.isWindowShown(hwnd)) return { kind: 'empty' }
  const boxes = (await readWindow(hwnd, box))?.boxes ?? []
  const senses = boxes.map((nodes) => readQuestion(nodes, store, game))
  return senses.find((sense) => sense.kind === 'question') ?? senses[0] ?? { kind: 'empty' }
}

export interface QuestionHost {
  /** Qui demande, écrit sur la carte (« Steam ») */
  from: string
  /** Le magasin (son nom dans un titre n'apprend rien), ou null : un autre programme */
  store: string | null
  /** Le jeu (la carte montre déjà sa jaquette), ou null */
  game: string | null
  /** Après la réponse, une autre question peut-elle venir au même endroit ? (La carte reste alors un moment) */
  patient: () => boolean
  /** Il y a du nouveau : au panneau de voir quoi en faire */
  changed: () => void
}

export class QuestionAsk {
  /**
   * 'thinking' : on la lit, on ne sait pas encore ; 'none' : pas de question en ce moment (jamais eu, ou répondue) ; 'open' :
   * une question attend le joueur ; 'sending' : il a répondu ; 'real' : c'est la vraie fenêtre qu'il doit voir.
   */
  state: 'thinking' | 'none' | 'open' | 'sending' | 'real' = 'thinking'
  /** Une question a été posée ici (même si c'est fini) */
  asked = false
  private card: QuestionCard | null = null
  private question: StoreQuestion | null = null
  private key = ''
  /** Ce que disait la lecture d'avant (deux pareilles de suite : on y croit) */
  private lastKey = ''
  private readonly startedAt = Date.now()
  /** Réponse donnée : quand son bouton a été appuyé (0 : pas encore), et quand la fenêtre a commencé à dire autre chose */
  private pressedAt = 0
  private leftAt = 0
  /** On est en train d'y répondre */
  private filling = false
  /** On ne la regarde plus */
  private over = false

  /** `box` : la fenêtre entière (petite fenêtre à part), ou seulement les boîtes ouvertes dedans (grande fenêtre du magasin). */
  constructor(
    readonly hwnd: bigint,
    private readonly box: BoxKind,
    private readonly host: QuestionHost
  ) {
    warmReader()
    void this.watch()
  }

  /** La question à poser au joueur, ou null (pas de question, ou c'est la vraie fenêtre qu'il doit voir). */
  get view(): QuestionCard | null {
    return this.state === 'open' || this.state === 'sending' ? this.card : null
  }

  /** On ne la regarde plus. */
  stop(): void {
    this.over = true
  }

  /** Le joueur préfère la vraie fenêtre. */
  showReal(): void {
    this.become('real')
  }

  // --- Lire --------------------------------------------------------------------------------------------------

  private async watch(): Promise<void> {
    while (!this.over) {
      if (!this.filling && !this.mayBeClosing) {
        const seen = await this.read()
        if (!this.over && !this.filling) this.take(seen)
      }
      await wait(this.state === 'thinking' || this.state === 'sending' ? READ_MS : WATCH_MS)
    }
  }

  private get mayBeClosing(): boolean {
    return this.box === 'window' && this.pressedAt !== 0 && Date.now() - this.pressedAt < CLOSING_MS && wm.isWindowShown(this.hwnd)
  }

  private read(): Promise<BoxSense> {
    return senseWindow(this.hwnd, this.box, this.host.store, this.host.game)
  }

  private take(seen: BoxSense): void {
    const key = seen.kind === 'question' ? questionKey(seen.question) : seen.kind
    const sure = key === this.lastKey
    this.lastKey = key
    if (this.state === 'thinking') {
      const late = Date.now() - this.startedAt >= THINK_MS
      // (Grande fenêtre sans aucune boîte ouverte : rien à attendre. Une petite fenêtre vide, elle, se dessine encore)
      if (seen.kind === 'empty' && (this.box !== 'window' || late)) this.become('none')
      else if (seen.kind !== 'empty' && (sure || late)) this.follow(seen, key)
      return
    }
    if (this.state === 'sending') {
      if (key === this.key) {
        this.leftAt = 0
        if (this.pressedAt && Date.now() - this.pressedAt >= OBEY_MS) this.become('real')
        return
      }
      this.leftAt ||= Date.now()
      const calm = seen.kind === 'empty' || seen.kind === 'silent' || seen.kind === 'busy'
      // (Le même titre, avec d'autres mots : c'est elle qui s'en va, morceau par morceau)
      const leaving = seen.kind === 'question' && seen.question.title === this.card?.title
      const patience = leaving ? CALM_MS : !calm || !this.host.patient() ? 0 : seen.kind === 'busy' ? BUSY_MS : CALM_MS
      if (!sure || Date.now() - this.leftAt < patience) return
    }
    if (sure && key !== this.key) this.follow(seen, key)
  }

  /** Voilà ce qu'elle veut maintenant. */
  private follow(seen: BoxSense, key: string): void {
    this.key = key
    if (seen.kind !== 'question') {
      const forPlayer = seen.kind === 'login' || seen.kind === 'form' || seen.kind === 'long'
      return this.become(forPlayer ? 'real' : 'none')
    }
    const { question } = seen
    this.question = question
    this.card = {
      id: ++lastCard,
      status: 'open',
      from: this.host.from,
      title: question.title,
      lines: question.lines,
      choices: question.choices.map(({ label, checked }) => ({ label, checked })),
      checks: question.checks.map(({ label, checked }) => ({ label, checked })),
      notes: question.notes,
      buttons: question.buttons.map(({ label, cancels }) => ({ label, cancels }))
    }
    this.asked = true
    this.become('open')
  }

  private become(state: QuestionAsk['state']): void {
    if (this.over || (this.state === state && state !== 'open')) return
    this.state = state
    this.pressedAt = this.leftAt = 0
    // (La vraie fenêtre est à l'écran : c'est au joueur, on ne lit plus rien)
    if (state === 'real') this.over = true
    this.host.changed()
  }

  // --- Répondre ----------------------------------------------------------------------------------------------

  /** La réponse du joueur. Renvoie vrai si c'était « Annuler », et que le magasin l'a bien reçu. */
  async answer(answer: QuestionAnswer): Promise<boolean> {
    if (this.over || this.state !== 'open' || !this.card || answer.id !== this.card.id) return false
    const cancels = this.card.buttons[answer.button]?.cancels === true
    this.card = {
      ...this.card,
      status: 'sending',
      choices: this.card.choices.map((choice, i) => ({ ...choice, checked: answer.choice === null ? choice.checked : i === answer.choice })),
      checks: this.card.checks.map((check, i) => ({ ...check, checked: answer.checks[i] ?? check.checked }))
    }
    this.filling = true
    this.become('sending')
    try {
      const problem = await this.fill(answer, cancels)
      if (this.over) return false
      if (!problem) {
        this.pressedAt = Date.now()
        return cancels
      }
      console.log(`[question] Réponse impossible (${problem})`)
      // (Elle a changé entre-temps : la lecture suivante dira ce qu'elle est devenue)
      if (problem === CHANGED) this.lastKey = this.key = ''
      else this.become('real')
    } catch (error) {
      console.error('[question] Erreur en répondant', error)
      this.become('real')
    } finally {
      this.filling = false
    }
    return false
  }

  /** Recopie la réponse dans la fenêtre. Renvoie ce qui a coincé, ou null : c'est fait. */
  private async fill(answer: QuestionAnswer, cancels: boolean): Promise<string | null> {
    const { key } = this
    let now = await this.stillThere(key)
    if (!now) return CHANGED
    const wanted = (i: number, checked: boolean): boolean => answer.checks[i] ?? checked
    if (!cancels) {
      const choice = answer.choice === null ? undefined : now.choices[answer.choice]
      if (choice && !choice.checked && !(await selectNode(this.hwnd, choice.node))) return 'choix' // pas-a-traduire
      for (const [i, check] of now.checks.entries()) {
        if (wanted(i, check.checked) !== check.checked) await toggleNode(this.hwnd, check.node)
      }
    }
    const startedAt = Date.now()
    for (;;) {
      now = await this.stillThere(key)
      if (!now || this.over) return CHANGED
      const age = Date.now() - startedAt
      const chosen = cancels || answer.choice === null || now.choices[answer.choice]?.checked === true
      const ticked = cancels || age >= CHECK_MS || now.checks.every((check, i) => check.checked === wanted(i, check.checked))
      const button = now.buttons[answer.button]
      if (!button) return 'bouton' // pas-a-traduire
      if (chosen && ticked && button.enabled) return (await pressNode(this.hwnd, button.node)) ? null : 'refus' // pas-a-traduire
      if (age >= WAKE_MS) return chosen ? 'grisé' : 'choix' // pas-a-traduire
      await wait(READ_MS)
    }
  }

  /** La même question, relue à l'instant (ses numéros sont neufs) ; null : ce n'est plus elle. */
  private async stillThere(key: string): Promise<StoreQuestion | null> {
    const seen = await this.read()
    return seen.kind === 'question' && questionKey(seen.question) === key ? seen.question : null
  }

  /**
   * Le joueur ne répond pas (« Retour »), ou le lancement est annulé : la question aussi, sinon elle resterait ouverte chez le
   * magasin, cachée. « Annuler » s'il y en a un ; sinon une petite fenêtre se ferme comme par sa croix.
   */
  async cancel(): Promise<void> {
    const question = this.state === 'open' ? this.question : null
    this.over = true
    if (!question) return
    const { key } = this
    const explicit = question.buttons.some((button) => button.cancels)
    const press = async (): Promise<void> => {
      const node = (await this.stillThere(key))?.cancel ?? null
      if (node !== null) await pressNode(this.hwnd, node)
    }
    try {
      if (this.box !== 'window') return await press()
      await whenReaderRests()
      if (explicit) await press()
      else wm.requestCloseWindow(this.hwnd)
      const until = Date.now() + CANCEL_MS
      while (Date.now() < until && wm.isWindowShown(this.hwnd)) await wait(40)
      if (!wm.isWindowShown(this.hwnd)) return
      if (explicit) wm.requestCloseWindow(this.hwnd)
      else await press()
    } catch (error) {
      console.error('[question] Annulation impossible', error)
    }
  }
}

/** Ce n'est plus la même question : elle a changé, ou sa fenêtre s'est fermée */
const CHANGED = 'elle a changé' // pas-a-traduire
