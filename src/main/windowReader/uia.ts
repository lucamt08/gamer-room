// Lit la fenêtre d'un autre programme (ses textes, ses boutons, ses cases à cocher) et appuie sur ses boutons, sans
// photo, sans souris, et même quand elle est entièrement cachée derrière Gamer Room.
//
// C'est « UI Automation » : l'outil d'accessibilité de Windows, celui des lecteurs d'écran pour les aveugles. Un programme
// y décrit ce qu'il affiche (« bouton Installer », « case Créer un raccourci, cochée »…). Steam et Epic, faits de pages
// web, le font bien, à condition d'utiliser la version récente de l'outil (CUIAutomation8) : celle de PowerShell
// (windowButtons.ts) est vieille et ne voit rien dans Steam.
//
// L'outil est un objet « COM » de Windows : on appelle ses fonctions par leur numéro, comme pour le son (audioDevices.ts).
// Ce fichier ne tourne QUE dans le petit programme à part (readerProcess.ts) : une fenêtre qui ne répond pas ne fait
// jamais attendre Gamer Room, et une erreur de Windows ne le fait pas planter.
//
// Vie privée : on ne lit que les boîtes de dialogue de la fenêtre (« Installer… »), ou UN bouton précis de sa page, jamais le
// reste (liste d'amis, messages…), et jamais ce qui se tape : une zone de texte n'est lue que si le programme la dit « en
// lecture seule ».

import koffi, { type TypeObject } from 'koffi'
import { MAX_NODES, type BoxKind, type NodeAction, type NodeSearch, type WindowNode, type WindowNodeKind, type WindowReading } from './windowNodes'

const ole32 = koffi.load('ole32.dll')
const oleaut32 = koffi.load('oleaut32.dll')

