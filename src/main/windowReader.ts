// « Traduire » la fenêtre d'un autre programme (launcher, installation, question…) en boutons de Gamer Room.
//
// Gamer Room photographie la fenêtre, même cachée derrière l'écran de chargement (wm.captureWindow), et lit
// ce qui y est ÉCRIT (windowOcr.ts), comme le ferait le joueur. Ça marche quelle que soit la façon dont le
// launcher est fabriqué (page web, WPF…) : c'est voulu, pour une solution générale (voir
// docs/decisions/0012-…).
//
// Ce qui en sort, dans l'ordre de la fenêtre (de haut en bas) :
//  - des ACTIONS : « Installer », « Annuler », « Jouer »… (un rectangle de couleur qui contient un mot d'action, ou
//    ce mot écrit tout seul). Boîte de dialogue classique de Windows : ses vrais boutons (wm.listWin32Buttons) ;
//  - des CHOIX : les autres rectangles avec un texte court, ex. les disques d'installation de Steam. Celui en
//    couleur vive est le choix actuel ;
//  - des CASES À COCHER : un petit carré juste à gauche d'une phrase (cochée = en couleur ou pleine) ;
//  - des TEXTES : le reste (la question posée, la taille du téléchargement…), regroupé en phrases.
// Plus `needsTyping` : la fenêtre demande de se connecter (identifiant, mot de passe) → Gamer Room ne la traduit
// JAMAIS : le joueur tape dans la vraie fenêtre, Gamer Room ne lit ni ne tape aucun mot de passe.
//
// Si la lecture rate (image vide, aucun bouton, trop de boutons…), l'appelant montre la vraie fenêtre dans le
// panneau, comme avant (launcherEmbed.ts).

import { screen } from 'electron'
import * as wm from './windowManager'
import { findSnapTargets, type SnapRect } from './snapTargets'
import { lineFromWords, readImageText, toBmp, type OcrLine } from './windowOcr'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { WIN32_BUTTON_PREFIX } from './windowButtons'

type Image = { width: number; height: number; pixels: Buffer }

/** Un élément cliquable lu dans la fenêtre. `rect` : sa place dans la fenêtre (pixels, depuis son coin haut gauche). */
export interface ReadButton {
  label: string
  kind: 'action' | 'choice' | 'checkbox'
  rect: SnapRect
  /** Action en couleur vive (le bouton principal), choix actuel, ou case cochée */
  on: boolean
  /** Bouton d'une boîte de dialogue Windows : on l'appuie directement (windowButtons.ts), sans souris */
  key?: string
}

/** Ce que la fenêtre montre, dans son ordre : un texte, ou un élément cliquable (son numéro dans `buttons`). */
export type ReadItem = { kind: 'text'; text: string } | { kind: 'button'; index: number }

export interface WindowReading {
  items: ReadItem[]
  buttons: ReadButton[]
  /** La fenêtre demande de taper un identifiant / mot de passe (jamais traduite) */
  needsTyping: boolean
  /** Nombre de boutons « Jouer » trouvés (le lancement automatique n'appuie que s'il y en a UN seul) */
  playButtons: number
}

/** Au-delà, la fenêtre est trop compliquée (page web entière) : on la montre telle quelle */
export const MAX_TRANSLATED_BUTTONS = 10
const MAX_TEXTS = 10
/** À partir de ce nombre de textes et de boutons, sans boîte ni « Annuler », c'est une page entière (voir readWindow) */
const PAGE_MIN_ITEMS = 7
const MAX_LABEL_LENGTH = 32
const MAX_CHECKBOX_LABEL_LENGTH = 90
/**
 * Agrandissement de l'image pour le lecteur de texte : au plus ×3, et au plus OCR_MAX_SIDE pixels de côté (le lecteur
 * de Windows accepte jusqu'à 10 000 : OcrEngine.MaxImageDimension). Une grande fenêtre (Epic, 1300 pixels) doit
 * aussi être agrandie : sinon « Installer » en blanc sur bleu n'était pas lu du tout.
 */
