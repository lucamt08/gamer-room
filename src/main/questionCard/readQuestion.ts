// Que veut cette fenêtre d'un magasin ? Lue par windowReader/, comprise ici : que des règles, pas de Windows.
//
//  - une QUESTION : un titre, quelques phrases, parfois une case ou un choix, et un à quatre boutons (« Ta manette n'est pas
//    compatible… OK »). Gamer Room la pose lui-même (questionAsk.ts, components/QuestionCard.tsx) ;
//  - tout le reste est pour le joueur, dans la VRAIE fenêtre : un mot de passe ('login'), quelque chose à écrire ou une forme
//    qu'on ne connaît pas ('form'), un long contrat ('long') ;
//  - ou elle n'attend rien : elle travaille ('busy'), elle n'a rien à répondre ('silent'), ou rien n'y est encore dessiné ('empty').
//
// Un magasin existe en 30 langues : les règles regardent la forme (quelle sorte d'élément, où il est), pas les mots. Une seule
// exception : reconnaître « Annuler » et « Précédent » (CANCEL_WORDS, BACK_WORDS), pour ne pas les proposer en premier. Au moindre
// doute, c'est 'form' : jamais un bouton oublié en silence.

import type { WindowNode } from '../windowReader/windowNodes'
import { MAX_NODES } from '../windowReader/windowNodes'

export interface OptionNode {
  node: number
  label: string
  checked: boolean
}

export interface ButtonNode {
  node: number
  label: string
  enabled: boolean
  /** « Annuler » */
  cancels: boolean
}

/** Une question comprise. Les `node` sont les numéros à donner au lecteur pour appuyer. */
export interface StoreQuestion {
  title: string | null
  lines: string[]
  choices: OptionNode[]
  checks: OptionNode[]
  notes: string[]
  buttons: ButtonNode[]
  /** Sur quoi appuyer pour ne pas répondre : « Annuler », sinon sa croix, sinon son seul bouton. null : rien de sûr */
  cancel: number | null
}

export type BoxSense =
  | { kind: 'question'; question: StoreQuestion }
  | { kind: 'login' | 'form' | 'long' | 'busy' | 'silent' | 'empty' }

/** Plus de texte que ça : un contrat, à lire dans sa vraie fenêtre (caractères) */
const LONG_TEXT = 700
const MAX_LINES = 8
const MAX_BUTTONS = 4
const MAX_OPTIONS = 6
/** Le premier paragraphe est un titre s'il est plus court que ça */
const TITLE_LENGTH = 70
/** Un cadre où l'on peut cliquer est un bouton si ce qu'il contient est plus court que ça */
const BUTTON_LENGTH = 40
/** La croix d'une fenêtre : un petit carré, tout près de son coin en haut à droite (pixels) */
const CROSS_SIZE = 56
const CROSS_CORNER = 64
/** Deux textes sur la même ligne, séparés d'autant : deux colonnes, pas une phrase (pixels) */
const COLUMN_GAP = 40

type Rect = NonNullable<WindowNode['rect']>

const simple = (text: string): string => text.normalize('NFC').toLowerCase().replace(/[\s.…:!]+/g, ' ').trim()

/** « Annuler » dans les langues des magasins (tel qu'il est écrit sur un bouton, sans majuscules). */
const CANCEL_WORDS = new Set(
  [
    'annuler', 'cancel', 'abbrechen', 'cancelar', 'cancelá', 'annulla', 'annuleren', 'anuluj', 'avbryt', 'annuller', 'peruuta',
    'peru', 'zrušit', 'storno', 'mégse', 'mégsem', 'anulează', 'anulare', 'iptal', 'i̇ptal', 'отмена', 'отменить', 'скасувати',
    'отказ', 'отмяна', 'ακύρωση', 'άκυρο', 'hủy', 'huỷ', 'hủy bỏ', 'batal', 'batalkan', 'ยกเลิก', 'キャンセル', '취소', '取消', 'إلغاء'
  ].map(simple)
)