const GUID = koffi.struct('UIA_GUID', {
  data1: 'uint32',
  data2: 'uint16',
  data3: 'uint16',
  data4: koffi.array('uint8', 8)
})
/** Une valeur « de n'importe quel type » de Windows : son type, puis la valeur (ou l'adresse du texte). */
const VARIANT = koffi.struct('UIA_VARIANT', { type: 'uint16', r1: 'uint16', r2: 'uint16', r3: 'uint16', value: 'uint64', more: 'uint64' })
koffi.struct('UIA_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })

const CoInitializeEx = ole32.func('int32 __stdcall CoInitializeEx(void *reserved, uint32 mode)')
const CoCreateInstance = ole32.func(
  'int32 __stdcall CoCreateInstance(UIA_GUID *clsid, void *outer, uint32 context, UIA_GUID *iid, _Out_ void **object)'
)
const SysAllocString = oleaut32.func('void * __stdcall SysAllocString(str16 text)')
const SysFreeString = oleaut32.func('void __stdcall SysFreeString(void *text)')
const VariantClear = oleaut32.func('int32 __stdcall VariantClear(void *value)')

// Les fonctions des objets COM (le 1er paramètre est toujours l'objet lui-même)
const Release = koffi.proto('uint32 __stdcall UiaRelease(void *self)')
const QueryInterface = koffi.proto('int32 __stdcall UiaQuery(void *self, UIA_GUID *iid, _Out_ void **object)')
const GetObject = koffi.proto('int32 __stdcall UiaGetObject(void *self, _Out_ void **object)')
const GetInt = koffi.proto('int32 __stdcall UiaGetInt(void *self, _Out_ int32 *value)')
const GetText = koffi.proto('int32 __stdcall UiaGetText(void *self, _Out_ void **text)')
const SetInt = koffi.proto('int32 __stdcall UiaSetInt(void *self, int32 value)')
const SetUint = koffi.proto('int32 __stdcall UiaSetUint(void *self, uint32 value)')
const GetAt = koffi.proto('int32 __stdcall UiaGetAt(void *self, int32 index, _Out_ void **object)')
const GetVariant = koffi.proto('int32 __stdcall UiaGetVariant(void *self, int32 property, void *value)')
const ElementFromHandle = koffi.proto('int32 __stdcall UiaFromHandle(void *self, void *hwnd, _Out_ void **element)')
const CreatePropertyCondition = koffi.proto('int32 __stdcall UiaCondition(void *self, int32 property, UIA_VARIANT value, _Out_ void **condition)')
const CreatePropertyConditionEx = koffi.proto('int32 __stdcall UiaConditionEx(void *self, int32 property, UIA_VARIANT value, int32 flags, _Out_ void **condition)')
const CreateBoth = koffi.proto('int32 __stdcall UiaBoth(void *self, void *first, void *second, _Out_ void **condition)')
const FindFirst = koffi.proto('int32 __stdcall UiaFindFirst(void *self, int32 scope, void *condition, _Out_ void **element)')
const GetRect = koffi.proto('int32 __stdcall UiaGetRect(void *self, _Out_ UIA_RECT *rect)')
const FindAllCached = koffi.proto('int32 __stdcall UiaFindAll(void *self, int32 scope, void *condition, void *request, _Out_ void **elements)')
const UpdateCache = koffi.proto('int32 __stdcall UiaUpdateCache(void *self, void *request, _Out_ void **element)')
const GetPattern = koffi.proto('int32 __stdcall UiaGetPattern(void *self, int32 pattern, UIA_GUID *iid, _Out_ void **object)')
const Act = koffi.proto('int32 __stdcall UiaAct(void *self)')

// Numéro de chaque fonction dans la liste (vtable) de son objet, relevé dans la description officielle de Windows
// (UIAutomationClient.tlb). Les 3 premières (0, 1, 2) sont communes à tous : QueryInterface, AddRef, Release.
const VT_QUERY = 0
const VT_RELEASE = 2
// IUIAutomation, puis IUIAutomation2
const VT_FROM_HANDLE = 6
const VT_CREATE_REQUEST = 20
const VT_CREATE_CONDITION = 23
const VT_CREATE_CONDITION_EX = 24
const VT_CREATE_AND = 25
const VT_SET_AUTO_FOCUS = 59
const VT_SET_CONNECTION_TIMEOUT = 61
const VT_SET_TRANSACTION_TIMEOUT = 63
// IUIAutomationCacheRequest
const VT_ADD_PROPERTY = 3
const VT_SET_SCOPE = 7
// IUIAutomationElement
const VT_FIND_FIRST = 5
const VT_FIND_ALL_CACHED = 8
const VT_UPDATE_CACHE = 9
const VT_CACHED_VALUE = 12
const VT_CURRENT_PATTERN = 14
const VT_CACHED_CHILDREN = 19
const VT_CACHED_TYPE = 53
const VT_CACHED_NAME = 55
const VT_CACHED_ENABLED = 60
const VT_CACHED_PASSWORD = 67
const VT_CACHED_RECT = 75
const VT_CACHED_ROLE = 77
// IUIAutomationElementArray
const VT_LENGTH = 3
const VT_GET_ELEMENT = 4
// IUIAutomationInvokePattern (appuyer), IUIAutomationTogglePattern (cocher), IUIAutomationSelectionItemPattern (choisir)
const VT_ACT = 3

/** Ce qu'on demande de chaque élément */
const PROP_RECT = 30001
const PROP_TYPE = 30003
const PROP_NAME = 30005
const PROP_ENABLED = 30010
const PROP_HELP = 30013
/** Son `id` dans la page, ou son nom dans le code du programme (pour savoir à quoi il sert, dans toutes les langues) */
const PROP_AUTOMATION_ID = 30011
/** (Seulement pour CHERCHER un élément : sa `class` dans la page) */
const PROP_CLASS = 30012
const PROP_PASSWORD = 30019
const PROP_CLICKABLE = 30031
const PROP_VALUE = 30045
const PROP_READ_ONLY = 30046
const PROP_MODAL = 30077
const PROP_SELECTED = 30079
const PROP_CHECKED = 30086
const PROP_ROLE = 30101
const PROP_DESCRIPTION = 30159
const PROPERTIES = [
  PROP_RECT,
  PROP_TYPE,
  PROP_NAME,
  PROP_ENABLED,
  PROP_AUTOMATION_ID,
  PROP_HELP,
  PROP_PASSWORD,
  PROP_CLICKABLE,
  PROP_VALUE,
  PROP_READ_ONLY,
  PROP_SELECTED,
  PROP_CHECKED,
  PROP_ROLE,
  PROP_DESCRIPTION
]
/** Un bouton, un texte, parmi les sortes d'éléments (voir KINDS) */
const TYPE_BUTTON = 50000
const TYPE_TEXT = 50020
/** « Contient ce texte », au lieu de « est exactement ce texte » */
const MATCH_SUBSTRING = 2

const SCOPE_ELEMENT = 1
const SCOPE_DESCENDANTS = 4
const SCOPE_SUBTREE = 7
const CLSCTX_INPROC = 1
const COINIT_MULTITHREADED = 0
const VT_BSTR = 8
const VT_BOOL = 11
const VT_I4 = 3

/** Un programme qui ne répond pas : on abandonne après ces temps (ms) */
const CONNECTION_TIMEOUT = 2_000
const TRANSACTION_TIMEOUT = 4_000
/** Boîtes lues dans une même fenêtre, au plus */
const MAX_BOXES = 4
/**
 * Des morceaux de la fenêtre, pas de ce qu'elle demande : sa barre de titre (« Réduire », « Fermer »…), ses barres de défilement
 * et leurs flèches, son menu. Avec ce qu'ils contiennent.
 */
const SKIPPED = new Set([50037, 50014, 50010])

/** Transforme "BCDE0395-E52F-…" en structure GUID. */
function guid(text: string): object {
  const hex = text.replace(/-/g, '')
  const data4: number[] = []
  for (let i = 16; i < 32; i += 2) data4.push(parseInt(hex.slice(i, i + 2), 16))
  return { data1: parseInt(hex.slice(0, 8), 16), data2: parseInt(hex.slice(8, 12), 16), data3: parseInt(hex.slice(12, 16), 16), data4 }
}

const CLSID_CUIAutomation8 = guid('E22AD333-B25F-460C-83D0-0581107395C9')
const IID_IUIAutomation = guid('30CBE57D-D9D0-452A-AB13-7AC5AC4825EE')
const IID_IUIAutomation2 = guid('34723AFF-0C9D-49D0-9896-7AB52DF8CD8A')
/** Ce qu'il faut demander à Windows pour chaque action */
const PATTERNS: Record<NodeAction, { pattern: number; iid: object }> = {
  press: { pattern: 10000, iid: guid('FB377FBE-8EA6-46D5-9C73-6499642D3059') },
  toggle: { pattern: 10015, iid: guid('94CF8058-9B8D-4AB9-8BFD-4CD0A33C8C70') },
  select: { pattern: 10010, iid: guid('A8EFA66A-0FDA-421A-9194-38021F3578EA') }
}

type ComObject = unknown

/** Appelle la fonction numéro `index` de l'objet COM `self`. */
function call(self: ComObject, index: number, proto: TypeObject, ...args: unknown[]): number {
  const vtable = koffi.decode(self, 'void *')
  const fn = koffi.decode(vtable, index * 8, 'void *') // (8 octets par adresse : Windows 64 bits)
  return koffi.call(fn, proto, self, ...args)
}

/** Pareil pour une fonction qui rend un objet : null si elle échoue, ou s'il n'y a rien. */
function callFor(self: ComObject, index: number, proto: TypeObject, ...args: unknown[]): ComObject | null {
  const out: unknown[] = [null]
  return call(self, index, proto, ...args, out) >= 0 ? (out[0] ?? null) : null
}

function release(object: ComObject | null): void {
  if (object) call(object, VT_RELEASE, Release)
}

function intOf(element: ComObject, index: number): number {
  const out = [0]
  return call(element, index, GetInt, out) >= 0 ? out[0] : 0
}

function textOf(element: ComObject, index: number): string {
  const text = callFor(element, index, GetText)
  if (!text) return ''
  const value = koffi.decode(text, 'char16_t', -1) as string
  SysFreeString(text) // (Windows a réservé ce texte pour nous : on le rend)
  return value
}

/** Une propriété « de n'importe quel type » : texte, nombre, vrai / faux, ou null. */
function valueOf(element: ComObject, property: number): string | number | boolean | null {
  const box = koffi.alloc(VARIANT, 1)
  try {
    koffi.encode(box, VARIANT, { type: 0, r1: 0, r2: 0, r3: 0, value: 0, more: 0 })
    if (call(element, VT_CACHED_VALUE, GetVariant, property, box) < 0) return null
    const type = koffi.decode(box, 'uint16') as number
    let value: string | number | boolean | null = null
    if (type === VT_BSTR) {
      const text = koffi.decode(box, 8, 'void *')
      value = text ? (koffi.decode(text, 'char16_t', -1) as string) : ''
    } else if (type === VT_BOOL) value = (koffi.decode(box, 8, 'int16') as number) !== 0
    else if (type === VT_I4) value = koffi.decode(box, 8, 'int32') as number
    VariantClear(box)
    return value
  } finally {
    koffi.free(box)
  }
}

/** Les sortes d'éléments utiles (numéros de Windows) */
const KINDS: Record<number, WindowNodeKind> = {
  50000: 'button',
  50002: 'checkbox',
  50003: 'list',
  50004: 'edit',
  50005: 'link',
  50006: 'image',
  50012: 'progress',
  50013: 'radio',
  50020: 'text',
  50032: 'window'
}

let automation: ComObject | null = null
/** La liste de ce qu'on veut savoir de chaque élément : Windows lit TOUTE la boîte en une seule fois */
let request: ComObject | null = null
/** Pour CHERCHER les boîtes : seulement si elles bloquent le reste de la fenêtre. Rien de ce qu'elles contiennent */
let headRequest: ComObject | null = null
let dialogCondition: ComObject | null = null
/** Pour CHERCHER un bouton d'après ce qu'il dit : seulement son texte */
let labelRequest: ComObject | null = null
/** Pareil, et où il est à l'écran */
let placeRequest: ComObject | null = null
let anyButton: ComObject | null = null
let anyText: ComObject | null = null
/** « Un bouton qui dit “… : …” » */
let labelledButtons: ComObject | null = null
let passwordCondition: ComObject | null = null

function start(): void {
  if (automation) return
  CoInitializeEx(null, COINIT_MULTITHREADED)
  const out: unknown[] = [null]
  const code = CoCreateInstance(CLSID_CUIAutomation8, null, CLSCTX_INPROC, IID_IUIAutomation, out)
  if (code < 0 || !out[0]) throw new Error(`UI Automation indisponible (code 0x${(code >>> 0).toString(16)})`)
  automation = out[0]
  // Réglages de la version récente : jamais donner la main à la fenêtre lue, et ne pas attendre sans fin
  const recent = callFor(automation, VT_QUERY, QueryInterface, IID_IUIAutomation2)
  if (recent) {
    call(recent, VT_SET_AUTO_FOCUS, SetInt, 0)
    call(recent, VT_SET_CONNECTION_TIMEOUT, SetUint, CONNECTION_TIMEOUT)
    call(recent, VT_SET_TRANSACTION_TIMEOUT, SetUint, TRANSACTION_TIMEOUT)
    release(recent)
  }
  request = newRequest(PROPERTIES, SCOPE_SUBTREE)
  headRequest = newRequest([PROP_MODAL], SCOPE_ELEMENT)
  // « Une boîte de dialogue » : le rôle que les pages web donnent aux leurs, dans toutes les langues
  dialogCondition = textCondition(PROP_ROLE, 'dialog')
  labelRequest = newRequest([PROP_NAME], SCOPE_ELEMENT)
  placeRequest = newRequest([PROP_NAME, PROP_RECT], SCOPE_ELEMENT)
  anyButton = callFor(automation, VT_CREATE_CONDITION, CreatePropertyCondition, PROP_TYPE, variant(VT_I4, TYPE_BUTTON))
  anyText = callFor(automation, VT_CREATE_CONDITION, CreatePropertyCondition, PROP_TYPE, variant(VT_I4, TYPE_TEXT))
  const colon = textCondition(PROP_NAME, ': ', true)
  labelledButtons = callFor(automation, VT_CREATE_AND, CreateBoth, anyButton, colon)
  release(colon)
  passwordCondition = callFor(automation, VT_CREATE_CONDITION, CreatePropertyCondition, PROP_PASSWORD, variant(VT_BOOL, 0xffff))
}

/** Une valeur à donner à Windows. */
function variant(type: number, value: number | bigint): object {
  return { type, r1: 0, r2: 0, r3: 0, value, more: 0 }
}

/** « L'élément dont cette propriété est ce texte » (`part` : dont elle CONTIENT ce texte). */
function textCondition(property: number, wanted: string, part = false): ComObject | null {
  const text = SysAllocString(wanted)
  const value = variant(VT_BSTR, koffi.address(text))
  const condition = part
    ? callFor(automation, VT_CREATE_CONDITION_EX, CreatePropertyConditionEx, property, value, MATCH_SUBSTRING)
    : callFor(automation, VT_CREATE_CONDITION, CreatePropertyCondition, property, value)
  SysFreeString(text)
  return condition
}

function newRequest(properties: number[], scope: number): ComObject {
  const made = callFor(automation, VT_CREATE_REQUEST, GetObject)
  if (!made) throw new Error('UI Automation : demande impossible')
  for (const property of properties) call(made, VT_ADD_PROPERTY, SetInt, property)
  call(made, VT_SET_SCOPE, SetInt, scope)
  return made
}

/**
 * Les éléments de cette fenêtre qui répondent à la condition (au plus MAX_BOXES). À relâcher après usage.
 * `known` : ce qu'on demande de chacun, pour choisir ceux qu'on veut (`isWanted`).
 */
function findAll(
  root: ComObject,
  condition: ComObject | null,
  known: ComObject | null = headRequest,
  isWanted: (element: ComObject) => boolean = () => true
): ComObject[] {
  const all = condition ? callFor(root, VT_FIND_ALL_CACHED, FindAllCached, SCOPE_DESCENDANTS, condition, known) : null
  if (!all) return []
  const found: ComObject[] = []
  const count = intOf(all, VT_LENGTH)
  for (let i = 0; i < count; i++) {
    const element = callFor(all, VT_GET_ELEMENT, GetAt, i)
    if (!element) continue
    if (found.length < MAX_BOXES && isWanted(element)) found.push(element)
    else release(element)
  }
  release(all)
  return found
}

/** Les boîtes de dialogue ouvertes dans cette fenêtre, sans regarder dedans. */
function findDialogs(root: ComObject, kind: BoxKind): ComObject[] {
  return findAll(root, dialogCondition, headRequest, (element) => kind === 'any' || valueOf(element, PROP_MODAL) === true)
}

/**
 * Les éléments des dernières lectures de chaque fenêtre, gardés pour pouvoir appuyer dessus ensuite. Leurs numéros ne servent
 * qu'une fois : un numéro trop vieux ne désigne plus rien (jamais un AUTRE bouton). Plusieurs lectures, parce que deux de nos
 * modules peuvent lire la même fenêtre en même temps (installCard/ et questionCard/).
 */
const kept = new Map<string, Map<number, ComObject>[]>()
const KEPT_READINGS = 4
/** Fenêtres dont on garde les éléments, au plus : les autres sont sûrement fermées */
const KEPT_WINDOWS = 12
let lastId = 0

function keep(hwnd: string, elements: Map<number, ComObject>): void {
  const readings = kept.get(hwnd) ?? []
  kept.delete(hwnd) // (remise à la fin : la plus récente)
  kept.set(hwnd, [...readings, elements])
  while (kept.get(hwnd)!.length > KEPT_READINGS) forget(kept.get(hwnd)!.shift()!)
  for (const [old, all] of kept) {
    if (kept.size <= KEPT_WINDOWS) break
    all.forEach(forget)
    kept.delete(old)
  }
}

function forget(elements: Map<number, ComObject>): void {
  for (const element of elements.values()) release(element)
}

function windowElement(hwnd: string): ComObject | null {
  start()
  return callFor(automation, VT_FROM_HANDLE, ElementFromHandle, BigInt(hwnd))
}

/** Lit les boîtes de dialogue ouvertes dans cette fenêtre (ou la fenêtre entière, voir BoxKind). null : aucune. */
export function readWindow(hwnd: string, kind: BoxKind): WindowReading | null {
  const startedAt = performance.now()
  const root = windowElement(hwnd)
  if (!root) return null
  if (kind === 'window') return readElements(hwnd, [root], startedAt)
  const dialogs = findDialogs(root, kind)
  release(root)
  return readElements(hwnd, dialogs, startedAt)
}

/** Cherche un bouton précis dans la page de cette fenêtre, et ne lit que lui (et ce qu'il contient). null : il n'y est pas. */
export function findInWindow(hwnd: string, search: NodeSearch): WindowReading | null {
  const startedAt = performance.now()
  const root = windowElement(hwnd)
  if (!root) return null
  const found =
    'buttonOf' in search ? findButtonsOf(root, search.buttonOf)
    : 'buttonSaying' in search ? findButtonsBeside(root, search.buttonSaying, search.beside)
    : findByClass(root, search.className)
  release(root)
  return readElements(hwnd, found, startedAt)
}

function findByClass(root: ComObject, className: string): ComObject[] {
  const condition = textCondition(PROP_CLASS, className, true)
  const found = findAll(root, condition)
  release(condition)
  return found
}

/**
 * Les boutons qui disent « … : <un de ces noms> ». Les noms sont comparés ICI : ce que disent les autres boutons de la page (un ami
 * à qui écrire…) ne sort jamais de ce petit programme.
 */
function findButtonsOf(root: ComObject, names: string[]): ComObject[] {
  const wanted = names.map(lettersOf)
  return findAll(root, labelledButtons, labelRequest, (element) => {
    const label = textOf(element, VT_CACHED_NAME)
    return wanted.includes(lettersOf(label.slice(label.indexOf(':') + 1)))
  })
}

/** Les boutons qui disent un de ces mots, un de ces noms écrit sur leur ligne, à leur droite (voir NodeSearch). Comparés ICI, pareil. */
function findButtonsBeside(root: ComObject, words: string[], names: string[]): ComObject[] {
  const says = (list: string[]) => {
    const wanted = list.map(lettersOf)
    return (element: ComObject) => wanted.includes(lettersOf(textOf(element, VT_CACHED_NAME)))
  }
  const buttons = findAll(root, anyButton, placeRequest, says(words))
  if (buttons.length === 0) return []
  const places = buttons.map(rectOf)
  const isNamed = says(names)
  const beside = new Set<number>()
  findAll(root, anyText, placeRequest, (element) => {
    const name = rectOf(element)
    if (!name || !isNamed(element)) return false
    const middle = (name.top + name.bottom) / 2
    places.forEach((button, i) => {
      if (button && name.left >= button.right && middle > button.top && middle < button.bottom) beside.add(i)
    })
    return false
  })
  return buttons.filter((button, i) => beside.has(i) || release(button))
}

/** Un nom sans majuscules, espaces ni signes : « Diablo® IV » = « Diablo IV » */
function lettersOf(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

/** Y a-t-il une zone de mot de passe dans cette fenêtre ? */
export function asksPassword(hwnd: string): boolean {
  const root = windowElement(hwnd)
  if (!root) return false
  const field = callFor(root, VT_FIND_FIRST, FindFirst, SCOPE_DESCENDANTS, passwordCondition)
  release(root)
  release(field)
  return field !== null
}

/** Lit ces éléments, chacun comme une boîte. */
function readElements(hwnd: string, found: ComObject[], startedAt: number): WindowReading | null {
  const boxes: WindowNode[][] = []
  const elements = new Map<number, ComObject>()
  for (const element of found) {
    const whole = callFor(element, VT_UPDATE_CACHE, UpdateCache, request)
    release(element)
    if (!whole) continue // (elle vient de se fermer)
    const nodes: WindowNode[] = []
    collect(whole, 0, nodes, elements)
    if (nodes.length > 0) boxes.push(nodes)
  }
  if (boxes.length === 0) return null
  keep(hwnd, elements)
  return { boxes, ms: Math.round(performance.now() - startedAt) }
}

/** Où il est à l'écran, ou null (pas dessiné). */
function rectOf(element: ComObject): WindowNode['rect'] {
  const rect = { left: 0, top: 0, right: 0, bottom: 0 }
  if (call(element, VT_CACHED_RECT, GetRect, rect) < 0 || rect.right <= rect.left || rect.bottom <= rect.top) return null
  return rect
}

/** Les petits dessins d'une page (dossier, flèche…) sont souvent des « lettres » d'une police à part : pas du texte. */
const DRAWINGS = /[\ue000-\uf8ff]/g

/** Range l'élément et tout ce qu'il contient, dans l'ordre où on les lit à l'écran. */
function collect(element: ComObject, depth: number, nodes: WindowNode[], elements: Map<number, ComObject>): void {
  const type = intOf(element, VT_CACHED_TYPE)
  if (nodes.length >= MAX_NODES || SKIPPED.has(type)) return release(element)
  const id = ++lastId
  elements.set(id, element) // (gardé : on pourra appuyer dessus)
  const kind = KINDS[type] ?? 'other'
  const written = textOf(element, VT_CACHED_NAME).replace(DRAWINGS, '')
  const node: WindowNode = {
    id,
    depth,
    kind,
    role: textOf(element, VT_CACHED_ROLE),
    name: written.replace(/\s+/g, ' ').trim(),
    enabled: intOf(element, VT_CACHED_ENABLED) !== 0,
    key: String(valueOf(element, PROP_AUTOMATION_ID) || '') || undefined,
    rect: rectOf(element)
  }
  if (kind === 'text') node.raw = written
  if (kind === 'button') node.help = String(valueOf(element, PROP_DESCRIPTION) || valueOf(element, PROP_HELP) || '').trim() || undefined
  if (kind === 'checkbox' || node.role === 'switch') node.checked = valueOf(element, PROP_CHECKED) === 1
  if (kind === 'radio') node.checked = valueOf(element, PROP_SELECTED) === true
  if (kind === 'other' && valueOf(element, PROP_CLICKABLE) === true) node.clickable = true
  if (kind === 'edit') {
    if (intOf(element, VT_CACHED_PASSWORD) !== 0) node.password = true
    // (Jamais une zone où l'on tape : seulement celles « en lecture seule », comme le dossier d'installation d'Epic)
    else if (valueOf(element, PROP_READ_ONLY) === true) node.value = String(valueOf(element, PROP_VALUE) ?? '')
  }
  nodes.push(node)
  const children = callFor(element, VT_CACHED_CHILDREN, GetObject)
  if (!children) return
  const count = intOf(children, VT_LENGTH)
  for (let i = 0; i < count; i++) {
    const child = callFor(children, VT_GET_ELEMENT, GetAt, i)
    if (child) collect(child, depth + 1, nodes, elements)
  }
  release(children)
}

/**
 * Appuie sur un élément d'une des dernières lectures, change sa case, ou le choisit. Faux si le programme refuse, ou si l'élément
 * n'existe plus (la page s'est redessinée : relire, puis réessayer).
 */
export function actOn(hwnd: string, id: number, action: NodeAction): boolean {
  start()
  const element = kept.get(hwnd)?.find((reading) => reading.has(id))?.get(id)
  if (!element) return false
  const { pattern, iid } = PATTERNS[action]
  const found = callFor(element, VT_CURRENT_PATTERN, GetPattern, pattern, iid)
  if (!found) return false
  const done = call(found, VT_ACT, Act) >= 0
  release(found)
  return done
}