const MAX_OCR_ZOOM = 3
const OCR_MAX_SIDE = 6_000
/** Une ligne qui commence par une étiquette (« Chemin : », « Répertoire : ») : jamais la suite d'une autre ligne */
const LABEL_START = /^[\p{L}][\p{L} '’-]{1,24} ?:\s/u

/** Les mots du bouton qui lance le jeu (en minuscules, sans accents) */
const PLAY_WORDS = new Set(['jouer', 'play', 'lancer', 'lancer le jeu', 'launch', 'launch game', 'play now', 'jouer maintenant', 'start game'])

/** Les mots d'une ACTION (bouton en bas d'une fenêtre, ou texte seul cliquable) */
const ACTION_WORDS = new Set([
  ...PLAY_WORDS,
  'installer', 'install', 'annuler', 'cancel', 'ok', 'oui', 'non', 'yes', 'no', 'mettre a jour', 'update', 'continuer',
  'continue', 'suivant', 'next', 'precedent', 'back', 'retour', 'accepter', 'accept', "j'accepte", 'i agree', 'refuser',
  'decline', 'fermer', 'close', 'reessayer', 'retry', 'telecharger', 'download', 'quitter', 'quit', 'ignorer', 'skip',
  'plus tard', 'later', 'terminer', 'finish', 'reparer', 'repair', 'verifier', 'verify', 'demarrer', 'start',
  'parcourir', 'browse', 'modifier', 'change', 'appliquer', 'apply', 'enregistrer', 'save'
])

/**
 * JAMAIS proposés : les boutons qui dépensent de l'argent (page de boutique). Gamer Room n'achète rien à la place du
 * joueur, même à sa demande : il doit le faire lui-même dans la vraie fenêtre.
 */
const PURCHASE_PATTERN =
  /^(acheter|acheter maintenant|buy|buy now|purchase|ajouter au panier|add to cart|precommander|pre ?commande|pre ?order|pre ?purchase|s'abonner|subscribe|payer|pay|commander|order|offrir|gift|obtenir|get)\b/

/** Mots d'une fenêtre de connexion : elle n'est jamais traduite (le joueur tape dans la vraie fenêtre) */
const LOGIN_PATTERN =
  /mot de passe|password|identifiant|nom d'utilisateur|username|adresse e-?mail|e-?mail address|se connecter|connecte-toi|connectez-vous|sign in|log in|code de (verification|securite)|verification code/i

/** Lettres sans accents, en minuscules, espaces simples (pour comparer aux listes de mots) */
export function normalizeLabel(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Les mots d'un bouton qui ANNULE (« Annuler », « Cancel », « Fermer »…) */
const CANCEL_WORDS = new Set(['annuler', 'cancel', 'fermer', 'close', 'non', 'no', 'refuser', 'decline', 'quitter', 'quit'])

export function isCancelLabel(label: string): boolean {
  return CANCEL_WORDS.has(normalizeLabel(label))
}

/** Les mots d'un bouton qui lance une installation (« Installer », « Télécharger »…) */
const INSTALL_WORDS = new Set(['installer', 'install', 'telecharger', 'download', 'installer maintenant', 'install now'])

export function isInstallLabel(label: string): boolean {
  return INSTALL_WORDS.has(normalizeLabel(label))
}

export function isPlayLabel(label: string): boolean {
  return PLAY_WORDS.has(normalizeLabel(label))
}

/** Lit la fenêtre. null si elle ne peut pas être lue (photo impossible ou vide, lecteur de texte indisponible). */
export async function readWindow(hwnd: wm.Hwnd): Promise<WindowReading | null> {
  if (!wm.windowExists(hwnd)) return null
  const image = wm.captureWindow(hwnd)
  if (!image || isBlank(image)) return null
  const lines = await readLines(image)
  if (!lines) return null
  const allText = lines.map((l) => l.text).join(' ')
  const needsTyping = LOGIN_PATTERN.test(normalizeLabel(allText)) || LOGIN_PATTERN.test(allText)

  // 1. Les éléments cliquables (et les lignes de texte qu'ils contiennent)
  const used = new Set<OcrLine>()
  let buttons: ReadButton[]
  //    Boîte de dialogue classique de Windows : ses vrais boutons, appuyés sans souris (même format de clé que
  //    windowButtons.ts, qui sait les appuyer). Rangés à la fin (en bas de la boîte, en général)
  const dialogButtons = wm.listWin32Buttons(hwnd).filter((b) => isButtonLabel(b.name))
  if (dialogButtons.length > 0) {
    const bottom = { left: 0, top: image.height, right: 0, bottom: image.height }
    buttons = dialogButtons.map((b) => ({ label: b.name, kind: 'action', on: false, key: WIN32_BUTTON_PREFIX + String(b.hwnd), rect: bottom }))
    for (const line of lines) if (dialogButtons.some((b) => normalizeLabel(b.name) === normalizeLabel(line.text))) used.add(line)
  } else {
    buttons = shapeButtons(image, lines, hwnd, used)
  }
  // Les cases à cocher : un petit carré juste à gauche d'une ligne. Cherchées AVANT de regrouper les lignes en
  // phrases : une ligne qui a sa propre case commence une nouvelle phrase (Epic : deux cases l'une sous l'autre)
  const free = lines.filter((l) => !used.has(l))
  const boxes = new Map<OcrLine, { rect: SnapRect; checked: boolean }>()
  if (dialogButtons.length === 0) {
    for (const line of free) {
      const found = findCheckbox(image, line)
      if (found) boxes.set(line, found)
    }
  }
  const paragraphs = groupParagraphs(free, (line) => boxes.has(line))
  const texts: { text: string; y: number; x: number }[] = []
  const title = normalizeLabel(wm.getWindowInfo(hwnd).title)
  for (const p of paragraphs) {
    const first = p.lines[0]
    const box = boxes.get(first)
    if (box && p.text.length <= MAX_CHECKBOX_LABEL_LENGTH) {
      buttons.push({ label: p.text, kind: 'checkbox', rect: box.rect, on: box.checked })
      continue
    }
    // Un mot d'action écrit tout seul (lien « Annuler »…). Pas le TITRE de la fenêtre (Steam écrit « Installer » en
    // grand en haut), ni un mot d'une phrase coupée sur deux lignes (une seule ligne dans le paragraphe)
    const word = normalizeLabel(p.text)
    if (dialogButtons.length === 0 && p.lines.length === 1 && ACTION_WORDS.has(word) && word !== title) {
      const pad = Math.round(first.height * 0.4) // (marge autour du mot : on clique en son milieu de toute façon)
      buttons.push({
        label: p.text,
        kind: 'action',
        on: false,
        rect: { left: first.x - pad, top: first.y - pad, right: first.x + first.width + pad, bottom: first.y + first.height + pad }
      })
      continue
    }
    // Un texte posé sur une image (logo du jeu, illustration) est souvent du charabia (« BIEEon » pour le logo
    // d'Albion) : on ne garde que le texte sur un fond uni
    if (/\p{L}{2}/u.test(p.text) && word !== title && onPlainBackground(image, first)) {
      texts.push({ text: p.text, y: first.y, x: first.x })
    }
  }

  // 2. Jamais de bouton d'achat ; et si la fenêtre montre une boîte PAR-DESSUS une page assombrie (Epic :
  //    « Choisir l'emplacement de l'installation » sur la boutique), seulement ce qui est dans la boîte
  buttons = buttons.filter((b) => {
    const purchase = PURCHASE_PATTERN.test(normalizeLabel(b.label))
    if (purchase) console.log(`[lecture] Bouton d'achat « ${b.label} » jamais proposé`)
    return !purchase
  })
  const box = focusedBox(image, buttons)
  if (box) {
    const inBox = (x: number, y: number): boolean => contains(box, { x, y })
    buttons = buttons.filter((b) => inBox((b.rect.left + b.rect.right) / 2, (b.rect.top + b.rect.bottom) / 2))
    for (let i = texts.length - 1; i >= 0; i--) if (!inBox(texts[i].x + 1, texts[i].y + 1)) texts.splice(i, 1)
  }
  // Une PAGE ENTIÈRE plutôt qu'une boîte qui pose une question (Battle.net, Riot ouvrent toute leur fenêtre : menus,
  // liste d'amis, actualités…) : pas de boîte au premier plan, pas de bouton « Annuler », beaucoup de choses écrites.
  // On n'en garde que les boutons PRINCIPAUX (en couleur, ou « Jouer » / « Installer »), jamais le reste de la page
  // (les pseudos des amis n'ont rien à faire à l'écran).
  const page =
    !box &&
    dialogButtons.length === 0 &&
    !buttons.some((b) => b.kind === 'action' && isCancelLabel(b.label)) &&
    texts.length + buttons.length >= PAGE_MIN_ITEMS
  if (page) {
    buttons = buttons
      .filter((b) => b.kind !== 'checkbox' && (b.on || isPlayLabel(b.label) || isInstallLabel(b.label)))
      .map((b) => ({ ...b, kind: 'action' as const, on: true }))
    texts.length = 0
    console.log(`[lecture] Page entière : seulement le bouton principal (${buttons.map((b) => `« ${b.label} »`).join(', ') || 'aucun'})`)
  }

  // 3. Deux boutons du même nom : un seul est gardé (le plus haut), mais « Jouer » en double reste noté ambigu
  const playButtons = buttons.filter((b) => b.kind === 'action' && isPlayLabel(b.label)).length
  const seen = new Set<string>()
  const unique = buttons
    .sort((a, b) => readingOrder(a.rect.top, a.rect.left, b.rect.top, b.rect.left))
    .filter((b) => {
      const key = `${b.kind}:${normalizeLabel(b.label)}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

  // 4. Tout dans l'ordre de la fenêtre : de haut en bas, puis de gauche à droite
  const items: (ReadItem & { y: number; x: number })[] = [
    ...texts.slice(0, MAX_TEXTS).map((t) => ({ kind: 'text' as const, text: t.text, y: t.y, x: t.x })),
    ...unique.map((b, index) => ({ kind: 'button' as const, index, y: b.rect.top, x: b.rect.left }))
  ]
  items.sort((a, b) => readingOrder(a.y, a.x, b.y, b.x))
  const reading = { items: items.map(({ y: _y, x: _x, ...item }) => item), buttons: unique, needsTyping, playButtons }
  saveForDebug(image, lines, reading)
  return reading
}

/**
 * Mode test (développeurs seulement) : si la variable d'environnement GAMER_ROOM_DEBUG_OCR donne un dossier,
 * chaque lecture y est enregistrée (la photo en .bmp, le texte lu et le résultat en .json), pour comprendre une
 * erreur de lecture après coup. Jamais dans l'appli installée (la variable n'existe pas).
 */
function saveForDebug(image: Image, lines: OcrLine[], reading: WindowReading): void {
  const folder = process.env.GAMER_ROOM_DEBUG_OCR
  if (!folder) return
  const name = join(folder, `lecture-${Date.now()}`)
  void mkdir(folder, { recursive: true })
    .then(() =>
      Promise.all([
        writeFile(`${name}.bmp`, toBmp(image)),
        writeFile(`${name}.json`, JSON.stringify({ lines: lines.map(({ words: _w, ...l }) => l), reading }, null, 1))
      ])
    )
    .catch((error) => console.warn('[lecture] Enregistrement de test impossible', error))
}

/** Ordre de lecture : de haut en bas ; à peu près à la même hauteur (même rangée), de gauche à droite. */
function readingOrder(ay: number, ax: number, by: number, bx: number): number {
  return Math.abs(ay - by) > 8 ? ay - by : ax - bx
}

/**
 * Lit le texte de l'image. Le lecteur lit mieux un texte plus GRAND (petit texte blanc sur un bouton bleu :
 * « Installer » était lu « staller ») : on lui donne l'image agrandie, puis on remet les positions à l'échelle de
 * la fenêtre. Les signes collés au début d'une ligne (la coche ✓ d'une case, lue « s/ ») sont retirés.
 */
async function readLines(image: Image): Promise<OcrLine[] | null> {
  const zoom = Math.max(1, Math.min(MAX_OCR_ZOOM, Math.floor(OCR_MAX_SIDE / Math.max(image.width, image.height))))
  const zoomed = await readImageText(zoom > 1 ? enlarge(image, zoom) : image)
  if (!zoomed) return null
  return zoomed
    .map((line) => {
      const words = line.words.map((w) => ({
        text: w.text,
        x: Math.round(w.x / zoom),
        y: Math.round(w.y / zoom),
        width: Math.round(w.width / zoom),
        height: Math.round(w.height / zoom)
      }))
      while (words.length > 1 && isSymbolJunk(words[0].text)) words.shift()
      return lineFromWords(words)
    })
    .filter((l) => l.text.trim().length > 0)
}

/** Un petit « mot » fait de signes (« s/ », « ✓ », « • ») : sûrement un dessin lu comme du texte. */
function isSymbolJunk(word: string): boolean {
  return word.length <= 3 && /[^\p{L}\p{N}'’]/u.test(word)
}

/**
 * Les rectangles de couleur unie (snapTargets.ts) qui contiennent un texte court : une ACTION si c'est un mot
 * d'action (« Installer »), sinon un CHOIX (« disque (D:) »). Les lignes utilisées sont notées dans `used`.
 */
function shapeButtons(image: Image, lines: OcrLine[], hwnd: wm.Hwnd, used: Set<OcrLine>): ReadButton[] {
  const rect = wm.getWindowScreenRect(hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const buttons: ReadButton[] = []
  for (const shape of findSnapTargets(image, scale)) {
    const inside = lines.filter((l) => contains(shape, centerOf(l))).sort((a, b) => a.x - b.x || a.y - b.y)
    if (inside.length === 0 || inside.length > 3) continue
    // Ligne d'une liste avec un détail à droite (Steam : « disque (D:) … ESPACE DISPONIBLE : 924 GO ») : si le
    // tout est trop long pour un bouton, on garde le premier texte (à gauche)
    const whole = inside.map((l) => l.text.trim()).join(' ')
    const label = isButtonLabel(whole) ? whole : inside[0].text.trim()
    if (!isButtonLabel(label)) continue
    inside.forEach((l) => used.add(l))
    const kind = ACTION_WORDS.has(normalizeLabel(label)) ? 'action' : 'choice'
    buttons.push({ label, kind, rect: shape, on: isColorful(image, shape) })
  }
  return buttons
}

/**
 * Une case à cocher juste à gauche de cette ligne ? On regarde la zone à sa gauche (≈ 4 hauteurs de lettre) :
 * ce qui se détache du fond, même à peine, doit former un petit carré (½ à 2,6 hauteurs de lettre), près du texte.
 * Cochée ou pas : voir hasMarkInside.
 */
function findCheckbox(image: Image, line: OcrLine): { rect: SnapRect; checked: boolean } | null {
  // (h = hauteur des lettres de la ligne. Une case est souvent plus de 2 fois plus haute : 22 px pour 10 px de
  // lettres chez Steam. On regarde donc assez large autour.)
  const h = Math.max(8, line.height)
  const cy = line.y + line.height / 2
  const top = Math.round(cy - h * 1.6)
  const bottom = Math.round(cy + h * 1.6)
  const right = line.x - 2
  const left = Math.max(0, Math.round(line.x - h * 4))
  if (right - left < h || top < 0 || bottom > image.height) return null

  // Le fond : la couleur moyenne du tour de la zone
  const px = (x: number, y: number): [number, number, number] => {
    const i = (y * image.width + x) * 4
    return [image.pixels[i + 2], image.pixels[i + 1], image.pixels[i]]
  }
  let sum = [0, 0, 0]
  let n = 0
  const addBorder = (x: number, y: number): void => {
    const c = px(x, y)
    sum = [sum[0] + c[0], sum[1] + c[1], sum[2] + c[2]]
    n++
  }
  for (let x = left; x < right; x++) {
    addBorder(x, top)
    addBorder(x, bottom - 1)
  }
  for (let y = top; y < bottom; y++) addBorder(left, y)
  const background = sum.map((v) => v / n)

  // Ce qui se détache du fond (une case décochée est souvent à peine plus foncée que lui : ≈ 12 de différence
  // chez Steam)
  const zoneWidth = right - left
  const zoneHeight = bottom - top
  const mask = new Uint8Array(zoneWidth * zoneHeight)
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const [r, g, b] = px(x, y)
      const diff = Math.max(Math.abs(r - background[0]), Math.abs(g - background[1]), Math.abs(b - background[2]))
      if (diff >= 8) mask[(y - top) * zoneWidth + (x - left)] = 1
    }
  }
  // La forme la plus proche du texte, à sa hauteur : on part du premier point trouvé en venant du texte, et on
  // suit ce qui y est relié. (Deux cases l'une au-dessus de l'autre, chez Epic, ne forment ainsi pas un seul bloc.)
  let seed = -1
  const band = Math.max(2, Math.round(h * 0.5))
  for (let x = zoneWidth - 1; x >= 0 && seed < 0; x--) {
    for (let y = Math.round(cy - top - band); y <= Math.round(cy - top + band); y++) {
      if (y >= 0 && y < zoneHeight && mask[y * zoneWidth + x]) {
        seed = y * zoneWidth + x
        break
      }
    }
  }
  if (seed < 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -1
  let maxY = -1
  let count = 0
  const queue = [seed]
  mask[seed] = 2
  while (queue.length > 0) {
    const p = queue.pop()!
    const x = p % zoneWidth
    const y = (p - x) / zoneWidth
    count++
    minX = Math.min(minX, x + left)
    maxX = Math.max(maxX, x + left)
    minY = Math.min(minY, y + top)
    maxY = Math.max(maxY, y + top)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= zoneWidth || ny >= zoneHeight) continue
        const q = ny * zoneWidth + nx
        if (mask[q] === 1) {
          mask[q] = 2
          queue.push(q)
        }
      }
    }
  }
  if (count < h) return null
  const w = maxX - minX + 1
  const hh = maxY - minY + 1
  const square = Math.abs(w - hh) <= Math.max(w, hh) * 0.45
  const sized = w >= h * 0.55 && hh >= h * 0.55 && w <= h * 2.6 && hh <= h * 2.6
  const nearText = right - maxX <= h * 1.3
  const inside = minX > left && minY > top && maxY < bottom - 1 // (pas un morceau d'une image plus grande)
  if (!square || !sized || !nearText || !inside) return null
  const rect = { left: minX, top: minY, right: maxX + 1, bottom: maxY + 1 }
  return { rect, checked: hasMarkInside(image, rect) }
}

/**
 * Cochée = il y a une MARQUE à l'intérieur de la case (une coche ✓, bleue chez Steam, grise chez Epic…). On regarde le
 * milieu de la case (sans son bord) : s'il n'est pas d'une seule couleur, quelque chose y est dessiné. Une case
 * décochée est vide (bord seul) ou pleine d'une seule couleur.
 */
function hasMarkInside(image: Image, box: SnapRect): boolean {
  const insetX = Math.round((box.right - box.left) * 0.22)
  const insetY = Math.round((box.bottom - box.top) * 0.22)
  const left = box.left + insetX
  const right = box.right - insetX
  const top = box.top + insetY
  const bottom = box.bottom - insetY
  if (right - left < 2 || bottom - top < 2) return false
  const pixels: [number, number, number][] = []
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) pixels.push(colorAt(image, x, y))
  // La couleur la plus fréquente du milieu (le fond de la case), puis ce qui s'en écarte nettement
  let fill = pixels[0]
  let best = 0
  for (let i = 0; i < pixels.length; i += 2) {
    let near = 0
    for (const p of pixels) if (colorDiff(p, pixels[i]) <= 20) near++
    if (near > best) {
      best = near
      fill = pixels[i]
    }
  }
  // (Au moins 15 % du milieu : une vraie coche est grande. Après un clic, Steam laisse un petit point bleu dans une
  // case décochée, qui ne doit pas compter.)
  const marked = pixels.filter((p) => colorDiff(p, fill) > 40).length
  return marked >= pixels.length * 0.15
}

/**
 * Regroupe les lignes de texte en phrases : une ligne juste sous une autre, qui commence à peu près au même
 * endroit, avec des lettres de la même taille, en est la suite (texte trop long, coupé). Deux colonnes côte à côte
 * restent séparées. Commence toujours une nouvelle phrase : une ligne qui a sa propre case à cocher
 * (`startsNew`), ou qui commence par une étiquette (« Chemin : … »). Rangées de haut en bas, puis de gauche à droite.
 */
function groupParagraphs(lines: OcrLine[], startsNew: (line: OcrLine) => boolean = () => false): { lines: OcrLine[]; text: string }[] {
  const paragraphs: OcrLine[][] = []
  for (const line of [...lines].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const alone = startsNew(line) || LABEL_START.test(line.text.trim())
    const parent = alone ? undefined : paragraphs.find((p) => {
      const last = p[p.length - 1]
      // (« Répertoire : C:\… » est un champ sur une seule ligne, jamais une phrase qui continue en dessous)
      if (LABEL_START.test(p[0].text.trim())) return false
      // (Pas la même taille de lettres : un titre et le texte en dessous, pas une phrase coupée)
      const sameSize = Math.abs(line.height - last.height) <= Math.max(3, Math.max(line.height, last.height) * 0.3)
      if (!sameSize) return false
      const gap = line.y - (last.y + last.height)
      const tolerance = Math.max(6, last.height * 0.8)
      // (La hauteur lue est celle des lettres, pas de la ligne : l'espace entre deux lignes d'une même phrase est
      // souvent un peu plus grand qu'elle. Deux blocs séparés sont bien plus loin l'un de l'autre.)
      return Math.abs(line.x - p[0].x) <= tolerance && gap >= -2 && gap <= last.height * 1.6
    })
    if (parent) parent.push(line)
    else paragraphs.push([line])
  }
  return paragraphs
    .sort((a, b) => readingOrder(a[0].y, a[0].x, b[0].y, b[0].x))
    .map((p) => ({ lines: p, text: p.map((l) => l.text.trim()).join(' ') }))
}

/** L'image agrandie `factor` fois (chaque pixel devient un carré de pixels), pour le lecteur de texte. */
function enlarge(image: Image, factor: number): Image {
  const width = image.width * factor
  const height = image.height * factor
  const pixels = Buffer.alloc(width * height * 4)
  // (Un pixel = 4 octets = un nombre de 32 bits : on copie des nombres, c'est bien plus rapide. Chaque ligne
  // agrandie est faite une fois, puis recopiée `factor` fois : le processus principal ne doit pas bloquer.)
  // (Uint32Array veut une position multiple de 4 dans la mémoire : sinon on travaille sur une copie)
  const raw = image.pixels.byteOffset % 4 === 0 ? image.pixels : Buffer.from(image.pixels)
  const source = new Uint32Array(raw.buffer, raw.byteOffset, image.width * image.height)
  const target = new Uint32Array(pixels.buffer, pixels.byteOffset, width * height)
  for (let sy = 0; sy < image.height; sy++) {
    const row = sy * factor * width
    for (let x = 0; x < width; x++) target[row + x] = source[sy * image.width + Math.floor(x / factor)]
    for (let copy = 1; copy < factor; copy++) target.copyWithin(row + copy * width, row, row + width)
  }
  return { width, height, pixels }
}

/** Un texte qui ressemble au nom d'un bouton : court, avec des lettres, peu de mots. */
function isButtonLabel(label: string): boolean {
  return label.length >= 2 && label.length <= MAX_LABEL_LENGTH && /\p{L}/u.test(label) && label.split(/\s+/).length <= 5
}

/**
 * Le rectangle est-il de couleur vive (bleu, vert… pas gris) ? On regarde un pixel sur 3 près de son bord gauche
 * (là où il y a rarement du texte) : la plupart doivent être bien colorés.
 */
function isColorful(image: Image, r: SnapRect): boolean {
  let colorful = 0
  let total = 0
  const x = Math.min(image.width - 1, r.left + 3)
  for (let y = r.top + 2; y < r.bottom - 2 && y < image.height; y += 3) {
    const i = (y * image.width + x) * 4
    const b = image.pixels[i]
    const g = image.pixels[i + 1]
    const red = image.pixels[i + 2]
    if (Math.max(red, g, b) - Math.min(red, g, b) >= 90) colorful++
    total++
  }
  return total > 0 && colorful / total >= 0.6
}

/**
 * Une boîte posée PAR-DESSUS le reste de la fenêtre (Epic : « Choisir l'emplacement de l'installation », blanche,
 * sur la boutique assombrie) ? Renvoie son rectangle, ou null s'il n'y en a pas.
 * Comment : on part de la dernière action (« Installer », « Annuler ») et on regarde la couleur du fond juste à côté.
 *  - Si c'est la couleur principale de la fenêtre, il n'y a pas de boîte à part (Steam : tout est sur le même fond).
 *  - Sinon, on agrandit le rectangle autour de l'action tant que les lignes (puis les colonnes) sont surtout de cette
 *    couleur ; un trait fin (bord d'une zone de texte) ne l'arrête pas.
 * Gardée seulement si elle est nettement plus grande que le bouton et plus petite que la fenêtre.
 */
function focusedBox(image: Image, buttons: ReadButton[]): SnapRect | null {
  const anchor = buttons
    .filter((b) => b.kind === 'action' && b.rect.right - b.rect.left > 0)
    .sort((a, b) => b.rect.bottom - a.rect.bottom)[0]
  if (!anchor) return null
  const cy = Math.round((anchor.rect.top + anchor.rect.bottom) / 2)
  const sideX = anchor.rect.left - 8 >= 0 ? anchor.rect.left - 8 : Math.min(image.width - 1, anchor.rect.right + 8)
  const bg = colorAt(image, sideX, cy)
  const main = mainColor(image)
  if (colorDiff(bg, main) < 24) return null

  const near = (x: number, y: number): boolean => colorDiff(colorAt(image, x, y), bg) <= 16
  const rowOk = (y: number, x0: number, x1: number): boolean => {
    let ok = 0
    for (let i = 0; i < 24; i++) if (near(Math.round(x0 + ((x1 - x0) * i) / 23), y)) ok++
    return ok >= 14
  }
  const colOk = (x: number, y0: number, y1: number): boolean => {
    let ok = 0
    for (let i = 0; i < 24; i++) if (near(x, Math.round(y0 + ((y1 - y0) * i) / 23))) ok++
    return ok >= 14
  }
  // Agrandit dans une direction tant que ça va (au plus MAX_GAP lignes ratées d'affilée : un trait fin)
  const MAX_GAP = 8
  const grow = (start: number, step: number, limit: number, ok: (v: number) => boolean): number => {
    let last = start
    let gap = 0
    for (let v = start; step > 0 ? v <= limit : v >= limit; v += step) {
      if (ok(v)) {
        last = v
        gap = 0
      } else if (++gap > MAX_GAP) break
    }
    return last
  }
  const spanX0 = Math.max(0, anchor.rect.left - Math.round(image.width / 4))
  const spanX1 = Math.min(image.width - 1, anchor.rect.right + Math.round(image.width / 4))
  const top = grow(cy, -1, 0, (y) => rowOk(y, spanX0, spanX1))
  const bottom = grow(cy, 1, image.height - 1, (y) => rowOk(y, spanX0, spanX1))
  const left = grow(sideX, -1, 0, (x) => colOk(x, top, bottom))
  const right = grow(sideX, 1, image.width - 1, (x) => colOk(x, top, bottom))
  const box = { left, top, right: right + 1, bottom: bottom + 1 }
  const boxArea = (box.right - box.left) * (box.bottom - box.top)
  const buttonHeight = anchor.rect.bottom - anchor.rect.top
  const big = box.bottom - box.top >= buttonHeight * 2.5 && box.right - box.left >= (anchor.rect.right - anchor.rect.left) * 3
  if (!big || boxArea > image.width * image.height * 0.8) return null
  console.log(`[lecture] Boîte au premier plan repérée : seul son contenu est gardé`)
  return box
}

function colorAt(image: Image, x: number, y: number): [number, number, number] {
  const i = (Math.max(0, Math.min(image.height - 1, y)) * image.width + Math.max(0, Math.min(image.width - 1, x))) * 4
  return [image.pixels[i + 2], image.pixels[i + 1], image.pixels[i]]
}

function colorDiff(a: [number, number, number], b: [number, number, number]): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
}

/** La couleur la plus présente dans l'image (à peu près : couleurs regroupées par paquets de 16 nuances). */
function mainColor(image: Image): [number, number, number] {
  const counts = new Map<number, { n: number; sum: [number, number, number] }>()
  const step = Math.max(1, Math.floor((image.width * image.height) / 3000))
  for (let p = 0; p < image.width * image.height; p += step) {
    const c = colorAt(image, p % image.width, Math.floor(p / image.width))
    const key = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4)
    const entry = counts.get(key) ?? { n: 0, sum: [0, 0, 0] }
    entry.n++
    entry.sum = [entry.sum[0] + c[0], entry.sum[1] + c[1], entry.sum[2] + c[2]]
    counts.set(key, entry)
  }
  let best = { n: 0, sum: [0, 0, 0] as [number, number, number] }
  for (const entry of counts.values()) if (entry.n > best.n) best = entry
  return best.sum.map((v) => v / Math.max(1, best.n)) as [number, number, number]
}

/**
 * La ligne est-elle écrite sur un fond uni ? On regarde un cadre de pixels juste autour d'elle : la plupart doivent
 * avoir presque la même couleur (sur une image, les couleurs changent tout le temps).
 */
function onPlainBackground(image: Image, line: OcrLine): boolean {
  const margin = Math.max(3, Math.round(line.height * 0.35))
  const left = Math.max(0, line.x - margin)
  const right = Math.min(image.width - 1, line.x + line.width + margin)
  const top = Math.max(0, line.y - margin)
  const bottom = Math.min(image.height - 1, line.y + line.height + margin)
  const samples: number[][] = []
  const take = (x: number, y: number): void => {
    const i = (y * image.width + x) * 4
    samples.push([image.pixels[i + 2], image.pixels[i + 1], image.pixels[i]])
  }
  for (let x = left; x <= right; x += 2) {
    take(x, top)
    take(x, bottom)
  }
  for (let y = top; y <= bottom; y += 2) {
    take(left, y)
    take(right, y)
  }
  if (samples.length === 0) return true
  // La couleur la plus fréquente (à peu près) : on compte les échantillons proches de chacun, on garde le meilleur
  let best = 0
  for (let i = 0; i < samples.length; i += 3) {
    const c = samples[i]
    let near = 0
    for (const s of samples) if (Math.max(Math.abs(s[0] - c[0]), Math.abs(s[1] - c[1]), Math.abs(s[2] - c[2])) <= 18) near++
    best = Math.max(best, near)
  }
  return best / samples.length >= 0.7
}

/** Photo vide (fenêtre pas encore dessinée, ou que Windows refuse de photographier) : presque une seule couleur. */
function isBlank(image: Image): boolean {
  let min = 255
  let max = 0
  const step = Math.max(1, Math.floor((image.width * image.height) / 4000))
  for (let p = 0; p < image.width * image.height; p += step) {
    const i = p * 4
    const light = (image.pixels[i] + image.pixels[i + 1] + image.pixels[i + 2]) / 3
    if (light < min) min = light
    if (light > max) max = light
  }
  return max - min < 12
}

function centerOf(l: OcrLine): { x: number; y: number } {
  return { x: l.x + l.width / 2, y: l.y + l.height / 2 }
}

function contains(r: SnapRect, p: { x: number; y: number }): boolean {
  return p.x >= r.left && p.x < r.right && p.y >= r.top && p.y < r.bottom
}