/** « Précédent », « Retour » : revenir à la page d'avant n'est jamais la réponse qu'on propose en premier. */
const BACK_WORDS = new Set(
  [
    // pas-a-traduire (les mots des magasins)
    'précédent', 'retour', 'back', 'go back', 'previous', 'zurück', 'atrás', 'regresar', 'volver', 'anterior', 'voltar', 'indietro',
    'terug', 'wstecz', 'wróć', 'tillbaka', 'tilbage', 'tilbake', 'takaisin', 'zpět', 'vissza', 'înapoi', 'geri', 'назад', 'πίσω',
    'quay lại', 'kembali', 'ย้อนกลับ', '戻る', '뒤로', '返回', '上一步', 'رجوع'
  ].map(simple)
)

/** Ce bouton annule-t-il ? */
export function isCancelWord(label: string): boolean {
  return CANCEL_WORDS.has(simple(label))
}

/** Un morceau de texte, à sa place dans la fenêtre. `rect` null : un simple retour à la ligne. */
interface Piece {
  text: string
  rect: Rect | null
  link: boolean
  heading: boolean
  /** Après le premier choix ou la première case */
  after: boolean
}

interface Paragraph {
  text: string
  heading: boolean
  after: boolean
}

/** Un disque (« Disque local (C:) ») ou un dossier (« C:\Riot Games ») */
const isPlace = (text: string): boolean => /^\s*[a-z]:[\\/]|\([a-z]:\\?\)/i.test(text)

/** Tout ce qui est DANS cet élément. */
function insideOf(nodes: WindowNode[], at: number): WindowNode[] {
  let end = at + 1
  while (end < nodes.length && nodes[end].depth > nodes[at].depth) end++
  return nodes.slice(at + 1, end)
}

const isSwitch = (n: WindowNode): boolean => n.kind === 'checkbox' || n.role === 'switch'
/** Quelque chose à écrire, ou une liste à ouvrir. (Une zone « en lecture seule » n'est qu'un texte.) */
const isField = (n: WindowNode): boolean => n.kind === 'list' || (n.kind === 'edit' && n.value === undefined)
const hasControls = (nodes: WindowNode[]): boolean =>
  nodes.some((n) => n.clickable || isSwitch(n) || isField(n) || n.kind === 'button' || n.kind === 'radio' || n.kind === 'link')
const textIn = (nodes: WindowNode[]): string =>
  nodes.filter((n) => n.kind === 'text').map((n) => n.name).join(' ').replace(/\s+/g, ' ').trim()

/**
 * `store` : le magasin (son nom dans un titre n'apprend rien), null pour un autre programme ; `game` : le jeu (la carte montre
 * déjà sa jaquette).
 */
export function readQuestion(nodes: WindowNode[], store: string | null, game: string | null): BoxSense {
  if (nodes.some((n) => n.password)) return { kind: 'login' }
  if (nodes.length >= MAX_NODES) return { kind: 'long' }
  if (nodes.some(isField)) return { kind: 'form' }
  if (nodes.some((n) => n.kind === 'progress')) return { kind: 'busy' }

  const pieces: Piece[] = []
  const buttons: ButtonNode[] = []
  const buttonRects = new Map<number, WindowNode['rect']>()
  const choices: OptionNode[] = []
  const checks: OptionNode[] = []
  for (let i = 0; i < nodes.length; ) {
    const n = nodes[i]
    const inside = insideOf(nodes, i)
    const isButton = n.kind === 'button' && !isSwitch(n)
    const isFrame = n.clickable === true && !hasControls(inside) && textIn(inside).length <= BUTTON_LENGTH
    if (isButton || isFrame) {
      const label = n.name || textIn(inside)
      buttons.push({ node: n.id, label, enabled: n.enabled, cancels: isCancelWord(label) })
      buttonRects.set(n.id, n.rect)
    } else if (n.kind === 'radio') choices.push({ node: n.id, label: n.name || textIn(inside), checked: n.checked === true })
    else if (isSwitch(n)) checks.push({ node: n.id, label: n.name || textIn(inside), checked: n.checked === true })
    else if (n.kind === 'text' || n.kind === 'link' || n.value) {
      const text = n.raw ?? n.value ?? n.name
      const after = choices.length + checks.length > 0
      // (Pas dessiné, et pas un retour à la ligne : caché dans la page)
      if (n.rect || /^\s*$/.test(text)) pieces.push({ text, rect: n.rect ?? null, link: n.kind === 'link', heading: n.role === 'heading', after })
    } else {
      i++ // (un simple cadre : on regarde dedans)
      continue
    }
    i += 1 + inside.length
  }

  // Les boutons : sans la croix, ni ceux qui ne sont dessinés nulle part
  const drawn = buttons.filter((b) => buttonRects.get(b.node) || !buttons.some((other) => buttonRects.get(other.node)))
  const cross = drawn.find((b) => isCross(buttonRects.get(b.node), nodes[0].rect))
  const answers = drawn.filter((b) => b !== cross)
  const paragraphs = joinPieces(pieces).filter((p) => {
    const text = simple(p.text)
    // (Le texte d'une case revient souvent une deuxième fois, à côté d'elle)
    return text && ![...choices, ...checks].some((option) => simple(option.label) === text)
  })

  if (answers.length === 0 && paragraphs.length + choices.length + checks.length === 0) return { kind: 'empty' }
  if (answers.length === 0 && !cross) return { kind: 'silent' }
  const length = paragraphs.reduce((sum, p) => sum + p.text.length, 0)
  if (length > LONG_TEXT || paragraphs.length > MAX_LINES) return { kind: 'long' }
  if (answers.some((b) => !b.label || b.label.length > BUTTON_LENGTH) || answers.length > MAX_BUTTONS) return { kind: 'form' }
  if ([...choices, ...checks].some((option) => !option.label) || choices.length + checks.length > MAX_OPTIONS) return { kind: 'form' }
  if (choices.filter((choice) => choice.checked).length > 1) return { kind: 'form' } // (plusieurs séries de choix)
  // Où installer un jeu ? Ce n'est pas une petite question : installCard/ s'en charge, ou sa vraie fenêtre
  const real = answers.filter((b) => !b.cancels)
  if ([...answers, ...choices, ...checks].some((option) => isPlace(option.label))) return { kind: 'form' }
  if ((checks.length > 0 || real.length > 1) && paragraphs.some((p) => /^[a-z]:[\\/]/i.test(p.text))) return { kind: 'form' }
  // Seulement « Annuler » : elle travaille, et n'attend rien (« Lancement de … »). Pas de texte du tout : on ne sait pas ce qu'elle demande
  if (answers.length > 0 && real.length === 0) return { kind: 'busy' }
  if (paragraphs.length === 0) return { kind: 'form' }

  const cancelling = answers.find((b) => b.cancels)
  const goesBack = (b: ButtonNode): boolean => BACK_WORDS.has(simple(b.label))
  return {
    kind: 'question',
    question: {
      ...wordsOf(paragraphs, nodes[0].name, store, game),
      choices,
      checks,
      // (Sa croix est son seul bouton : c'est lui, la réponse)
      buttons: answers.length > 0 ? [...real.filter((b) => !goesBack(b)), ...real.filter(goesBack), ...answers.filter((b) => b.cancels)] : [cross!],
      cancel: (cancelling ?? cross ?? (answers.length === 1 ? answers[0] : undefined))?.node ?? null
    }
  }
}

function isCross(rect: WindowNode['rect'], box: WindowNode['rect']): boolean {
  if (!rect || !box) return false
  const [width, height] = [rect.right - rect.left, rect.bottom - rect.top]
  const square = width <= CROSS_SIZE && height <= CROSS_SIZE && Math.abs(width - height) <= 12
  return square && box.right - rect.right <= CROSS_CORNER && rect.top - box.top <= CROSS_CORNER
}

/**
 * Une page découpe ses phrases : « Votre », « manette DualSense » (en gras), « n'est pas compatible… ». Les morceaux qui se
 * suivent sur la même ligne n'en font qu'une ; un retour à la ligne, ou un morceau plus bas, commence un nouveau paragraphe.
 */
function joinPieces(pieces: Piece[]): Paragraph[] {
  const paragraphs: (Paragraph & { onlyLinks: boolean })[] = []
  let open: { text: string; area: Rect; last: Rect; heading: boolean; after: boolean; onlyLinks: boolean } | null = null
  const close = (): void => {
    if (!open) return
    for (const line of open.text.split('\n')) {
      const text = line.replace(/\s+/g, ' ').trim()
      if (text) paragraphs.push({ text, heading: open.heading, after: open.after, onlyLinks: open.onlyLinks })
    }
    open = null
  }
  for (const { text, rect, link, heading, after } of pieces) {
    if (!rect) {
      if (text.includes('\n')) close()
      else if (open) open.text += ' '
      continue
    }
    const sameLine: boolean =
      !!open && rect.top < open.area.bottom - 3 && rect.bottom > open.area.top + 3 && rect.left - open.last.right <= COLUMN_GAP && open.after === after
    if (!open || !sameLine) {
      close()
      open = { text, area: { ...rect }, last: rect, heading, after, onlyLinks: link }
      continue
    }
    // (Une espace seulement s'il y en a une à l'écran : « DualSense » puis « , » n'en a pas)
    const touching = rect.left - open.last.right <= 1 && rect.top <= open.last.top + 3 && open.last.right <= rect.left + 2
    const spaced = /\s$/.test(open.text) || /^\s/.test(text)
    open.text += (spaced || touching ? '' : ' ') + text
    open.area = {
      left: Math.min(open.area.left, rect.left),
      top: Math.min(open.area.top, rect.top),
      right: Math.max(open.area.right, rect.right),
      bottom: Math.max(open.area.bottom, rect.bottom)
    }
    open.last = rect
    open.onlyLinks &&= link
  }
  close()
  // (Un lien tout seul, « En savoir plus » : la carte n'ouvre pas de page, il n'y servirait à rien)
  return paragraphs.filter((p) => !p.onlyLinks)
}

/** Le titre, les phrases, et ce qui est écrit sous les choix. */
function wordsOf(paragraphs: Paragraph[], windowTitle: string, store: string | null, game: string | null): Pick<StoreQuestion, 'title' | 'lines' | 'notes'> {
  const isGame = (text: string): boolean => !!game && simple(text) === simple(game)
  // (Le nom du jeu tout seul n'apprend rien : la carte le montre déjà)
  const useful = paragraphs.filter((p) => !isGame(p.text))
  const list = useful.length > 0 ? useful : paragraphs
  const before = list.filter((p) => !p.after)
  const notes = list.filter((p) => p.after).map((p) => p.text)
  const own = windowTitle
    .split(/\s+[-–—|:]\s+|:\s+/)
    .map((part) => part.trim())
    .filter((part) => part && !(store && simple(part).includes(simple(store))) && !isGame(part) && !/^[a-z0-9]+([-_][a-z0-9]+)+$/i.test(part))
    .join(' - ')
  const first = before.find((p) => p.heading) ?? (before[0] && before[0].text.length <= TITLE_LENGTH && (before.length > 1 || !own) ? before[0] : null)
  return {
    title: (first?.text ?? own).replace(/\s*:$/, '') || null,
    lines: before.filter((p) => p !== first).map((p) => p.text),
    notes
  }
}

/** Ce qui distingue cette question d'une autre. (Sans les chiffres : un bouton qui compte, « OK (3) », reste le même) */
export function questionKey(question: StoreQuestion): string {
  const { title, lines, notes, choices, checks, buttons } = question
  return JSON.stringify([title, lines, notes, choices.map((o) => o.label), checks.map((o) => o.label), buttons.map((b) => b.label)]).replace(/\d+/g, '#')
}
