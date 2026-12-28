/*
 * ============================================================================
 *  windowManager.ts — Tout le code "bas niveau" Windows (API Win32) est ICI.
 * ============================================================================
 *
 *  À quoi sert ce fichier ?
 *  ------------------------
 *  1. Lister les processus (pour retrouver les "enfants" d'un launcher).
 *  2. Lister les fenêtres ouvertes et trouver celle du jeu.
 *  3. Passer une fenêtre en "plein écran fenêtré sans bordure" (borderless) :
 *       - on retire la bordure et la barre de titre,
 *       - on la redimensionne à la taille COMPLÈTE de l'écran où elle se trouve,
 *       - on la met au premier plan.
 *
 *  Comment Node.js parle à Windows ?
 *  ---------------------------------
 *  Avec la bibliothèque `koffi` (FFI = "Foreign Function Interface") : elle
 *  permet d'appeler directement des fonctions C de Windows (user32.dll,
 *  kernel32.dll) depuis JavaScript, sans compiler de code C++.
 *
 *  Important (koffi 3) :
 *   - un handle de fenêtre (HWND) est un `bigint` (ex. 103483298n) ;
 *   - un pointeur nul vaut `null`.
 *
 *  Ce fichier n'importe RIEN d'Electron : il est testable avec Node seul.
 */

import koffi from 'koffi'

// ----------------------------------------------------------------------------
//  1. Chargement des DLL Windows
// ----------------------------------------------------------------------------

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')

// ----------------------------------------------------------------------------
//  2. Structures C utilisées par les fonctions Windows
// ----------------------------------------------------------------------------

/** Un rectangle en pixels (coordonnées écran). */
const RECT = koffi.struct('RECT', {
  left: 'int32',
  top: 'int32',
  right: 'int32',
  bottom: 'int32'
})

/** Infos sur un moniteur : sa zone totale (rcMonitor) et sa zone sans la barre des tâches (rcWork). */
const MONITORINFO = koffi.struct('MONITORINFO', {
  cbSize: 'uint32',
  rcMonitor: RECT,
  rcWork: RECT,
  dwFlags: 'uint32'
})

/** Une ligne de la "photo" des processus (CreateToolhelp32Snapshot). */
const PROCESSENTRY32W = koffi.struct('PROCESSENTRY32W', {
  dwSize: 'uint32',
  cntUsage: 'uint32',
  th32ProcessID: 'uint32',
  th32DefaultHeapID: 'uintptr_t',
  th32ModuleID: 'uint32',
  cntThreads: 'uint32',
  th32ParentProcessID: 'uint32',
  pcPriClassBase: 'int32',
  dwFlags: 'uint32',
  szExeFile: koffi.array('char16_t', 260, 'String')
})

/** Type de la fonction "callback" appelée par EnumWindows pour chaque fenêtre. */
const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(void *hwnd, intptr_t lParam)')

// ----------------------------------------------------------------------------
//  3. Fonctions Windows qu'on utilise (déclarées avec leur "signature" C)
// ----------------------------------------------------------------------------

// --- Fenêtres (user32.dll) ---
const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)')
const EnumChildWindows = user32.func('bool __stdcall EnumChildWindows(void *parent, EnumWindowsProc *cb, intptr_t lParam)')
const GetWindowThreadProcessId = user32.func(
  'uint32 __stdcall GetWindowThreadProcessId(void *hwnd, _Out_ uint32 *pid)'
)
const IsWindow = user32.func('bool __stdcall IsWindow(void *hwnd)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(void *hwnd)')
const IsIconic = user32.func('bool __stdcall IsIconic(void *hwnd)') // minimisée ?
const IsZoomed = user32.func('bool __stdcall IsZoomed(void *hwnd)') // maximisée ?
const GetWindow = user32.func('void * __stdcall GetWindow(void *hwnd, uint32 cmd)')
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(void *hwnd, int index)')
const SetWindowLongPtrW = user32.func(
  'intptr_t __stdcall SetWindowLongPtrW(void *hwnd, int index, intptr_t value)'
)
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(void *hwnd, _Out_ RECT *rect)')
const GetClientRect = user32.func('bool __stdcall GetClientRect(void *hwnd, _Out_ RECT *rect)')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(void *hwnd, _Out_ uint8_t *buf, int max)')
const GetClassNameW = user32.func('int __stdcall GetClassNameW(void *hwnd, _Out_ uint8_t *buf, int max)')
const MonitorFromWindow = user32.func('void * __stdcall MonitorFromWindow(void *hwnd, uint32 flags)')
const GetMonitorInfoW = user32.func('bool __stdcall GetMonitorInfoW(void *hmon, _Inout_ MONITORINFO *info)')
// (Versions « qui attendent la réponse » : ne pas les appeler directement, passer par SetWindowPos / ShowWindow /
//  BringWindowToTop plus bas, qui n'attendent jamais une fenêtre figée. Voir « Fenêtres qui ne répondent pas ».)
const SetWindowPosNative = user32.func(
  'bool __stdcall SetWindowPos(void *hwnd, void *after, int x, int y, int cx, int cy, uint32 flags)'
)
const ShowWindowNative = user32.func('bool __stdcall ShowWindow(void *hwnd, int cmd)')
const ShowWindowAsync = user32.func('bool __stdcall ShowWindowAsync(void *hwnd, int cmd)')
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(void *hwnd)')
const GetForegroundWindow = user32.func('void * __stdcall GetForegroundWindow()')
const BringWindowToTopNative = user32.func('bool __stdcall BringWindowToTop(void *hwnd)')
const GetLastActivePopup = user32.func('void * __stdcall GetLastActivePopup(void *hwnd)') // sa boîte de dialogue ouverte
const LockSetForegroundWindow = user32.func('bool __stdcall LockSetForegroundWindow(uint32 code)')
const keybd_event = user32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)')
const PostMessageW = user32.func('bool __stdcall PostMessageW(void *hwnd, uint32 msg, uintptr_t wParam, intptr_t lParam)')
const GetLayeredWindowAttributes = user32.func(
  'bool __stdcall GetLayeredWindowAttributes(void *hwnd, _Out_ uint32 *key, _Out_ uint8 *alpha, _Out_ uint32 *flags)'
)

// --- Composition de l'écran (dwmapi.dll : le « compositeur » de Windows, qui assemble l'image des fenêtres) ---
const dwmapi = koffi.load('dwmapi.dll')
const DwmGetWindowAttribute = dwmapi.func(
  'int32 __stdcall DwmGetWindowAttribute(void *hwnd, uint32 attribute, _Out_ uint32 *value, uint32 size)'
)
const DwmSetWindowAttribute = dwmapi.func(
  'int32 __stdcall DwmSetWindowAttribute(void *hwnd, uint32 attribute, _In_ uint32 *value, uint32 size)'
)
// (même fonction, pour lire un rectangle : les bords VISIBLES d'une fenêtre, voir getVisibleWindowRect)
const DwmGetWindowRect = dwmapi.func(
  'int32 __stdcall DwmGetWindowAttribute(void *hwnd, uint32 attribute, _Out_ RECT *value, uint32 size)'
)
// Envoie un message à une fenêtre et attend sa réponse, mais pas plus de `timeout` ms (un programme bloqué
// ne bloque pas Gamer Room)
const SendMessageTimeoutW = user32.func(
  'intptr_t __stdcall SendMessageTimeoutW(void *hwnd, uint32 msg, uintptr_t wParam, intptr_t lParam, uint32 flags, uint32 timeout, _Out_ uintptr_t *result)'
)

// --- Processus (kernel32.dll) ---
const CreateToolhelp32Snapshot = kernel32.func('void * __stdcall CreateToolhelp32Snapshot(uint32 flags, uint32 pid)')
const Process32FirstW = kernel32.func('bool __stdcall Process32FirstW(void *snap, _Inout_ PROCESSENTRY32W *entry)')
const Process32NextW = kernel32.func('bool __stdcall Process32NextW(void *snap, _Inout_ PROCESSENTRY32W *entry)')
const CloseHandle = kernel32.func('bool __stdcall CloseHandle(void *handle)')
const OpenProcess = kernel32.func('void * __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)')
const TerminateProcess = kernel32.func('bool __stdcall TerminateProcess(void *process, uint32 exitCode)')
const GetProcessTimes = kernel32.func(
  'bool __stdcall GetProcessTimes(void *process, _Out_ uint64 *creation, _Out_ uint64 *exit, _Out_ uint64 *kernel, _Out_ uint64 *user)'
)
// Pause / reprise d'un processus entier (ntdll.dll : fonctions internes de Windows, utilisées par
// le Gestionnaire des tâches et Process Explorer). 0 = réussi.
const ntdll = koffi.load('ntdll.dll')
const NtSuspendProcess = ntdll.func('int32 __stdcall NtSuspendProcess(void *process)')
const NtResumeProcess = ntdll.func('int32 __stdcall NtResumeProcess(void *process)')
// Compteurs d'entrées / sorties d'un processus (octets lus, écrits…)
const IO_COUNTERS = koffi.struct('IO_COUNTERS', {
  ReadOperationCount: 'uint64',
  WriteOperationCount: 'uint64',
  OtherOperationCount: 'uint64',
  ReadTransferCount: 'uint64',
  WriteTransferCount: 'uint64',
  OtherTransferCount: 'uint64'
})
const GetProcessIoCounters = kernel32.func('bool __stdcall GetProcessIoCounters(void *process, _Out_ IO_COUNTERS *counters)')
const QueryFullProcessImageNameW = kernel32.func(
  'bool __stdcall QueryFullProcessImageNameW(void *process, uint32 flags, _Out_ uint8_t *buf, _Inout_ uint32 *size)'
)

// ----------------------------------------------------------------------------
//  4. Constantes Windows (valeurs tirées de la documentation Microsoft)
// ----------------------------------------------------------------------------

const GWL_STYLE = -16 // index pour lire/écrire le "style" d'une fenêtre
const GWL_EXSTYLE = -20 // index pour le "style étendu"
const GW_OWNER = 4 // GetWindow : récupérer la fenêtre propriétaire
const GW_HWNDPREV = 3 // GetWindow : la fenêtre juste AU-DESSUS dans la pile des fenêtres
const DWMWA_NCRENDERING_ENABLED = 1 // DwmGetWindowAttribute : Windows dessine-t-il le contour de la fenêtre (donc son ombre) ?
const DWMWA_TRANSITIONS_FORCEDISABLED = 3 // DwmSetWindowAttribute : pas d'animation d'apparition / de disparition
const DWMWA_CLOAKED = 14 // DwmGetWindowAttribute : la fenêtre est-elle « masquée » par Windows ?
const DWMWA_WINDOW_CORNER_PREFERENCE = 33 // Windows 11 : coins arrondis ou non
const DWMWCP_DONOTROUND = 1 // … jamais arrondis
const DWMWA_BORDER_COLOR = 34 // Windows 11 : couleur de la fine bordure autour de la fenêtre
const DWMWA_COLOR_NONE = 0xfffffffe // … pas de bordure du tout
const LWA_ALPHA = 0x2 // GetLayeredWindowAttributes : la fenêtre a une transparence générale (0 à 255)

// Styles de fenêtre
const WS_CAPTION = 0x00c00000 // barre de titre (+ bordure fine)
const WS_THICKFRAME = 0x00040000 // bordure redimensionnable
const WS_MINIMIZEBOX = 0x00020000
const WS_MAXIMIZEBOX = 0x00010000
const WS_SYSMENU = 0x00080000 // menu système (icône + croix)

// Styles étendus
const WS_EX_DLGMODALFRAME = 0x00000001
const WS_EX_TOOLWINDOW = 0x00000080 // petites fenêtres outils (à ignorer)
const WS_EX_WINDOWEDGE = 0x00000100
const WS_EX_CLIENTEDGE = 0x00000200
const WS_EX_STATICEDGE = 0x00020000
const WS_EX_TRANSPARENT = 0x00000020 // laisse passer les clics et l'image de ce qu'il y a dessous
const WS_EX_LAYERED = 0x00080000 // fenêtre qui peut être (en partie) transparente

// SetWindowPos
const SWP_NOOWNERZORDER = 0x0200
const SWP_FRAMECHANGED = 0x0020 // "recalcule la bordure" (obligatoire après un changement de style)
const SWP_SHOWWINDOW = 0x0040
const SWP_NOSIZE = 0x0001 // ne pas changer la taille
const SWP_NOMOVE = 0x0002 // ne pas déplacer
const SWP_NOACTIVATE = 0x0010 // ne pas donner la main à la fenêtre
const SWP_NOZORDER = 0x0004 // ne pas changer sa place dans la pile des fenêtres
const SWP_ASYNCWINDOWPOS = 0x4000 // déposer la demande sans attendre que le programme l'ait faite
const HWND_BOTTOM: Hwnd = 1n // SetWindowPos : tout en bas de la pile des fenêtres

const MONITOR_DEFAULTTONEAREST = 2
const SW_RESTORE = 9
const SW_SHOWNOACTIVATE = 4 // remontre la fenêtre en taille normale (pas agrandie), sans lui donner la main
const SW_SHOWMINNOACTIVE = 7 // réduit la fenêtre (barre des tâches), sans donner la main à une autre
const WS_EX_TOPMOST_STYLE = 0x00000008 // fenêtre « toujours au-dessus »
const TH32CS_SNAPPROCESS = 0x2
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000 // droit minimal pour lire le chemin d'un processus
const VK_MENU = 0x12 // touche Alt
const WM_CLOSE = 0x0010 // message « ferme-toi » (envoyé par la croix ou Alt+F4)
const PROCESS_SUSPEND_RESUME = 0x0800 // droit de mettre en pause / relancer un processus
const KEYEVENTF_KEYUP = 0x2

// ----------------------------------------------------------------------------
//  5. Types exposés au reste de l'application
// ----------------------------------------------------------------------------

/** Un handle de fenêtre Windows (HWND). Avec koffi 3, c'est un bigint. */
export type Hwnd = bigint

export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface ProcessInfo {
  pid: number
  parentPid: number
  exeName: string
}

export interface WindowInfo {
  hwnd: Hwnd
  pid: number
  title: string
  rect: Rect
  style: number
  exStyle: number
}

// ----------------------------------------------------------------------------
//  6. Processus
// ----------------------------------------------------------------------------

/**
 * Prend une "photo" de tous les processus en cours.
 * Renvoie une Map pid -> infos (pid du parent, nom de l'exe).
 * Rapide (quelques millisecondes), on peut l'appeler souvent.
 */
export function snapshotProcesses(): Map<number, ProcessInfo> {
  const result = new Map<number, ProcessInfo>()
  const snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
  // INVALID_HANDLE_VALUE vaut -1, soit 0xFFFFFFFFFFFFFFFF en pointeur 64 bits.
  if (!snap || snap === 0xffffffffffffffffn) return result
  try {
    const entry: Record<string, unknown> = { dwSize: koffi.sizeof(PROCESSENTRY32W) }
    if (Process32FirstW(snap, entry)) {
      do {
        const pid = entry.th32ProcessID as number
        result.set(pid, {
          pid,
          parentPid: entry.th32ParentProcessID as number,
          exeName: entry.szExeFile as string
        })
      } while (Process32NextW(snap, entry))
    }
  } finally {
    CloseHandle(snap)
  }
  return result
}

/**
 * Renvoie le pid racine + tous ses descendants (enfants, petits-enfants…).
 * Utile pour les jeux lancés via un "launcher" qui démarre un autre processus.
 * Ça marche même si le launcher s'est déjà fermé : ses enfants gardent
 * son pid comme "parentPid".
 *
 * ⚠️ Piège : Windows RÉUTILISE les numéros (pid) des programmes fermés. Un vieux programme dont le
 * parent est fermé depuis longtemps (l'Explorateur Windows, par exemple) peut donc avoir pour
 * "parentPid" le numéro qu'a reçu plus tard notre jeu. Pour ne pas le prendre pour un enfant du jeu :
 *  - un enfant doit avoir démarré APRÈS son parent ;
 *  - `startedAfter` (heure, comme Date.now()) : on ignore tout programme démarré avant (ex. avant le
 *    lancement du jeu). Indispensable quand le parent est déjà fermé (on ne connaît plus son heure).
 */
export function getProcessTree(
  rootPid: number,
  processes = snapshotProcesses(),
  startedAfter?: number
): Set<number> {
  // On construit une table parent -> enfants
  const children = new Map<number, number[]>()
  for (const p of processes.values()) {
    if (p.pid === p.parentPid) continue // sécurité : le processus "Idle" est son propre parent
    const list = children.get(p.parentPid) ?? []
    list.push(p.pid)
    children.set(p.parentPid, list)
  }
  // Heures de démarrage, lues seulement pour les programmes qu'on examine
  const startTimes = new Map<number, number | null>()
  const startOf = (pid: number): number | null => {
    if (!startTimes.has(pid)) startTimes.set(pid, getProcessStartTime(pid))
    return startTimes.get(pid) ?? null
  }

  // Parcours en largeur à partir de la racine
  const tree = new Set<number>([rootPid])
  const queue = [rootPid]
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const child of children.get(current) ?? []) {
      if (tree.has(child)) continue
      const childStart = startOf(child)
      const parentStart = processes.has(current) ? startOf(current) : null
      // Démarré avant son "parent" ou avant le lancement : ce n'est pas un vrai enfant (numéro réutilisé)
      if (childStart !== null && parentStart !== null && childStart < parentStart) continue
      if (childStart !== null && startedAfter !== undefined && childStart < startedAfter) continue
      tree.add(child)
      queue.push(child)
    }
  }
  return tree
}

/**
 * Heure de démarrage d'un processus (millisecondes, comme Date.now()), ou null si Windows refuse.
 * Windows la donne en "FILETIME" : nombre de 100 nanosecondes depuis le 1er janvier 1601.
 */
export function getProcessStartTime(pid: number): number | null {
  const handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
  if (!handle) return null
  try {
    const creation = [0n]
    const ignored = [0n]
    if (!GetProcessTimes(handle, creation, ignored, ignored, ignored)) return null
    return Number(BigInt(creation[0]) / 10_000n) - 11_644_473_600_000 // 1601 → 1970
  } finally {
    CloseHandle(handle)
  }
}

const PROCESS_TERMINATE = 0x0001

/**
 * Ferme un programme de force, TOUT DE SUITE (comme « Fin de tâche »). Renvoie false si Windows refuse (programme
 * protégé, déjà fermé). Bien plus rapide que la commande taskkill, qui met 0,3 s à démarrer : assez pour qu'une
 * fenêtre ait le temps de se montrer (voir cancelGuard.ts).
 */
export function terminateProcess(pid: number): boolean {
  const handle = OpenProcess(PROCESS_TERMINATE, false, pid)
  if (!handle) return false
  try {
    return Boolean(TerminateProcess(handle, 1))
  } finally {
    CloseHandle(handle)
  }
}

/** Cache une fenêtre sans rien lui demander (elle ne se voit plus, son programme tourne encore). */
export function hideWindow(hwnd: Hwnd): void {
  ShowWindow(hwnd, 0) // (SW_HIDE)
}

/**
 * Programmes qu'on ne ferme JAMAIS, même s'ils semblent faire partie du jeu :
 * le cœur de Windows (bureau, barre des tâches…) et Steam.
 */
const PROTECTED_EXES = new Set([
  'explorer.exe',
  'dwm.exe',
  'csrss.exe',
  'winlogon.exe',
  'wininit.exe',
  'services.exe',
  'lsass.exe',
  'smss.exe',
  'svchost.exe',
  'sihost.exe',
  'taskhostw.exe',
  'ctfmon.exe',
  'fontdrvhost.exe',
  'runtimebroker.exe',
  'searchhost.exe',
  'startmenuexperiencehost.exe',
  'shellexperiencehost.exe',
  'textinputhost.exe',
  'applicationframehost.exe',
  'steam.exe',
  'steamwebhelper.exe',
  'steamservice.exe'
])

/** Ce programme est-il protégé (jamais fermé de force par Gamer Room) ? */
export function isProtectedProcess(exeName: string): boolean {
  return PROTECTED_EXES.has(exeName.toLowerCase())
}

/**
 * Chemin complet du .exe d'un processus (ex. "D:\jeux\Cyberpunk 2077\bin\x64\Cyberpunk2077.exe"),
 * ou null si Windows refuse (processus système, ou déjà fermé).
 * Sert à reconnaître la fenêtre du vrai jeu quand il est lancé par un launcher ou par Steam.
 */
export function getProcessPath(pid: number): string | null {
  const handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
  if (!handle) return null
  try {
    const buffer = Buffer.alloc(2048) // 1024 caractères UTF-16
    const size = [1024]
    if (!QueryFullProcessImageNameW(handle, 0, buffer, size)) return null
    return buffer.toString('utf16le', 0, size[0] * 2)
  } finally {
    CloseHandle(handle)
  }
}

// ----------------------------------------------------------------------------
//  7. Fenêtres : lecture d'informations
// ----------------------------------------------------------------------------

/** Lit le style d'une fenêtre sous forme de nombre 32 bits non signé. */
function getStyle(hwnd: Hwnd): number {
  return Number(GetWindowLongPtrW(hwnd, GWL_STYLE)) >>> 0
}

function getExStyle(hwnd: Hwnd): number {
  return Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE)) >>> 0
}

export function getWindowTitle(hwnd: Hwnd): string {
  const buffer = Buffer.alloc(512) // 256 caractères UTF-16
  const length = GetWindowTextW(hwnd, buffer, 256)
  return buffer.toString('utf16le', 0, length * 2)
}

function getWindowRect(hwnd: Hwnd): Rect {
  const rect = { left: 0, top: 0, right: 0, bottom: 0 }
  GetWindowRect(hwnd, rect)
  return rect
}

const DWMWA_EXTENDED_FRAME_BOUNDS = 9 // DwmGetWindowAttribute : les bords visibles de la fenêtre

/**
 * Les bords VISIBLES d'une fenêtre (pixels réels). GetWindowRect compte aussi des bordures invisibles
 * (les quelques pixels autour qui servent à la redimensionner) : sur Windows 10/11, une fenêtre normale
 * « déborde » ainsi de ~7 px à gauche, à droite et en bas.
 */
export function getVisibleWindowRect(hwnd: Hwnd): Rect {
  const rect = { left: 0, top: 0, right: 0, bottom: 0 }
  if (DwmGetWindowRect(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, rect, 16) !== 0 || rect.right <= rect.left) return getWindowRect(hwnd)
  return rect
}

/** L'INTÉRIEUR d'une fenêtre, sans sa barre de titre ni ses bordures (pixels réels de l'écran). */
export function getClientScreenRect(hwnd: Hwnd): Rect {
  const inside = { left: 0, top: 0, right: 0, bottom: 0 }
  const corner = { x: 0, y: 0 }
  if (!GetClientRect(hwnd, inside) || !ClientToScreen(hwnd, corner)) return getWindowRect(hwnd)
  return { left: corner.x, top: corner.y, right: corner.x + inside.right, bottom: corner.y + inside.bottom }
}

// Réponses à WM_NCHITTEST (« qu'y a-t-il à ce point de ta fenêtre ? ») qui font partie de la barre de titre
const WM_NCHITTEST = 0x0084
const SMTO_ABORTIFHUNG = 0x0002
const TITLE_BAR_HITS = new Set([
  2, // HTCAPTION : la barre (on peut y attraper la fenêtre)
  3, // HTSYSMENU : l'icône en haut à gauche
  8, // HTMINBUTTON : réduire
  9, // HTMAXBUTTON : agrandir
  12, // HTTOP : bord du haut
  13, // HTTOPLEFT
  14, // HTTOPRIGHT
  20, // HTCLOSE : la croix
  21 // HTHELP
])

/**
 * Hauteur de la barre de titre d'une fenêtre (pixels réels, 0 si elle n'en a pas), sous ses bords visibles.
 * On ne devine pas : on DEMANDE à la fenêtre ce qu'il y a à chaque point (WM_NCHITTEST), en descendant depuis
 * le haut, au niveau de sa croix puis au milieu. Marche aussi pour les fenêtres qui dessinent elles-mêmes leur
 * barre (Steam, Epic, le Bloc-notes de Windows 11…), tant qu'elles répondent « barre » ou « croix » à cet endroit.
 * `max` : on ne cherche pas plus bas (une fenêtre qui répondrait « barre » partout).
 * null : son programme est trop occupé pour répondre (un magasin qui démarre…), à redemander plus tard. Surtout pas « pas de
 * barre » : le panneau le retenait, et la barre de titre restait visible pour de bon.
 */
export function getTitleBarHeight(hwnd: Hwnd, max: number): number | null {
  if (isSlowToAnswer(hwnd)) return null
  const visible = getVisibleWindowRect(hwnd)
  let busy = false
  const scan = (x: number): number => {
    let last = -1
    for (let y = visible.top; y < visible.top + max; y++) {
      const out = [0n]
      const lParam = ((y & 0xffff) << 16) | (x & 0xffff)
      const from = performance.now()
      if (!SendMessageTimeoutW(hwnd, WM_NCHITTEST, 0, lParam, SMTO_ABORTIFHUNG, ANSWER_WAIT_MS, out)) {
        // (Refusé tout de suite : programme lancé en administrateur, Windows interdit de l'interroger. Il ne dira jamais rien.)
        busy = performance.now() - from > ANSWER_WAIT_MS / 2
        return 0
      }
      const hit = Number(BigInt.asIntN(32, BigInt(out[0])))
      if (TITLE_BAR_HITS.has(hit)) last = y
      else if (last >= 0 || y > visible.top + 8) break // (fin de la barre, ou pas de barre du tout)
    }
    return last < 0 ? 0 : last - visible.top + 1
  }
  // (La croix est en haut à droite : sa colonne dit le mieux où finit la barre)
  const height = scan(visible.right - 20) || (busy ? 0 : scan(Math.round((visible.left + visible.right) / 2)))
  if (busy) slowWindows.set(BigInt(hwnd), Date.now() + SLOW_MEMORY_MS)
  return busy ? null : height
}

// ---------- Fenêtres qui ne répondent pas : ne jamais les attendre ----------
//
//  Déplacer, ranger, cacher ou remontrer la fenêtre d'un AUTRE programme (SetWindowPos, ShowWindow,
//  BringWindowToTop), c'est demander à CE programme de le faire : Windows envoie la demande au fil qui dessine
//  ses fenêtres et Gamer Room ATTEND qu'il l'ait faite, sans limite de temps. Un programme dont ce fil est occupé
//  ne répond pas : Gamer Room restait figé avec lui, pour de bon (le 22/12/2026, l'anti-triche d'Inazuma Eleven,
//  EACLauncher.exe, caché après « Annuler » : « Electron ne répond pas », et le jeu a démarré quand même).
//  Donc, avant : on demande à la fenêtre si elle répond (WM_NULL, message qui ne fait rien, 50 ms au plus). Si
//  elle ne répond pas, la demande est seulement DÉPOSÉE (version « async » de Windows : elle sera faite dès que le
//  programme se réveille) et Gamer Room continue. Nos propres fenêtres, elles, répondent toujours tout de suite.

const WM_NULL = 0x0000
/** Ce qu'on laisse à une fenêtre pour répondre (un fil qui tourne normalement répond en moins d'1 ms). */
const ANSWER_WAIT_MS = 50
/** Une fenêtre qui n'a pas répondu est crue « lente » pendant ce temps, sans le lui redemander (sinon 50 ms à chaque appel). */
const SLOW_MEMORY_MS = 1_000
const slowWindows = new Map<bigint, number>() // fenêtre → jusqu'à quand on la croit lente

/** La fenêtre d'un autre programme est-elle trop occupée pour répondre en ce moment ? */
function isSlowToAnswer(hwnd: Hwnd): boolean {
  if (getWindowPid(hwnd) === process.pid) return false
  const key = BigInt(hwnd)
  const until = slowWindows.get(key)
  if (until !== undefined && Date.now() < until) return true
  const out = [0n]
  if (SendMessageTimeoutW(hwnd, WM_NULL, 0, 0, SMTO_ABORTIFHUNG, ANSWER_WAIT_MS, out)) {
    slowWindows.delete(key)
    return false
  }
  if (slowWindows.size > 100) slowWindows.clear() // (des fenêtres fermées depuis longtemps)
  slowWindows.set(key, Date.now() + SLOW_MEMORY_MS)
  return true
}

/** SetWindowPos de Windows, sans jamais attendre une fenêtre qui ne répond pas (la demande est alors déposée). */
function SetWindowPos(hwnd: Hwnd, after: Hwnd | null, x: number, y: number, cx: number, cy: number, flags: number): boolean {
  const wait = !isSlowToAnswer(hwnd)
  return Boolean(SetWindowPosNative(hwnd, after, x, y, cx, cy, (wait ? flags : flags | SWP_ASYNCWINDOWPOS) >>> 0))
}

/** ShowWindow de Windows, sans jamais attendre une fenêtre qui ne répond pas. */
function ShowWindow(hwnd: Hwnd, cmd: number): boolean {
  return Boolean(isSlowToAnswer(hwnd) ? ShowWindowAsync(hwnd, cmd) : ShowWindowNative(hwnd, cmd))
}

/** BringWindowToTop de Windows (= en haut de la pile), sans jamais attendre une fenêtre qui ne répond pas. */
function BringWindowToTop(hwnd: Hwnd): boolean {
  if (!isSlowToAnswer(hwnd)) return Boolean(BringWindowToTopNative(hwnd))
  return Boolean(SetWindowPosNative(hwnd, null, 0, 0, 0, 0, (SWP_NOMOVE | SWP_NOSIZE | SWP_ASYNCWINDOWPOS) >>> 0))
}

/** Pid du processus propriétaire d'une fenêtre. */
export function getWindowPid(hwnd: Hwnd): number {
  const pid = [0]
  GetWindowThreadProcessId(hwnd, pid)
  return pid[0]
}

/** Infos complètes sur une fenêtre. */
export function getWindowInfo(hwnd: Hwnd): WindowInfo {
  return {
    hwnd,
    pid: getWindowPid(hwnd),
    title: getWindowTitle(hwnd),
    rect: getWindowRect(hwnd),
    style: getStyle(hwnd),
    exStyle: getExStyle(hwnd)
  }
}

/** Liste TOUS les handles de fenêtres "de premier niveau" (visibles ou non). */
export function listAllWindowHandles(): Hwnd[] {
  const handles: Hwnd[] = []
  EnumWindows((hwnd: Hwnd) => {
    handles.push(hwnd)
    return true // true = continuer l'énumération
  }, 0)
  return handles
}

/**
 * Les fenêtres d'application RÉDUITES (dans la barre des tâches). listAppWindows ne les donne pas : réduite,
 * une fenêtre ne mesure plus que 160×28 pixels, hors de l'écran.
 */
export function listMinimizedAppWindows(): { hwnd: Hwnd; pid: number }[] {
  const windows: { hwnd: Hwnd; pid: number }[] = []
  for (const hwnd of listAllWindowHandles()) {
    if (!IsWindowVisible(hwnd) || !IsIconic(hwnd)) continue
    if (GetWindow(hwnd, GW_OWNER)) continue
    if (getExStyle(hwnd) & WS_EX_TOOLWINDOW) continue
    windows.push({ hwnd, pid: getWindowPid(hwnd) })
  }
  return windows
}

/**
 * Liste les fenêtres qui ressemblent à de "vraies" fenêtres d'application :
 *  - visibles,
 *  - sans fenêtre propriétaire (pas une boîte de dialogue d'une autre fenêtre), sauf si `includeOwned`,
 *  - pas une "tool window" (petites fenêtres flottantes),
 *  - d'une taille minimale (on ignore les fenêtres minuscules / cachées hors écran).
 */
export function listAppWindows(includeOwned = false): WindowInfo[] {
  const windows: WindowInfo[] = []
  for (const hwnd of listAllWindowHandles()) {
    if (!IsWindowVisible(hwnd)) continue
    if (!includeOwned && GetWindow(hwnd, GW_OWNER)) continue
    const exStyle = getExStyle(hwnd)
    if (exStyle & WS_EX_TOOLWINDOW) continue
    const info = getWindowInfo(hwnd)
    const width = info.rect.right - info.rect.left
    const height = info.rect.bottom - info.rect.top
    if (width < 200 || height < 150) continue
    windows.push(info)
  }
  return windows
}

/**
 * Les fenêtres principales qui ont un titre, RÉDUITES COMPRISES (listAppWindows les écarte : réduite, une fenêtre
 * est minuscule). Sert à voir laquelle a changé de titre ou vient d'apparaître (summonedWindows.ts).
 */
export function listTitledWindows(): { hwnd: Hwnd; pid: number; title: string }[] {
  const windows: { hwnd: Hwnd; pid: number; title: string }[] = []
  for (const hwnd of listAllWindowHandles()) {
    if (!IsWindowVisible(hwnd) || GetWindow(hwnd, GW_OWNER)) continue
    if (getExStyle(hwnd) & WS_EX_TOOLWINDOW) continue
    const title = getWindowTitle(hwnd)
    if (title) windows.push({ hwnd, pid: getWindowPid(hwnd), title })
  }
  return windows
}

/**
 * Que contient une boîte de dialogue ? On regarde le type (« classe ») de ses éléments, sans rien demander au
 * programme (ça ne bloque jamais, même si le jeu ne répond pas) :
 *  - 'progress' : une barre d'avancement (« Compilation des shaders… », « Chargement… ») : elle n'attend rien
 *    du joueur, elle se fermera toute seule ;
 *  - 'question' : un bouton, une zone de texte, une liste, une case… : elle attend une réponse ;
 *  - 'unknown'  : aucun élément Windows reconnu (fenêtre dessinée par le jeu lui-même).
 */
export function getDialogKind(hwnd: Hwnd): 'progress' | 'question' | 'unknown' {
  const classes = new Set<string>()
  EnumChildWindows(
    hwnd,
    (child: Hwnd) => {
      if (IsWindowVisible(child)) classes.add(getWindowClass(child).toLowerCase())
      return true // true = continuer l'énumération
    },
    0
  )
  if (classes.has('msctls_progress32')) return 'progress'
  const interactive = ['button', 'edit', 'combobox', 'listbox', 'syslistview32', 'systreeview32', 'richedit20w', 'richedit50w']
  return interactive.some((name) => classes.has(name)) ? 'question' : 'unknown'
}

/** Nom de « classe » d'une fenêtre (son type pour Windows). Ex. « #32770 » = boîte de dialogue standard. */
function getWindowClass(hwnd: Hwnd): string {
  const buffer = Buffer.alloc(512)
  const length = GetClassNameW(hwnd, buffer, 256)
  return buffer.toString('utf16le', 0, length * 2)
}

/**
 * La copie que Windows pose à la place d'une fenêtre qui ne répond plus depuis quelques secondes (« Ne répond pas »). C'est le cas d'un
 * jeu resté figé un moment (menu en jeu, hub ouvert pendant la partie). Elle s'en va toute seule quand il repart.
 */
export function isGhostWindow(hwnd: Hwnd): boolean {
  return getWindowClass(hwnd) === 'Ghost'
}

/**
 * Liste les boîtes de dialogue visibles : les fenêtres qui posent une question ou affichent un message
 * (« Mettre à jour ? », « Choisir DirectX 11 / 12 », « Erreur : fichier manquant »…).
 * On les reconnaît ainsi :
 *  - ce sont des boîtes de dialogue standard de Windows (classe « #32770 », ex. les messages d'erreur) ;
 *  - ou elles ont une fenêtre propriétaire (elles « appartiennent » à la fenêtre d'un programme) ET une
 *    barre de titre (un écran de démarrage, lui, n'a pas de barre de titre : il ne doit pas passer devant).
 * listAppWindows les ignore exprès (ce ne sont pas des fenêtres de jeu) : d'où cette liste à part.
 */
export function listDialogWindows(): WindowInfo[] {
  const dialogs: WindowInfo[] = []
  for (const hwnd of listAllWindowHandles()) {
    if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) continue
    if (getExStyle(hwnd) & WS_EX_TOOLWINDOW) continue // bulles, petites barres d'outils…
    const isStandardDialog = getWindowClass(hwnd) === '#32770'
    if (!isStandardDialog && !(GetWindow(hwnd, GW_OWNER) && hasCaption(getStyle(hwnd)))) continue
    const info = getWindowInfo(hwnd)
    const width = info.rect.right - info.rect.left
    const height = info.rect.bottom - info.rect.top
    if (width < 150 || height < 80) continue // trop petite : pas une vraie question (menus, infobulles…)
    dialogs.push(info)
  }
  return dialogs
}

/** Cette fenêtre est-elle une boîte de message standard de Windows (« Erreur : fichier manquant », « Oui / Non »…) ? */
export function isMessageBox(hwnd: Hwnd): boolean {
  return getWindowClass(hwnd) === '#32770'
}

/** Rectangle complet du moniteur sur lequel se trouve (majoritairement) la fenêtre. */
export function getMonitorRectForWindow(hwnd: Hwnd): Rect | null {
  const monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
  if (!monitor) return null
  const info: Record<string, unknown> = { cbSize: koffi.sizeof(MONITORINFO) }
  if (!GetMonitorInfoW(monitor, info)) return null
  return info.rcMonitor as Rect
}

/** La fenêtre a-t-elle une barre de titre ? */
function hasCaption(style: number): boolean {
  return (style & WS_CAPTION) === WS_CAPTION
}

/**
 * Cette fenêtre a-t-elle l'allure d'une boîte de message : affichée, avec une barre de titre, et de taille FIXE
 * (ni bordure à étirer, ni bouton « agrandir ») ? C'est le cas des messages d'erreur et des questions des launchers
 * (« Une connexion à votre compte a eu lieu depuis un autre appareil » de Battle.net), même quand ils ne sont pas
 * des boîtes de dialogue standard de Windows et n'ont pas de fenêtre propriétaire. La grande fenêtre d'un launcher,
 * elle, s'étire et s'agrandit.
 */
export function isFixedDialog(hwnd: Hwnd): boolean {
  if (!windowExists(hwnd) || !IsWindowVisible(hwnd) || IsIconic(hwnd)) return false
  const style = getStyle(hwnd)
  return hasCaption(style) && (style & (WS_THICKFRAME | WS_MAXIMIZEBOX)) === 0
}

/**
 * Est-ce que cette fenêtre ressemble à la fenêtre PRINCIPALE d'un jeu,
 * et pas à un écran de démarrage (splash) ?
 *
 * Heuristique simple :
 *  - une fenêtre avec barre de titre = fenêtre "normale" → OK ;
 *  - une fenêtre sans barre de titre (popup) n'est retenue que si elle couvre
 *    au moins la moitié de l'écran (un jeu déjà en plein écran, par exemple).
 *    Les splash screens sont en général des petites popups sans bordure.
 */
export function looksLikeMainWindow(win: WindowInfo): boolean {
  if (hasCaption(win.style)) return true
  const monitor = getMonitorRectForWindow(win.hwnd)
  if (!monitor) return false
  const monitorArea = (monitor.right - monitor.left) * (monitor.bottom - monitor.top)
  const windowArea = (win.rect.right - win.rect.left) * (win.rect.bottom - win.rect.top)
  return windowArea >= monitorArea * 0.5
}

/** Vrai si la fenêtre existe encore. */
const IsHungAppWindow = user32.func('bool __stdcall IsHungAppWindow(void *hwnd)')

/**
 * La fenêtre ne répond plus à Windows (« Ne répond pas ») ? Un jeu en train de se fermer est souvent dans cet état :
 * il range ses affaires et ne s'occupe plus de sa fenêtre. Un jeu qui pose une question, lui, répond.
 */
export function isWindowHung(hwnd: Hwnd): boolean {
  return Boolean(IsHungAppWindow(hwnd))
}

/**
 * Ceux de ces programmes qui sont FIGÉS, sans rien à l'écran : Windows n'a plus de réponse de leurs fenêtres (toutes cachées) depuis
 * 5 s. Rangé près de l'horloge, un programme répond toujours. Aucun si l'un d'eux répond, ou se voit : ils ne sont pas figés, ils
 * travaillent. (On ne regarde que le fil qui a le plus de fenêtres : c'est le programme lui-même, les autres s'occupent du son…
 * Rien ne leur est demandé : ça ne bloque jamais.)
 */
export function frozenOutOfSight(pids: ReadonlySet<number>): number[] {
  const threads = new Map<number, { pid: number; windows: number; hung: boolean }>()
  for (const hwnd of pids.size > 0 ? listAllWindowHandles() : []) {
    const owner = [0]
    const id = GetWindowThreadProcessId(hwnd, owner)
    const pid = owner[0]
    if (!pids.has(pid)) continue
    if (IsWindowVisible(hwnd)) return []
    const thread = threads.get(id) ?? { pid, windows: 0, hung: true }
    threads.set(id, { pid, windows: thread.windows + 1, hung: thread.hung && Boolean(IsHungAppWindow(hwnd)) })
  }
  const programs = new Map<number, { windows: number; hung: boolean }>()
  for (const { pid, windows, hung } of threads.values()) if (windows > (programs.get(pid)?.windows ?? 0)) programs.set(pid, { windows, hung })
  return [...programs.values()].every((program) => program.hung) ? [...programs.keys()] : []
}

/** La fenêtre est-elle affichée ? (pas « devant » : simplement pas cachée par son programme) */
export function isWindowVisible(hwnd: Hwnd): boolean {
  return Boolean(IsWindowVisible(hwnd))
}

export function windowExists(hwnd: Hwnd): boolean {
  return Boolean(IsWindow(hwnd))
}

/**
 * Nombre total d'octets ÉCRITS par un processus depuis son démarrage (compteur de Windows, celui du
 * Gestionnaire des tâches). Sert à suivre un téléchargement Steam en direct (voir steamDownloadEstimate.ts).
 * null si on ne peut pas le lire.
 */
export function getProcessWriteBytes(pid: number): number | null {
  const handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
  if (!handle) return null
  try {
    const counters: Record<string, unknown> = {}
    if (!GetProcessIoCounters(handle, counters)) return null
    return Number(counters.WriteTransferCount)
  } finally {
    CloseHandle(handle)
  }
}

/** La fenêtre existe-t-elle ET est-elle affichée ? (Certains launchers cachent une fenêtre au lieu de la fermer.) */
export function isWindowShown(hwnd: Hwnd): boolean {
  return Boolean(IsWindow(hwnd)) && Boolean(IsWindowVisible(hwnd))
}

/**
 * Windows dessine-t-il une OMBRE sous cette fenêtre ? Oui pour une fenêtre normale (même quand elle dessine elle-même sa
 * barre de titre, comme Steam) ; non pour une fenêtre nue, ou si le joueur a coupé les ombres dans Windows.
 */
export function hasWindowShadow(hwnd: Hwnd): boolean {
  const framed = [0]
  if (DwmGetWindowAttribute(hwnd, DWMWA_NCRENDERING_ENABLED, framed, 4) !== 0 || !framed[0]) return false
  const enabled = Buffer.alloc(4)
  return !SystemParametersInfoW(SPI_GETDROPSHADOW, 0, enabled, 0) || enabled.readInt32LE(0) !== 0
}

/** La fenêtre actuellement au premier plan (celle qui a le focus), ou null. */
export function getForegroundWindow(): Hwnd | null {
  return GetForegroundWindow() as Hwnd | null
}

// ----------------------------------------------------------------------------
//  8. Recherche de la fenêtre d'un jeu
// ----------------------------------------------------------------------------

export interface FindGameWindowOptions {
  /** Pid du processus qu'on a lancé (le .exe du jeu ou son launcher). */
  rootPid: number
  /** Fenêtres qui existaient AVANT le lancement (pour reconnaître les nouvelles). */
  windowsBeforeLaunch: Set<Hwnd>
  /** Pids à ne jamais prendre (ex. le hub lui-même). */
  excludedPids: Set<number>
}

export interface FoundWindow {
  window: WindowInfo
  /** Comment on l'a trouvée : via l'arbre de processus, ou "nouvelle fenêtre au premier plan". */
  source: 'process-tree' | 'foreground'
}

/**
 * Cherche la fenêtre principale du jeu. Renvoie null si pas (encore) trouvée.
 *
 * Stratégie :
 *  1. On prend toutes les fenêtres appartenant au processus lancé OU à un de
 *     ses descendants (cas des launchers). On ignore les splash screens.
 *     S'il y en a plusieurs, on garde la plus grande.
 *  2. Sinon (ex. le launcher a demandé à un autre programme de lancer le jeu),
 *     on regarde la fenêtre au premier plan : si elle est NOUVELLE (elle
 *     n'existait pas avant le lancement) et ressemble à une fenêtre principale,
 *     on considère que c'est le jeu.
 */
export function findGameWindow(options: FindGameWindowOptions): FoundWindow | null {
  const tree = getProcessTree(options.rootPid)
  const windows = listAppWindows()

  // --- 1. Fenêtres de l'arbre de processus ---
  const candidates = windows.filter(
    (w) => tree.has(w.pid) && !options.excludedPids.has(w.pid) && looksLikeMainWindow(w)
  )
  if (candidates.length > 0) {
    const area = (w: WindowInfo): number => (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)
    candidates.sort((a, b) => area(b) - area(a))
    return { window: candidates[0], source: 'process-tree' }
  }

  // --- 2. Nouvelle fenêtre au premier plan ---
  const foreground = getForegroundWindow()
  if (foreground && !options.windowsBeforeLaunch.has(foreground)) {
    const info = windows.find((w) => w.hwnd === foreground)
    if (info && !options.excludedPids.has(info.pid) && looksLikeMainWindow(info)) {
      return { window: info, source: 'foreground' }
    }
  }

  return null
}

// ----------------------------------------------------------------------------
//  9. Plein écran fenêtré sans bordure
// ----------------------------------------------------------------------------

/**
 * Vrai si la fenêtre est déjà sans bordure et couvre exactement son moniteur.
 * Sert à ne pas ré-appliquer le plein écran inutilement (et à le ré-appliquer
 * si le jeu remet sa bordure tout seul).
 */
export function isBorderlessFullscreen(hwnd: Hwnd): boolean {
  const style = getStyle(hwnd)
  if (hasCaption(style) || style & WS_THICKFRAME) return false
  const monitor = getMonitorRectForWindow(hwnd)
  if (!monitor) return false
  const rect = getWindowRect(hwnd)
  return (
    rect.left === monitor.left &&
    rect.top === monitor.top &&
    rect.right === monitor.right &&
    rect.bottom === monitor.bottom
  )
}

/** Le jeu tient-il l'écran à lui tout seul avec cette fenêtre (voir gameScreen.ts) ? (Pas une fenêtre à barre de titre, même très grande.) */
function isHeldByGame(hwnd: Hwnd): boolean {
  return !hasCaption(getStyle(hwnd)) && coversItsScreen(hwnd) && (isTopmost(hwnd) || isScreenHeldExclusively())
}

/** La fenêtre du jeu prend déjà tout son écran, d'une façon ou d'une autre : il n'y a rien à lui faire. */
export function fillsItsScreen(hwnd: Hwnd): boolean {
  return isBorderlessFullscreen(hwnd) || isHeldByGame(hwnd)
}

/**
 * La « forme » d'une fenêtre : sa place, sa taille et son style, en un texte à comparer. Sert à savoir si le jeu
 * est encore en train de poser sa fenêtre (voir startWindowSearch, gameLauncher.ts). Ne demande rien au jeu.
 */
export function windowShape(hwnd: Hwnd): string {
  const rect = getWindowRect(hwnd)
  return `${rect.left},${rect.top},${rect.right},${rect.bottom},${getStyle(hwnd)},${IsIconic(hwnd) ? 1 : 0}`
}

/**
 * Coupe l'animation que Windows joue quand une fenêtre apparaît ou disparaît (elle grandit / rétrécit en fondu).
 * Pour le menu en jeu : cette animation jouait sur la photo du jeu, qui semblait « zoomer » par-dessus le vrai jeu.
 * Marche aussi sur la fenêtre d'un AUTRE programme (celle du panneau, launcherEmbed.ts) : il faut alors la lui rendre
 * ensuite (restoreWindowAnimations).
 */
export function disableWindowAnimations(hwnd: Hwnd): void {
  DwmSetWindowAttribute(hwnd, DWMWA_TRANSITIONS_FORCEDISABLED, [1], 4)
}

/** L'inverse de disableWindowAnimations : la fenêtre retrouve l'animation normale de Windows. */
export function restoreWindowAnimations(hwnd: Hwnd): void {
  if (IsWindow(hwnd)) DwmSetWindowAttribute(hwnd, DWMWA_TRANSITIONS_FORCEDISABLED, [0], 4)
}

/** La boîte de dialogue qui bloque cette fenêtre (« Voulez-vous vraiment quitter ? »), ou null : tant qu'elle est ouverte, la fenêtre est désactivée. */
export function modalDialogOf(window: Hwnd): Hwnd | null {
  const popup = IsWindowEnabled(window) ? null : (GetLastActivePopup(window) as Hwnd | null)
  return popup && popup !== window && IsWindowVisible(popup) ? popup : null
}

/**
 * Met une fenêtre au premier plan.
 *
 * Windows empêche normalement une appli de "voler" le focus. L'astuce classique :
 * simuler un appui sur la touche Alt juste avant, ce qui débloque
 * SetForegroundWindow. Comme c'est notre appli qui vient de lancer le jeu,
 * ça marche dans la grande majorité des cas.
 */
export function bringToFront(window: Hwnd): boolean {
  // Fenêtre bloquée par sa propre boîte de dialogue (« Voulez-vous vraiment quitter ? ») : Windows la désactive
  // tant que la boîte est ouverte. Lui donner la main ne sert à rien (ni clavier ni manette n'y répondent, et
  // la boîte, elle, ne l'a pas) : c'est la boîte qui passe devant et prend la main.
  const hwnd = modalDialogOf(window) ?? window
  // Fenêtre réduite (ex. un jeu qui se réduit quand il perd la main) : on la rouvre d'abord,
  // sinon elle reste réduite dans la barre des tâches même « au premier plan »
  if (IsIconic(hwnd)) ShowWindow(hwnd, SW_RESTORE)
  if (SetForegroundWindow(hwnd)) return true
  noteSyntheticAlt() // (cet Alt vient de nous, pas du joueur : voir isSwitchKeyDown)
  keybd_event(VK_MENU, 0, 0, 0)
  keybd_event(VK_MENU, 0, KEYEVENTF_KEYUP, 0)
  BringWindowToTop(hwnd)
  return Boolean(SetForegroundWindow(hwnd))
}

/**
 * Empêche les autres programmes de prendre la main (ou les y autorise à nouveau). Seule l'appli qui a la main
 * peut verrouiller. Sert pendant un lancement : un launcher qui prend la main fait sortir la barre des tâches
 * (Windows ne la cache que si la fenêtre qui a la main est en plein écran).
 * Windows déverrouille tout seul si le joueur appuie sur Alt ou clique sur une autre fenêtre.
 */
export function lockForeground(locked: boolean): boolean {
  return Boolean(LockSetForegroundWindow(locked ? 1 : 2)) // 1 = LSFW_LOCK, 2 = LSFW_UNLOCK
}

/** Valeurs spéciales de SetWindowPos (-1 et -2, en adresse 64 bits). */
const HWND_TOPMOST: Hwnd = BigInt.asUintN(64, -1n)
const HWND_NOTOPMOST: Hwnd = BigInt.asUintN(64, -2n)

/**
 * Met une fenêtre « toujours au-dessus » (ou l'enlève), sans la bouger, la redessiner ni lui donner la main.
 * Plus discret que setAlwaysOnTop d'Electron, qui fait d'autres réglages en plus sur une fenêtre en plein
 * écran (toutes les fenêtres du PC apparaissaient une seconde au lancement d'un jeu).
 */
export function setTopmost(hwnd: Hwnd, on: boolean): boolean {
  return Boolean(
    SetWindowPos(hwnd, on ? HWND_TOPMOST : HWND_NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
  )
}

/** La fenêtre est-elle « toujours au-dessus » en ce moment ? */
export function isTopmost(hwnd: Hwnd): boolean {
  return (getWindowInfo(hwnd).exStyle & WS_EX_TOPMOST_STYLE) !== 0
}

/**
 * Passe une de NOS fenêtres au-dessus de tout, à coup sûr (`over` : la fenêtre du jeu, elle doit être devant). Tant que Gamer Room n'a
 * pas la main, Windows peut refuser de la laisser passer devant le programme qui l'a… sans le dire : setTopmost répond « oui », et rien
 * ne bouge. Le rideau restait alors derrière le jeu figé, et toute son animation avec lui (Baldur's Gate 3, une fois sur trois,
 * 26/12/2026). On regarde donc où elle est. Pas devant : elle prend la main, ce qui en donne le droit, et on recommence.
 */
export function putOnTop(hwnd: Hwnd, over: Hwnd | null = null): boolean {
  const isThere = (): boolean => isTopmost(hwnd) && (over === null || isShownAbove(hwnd, over))
  setTopmost(hwnd, true)
  if (isThere()) return true
  bringToFront(hwnd)
  setTopmost(hwnd, true)
  const there = isThere()
  console.warn(`[fenêtres] Windows a refusé de nous laisser passer devant${there ? ' : on a pris la main, c’est bon' : ', même avec la main'}`) // pas-a-traduire
  return there
}

/**
 * Une autre fenêtre cache-t-elle ENTIÈREMENT celle-ci ? On regarde les fenêtres placées au-dessus d'elle
 * (de la plus proche à la plus haute) : il en faut une visible, pas réduite, opaque, qui couvre tout son écran.
 * Sert au rideau (curtain.ts) : rangé derrière le jeu, est-il caché par le jeu, ou est-ce lui que le joueur
 * voit (le jeu vient de se fermer ou de se cacher) ? Dans ce cas, il ne doit JAMAIS redevenir transparent.
 * Dans le doute (fenêtre à moitié transparente, overlay…), on répond « non » : le rideau reste visible.
 */
export function isFullyCovered(hwnd: Hwnd): boolean {
  const monitor = getMonitorRectForWindow(hwnd)
  if (!monitor) return false
  let above: Hwnd | null = GetWindow(hwnd, GW_HWNDPREV)
  while (above) {
    if (isOpaqueAndShown(above)) {
      const r = getWindowRect(above)
      if (r.left <= monitor.left && r.top <= monitor.top && r.right >= monitor.right && r.bottom >= monitor.bottom) {
        return true
      }
    }
    above = GetWindow(above, GW_HWNDPREV)
  }
  return false
}

/**
 * La fenêtre `hwnd` est-elle affichée PAR-DESSUS `other` ? (visible, pas réduite, et plus haute dans la pile des
 * fenêtres). Sert pour un jeu en plein écran exclusif : sa fenêtre est « toujours au-dessus » et reste devant le hub
 * tant que le jeu ne l'a pas rangée lui-même (voir openHubDuringGame dans gameLauncher.ts).
 * Ne demande rien au programme de la fenêtre : marche même s'il est figé.
 */
export function isShownAbove(hwnd: Hwnd, other: Hwnd): boolean {
  if (!IsWindow(hwnd) || !IsWindowVisible(hwnd) || IsIconic(hwnd)) return false
  const wanted = BigInt(hwnd)
  let above: Hwnd | null = GetWindow(other, GW_HWNDPREV)
  while (above) {
    if (BigInt(above) === wanted) return true
    above = GetWindow(above, GW_HWNDPREV)
  }
  return false
}

/**
 * Une grande fenêtre de Gamer Room (hub, rideau, menu en jeu) est-elle posée AU-DESSUS de celle-ci, sur tout son
 * écran ? Sert au garde-fou d'un jeu figé : figé, il doit toujours être SOUS une de nos fenêtres, sinon le joueur
 * ne voit que sa dernière image et ne peut plus rien faire (voir watchPausedGame dans gameLauncher.ts).
 */
export function hasOwnWindowAbove(hwnd: Hwnd): boolean {
  const monitor = getMonitorRectForWindow(hwnd)
  if (!monitor) return false
  let above: Hwnd | null = GetWindow(hwnd, GW_HWNDPREV)
  while (above) {
    if (IsWindowVisible(above) && !IsIconic(above) && getWindowPid(above) === process.pid) {
      // (à quelques pixels près : avec un écran « à 125 % », une fenêtre d'Electron tombe parfois 1 pixel à côté)
      const r = getWindowRect(above)
      const slack = 16
      if (
        r.left <= monitor.left + slack &&
        r.top <= monitor.top + slack &&
        r.right >= monitor.right - slack &&
        r.bottom >= monitor.bottom - slack
      ) {
        return true
      }
    }
    above = GetWindow(above, GW_HWNDPREV)
  }
  return false
}

/**
 * Windows 11 arrondit les coins des fenêtres et leur dessine une fine bordure d'1 pixel, sauf en vrai plein écran.
 * Une fenêtre qui doit couvrir l'écran comme une image (le rideau des transitions) les perd ici : coins carrés,
 * aucune bordure. Sans ça, on voyait une ligne grise en haut de l'écran et un coin arrondi pendant le chargement.
 * (Sans effet sur Windows 10, qui ne les dessine pas.)
 */
export function removeWindowDecorations(hwnd: Hwnd): void {
  DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, [DWMWCP_DONOTROUND], 4)
  DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, [DWMWA_COLOR_NONE], 4)
}

/** La fenêtre se voit-elle à l'écran, sans transparence ? (visible, pas réduite, pas « masquée », opaque) */
function isOpaqueAndShown(hwnd: Hwnd): boolean {
  if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false
  // « Masquée » (cloaked) : Windows la garde mais ne la dessine pas (applis du Store, autres bureaux virtuels…)
  const cloaked = [0]
  if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, cloaked, 4) === 0 && cloaked[0]) return false
  const exStyle = getExStyle(hwnd)
  if (exStyle & WS_EX_TRANSPARENT) return false // laisse passer ce qu'il y a dessous (overlays NVIDIA, Game Bar…)
  if (exStyle & WS_EX_LAYERED) {
    // Fenêtre avec transparence : opaque seulement si sa transparence générale est au maximum (255).
    // Transparence « pixel par pixel » (overlays) : impossible de savoir, on la considère transparente.
    const key = [0]
    const alpha = [0]
    const flags = [0]
    if (!GetLayeredWindowAttributes(hwnd, key, alpha, flags)) return false
    if (flags[0] & LWA_ALPHA && alpha[0] < 255) return false
  }
  return true
}

/**
 * Place une de NOS fenêtres juste derrière une autre (ex. le hub derrière le jeu), sans lui donner la main.
 * Toujours accepté par Windows (on ne bouge que notre fenêtre), contrairement à « mettre le jeu devant » :
 * si le jeu a déjà la main, SetForegroundWindow ne le remonte pas, et il restait caché sous le hub.
 */
export function placeBehind(hwnd: Hwnd, reference: Hwnd): boolean {
  return Boolean(SetWindowPos(hwnd, reference, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE))
}

/**
 * Range une de NOS fenêtres (rideau, fond noir) derrière celle du jeu, sans jamais la mettre « toujours au-dessus ». Un jeu en plein
 * écran exclusif l'est tant qu'il a la main, et juste derrière lui la nôtre le devient aussi : quand il rendait l'écran, elle
 * restait par-dessus lui et tous les programmes (écran noir). Elle va donc en haut des fenêtres normales : il repasse devant elle.
 * (Ne pas chercher « la plus basse des fenêtres toujours au-dessus » pour se mettre derrière elle : Windows en range des cachées tout
 * en bas de sa liste, et derrière l'une d'elles on devient quand même « toujours au-dessus ». Baldur's Gate 3, 25/12/2026.)
 */
export function tuckBehindGame(hwnd: Hwnd, game: Hwnd): void {
  placeBehind(hwnd, game)
  if (isTopmost(hwnd)) setTopmost(hwnd, false)
}

/**
 * Le joueur est parti dans un AUTRE programme : range cette fenêtre derrière la sienne, sans « toujours au-dessus ».
 * placeBehind seul ne suffit pas quand la sienne est elle-même « toujours au-dessus » (l'écran d'Alt+Tab, le menu Démarrer,
 * la barre des tâches) : Windows laisse alors la nôtre à cet étage, et elle cachait ensuite le programme choisi.
 */
export function stepBehind(hwnd: Hwnd, reference: Hwnd): void {
  if (isTopmost(reference)) setTopmost(hwnd, false) // (en haut des fenêtres normales : déjà derrière la sienne)
  else placeBehind(hwnd, reference)
}

/**
 * Range une de NOS fenêtres juste AU-DESSUS d'une autre (ex. le masque du panneau sur la fenêtre de Steam),
 * sans toucher à l'autre : ni « toujours au-dessus » de tout, ni en dessous. Si l'autre passe derrière un
 * programme, notre fenêtre suivra au prochain appel. Rien n'est fait si elle y est déjà.
 */
export function placeJustAbove(hwnd: Hwnd, reference: Hwnd): void {
  const order = listAllWindowHandles().map((h) => BigInt(h)) // (de la plus haute à la plus basse)
  const index = order.indexOf(BigInt(reference))
  if (index < 0) return
  const referenceTopmost = isTopmost(reference)
  const ours = BigInt(hwnd)
  // Déjà juste au-dessus (en sautant les fenêtres cachées entre les deux), et du même « étage »
  let above = index - 1
  while (above >= 0 && order[above] !== ours && !IsWindowVisible(order[above])) above--
  if (above >= 0 && order[above] === ours && isTopmost(hwnd) === referenceTopmost) return
  // La fenêtre juste au-dessus de l'autre (pas la nôtre)
  const target = order.slice(0, index).reverse().find((h) => h !== ours) ?? null
  // L'autre est la plus haute de son « étage » : la nôtre va tout en haut de cet étage
  // (« toujours au-dessus » met en haut des fenêtres « toujours au-dessus », l'inverse en haut des normales)
  if (target === null || isTopmost(target) !== referenceTopmost) {
    if (isTopmost(hwnd) !== referenceTopmost) setTopmost(hwnd, referenceTopmost)
    // (HWND_TOP : en haut de son étage ; « plus toujours au-dessus » seul ne la remonte pas si elle l'était déjà)
    SetWindowPos(hwnd, referenceTopmost ? HWND_TOPMOST : null, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
    return
  }
  if (isTopmost(hwnd) !== referenceTopmost) setTopmost(hwnd, referenceTopmost)
  // Juste derrière la fenêtre qui est au-dessus de l'autre = juste au-dessus de l'autre
  SetWindowPos(hwnd, target, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
}

/**
 * Demande à une fenêtre de se fermer, comme un clic sur sa croix (ou Alt+F4) : le programme reçoit
 * WM_CLOSE et se ferme proprement (sauvegarde, éventuelle question « Quitter ? »).
 * Contrairement à « forcer la fermeture », rien n'est tué : le jeu peut refuser ou demander confirmation.
 * (On n'envoie pas « Fermer » du menu système : le plein écran sans bordure retire ce menu, et le jeu l'ignore.)
 */
export function requestCloseWindow(hwnd: Hwnd): boolean {
  return Boolean(PostMessageW(hwnd, WM_CLOSE, 0, 0))
}

/**
 * Met un processus en pause (tous ses fils d'exécution sont figés) ou le relance.
 * Sert au menu en jeu : le jeu figé ne lit plus la manette, comme une console en pause.
 * ⚠️ Un processus mis en pause DOIT être relancé (sinon il reste figé jusqu'à ce qu'on le tue).
 */
export function setProcessPaused(pid: number, paused: boolean): boolean {
  const handle = OpenProcess(PROCESS_SUSPEND_RESUME, false, pid)
  if (!handle) return false
  try {
    return (paused ? NtSuspendProcess(handle) : NtResumeProcess(handle)) === 0
  } finally {
    CloseHandle(handle)
  }
}

/**
 * Passe la fenêtre en plein écran fenêtré sans bordure sur SON moniteur.
 * Renvoie true si tout s'est bien passé, null si ce n'était plus à faire (voir plus bas).
 *
 * Étapes :
 *  0. on attend que le jeu réponde ;
 *  1. si la fenêtre est maximisée, on la "restaure" d'abord
 *     (sinon Windows ignore parfois le redimensionnement) ;
 *  2. on retire les styles de bordure / barre de titre ;
 *  3. on la place à la taille exacte du moniteur (SWP_FRAMECHANGED force
 *     Windows à redessiner le cadre avec les nouveaux styles) ;
 *  4. on la met au premier plan.
 *
 * SANS BLOQUER Gamer Room : changer le style ou la taille de la fenêtre d'un autre programme oblige Windows
 * à lui envoyer des messages et à ATTENDRE sa réponse. Un jeu occupé à charger (Resident Evil Requiem et
 * son moteur RE Engine, au démarrage) ne répond pas pendant plusieurs secondes : Gamer Room restait figé
 * (hub pas caché, on voyait l'étagère, manette plus lue). Ces étapes se font donc dans un autre fil
 * (`.async` de koffi), et la promesse se résout quand le jeu a répondu.
 * Un seul passage à la fois par fenêtre : un 2e appel pendant que le 1er attend reçoit la même promesse.
 *
 * SANS RIEN LAISSER DANS SA FILE : une demande faite à un jeu qui ne répond pas n'est pas perdue. Elle attend, et tombe des secondes plus
 * tard, au pire moment. Baldur's Gate 3 avait pris l'écran tout seul en chargeant : l'ordre arrivé 10 s après l'en a fait sortir à moitié,
 * et tout l'écran de Windows a fini en 640 × 480 (27/12/2026). On attend donc D'ABORD qu'il réponde, puis on regarde encore si c'est
 * utile. null : il a changé sa fenêtre tout seul, elle est réduite, il tient déjà l'écran, ou `wanted` a dit non. On n'y a pas touché.
 */
export function makeBorderlessFullscreen(hwnd: Hwnd, wanted: () => boolean = () => true): Promise<boolean | null> {
  const pending = fullscreenInProgress.get(hwnd)
  if (pending) return pending
  const run = applyBorderlessFullscreen(hwnd, wanted)
    .catch((error: unknown) => {
      console.warn('[fenêtres] Plein écran sans bordure impossible', error)
      return false
    })
    .finally(() => fullscreenInProgress.delete(hwnd))
  fullscreenInProgress.set(hwnd, run)
  return run
}

/** Fenêtres dont la mise en plein écran attend encore la réponse du jeu (voir makeBorderlessFullscreen). */
const fullscreenInProgress = new Map<Hwnd, Promise<boolean | null>>()

/** Le plein écran fait vraiment attendre la réponse du jeu (voir makeBorderlessFullscreen) ? */
export function isFullscreenInProgress(hwnd: Hwnd): boolean {
  return fullscreenInProgress.has(hwnd)
}

/** Appelle une fonction Windows dans un autre fil : Gamer Room continue de tourner pendant qu'elle attend. */
function callInBackground<T>(fn: typeof SetWindowPosNative, ...args: unknown[]): Promise<T> {
  return new Promise((resolve, reject) => {
    fn.async(...args, (error: unknown, result: T) => (error ? reject(error) : resolve(result)))
  })
}

/** Une question « es-tu là ? » au jeu dure ça, au plus ; et l'écart entre deux questions (ms). */
const LISTEN_ROUND_MS = 500
const LISTEN_EVERY_MS = 100
/**
 * Il est resté muet : il chargeait, et il a sans doute encore des choses à faire à sa fenêtre. On attend qu'il réponde sans faute pendant
 * ce temps… ou qu'il ait déjà répondu une première fois depuis celui-là, s'il se tait sans arrêt (ms).
 */
const AFTER_SILENCE_MS = 1_000
const AFTER_SILENCE_MAX = 3_000

/** Attend que le jeu réponde. Faux : `wanted` dit non, la fenêtre n'existe plus, ou elle a changé toute seule entre-temps. */
async function untilItListens(hwnd: Hwnd, wanted: () => boolean): Promise<boolean> {
  const shape = windowShape(hwnd)
  let silent = false
  let first = 0
  let steady = 0
  for (;;) {
    const answered = await answersWithin(hwnd, LISTEN_ROUND_MS)
    if (!windowExists(hwnd) || !wanted() || windowShape(hwnd) !== shape) return false
    const now = Date.now()
    if (answered) {
      first ||= now
      steady ||= now
      if (!silent || now - steady >= AFTER_SILENCE_MS || now - first >= AFTER_SILENCE_MAX) return true
    } else {
      silent = true
      steady = 0
    }
    await new Promise((resolve) => setTimeout(resolve, LISTEN_EVERY_MS))
  }
}

async function applyBorderlessFullscreen(hwnd: Hwnd, wanted: () => boolean): Promise<boolean | null> {
  if (!(await untilItListens(hwnd, wanted))) return windowExists(hwnd) ? null : false
  if (IsIconic(hwnd) || fillsItsScreen(hwnd)) return null
  // À regarder avant chaque étape : il peut mettre du temps à accepter la précédente, et se réduire ou prendre l'écran pendant ce temps-là
  const above = isTopmost(hwnd)
  const changedItsMind = (): boolean => !windowExists(hwnd) || Boolean(IsIconic(hwnd)) || (!above && isHeldByGame(hwnd))

  // 1. Restaurer si maximisée
  if (IsZoomed(hwnd)) await callInBackground(ShowWindowNative, hwnd, SW_RESTORE)
  if (changedItsMind()) return null

  // 2. Retirer bordure et barre de titre (lire le style ne demande rien au jeu : pas besoin d'attendre)
  const style = getStyle(hwnd)
  const newStyle = (style & ~(WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU)) >>> 0
  await callInBackground(SetWindowLongPtrW, hwnd, GWL_STYLE, newStyle)
  if (changedItsMind()) return null

  const exStyle = getExStyle(hwnd)
  const newExStyle =
    (exStyle & ~(WS_EX_DLGMODALFRAME | WS_EX_CLIENTEDGE | WS_EX_STATICEDGE | WS_EX_WINDOWEDGE)) >>> 0
  await callInBackground(SetWindowLongPtrW, hwnd, GWL_EXSTYLE, newExStyle)

  // 3. Taille complète du moniteur (barre des tâches comprise)
  if (!windowExists(hwnd)) return false // le jeu a fermé cette fenêtre pendant qu'on attendait
  if (changedItsMind()) return null
  const monitor = getMonitorRectForWindow(hwnd)
  if (!monitor) return false
  const ok = await callInBackground<boolean>(
    SetWindowPosNative,
    hwnd,
    null, // HWND_TOP
    monitor.left,
    monitor.top,
    monitor.right - monitor.left,
    monitor.bottom - monitor.top,
    SWP_FRAMECHANGED | SWP_SHOWWINDOW | SWP_NOOWNERZORDER
  )

  // 4. Premier plan
  bringToFront(hwnd)
  return Boolean(ok)
}

// ----------------------------------------------------------------------------
//  9 bis. Fenêtre d'un launcher posée au-dessus du hub (voir launcherEmbed.ts)
// ----------------------------------------------------------------------------
//
//  Pour l'installation d'un jeu (ou la connexion), Gamer Room montre la VRAIE fenêtre du launcher au milieu
//  de son panneau. La fenêtre reste une fenêtre normale du launcher : Gamer Room ne change ni son style ni
//  son « parent », il la DÉPLACE seulement, juste au-dessus du hub.
//
//  ⚠️ Ne jamais en faire une fenêtre enfant du hub (SetParent) : essayé, Steam ferme ses petites fenêtres
//  (« Installer ») en fermant leur fenêtre racine… qui était devenue Gamer Room (le hub se fermait), et les
//  fenêtres de Steam étaient détruites avec le hub.

/** Déplace la fenêtre (coin haut gauche en `left`, `top`, pixels réels) et la met juste au-dessus des autres, sans lui donner la main. */
export function moveWindowOnTop(hwnd: Hwnd, left: number, top: number): void {
  SetWindowPos(hwnd, null /* HWND_TOP */, left, top, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE)
}

/** Pareil, sans changer sa place dans la pile : « au-dessus des autres » la mettait devant sa propre liste ouverte (panelPopups.ts). */
export function moveWindowInPlace(hwnd: Hwnd, left: number, top: number): void {
  SetWindowPos(hwnd, null, left, top, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)
}

/**
 * Pareil, mais JUSTE DERRIÈRE une de nos fenêtres (le hub ou l'écran de chargement) : pour une fenêtre qui se prépare
 * sans être vue. « Au-dessus des autres » ne suffit pas : si un autre programme a la main, Windows la laisse derrière
 * lui. Cachée par une fenêtre agrandie (un navigateur…), elle s'endort (voir keepAwakeBehind) : sa photo était vide.
 */
export function moveWindowBehind(hwnd: Hwnd, left: number, top: number, ours: Hwnd): void {
  SetWindowPos(hwnd, ours, left, top, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE)
  // (Derrière une fenêtre « toujours au-dessus », elle le devient aussi : on le lui retire, elle reste juste derrière)
  setTopmost(hwnd, false)
}

/** Pareil, sans la bouger. */
export function tuckBehindOurs(hwnd: Hwnd, ours: Hwnd): void {
  placeBehind(hwnd, ours)
  setTopmost(hwnd, false) // (voir moveWindowBehind)
}

/** La fenêtre est-elle agrandie (maximisée) ? */
export function isMaximized(hwnd: Hwnd): boolean {
  return Boolean(IsZoomed(hwnd))
}

/** Remet une fenêtre agrandie (maximisée) en taille normale, sans lui donner la main. */
export function restoreWithoutFocus(hwnd: Hwnd): void {
  ShowWindow(hwnd, SW_SHOWNOACTIVATE)
}

/** La fenêtre est-elle réduite (dans la barre des tâches) ? */
export function isMinimized(hwnd: Hwnd): boolean {
  return Boolean(IsIconic(hwnd))
}

/**
 * Elle est à la place des fenêtres réduites (Windows les range très loin, hors de l'écran) SANS être réduite : son programme est au
 * milieu du geste, dans un sens ou dans l'autre (vu avec Baldur's Gate 3, voir gameScreen.ts).
 */
export function isAtMinimizedPlace(hwnd: Hwnd): boolean {
  const { left, top } = getWindowRect(hwnd)
  return left <= -30_000 && top <= -30_000 && !IsIconic(hwnd)
}

/** Réduit une fenêtre (comme le bouton « _ »), sans donner la main à une autre fenêtre. */
export function minimizeWithoutFocus(hwnd: Hwnd): void {
  ShowWindow(hwnd, SW_SHOWMINNOACTIVE)
}

const SetLayeredWindowAttributes = user32.func(
  'bool __stdcall SetLayeredWindowAttributes(void *hwnd, uint32 key, uint8 alpha, uint32 flags)'
)

/**
 * Rend la fenêtre d'un autre programme INVISIBLE à l'œil (transparente à 1/255), sans la cacher : elle reste
 * à l'écran et reçoit toujours les clics. (Complètement transparente, 0/255, Windows laisserait passer les
 * clics à travers.) Sert à cliquer dedans sans que le joueur voie rien (voir launcherEmbed.ts, Epic).
 * Renvoie :
 *  - `clickThrough(true)` : les clics passent À TRAVERS elle (ils vont à ce qu'il y a dessous, ex. Gamer Room).
 *    Invisible et devant tout, elle attrapait sinon les clics du joueur sans qu'il comprenne pourquoi ;
 *    `clickThrough(false)` : elle reçoit de nouveau les clics ;
 *  - `restore()` : la remet comme avant (à appeler sans faute).
 */
export function setWindowInvisible(hwnd: Hwnd): { clickThrough: (on: boolean) => void; restore: () => void } {
  const exStyle = getExStyle(hwnd)
  // Déjà transparente avant nous ? On retient sa transparence pour la lui rendre
  const key = [0]
  const alpha = [255]
  const flags = [0]
  const wasLayered = (exStyle & WS_EX_LAYERED) !== 0 && Boolean(GetLayeredWindowAttributes(hwnd, key, alpha, flags))
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle | WS_EX_LAYERED)
  SetLayeredWindowAttributes(hwnd, 0, 1, LWA_ALPHA)
  return {
    clickThrough: (on) => {
      if (!IsWindow(hwnd)) return
      const style = getExStyle(hwnd)
      SetWindowLongPtrW(hwnd, GWL_EXSTYLE, on ? style | WS_EX_TRANSPARENT : style & ~WS_EX_TRANSPARENT)
    },
    restore: () => {
      if (!IsWindow(hwnd)) return
      if (wasLayered) SetLayeredWindowAttributes(hwnd, key[0], alpha[0], flags[0])
      SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle)
    }
  }
}

/** Cette fenêtre est-elle toujours invisible, comme setWindowInvisible l'a mise ? */
export function isWindowInvisible(hwnd: Hwnd): boolean {
  const alpha = [255]
  return (getExStyle(hwnd) & WS_EX_LAYERED) !== 0 && Boolean(GetLayeredWindowAttributes(hwnd, [0], alpha, [0])) && alpha[0] <= 1
}

/**
 * La fenêtre ressemble-t-elle à un écran d'accueil (« splash ») de launcher ? « Toujours au-dessus », sans
 * barre de titre ni bordure redimensionnable. Ex. le Riot Client : petite fenêtre 1300×600 « toujours
 * au-dessus » pendant 2-3 s, puis sa vraie fenêtre (avec barre de titre) la remplace.
 * ⚠️ Gamer Room met lui-même « toujours au-dessus » la fenêtre de son panneau : à exclure par l'appelant.
 */
export function isSplashWindow(info: WindowInfo): boolean {
  return (info.exStyle & WS_EX_TOPMOST_STYLE) !== 0 && isFramelessWindow(info)
}

/** Ni barre de titre, ni bordure pour changer sa taille : un écran d'accueil, une notification, une bulle… */
export function isFramelessWindow(info: WindowInfo): boolean {
  return (info.style & WS_CAPTION) !== WS_CAPTION && (info.style & WS_THICKFRAME) === 0
}

/** Change la taille d'une fenêtre (pixels réels) sans la déplacer, sans la passer devant ni lui donner la main. */
export function resizeWindow(hwnd: Hwnd, width: number, height: number): void {
  SetWindowPos(hwnd, null, 0, 0, width, height, SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER)
}

/** Redonne à une fenêtre cette place et cette taille exactes (pixels réels), sans la passer devant ni lui donner la main. */
export function setWindowRect(hwnd: Hwnd, rect: Rect): void {
  SetWindowPos(
    hwnd,
    null,
    rect.left,
    rect.top,
    rect.right - rect.left,
    rect.bottom - rect.top,
    SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER
  )
}

/** Position actuelle d'une fenêtre (coordonnées écran, pixels réels). */
export function getWindowScreenRect(hwnd: Hwnd): Rect {
  return getWindowRect(hwnd)
}

/** Range une fenêtre tout en bas de la pile (derrière Gamer Room), sans la fermer. */
export function sendToBack(hwnd: Hwnd): void {
  SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
}

// ----------------------------------------------------------------------------
//  9 ter. Barre des tâches de Windows (voir taskbar.ts)
// ----------------------------------------------------------------------------
//
//  La barre des tâches est une fenêtre comme les autres, appartenant à l'Explorateur Windows :
//  « Shell_TrayWnd » sur l'écran principal, « Shell_SecondaryTrayWnd » sur chaque autre écran.
//  On peut la cacher / la remontrer avec ShowWindow. ⚠️ Elle reste cachée tant qu'on ne la remontre pas
//  (même si Gamer Room plante) : taskbar.ts la remontre au démarrage et à la fermeture de l'appli.

const SW_HIDE = 0
const SW_SHOWNA = 8 // afficher sans lui donner la main

/** Les fenêtres de la barre des tâches (une par écran). */
function taskbarWindows(): Hwnd[] {
  return listAllWindowHandles().filter((h) => isTaskbarWindow(h))
}

/** Cache (false) ou remontre (true) la barre des tâches sur tous les écrans. Ne touche à rien si elle y est déjà. */
export function setTaskbarVisible(visible: boolean): void {
  for (const h of taskbarWindows()) {
    if (Boolean(IsWindowVisible(h)) !== visible) ShowWindow(h, visible ? SW_SHOWNA : SW_HIDE)
  }
}

/** La fenêtre est-elle (un morceau de) la barre des tâches ? */
export function isTaskbarWindow(hwnd: Hwnd): boolean {
  const cls = getWindowClass(hwnd)
  return cls === 'Shell_TrayWnd' || cls === 'Shell_SecondaryTrayWnd'
}

// Alerte de Windows (SetWinEventHook) : Windows nous PRÉVIENT au moment même où une fenêtre passe au
// premier plan ou apparaît, au lieu qu'on aille regarder toutes les x ms. Sans ça, la barre des tâches
// remontrée par Windows (quand un launcher prend la main) restait visible jusqu'à la vérification suivante.
// Le message arrive dans le fil principal d'Electron (« hors contexte » : rien n'est injecté dans les autres
// programmes), qui le traite entre deux autres tâches.
const WinEventProc = koffi.proto(
  'void __stdcall WinEventProc(void *hook, uint32 event, void *hwnd, int32 idObject, int32 idChild, uint32 thread, uint32 time)'
)
const SetWinEventHook = user32.func(
  'void * __stdcall SetWinEventHook(uint32 eventMin, uint32 eventMax, void *hmod, WinEventProc *cb, uint32 pid, uint32 thread, uint32 flags)'
)
const EVENT_SYSTEM_FOREGROUND = 0x0003 // une fenêtre passe au premier plan
const EVENT_OBJECT_SHOW = 0x8002 // une fenêtre (ou un élément) apparaît
const OBJID_WINDOW = 0 // l'événement concerne la fenêtre elle-même (pas un bouton à l'intérieur)
const WINEVENT_OUTOFCONTEXT = 0x0000
const WINEVENT_SKIPOWNPROCESS = 0x0002 // pas les fenêtres de Gamer Room

/** Gardés ici pour toujours : si JavaScript les jetait, Windows appellerait une fonction qui n'existe plus. */
const keptCallbacks: unknown[] = []

/**
 * Prévient `listener` dès qu'une fenêtre passe au premier plan (`foreground`) ou dès que la barre des tâches
 * réapparaît (`taskbar-shown`). À appeler une seule fois.
 */
export function watchForegroundAndTaskbar(listener: (event: 'foreground' | 'taskbar-shown') => void): void {
  // ⚠️ Windows peut nous prévenir AU MILIEU d'un de nos propres appels (ex. SetForegroundWindow du hub : le
  // changement de premier plan arrive pendant l'appel). Faire d'autres appels Windows à ce moment-là, en
  // cascade, faisait s'arrêter Gamer Room net. On note seulement l'événement, et le travail se fait juste
  // après (setImmediate), une fois l'appel en cours terminé. Plusieurs événements d'affilée = un seul travail.
  let pending: 'foreground' | 'taskbar-shown' | null = null
  const later = (event: 'foreground' | 'taskbar-shown'): void => {
    if (pending) return
    pending = event
    setImmediate(() => {
      const e = pending
      pending = null
      if (e) listener(e)
    })
  }
  const onForeground = koffi.register((_hook: unknown, _event: number, hwnd: Hwnd | null) => {
    if (hwnd !== null) later('foreground')
  }, koffi.pointer(WinEventProc))
  // Des fenêtres apparaissent sans arrêt sur le PC : on filtre vite (fenêtre elle-même + classe de la barre)
  const onShow = koffi.register((_hook: unknown, _event: number, hwnd: Hwnd | null, idObject: number) => {
    if (hwnd !== null && idObject === OBJID_WINDOW && isTaskbarWindow(hwnd)) later('taskbar-shown')
  }, koffi.pointer(WinEventProc))
  keptCallbacks.push(onForeground, onShow)
  // (Premier plan : aussi les fenêtres de Gamer Room, pour savoir tout de suite qu'on y est revenu)
  SetWinEventHook(EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND, null, onForeground, 0, 0, WINEVENT_OUTOFCONTEXT)
  SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_SHOW, null, onShow, 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS)
}

const EVENT_OBJECT_DESTROY = 0x8001 // une fenêtre est détruite (fermée)
const EVENT_OBJECT_HIDE = 0x8003 // une fenêtre est cachée

/**
 * Prévient `listener` dès qu'une fenêtre (d'un autre programme) se ferme ou se cache. Sert au panneau
 * (launcherEmbed.ts) : la croix de Steam → le panneau se ferme aussitôt, au lieu de laisser un cadre vide.
 * Comme pour watchForegroundAndTaskbar : le travail se fait juste après (setImmediate), jamais en cascade.
 * À appeler une seule fois.
 */
export function watchWindowsGone(listener: (hwnd: Hwnd) => void): void {
  const gone = new Set<bigint>()
  const onGone = koffi.register((_hook: unknown, _event: number, hwnd: Hwnd | null, idObject: number) => {
    if (hwnd === null || idObject !== OBJID_WINDOW) return
    if (gone.size === 0) {
      setImmediate(() => {
        const list = [...gone]
        gone.clear()
        for (const h of list) listener(h)
      })
    }
    gone.add(BigInt(hwnd))
  }, koffi.pointer(WinEventProc))
  keptCallbacks.push(onGone)
  const flags = WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS
  SetWinEventHook(EVENT_OBJECT_DESTROY, EVENT_OBJECT_DESTROY, null, onGone, 0, 0, flags)
  SetWinEventHook(EVENT_OBJECT_HIDE, EVENT_OBJECT_HIDE, null, onGone, 0, 0, flags)
}


/**
 * Prévient `listener` dès qu'une fenêtre (d'un autre programme) apparaît. Sert à splashGuard.ts : l'écran
 * d'accueil « toujours au-dessus » d'un launcher (Riot) passait devant le rideau le temps d'une
 * vérification ; là, il est remis derrière tout de suite. Même règle : travail juste après (setImmediate).
 * À appeler une seule fois.
 */
export function watchWindowsShown(listener: (hwnd: Hwnd) => void): void {
  const shown = new Set<bigint>()
  const onShown = koffi.register((_hook: unknown, _event: number, hwnd: Hwnd | null, idObject: number) => {
    if (hwnd === null || idObject !== OBJID_WINDOW) return
    if (shown.size === 0) {
      setImmediate(() => {
        const list = [...shown]
        shown.clear()
        for (const h of list) listener(h)
      })
    }
    shown.add(BigInt(hwnd))
  }, koffi.pointer(WinEventProc))
  keptCallbacks.push(onShown)
  SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_SHOW, null, onShown, 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS)
}

// ----------------------------------------------------------------------------
//  10. Manettes : bouton Guide (Xbox) et bouton PS (PlayStation)
// ----------------------------------------------------------------------------
//
//  Pourquoi ici et pas dans l'interface ? La Gamepad API de l'interface ne marche que quand
//  le hub est affiché. Or on veut entendre ce bouton même quand le hub est caché (en jeu)
//  ou fermé (Gamer Room près de l'horloge). On lit donc les manettes directement auprès de Windows.
//
//  - Manettes Xbox (et toutes celles vues comme Xbox : Steam Input, DS4Windows…) : XInput.
//    La fonction officielle XInputGetState ne donne PAS le bouton Guide ; on utilise sa version
//    « cachée » XInputGetStateEx (numéro 100 dans xinput1_4.dll), comme le fait Chromium.
//  - Manettes PlayStation branchées directement (DualShock 4, DualSense) : on lit leurs « rapports »
//    HID (les paquets d'octets envoyés par la manette) et on regarde le bit du bouton PS.

const xinput = koffi.load('xinput1_4.dll')
const cfgmgr32 = koffi.load('cfgmgr32.dll')
const hid = koffi.load('hid.dll')

const XINPUT_GAMEPAD = koffi.struct('XINPUT_GAMEPAD', {
  wButtons: 'uint16',
  bLeftTrigger: 'uint8',
  bRightTrigger: 'uint8',
  sThumbLX: 'int16',
  sThumbLY: 'int16',
  sThumbRX: 'int16',
  sThumbRY: 'int16'
})
const XINPUT_STATE_EX = koffi.struct('XINPUT_STATE_EX', {
  dwPacketNumber: 'uint32',
  Gamepad: XINPUT_GAMEPAD,
  dwPaddingReserved: 'uint32' // octets en plus de la version "Ex"
})
const GUID = koffi.struct('GUID', {
  Data1: 'uint32',
  Data2: 'uint16',
  Data3: 'uint16',
  Data4: koffi.array('uint8', 8)
})
const HIDD_ATTRIBUTES = koffi.struct('HIDD_ATTRIBUTES', {
  Size: 'uint32',
  VendorID: 'uint16',
  ProductID: 'uint16',
  VersionNumber: 'uint16'
})
void GUID // le type est utilisé par son nom dans les signatures ci-dessous

const XInputGetStateEx = xinput.func('__stdcall', 100, 'uint32', ['uint32', koffi.out(koffi.pointer(XINPUT_STATE_EX))])
const CM_Get_Device_Interface_List_SizeW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_Device_Interface_List_SizeW(_Out_ uint32 *len, GUID *guid, void *device, uint32 flags)'
)
const CM_Get_Device_Interface_ListW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_Device_Interface_ListW(GUID *guid, void *device, _Out_ uint8_t *buf, uint32 len, uint32 flags)'
)
const CreateFileW = kernel32.func(
  'void * __stdcall CreateFileW(str16 name, uint32 access, uint32 share, void *security, uint32 creation, uint32 flags, void *template)'
)
const ReadFile = kernel32.func(
  'bool __stdcall ReadFile(void *file, _Out_ uint8_t *buf, uint32 size, _Out_ uint32 *read, void *overlapped)'
)
const HidD_GetAttributes = hid.func('bool __stdcall HidD_GetAttributes(void *device, _Inout_ HIDD_ATTRIBUTES *attributes)')
// Demande un « rapport de fonction » (feature report) à la manette : voir enableSonyFullReports.
const HidD_GetFeature = hid.func('bool __stdcall HidD_GetFeature(void *device, _Inout_ uint8_t *buffer, uint32 length)')

const XINPUT_GAMEPAD_GUIDE = 0x0400 // bit du bouton Guide (non documenté)
const ERROR_SUCCESS = 0
const GENERIC_READ = 0x80000000
const GENERIC_WRITE = 0x40000000
const FILE_SHARE_READ_WRITE = 0x1 | 0x2 // on partage la manette avec les jeux, Steam…
const OPEN_EXISTING = 3
/** Identifiant Windows de la famille "périphériques HID" (claviers, souris, manettes…). */
const GUID_DEVINTERFACE_HID = {
  Data1: 0x4d1e55b2,
  Data2: 0xf16f,
  Data3: 0x11cf,
  Data4: [0x88, 0xcb, 0x00, 0x11, 0x11, 0x00, 0x00, 0x30]
}
const SONY_VENDOR_ID = 0x054c
/** Numéros de modèle Sony : DualShock 4 (2 versions + adaptateur sans fil) et DualSense (+ Edge). */
const DUALSHOCK4_IDS = [0x05c4, 0x09cc, 0x0ba0]
const DUALSENSE_IDS = [0x0ce6, 0x0df2]

/** XInput dit "pas de manette" sur un emplacement : on ne le réinterroge que toutes les 2 s (c'est lent). */
const XINPUT_RETRY_DELAY = 2000
const xinputEmptyUntil = [0, 0, 0, 0]

/**
 * L'état complet d'une manette, pareil pour Xbox et PlayStation. Les sticks vont de -1 à 1
 * (x : vers la droite, y : vers le HAUT). Noms des boutons façon Xbox : sur PlayStation, a = Croix,
 * b = Rond, x = Carré, y = Triangle, lb / rb = L1 / R1, start = Options, guide = bouton PS.
 */
export interface PadState {
  a: boolean
  b: boolean
  x: boolean
  y: boolean
  lb: boolean
  rb: boolean
  /** Gâchettes (LT / L2, RT / R2), enfoncées franchement */
  lt: boolean
  rt: boolean
  start: boolean
  guide: boolean
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  lx: number
  ly: number
  rx: number
  ry: number
}

/** Une manette au repos (rien d'enfoncé). */
export function emptyPadState(): PadState {
  return {
    a: false, b: false, x: false, y: false, lb: false, rb: false, lt: false, rt: false, start: false, guide: false,
    up: false, down: false, left: false, right: false, lx: 0, ly: 0, rx: 0, ry: 0
  }
}

/** Boutons (oui / non) de PadState. */
export type PadButton = Exclude<keyof PadState, 'lx' | 'ly' | 'rx' | 'ry'>

/** Bits des boutons dans XINPUT_GAMEPAD.wButtons. */
const XINPUT_BITS: [PadButton, number][] = [
  ['up', 0x0001], ['down', 0x0002], ['left', 0x0004], ['right', 0x0008], ['start', 0x0010],
  ['lb', 0x0100], ['rb', 0x0200], ['guide', XINPUT_GAMEPAD_GUIDE],
  ['a', 0x1000], ['b', 0x2000], ['x', 0x4000], ['y', 0x8000]
]

/** Une gâchette (0 à 255) compte comme enfoncée au-delà de cette valeur */
const TRIGGER_PRESSED = 90

/** Les manettes Xbox branchées (XInput, 4 emplacements) et leur état. */
export function readXboxPads(): PadState[] {
  const now = Date.now()
  const pads: PadState[] = []
  for (let slot = 0; slot < 4; slot++) {
    if (now < xinputEmptyUntil[slot]) continue
    const state: {
      Gamepad?: {
        wButtons: number
        bLeftTrigger: number
        bRightTrigger: number
        sThumbLX: number
        sThumbLY: number
        sThumbRX: number
        sThumbRY: number
      }
    } = {}
    if (XInputGetStateEx(slot, state) !== ERROR_SUCCESS || !state.Gamepad) {
      xinputEmptyUntil[slot] = now + XINPUT_RETRY_DELAY
      continue
    }
    const g = state.Gamepad
    const pad = emptyPadState()
    for (const [name, bit] of XINPUT_BITS) pad[name] = (g.wButtons & bit) !== 0
    // (une gâchette va de 0 à 255 : enfoncée au-delà du tiers)
    pad.lt = g.bLeftTrigger > TRIGGER_PRESSED
    pad.rt = g.bRightTrigger > TRIGGER_PRESSED
    pad.lx = g.sThumbLX / 32767
    pad.ly = g.sThumbLY / 32767
    pad.rx = g.sThumbRX / 32767
    pad.ry = g.sThumbRY / 32767
    pads.push(pad)
  }
  return pads
}

/** Le bouton Guide d'une manette Xbox (XInput, 4 emplacements) est-il enfoncé ? */
export function isXboxGuidePressed(): boolean {
  return readXboxPads().some((pad) => pad.guide)
}

/** Une manette PlayStation ouverte en lecture. */
export interface SonyPad {
  handle: unknown
  path: string
  kind: 'ds4' | 'dualsense'
  bluetooth: boolean
  /** Mémoire où Windows écrit chaque rapport (une seule lecture à la fois par manette). */
  buffer: Buffer
}

/** Chemins Windows de tous les périphériques HID branchés. */
function listHidPaths(): string[] {
  const length = [0]
  if (CM_Get_Device_Interface_List_SizeW(length, GUID_DEVINTERFACE_HID, null, 0) !== 0 || !length[0]) return []
  const buffer = Buffer.alloc(length[0] * 2)
  if (CM_Get_Device_Interface_ListW(GUID_DEVINTERFACE_HID, null, buffer, length[0], 0) !== 0) return []
  return buffer.toString('utf16le').split('\0').filter(Boolean)
}

/** Modèle d'une manette Sony d'après son numéro, ou null si ce n'est pas une manette connue. */
function sonyKind(vendor: number, product: number): SonyPad['kind'] | null {
  if (vendor !== SONY_VENDOR_ID) return null
  if (DUALSENSE_IDS.includes(product)) return 'dualsense'
  if (DUALSHOCK4_IDS.includes(product)) return 'ds4'
  return null
}

/** Manettes Sony qu'on n'a pas pu ouvrir (pour ne l'écrire qu'une fois dans le journal). */
const refusedSonyPaths = new Set<string>()

/**
 * Ouvre les manettes PlayStation branchées (sauf celles déjà ouvertes, dont on donne les chemins).
 * Les fermer avec closeSonyPad.
 */
export function openSonyPads(alreadyOpen: Set<string>): SonyPad[] {
  const pads: SonyPad[] = []
  for (const path of listHidPaths()) {
    // Tri rapide sur le texte du chemin avant d'ouvrir quoi que ce soit (054c = Sony)
    if (!/054c/i.test(path) || alreadyOpen.has(path)) continue
    const handle = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ_WRITE, null, OPEN_EXISTING, 0, null)
    // INVALID_HANDLE_VALUE vaut -1, soit 0xFFFFFFFFFFFFFFFF en pointeur 64 bits.
    if (!handle || handle === 0xffffffffffffffffn) {
      // Souvent : un autre programme (ex. Steam Input) a ouvert la manette pour lui seul
      if (!refusedSonyPaths.has(path)) console.log(`[manette] Manette Sony vue mais impossible à ouvrir (${path})`)
      refusedSonyPaths.add(path)
      continue
    }
    const attributes: Record<string, unknown> = { Size: koffi.sizeof(HIDD_ATTRIBUTES) }
    const kind = HidD_GetAttributes(handle, attributes)
      ? sonyKind(attributes.VendorID as number, attributes.ProductID as number)
      : null
    if (!kind) {
      CloseHandle(handle)
      continue
    }
    // Bluetooth : le chemin contient l'identifiant du service HID Bluetooth (00001124-…)
    pads.push({ handle, path, kind, bluetooth: /00001124-/i.test(path), buffer: Buffer.alloc(512) })
  }
  return pads
}

export function closeSonyPad(pad: SonyPad): void {
  CloseHandle(pad.handle)
}

/**
 * Lit UN rapport de la manette, sans bloquer l'appli (la lecture se fait dans un autre fil).
 * `callback(report)` : l'état de la manette (null si elle a été débranchée). Un rapport qu'on ne sait pas
 * lire (autre type de paquet) donne `'unknown'`, pas un débranchement.
 */
export function readSonyReport(pad: SonyPad, callback: (report: SonyReport | 'unknown' | null) => void): void {
  const read = [0]
  ReadFile.async(pad.handle, pad.buffer, pad.buffer.length, read, null, (error: unknown, ok: boolean) => {
    if (error || !ok || read[0] === 0) return callback(null)
    callback(sonyReportFrom(pad, pad.buffer) ?? 'unknown')
  })
}

/**
 * Ce qu'un rapport PlayStation dit en plus de PadState : les boutons que les autres manettes n'ont pas
 * toutes, les gâchettes progressives et le gyroscope. Sert à l'interface (padRelay.ts) et au gyroscope
 * (padMotion.ts).
 */
export interface SonyExtra {
  back: boolean // Create (DualSense) / Share (DualShock 4)
  ls: boolean // clic du stick gauche (L3)
  rs: boolean // clic du stick droit (R3)
  touchpad: boolean // clic du pavé tactile
  /** Gâchettes L2 / R2, de 0 (relâchée) à 1 (au fond) */
  l2: number
  r2: number
  /**
   * Gyroscope : vitesse de rotation en degrés par seconde, autour des trois axes de la manette (x : vers la
   * droite, y : vers le haut, z : vers le joueur ; sens inverse des aiguilles d'une montre = positif).
   * null : le rapport n'en contient pas (Bluetooth en mode « simple », voir enableSonyFullReports).
   */
  gyro: { x: number; y: number; z: number } | null
  /** Horloge de la manette, en secondes (sert à mesurer le temps entre deux mesures du gyroscope). */
  sensorTime: number | null
}

export interface SonyReport {
  state: PadState
  extra: SonyExtra
}

/** Le gyroscope donne environ 16 unités par degré par seconde (même valeur que SDL sans étalonnage). */
const GYRO_UNITS_PER_DEGREE = 16

/**
 * Lecture d'un rapport PlayStation : boutons (padStateFromReport), puis gâchettes et gyroscope.
 * Positions des octets, comptées depuis le début des données (`base`, juste après le numéro du rapport) :
 *  - DualSense « longue » (USB, Bluetooth complet) : gâchettes base+4 et +5 ; gyroscope base+15 (3 × 2 octets) ;
 *    horloge base+27 (4 octets, en tiers de microseconde) ;
 *  - DualShock 4 (USB, Bluetooth complet) : gâchettes base+7 et +8 ; horloge base+9 (2 octets, en 16/3 µs) ;
 *    gyroscope base+12 ;
 *  - Bluetooth « simple » (les deux manettes) : gâchettes base+7 et +8, pas de gyroscope.
 */
function sonyReportFrom(pad: SonyPad, report: Buffer): SonyReport | null {
  const parsed = padStateFromReport(pad, report)
  if (!parsed) return null
  const { state, layout } = parsed
  const shoulders = report[layout.buttons + 1]
  const long = pad.kind === 'dualsense' && layout.buttons - layout.base === 7
  const triggers = long ? layout.base + 4 : layout.base + 7
  const extra: SonyExtra = {
    back: (shoulders & 0x10) !== 0,
    ls: (shoulders & 0x40) !== 0,
    rs: (shoulders & 0x80) !== 0,
    touchpad: (report[layout.buttons + 2] & 0x02) !== 0,
    l2: report[triggers] / 255,
    r2: report[triggers + 1] / 255,
    gyro: null,
    sensorTime: null
  }
  // Gyroscope : DualSense « longue », ou DualShock 4 en USB (0x01, base 1) / Bluetooth complet (0x11)
  const ds4Full = pad.kind === 'ds4' && (report[0] === 0x11 || !pad.bluetooth)
  if (long || ds4Full) {
    const at = layout.base + (long ? 15 : 12)
    extra.gyro = {
      x: report.readInt16LE(at) / GYRO_UNITS_PER_DEGREE,
      y: report.readInt16LE(at + 2) / GYRO_UNITS_PER_DEGREE,
      z: report.readInt16LE(at + 4) / GYRO_UNITS_PER_DEGREE
    }
    extra.sensorTime = long
      ? report.readUInt32LE(layout.base + 27) / 3e6
      : (report.readUInt16LE(layout.base + 9) * 16) / 3e6
  }
  return { state, extra }
}

/** Taille (en octets, numéro compris) des rapports d'étalonnage demandés par enableSonyFullReports. */
const CALIBRATION_REPORT = { dualsense: { id: 0x05, length: 41 }, ds4: { id: 0x02, length: 37 } }

/**
 * En Bluetooth, une manette PlayStation tout juste connectée envoie des rapports « simples » : boutons et
 * sticks, mais PAS le gyroscope. Elle passe en rapports « complets » dès qu'un programme lui demande ses
 * données d'étalonnage (c'est ce que font Steam, SDL, les jeux…). On fait pareil. Rien n'est écrit dans la
 * manette : c'est une simple lecture. Elle reste en mode complet jusqu'à sa déconnexion.
 * ⚠️ En mode complet, le moteur de l'interface (Chromium) ne la comprend plus : c'est pour ça que l'interface
 * reçoit les manettes PlayStation par le processus principal (padRelay.ts).
 * `done(ok)` : la demande a abouti ou non. La lecture se fait dans un autre fil (la manette peut tarder).
 */
export function enableSonyFullReports(pad: SonyPad, done: (ok: boolean) => void): void {
  const handle = CreateFileW(pad.path, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ_WRITE, null, OPEN_EXISTING, 0, null)
  if (!handle || handle === 0xffffffffffffffffn) return done(false)
  const { id, length } = CALIBRATION_REPORT[pad.kind]
  const buffer = Buffer.alloc(length)
  buffer[0] = id
  HidD_GetFeature.async(handle, buffer, length, (error: unknown, ok: boolean) => {
    CloseHandle(handle)
    done(!error && ok)
  })
}

/**
 * Lecture d'un rapport PlayStation. Deux dispositions, qui commencent à l'octet `base` :
 *  - « courte » (DualShock 4, et DualSense en Bluetooth simple) : sticks (4 octets), puis croix + Carré/Croix/
 *    Rond/Triangle, puis L1/R1/…/Options, puis le bouton PS ;
 *  - « longue » (DualSense USB et Bluetooth complet) : sticks, gâchettes (2 octets), un compteur, puis les
 *    mêmes trois octets de boutons.
 * D'où le bouton PS : DualSense USB (0x01) octet 10, Bluetooth complet (0x31) octet 11, Bluetooth simple
 * (0x01) octet 7 ; DualShock 4 USB ou Bluetooth simple (0x01) octet 7, Bluetooth complet (0x11) octet 9.
 * null : type de rapport inconnu. Donne aussi la disposition trouvée (pour sonyReportFrom).
 */
function padStateFromReport(
  pad: SonyPad,
  report: Buffer
): { state: PadState; layout: { base: number; buttons: number } } | null {
  const id = report[0]
  let layout: { base: number; buttons: number } | null = null
  if (pad.kind === 'dualsense') {
    if (id === 0x31) layout = { base: 2, buttons: 9 }
    else if (id === 0x01) layout = pad.bluetooth ? { base: 1, buttons: 5 } : { base: 1, buttons: 8 }
  } else {
    if (id === 0x11) layout = { base: 3, buttons: 7 }
    else if (id === 0x01) layout = { base: 1, buttons: 5 }
  }
  if (!layout) return null
  const state = emptyPadState()
  const stick = (byte: number): number => (byte - 128) / 127
  state.lx = stick(report[layout.base])
  state.ly = -stick(report[layout.base + 1]) // (vers le bas = positif dans le rapport)
  state.rx = stick(report[layout.base + 2])
  state.ry = -stick(report[layout.base + 3])
  const face = report[layout.buttons]
  // Croix directionnelle : un « chapeau » de 0 (haut) à 7 (haut-gauche), dans le sens des aiguilles ; 8 = rien
  const hat = face & 0x0f
  state.up = hat === 7 || hat === 0 || hat === 1
  state.right = hat >= 1 && hat <= 3
  state.down = hat >= 3 && hat <= 5
  state.left = hat >= 5 && hat <= 7
  state.x = (face & 0x10) !== 0 // Carré
  state.a = (face & 0x20) !== 0 // Croix
  state.b = (face & 0x40) !== 0 // Rond
  state.y = (face & 0x80) !== 0 // Triangle
  const shoulders = report[layout.buttons + 1]
  state.lb = (shoulders & 0x01) !== 0
  state.rb = (shoulders & 0x02) !== 0
  state.lt = (shoulders & 0x04) !== 0 // L2
  state.rt = (shoulders & 0x08) !== 0 // R2
  state.start = (shoulders & 0x20) !== 0 // Options
  state.guide = (report[layout.buttons + 2] & 0x01) !== 0
  return { state, layout }
}

// --- Le modèle exact des manettes branchées (menu « Manettes », main/controllers.ts) ---
//
// Windows range les appareils en arbre : la manette elle-même (ex. « USB\VID_3537&PID_105E\… », une GameSir
// G7 Pro), et en dessous ce que son pilote crée (la manette « Xbox » vue par XInput, puis le périphérique HID).
// On part de chaque manette vue par XInput ou de chaque manette Sony / Nintendo, on remonte jusqu'à
// l'appareil lui-même, et on lit le nom que l'appareil donne de lui-même (« GameSir-G7 Pro »,
// « DualSense Wireless Controller »…) et ses numéros de marque (VID) et de modèle (PID).

const DEVPROPKEY = koffi.struct('DEVPROPKEY', { fmtid: GUID, pid: 'uint32' })
const CM_Get_Device_ID_List_SizeW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_Device_ID_List_SizeW(_Out_ uint32 *len, str16 filter, uint32 flags)'
)
const CM_Get_Device_ID_ListW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_Device_ID_ListW(str16 filter, _Out_ uint8_t *buf, uint32 len, uint32 flags)'
)
const CM_Locate_DevNodeW = cfgmgr32.func('uint32 __stdcall CM_Locate_DevNodeW(_Out_ uint32 *node, str16 id, uint32 flags)')
const CM_Get_Parent = cfgmgr32.func('uint32 __stdcall CM_Get_Parent(_Out_ uint32 *parent, uint32 node, uint32 flags)')
const CM_Get_Device_IDW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_Device_IDW(uint32 node, _Out_ uint8_t *buf, uint32 len, uint32 flags)'
)
const CM_Get_DevNode_PropertyW = cfgmgr32.func(
  'uint32 __stdcall CM_Get_DevNode_PropertyW(uint32 node, DEVPROPKEY *key, _Out_ uint32 *type, _Out_ uint8_t *buf, _Inout_ uint32 *size, uint32 flags)'
)
const CM_GETIDLIST_FILTER_PRESENT = 0x100 // seulement les appareils branchés en ce moment
const CR_SUCCESS = 0

/** Écrit un GUID « {xxxxxxxx-xxxx-…} » sous la forme attendue par koffi. */
function guidFrom(text: string): Record<string, unknown> {
  const hex = text.replace(/[{}-]/g, '')
  const bytes = (from: number, count: number): number[] =>
    Array.from({ length: count }, (_, i) => parseInt(hex.slice(from + i * 2, from + i * 2 + 2), 16))
  return {
    Data1: parseInt(hex.slice(0, 8), 16),
    Data2: parseInt(hex.slice(8, 12), 16),
    Data3: parseInt(hex.slice(12, 16), 16),
    Data4: bytes(16, 8)
  }
}

/** Le nom que l'appareil donne lui-même (souvent le vrai modèle), son nom d'affichage, sa description. */
const BUS_REPORTED_NAME = { fmtid: guidFrom('{540b947e-8b40-45bc-a8a2-6a0b894cbda2}'), pid: 4 }
const FRIENDLY_NAME = { fmtid: guidFrom('{a45c254e-df1c-4efd-8020-67d146a850e0}'), pid: 14 }
const DEVICE_DESC = { fmtid: guidFrom('{a45c254e-df1c-4efd-8020-67d146a850e0}'), pid: 2 }

/** Un texte rangé par Windows pour un appareil ('' s'il n'y en a pas). */
function deviceText(node: number, key: Record<string, unknown>): string {
  const type = [0]
  const size = [512]
  const buffer = Buffer.alloc(512)
  if (CM_Get_DevNode_PropertyW(node, key, type, buffer, size, 0) !== CR_SUCCESS) return ''
  return buffer.toString('utf16le', 0, size[0]).replace(/\0.*$/s, '').trim()
}

function deviceId(node: number): string {
  const buffer = Buffer.alloc(1024)
  return CM_Get_Device_IDW(node, buffer, 512, 0) === CR_SUCCESS ? buffer.toString('utf16le').replace(/\0.*$/s, '') : ''
}

/** Une manette branchée, telle que Windows la connaît. */
export interface GameControllerDevice {
  /** Nom du modèle (« GameSir-G7 Pro », « DualSense Wireless Controller »…), '' si Windows ne le sait pas */
  name: string
  vendorId: number
  productId: number
  /** Vue par XInput (comme une manette Xbox) ? */
  xinput: boolean
  bluetooth: boolean
}

/** Noms que Windows donne par défaut (ils ne disent pas quel est le modèle). */
const GENERIC_DEVICE_NAME = /^(périphérique|peripherique|bluetooth device|usb input device|hid[- ]|contrôleur de jeu hid)/i

/** Numéro de marque / de modèle écrit dans un identifiant Windows (« VID_3537 », « VID&0002054C », « VID&02045e »). */
function idNumber(id: string, prefix: 'VID' | 'PID'): number {
  const match = new RegExp(`${prefix}[_&]([0-9a-f]{4,8})`, 'i').exec(id)
  return match ? parseInt(match[1].slice(-4), 16) : 0
}

/** L'appareil lui-même (USB, Bluetooth), au-dessus de ce que son pilote a créé. */
function isPhysicalDevice(id: string): boolean {
  return (/^USB\\VID_/i.test(id) && !/&(IG|MI)_/i.test(id)) || /^BTH(LE|ENUM)\\DEV_/i.test(id)
}

/**
 * L'appareil Bluetooth (BTHENUM\DEV_<adresse>) d'un service Bluetooth, retrouvé grâce à l'adresse écrite à la
 * fin de l'identifiant du service. Son identifiant renvoyé contient aussi celui du service : c'est lui qui
 * porte les numéros de marque et de modèle (VID / PID).
 */
function bluetoothDevice(serviceId: string, ids: string[]): { node: number; id: string } | null {
  const address = /([0-9a-f]{12})(?:_c0+)?$/i.exec(serviceId)?.[1]
  if (!address) return null
  const id = ids.find((other) => other.toUpperCase().startsWith(`BTHENUM\\DEV_${address.toUpperCase()}\\`))
    ?? ids.find((other) => other.toUpperCase().startsWith(`BTHLE\\DEV_${address.toUpperCase()}\\`))
  const node = [0]
  if (!id || CM_Locate_DevNodeW(node, id, 0) !== CR_SUCCESS) return null
  return { node: node[0], id: `${id} ${serviceId}` }
}

/** Les manettes branchées : celles vues par XInput, et les manettes Sony (054C) et Nintendo (057E). */
export function listGameControllers(): GameControllerDevice[] {
  const length = [0]
  if (CM_Get_Device_ID_List_SizeW(length, null, CM_GETIDLIST_FILTER_PRESENT) !== CR_SUCCESS || !length[0]) return []
  const buffer = Buffer.alloc(length[0] * 2)
  if (CM_Get_Device_ID_ListW(null, buffer, length[0], CM_GETIDLIST_FILTER_PRESENT) !== CR_SUCCESS) return []
  const ids = buffer.toString('utf16le').split('\0').filter(Boolean)

  const found = new Map<string, GameControllerDevice>() // par appareil (une manette a souvent plusieurs entrées HID)
  for (const id of ids) {
    if (!/^HID\\/i.test(id)) continue
    const xinput = /&IG_/i.test(id)
    const vendor = idNumber(id, 'VID')
    if (!xinput && vendor !== 0x054c && vendor !== 0x057e) continue
    const node = [0]
    if (CM_Locate_DevNodeW(node, id, 0) !== CR_SUCCESS) continue
    // On remonte (au plus 5 étages) jusqu'à l'appareil lui-même
    let current = node[0]
    let physical: { node: number; id: string } | null = null
    for (let level = 0; level < 5 && !physical; level++) {
      const parent = [0]
      if (CM_Get_Parent(parent, current, 0) !== CR_SUCCESS) break
      current = parent[0]
      const parentId = deviceId(current)
      if (isPhysicalDevice(parentId)) physical = { node: current, id: parentId }
      // Bluetooth : le « service » de la manette (BTHENUM\{…}…_<adresse>) n'est pas SOUS l'appareil lui-même
      // (BTHENUM\DEV_<adresse>), mais à côté : on le retrouve par son adresse Bluetooth
      else if (/^BTH(ENUM|LEDEVICE)\\\{/i.test(parentId)) {
        physical = bluetoothDevice(parentId, ids) ?? { node: current, id: parentId }
      }
    }
    const key = physical?.id ?? id
    if (found.has(key)) continue
    const source = physical ?? { node: node[0], id }
    // Le premier VRAI nom (pas « Périphérique Bluetooth », « USB Input Device »… que Windows met par défaut)
    const name =
      [BUS_REPORTED_NAME, FRIENDLY_NAME, DEVICE_DESC]
        .map((property) => deviceText(source.node, property))
        .find((text) => text && !GENERIC_DEVICE_NAME.test(text)) ?? ''
    found.set(key, {
      name,
      vendorId: idNumber(source.id, 'VID') || vendor,
      productId: idNumber(source.id, 'PID') || idNumber(id, 'PID'),
      xinput,
      bluetooth: /^BTH/i.test(source.id) || /\{0000(1124|1812)-/i.test(id)
    })
  }
  return [...found.values()]
}

// ----------------------------------------------------------------------------
//  11. Manette → souris et clavier (fenêtres des autres programmes, voir panelGamepad.ts)
// ----------------------------------------------------------------------------
//
//  Gamer Room ne peut pas « parler » à la fenêtre de Steam ou d'une question : il fait comme si le joueur
//  bougeait une vraie souris ou tapait sur un vrai clavier (SendInput). Windows envoie alors ces gestes à la
//  fenêtre sous la souris (clics) ou à celle qui a la main (touches).
//  ⚠️ Windows refuse ces gestes vers un programme lancé en administrateur (Gamer Room ne l'est pas).

const POINT = koffi.struct('POINT', { x: 'int32', y: 'int32' })
const ClientToScreen = user32.func('bool __stdcall ClientToScreen(void *hwnd, _Inout_ POINT *point)') // (voir getClientScreenRect)
const MOUSEINPUT = koffi.struct('MOUSEINPUT', {
  dx: 'int32',
  dy: 'int32',
  mouseData: 'int32',
  dwFlags: 'uint32',
  time: 'uint32',
  dwExtraInfo: 'uintptr_t'
})
const KEYBDINPUT = koffi.struct('KEYBDINPUT', {
  wVk: 'uint16',
  wScan: 'uint16',
  dwFlags: 'uint32',
  time: 'uint32',
  dwExtraInfo: 'uintptr_t'
})
// La structure INPUT de Windows contient une « union » (souris OU clavier) : on en fait deux versions de la
// même taille (40 octets en 64 bits), une pour la souris, une pour le clavier (complétée par 8 octets vides).
const INPUT_MOUSE = koffi.struct('INPUT_MOUSE', { type: 'uint32', mi: MOUSEINPUT })
const INPUT_KEYBOARD = koffi.struct('INPUT_KEYBOARD', { type: 'uint32', ki: KEYBDINPUT, pad: koffi.array('uint8', 8) })
const INPUT_SIZE = koffi.sizeof(INPUT_MOUSE)
void POINT // (utilisé par son nom dans la signature de GetCursorPos)

const GetCursorPos = user32.func('bool __stdcall GetCursorPos(_Out_ POINT *point)')
const SetCursorPos = user32.func('bool __stdcall SetCursorPos(int x, int y)')
const SendMouseInput = user32.func('__stdcall', 'SendInput', 'uint32', ['uint32', koffi.pointer(INPUT_MOUSE), 'int32'])
const SendKeyboardInput = user32.func('__stdcall', 'SendInput', 'uint32', ['uint32', koffi.pointer(INPUT_KEYBOARD), 'int32'])

const INPUT_MOUSE_TYPE = 0
const INPUT_KEYBOARD_TYPE = 1
const MOUSEEVENTF_LEFTDOWN = 0x0002
const MOUSEEVENTF_LEFTUP = 0x0004
const MOUSEEVENTF_RIGHTDOWN = 0x0008
const MOUSEEVENTF_RIGHTUP = 0x0010
const MOUSEEVENTF_WHEEL = 0x0800
const MOUSEEVENTF_HWHEEL = 0x1000
const KEYEVENTF_EXTENDEDKEY = 0x1

/** Touches du clavier qu'on sait imiter (codes « VK » de Windows). */
export const VK = {
  backspace: 0x08,
  tab: 0x09,
  enter: 0x0d,
  shift: 0x10,
  escape: 0x1b,
  left: 0x25,
  up: 0x26,
  right: 0x27,
  down: 0x28
} as const

/** Où est la souris (pixels réels de l'écran) ? */
export function getCursorPos(): { x: number; y: number } {
  const point = { x: 0, y: 0 }
  GetCursorPos(point)
  return point
}

/** Met la souris à cet endroit (pixels réels de l'écran). */
export function setCursorPos(x: number, y: number): void {
  SetCursorPos(Math.round(x), Math.round(y))
}

function sendMouse(flags: number, data = 0): void {
  const input = { type: INPUT_MOUSE_TYPE, mi: { dx: 0, dy: 0, mouseData: data, dwFlags: flags, time: 0, dwExtraInfo: 0 } }
  SendMouseInput(1, input, INPUT_SIZE)
}

/** Enfonce (down = true) ou relâche un bouton de la souris, là où elle est. */
export function mouseButton(button: 'left' | 'right', down: boolean): void {
  if (button === 'left') sendMouse(down ? MOUSEEVENTF_LEFTDOWN : MOUSEEVENTF_LEFTUP)
  else sendMouse(down ? MOUSEEVENTF_RIGHTDOWN : MOUSEEVENTF_RIGHTUP)
}

/**
 * Molette : `amount` en unités de Windows (120 = un cran ; positif = vers le haut, ou vers la droite pour
 * la molette horizontale).
 */
export function mouseWheel(amount: number, horizontal = false): void {
  sendMouse(horizontal ? MOUSEEVENTF_HWHEEL : MOUSEEVENTF_WHEEL, Math.round(amount))
}

/** Enfonce (down = true) ou relâche une touche du clavier. */
export function keyboardKey(vk: number, down: boolean): void {
  // Les flèches sont des touches « étendues » (sinon Windows les prend pour le pavé numérique)
  const extended = vk >= VK.left && vk <= VK.down ? KEYEVENTF_EXTENDEDKEY : 0
  const flags = (down ? 0 : KEYEVENTF_KEYUP) | extended
  const input = {
    type: INPUT_KEYBOARD_TYPE,
    ki: { wVk: vk, wScan: 0, dwFlags: flags, time: 0, dwExtraInfo: 0 },
    pad: [0, 0, 0, 0, 0, 0, 0, 0]
  }
  SendKeyboardInput(1, input, INPUT_SIZE)
}

// Boutons des boîtes de dialogue classiques de Windows (« Oui / Non », « OK », « Annuler »…) : ce sont de
// petites fenêtres « Button » dans la boîte. On lit leur texte sans rien demander au programme (ça ne
// bloque jamais), et on les « clique » avec le message BM_CLICK (posté : on n'attend pas la réponse).
// Les fenêtres « web » (Steam, Epic…) n'en ont pas : voir windowButtons.ts (UI Automation).

const IsWindowEnabled = user32.func('bool __stdcall IsWindowEnabled(void *hwnd)')
const BM_CLICK = 0x00f5
const BS_TYPEMASK = 0x0f
const BS_GROUPBOX = 0x07 // un cadre avec un titre, pas un bouton

/** Les boutons Windows visibles et actifs d'une fenêtre (texte sans le « & » des raccourcis clavier). */
export function listWin32Buttons(hwnd: Hwnd): { hwnd: Hwnd; name: string }[] {
  const buttons: { hwnd: Hwnd; name: string }[] = []
  EnumChildWindows(
    hwnd,
    (child: Hwnd) => {
      if (getWindowClass(child).toLowerCase() !== 'button') return true
      if (!IsWindowVisible(child) || !IsWindowEnabled(child)) return true
      if ((getStyle(child) & BS_TYPEMASK) === BS_GROUPBOX) return true
      const name = getWindowTitle(child).replace(/&(.)/g, '$1').replace(/\s+/g, ' ').trim()
      if (name) buttons.push({ hwnd: child, name })
      return true
    },
    0
  )
  return buttons
}

/** « Clique » un bouton Windows (voir listWin32Buttons). Sa boîte doit avoir la main (sinon Windows l'ignore parfois). */
export function clickWin32Button(button: Hwnd): boolean {
  return Boolean(PostMessageW(button, BM_CLICK, 0, 0))
}

/** Appuie puis relâche une touche, éventuellement avec Maj enfoncée (ex. Maj+Tab). */
export function tapKey(vk: number, withShift = false): void {
  if (withShift) keyboardKey(VK.shift, true)
  keyboardKey(vk, true)
  keyboardKey(vk, false)
  if (withShift) keyboardKey(VK.shift, false)
}

/** Le HWND d'une fenêtre Electron (BrowserWindow.getNativeWindowHandle() renvoie 8 octets). */
export function hwndFromBuffer(buffer: Buffer): Hwnd {
  return buffer.readBigUInt64LE(0)
}

// ----------------------------------------------------------------------------
//  11 bis. La fenêtre « Choisir un dossier » de Windows (voir folderWindow.ts)
// ----------------------------------------------------------------------------
//
//  Beaucoup de programmes l'ouvrent pour demander où installer un jeu : c'est toujours la même, celle de Windows. On y
//  écrit le dossier, puis on appuie sur son bouton « Sélectionner un dossier ». Ses éléments se reconnaissent à leur
//  numéro, le même dans toutes les langues.

const GetDlgCtrlID = user32.func('int __stdcall GetDlgCtrlID(void *hwnd)')
/** (Même fonction que plus haut, pour envoyer un texte. Dans un autre fil : le programme peut mettre du temps à répondre.) */
const SendTextTimeoutW = user32.func(
  'intptr_t __stdcall SendMessageTimeoutW(void *hwnd, uint32 msg, uintptr_t wParam, str16 lParam, uint32 flags, uint32 timeout, _Out_ uintptr_t *result)'
)
const WM_SETTEXT = 0x000c
const FOLDER_FIELD_ID = 1152 // la zone « Dossier : »
const OK_BUTTON_ID = 1
const CANCEL_BUTTON_ID = 2
const TEXT_TIMEOUT_MS = 1_500

/** La zone de texte et les deux boutons d'une fenêtre « Choisir un dossier », ou null si ce n'en est pas une. */
function folderWindowParts(hwnd: Hwnd): { field: Hwnd; ok: Hwnd; cancel: Hwnd } | null {
  if (getWindowClass(hwnd) !== '#32770') return null
  const parts = new Map<number, Hwnd>()
  EnumChildWindows(
    hwnd,
    (child: Hwnd) => {
      const id = GetDlgCtrlID(child) as number
      const kind = id === FOLDER_FIELD_ID ? 'edit' : id === OK_BUTTON_ID || id === CANCEL_BUTTON_ID ? 'button' : ''
      if (kind && !parts.has(id) && getWindowClass(child).toLowerCase() === kind) parts.set(id, child)
      return true
    },
    0
  )
  const field = parts.get(FOLDER_FIELD_ID)
  const ok = parts.get(OK_BUTTON_ID)
  const cancel = parts.get(CANCEL_BUTTON_ID)
  return field && ok && cancel ? { field, ok, cancel } : null
}

/** Cette fenêtre est-elle celle de Windows pour choisir un dossier ? */
export function isFolderWindow(hwnd: Hwnd): boolean {
  return folderWindowParts(hwnd) !== null
}

const FindWindowExW = user32.func('void * __stdcall FindWindowExW(void *parent, void *after, str16 className, str16 title)')

/**
 * Les fenêtres « Choisir un dossier » ouvertes par ces programmes. `soon` : aussi celles que Windows prépare encore, cachées (il
 * lui faut souvent une demi-seconde) : on peut les prendre avant que le joueur les voie.
 * Presque gratuit (0,03 ms) : Windows ne donne que les boîtes de dialogue, il y en a deux ou trois sur tout le PC.
 */
export function listFolderWindows(belongs: (pid: number) => boolean, soon = false): Hwnd[] {
  const found: Hwnd[] = []
  let hwnd: Hwnd | null = null
  // (500 : jamais sans fin, si des fenêtres changent de place pendant qu'on les lit)
  for (let i = 0; i < 500 && (hwnd = FindWindowExW(null, hwnd, '#32770', null)); i++) {
    if ((soon || IsWindowVisible(hwnd)) && belongs(getWindowPid(hwnd)) && isFolderWindow(hwnd)) found.push(hwnd)
  }
  return found
}

/** Écrit ce dossier dans la fenêtre, puis valide. Faux : elle ne répond pas, ou n'est plus là. */
export async function answerFolderWindow(hwnd: Hwnd, folder: string): Promise<boolean> {
  const parts = folderWindowParts(hwnd)
  if (!parts) return false
  const done = await new Promise<boolean>((resolve) =>
    SendTextTimeoutW.async(parts.field, WM_SETTEXT, 0, folder, SMTO_ABORTIFHUNG, TEXT_TIMEOUT_MS, [0], (error: unknown, result: unknown) =>
      resolve(!error && Number(result) !== 0)
    )
  )
  return done && Boolean(PostMessageW(parts.ok, BM_CLICK, 0, 0))
}

/** Appuie sur son bouton « Annuler ». */
export function cancelFolderWindow(hwnd: Hwnd): boolean {
  const parts = folderWindowParts(hwnd)
  return !!parts && Boolean(PostMessageW(parts.cancel, BM_CLICK, 0, 0))
}

// ----------------------------------------------------------------------------
//  11 ter. Les disques du PC (voir installCard/places.ts)
// ----------------------------------------------------------------------------

const GetLogicalDrives = kernel32.func('uint32 __stdcall GetLogicalDrives()')
const GetDriveTypeW = kernel32.func('uint32 __stdcall GetDriveTypeW(str16 root)')
const GetVolumeInformationW = kernel32.func(
  'bool __stdcall GetVolumeInformationW(str16 root, _Out_ uint8_t *name, uint32 nameSize, void *serial, void *maxLength, void *flags, void *system, uint32 systemSize)'
)
const DRIVE_REMOVABLE = 2
const DRIVE_FIXED = 3
const DRIVE_REMOTE = 4

/** Les disques du PC (« C: », « D: »…). `fixed` : disque du PC, pas une clé USB ni un dossier du réseau. */
export function listDrives(): { letter: string; fixed: boolean }[] {
  const mask = GetLogicalDrives() as number
  const drives: { letter: string; fixed: boolean }[] = []
  for (let i = 0; i < 26; i++) {
    if (!(mask & (1 << i))) continue
    const letter = `${String.fromCharCode(65 + i)}:`
    const type = GetDriveTypeW(`${letter}\\`) as number
    if (type === DRIVE_FIXED || type === DRIVE_REMOVABLE || type === DRIVE_REMOTE) drives.push({ letter, fixed: type === DRIVE_FIXED })
  }
  return drives
}

const GetFileAttributesW = kernel32.func('uint32 __stdcall GetFileAttributesW(str16 path)')
const FILE_ATTRIBUTE_HIDDEN = 0x2
const FILE_ATTRIBUTE_SYSTEM = 0x4
const INVALID_FILE_ATTRIBUTES = 0xffffffff

/** Fichier ou dossier caché, ou réservé à Windows (la corbeille…) ? */
export function isHiddenPath(path: string): boolean {
  const attributes = GetFileAttributesW(path) as number
  return attributes === INVALID_FILE_ATTRIBUTES || (attributes & (FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM)) !== 0
}

/** Le nom que le joueur a donné à ce disque, ou null. (Dans un autre fil : un disque endormi met des secondes à répondre.) */
export function getDriveName(letter: string): Promise<string | null> {
  return new Promise((resolve) => {
    const name = Buffer.alloc(522)
    GetVolumeInformationW.async(`${letter}\\`, name, 261, null, null, null, null, 0, (error: unknown, ok: boolean) => {
      resolve((!error && ok && name.toString('utf16le').split('\0')[0].trim()) || null)
    })
  })
}

// ----------------------------------------------------------------------------
//  12. Curseur de la souris façon console (voir padCursor.ts)
// ----------------------------------------------------------------------------
//
//  Pendant qu'on pilote une fenêtre à la manette, le curseur de Windows est remplacé par le nôtre
//  (SetSystemCursor) : c'est le seul moyen de le changer aussi au-dessus des fenêtres des AUTRES programmes.
//  ⚠️ Le changement vaut pour tout Windows jusqu'à ce qu'on remette les curseurs du joueur
//  (restoreSystemCursors, qui relit ses réglages) : à faire quand on a fini, et au démarrage de Gamer Room
//  (au cas où l'appli aurait planté avec notre curseur affiché).

const gdi32 = koffi.load('gdi32.dll')
const ICONINFO = koffi.struct('ICONINFO', {
  fIcon: 'bool',
  xHotspot: 'uint32',
  yHotspot: 'uint32',
  hbmMask: 'void *',
  hbmColor: 'void *'
})
const CreateBitmap = gdi32.func('void * __stdcall CreateBitmap(int width, int height, uint32 planes, uint32 bits, const uint8_t *pixels)')
const DeleteObject = gdi32.func('bool __stdcall DeleteObject(void *object)')
const CreateIconIndirect = user32.func('void * __stdcall CreateIconIndirect(ICONINFO *info)')
const CopyIcon = user32.func('void * __stdcall CopyIcon(void *icon)')
const DestroyIcon = user32.func('bool __stdcall DestroyIcon(void *icon)')
const SetSystemCursor = user32.func('bool __stdcall SetSystemCursor(void *cursor, uint32 id)')
const SystemParametersInfoW = user32.func('bool __stdcall SystemParametersInfoW(uint32 action, uint32 param, void *pv, uint32 flags)')
void ICONINFO // (utilisé par son nom dans la signature de CreateIconIndirect)

const SPI_SETCURSORS = 0x0057
const SPI_GETDROPSHADOW = 0x1024 // réglage de Windows « Afficher une ombre sous les fenêtres » (hasWindowShadow)
/** Les curseurs de Windows qu'on remplace : flèche, main (lien / bouton), barre de texte */
export const SYSTEM_CURSOR = { arrow: 32512, hand: 32649, text: 32513 } as const

/** Un curseur fait maison. */
export type CursorHandle = unknown

/**
 * Crée un curseur à partir d'une image carrée de `size` pixels (4 octets par pixel : bleu, vert, rouge,
 * transparence ; lignes de haut en bas). Le « point qui clique » est en (`hotX`, `hotY`).
 * ⚠️ Une image SANS aucun pixel partiellement visible est prise par Windows pour une image sans
 * transparence : un curseur tout transparent s'affichait en carré noir. Pour un curseur invisible, on donne
 * donc un masque tout à 1 (« garder ce qu'il y a dessous ») : voir `invisible`.
 */
export function createCursor(pixels: Buffer, size: number, hotX: number, hotY: number, invisible = false): CursorHandle | null {
  const color = CreateBitmap(size, size, 1, 32, pixels)
  // Masque noir et blanc (1 bit par pixel, lignes arrondies à 2 octets) : à 0, seule l'image en couleur
  // compte ; à 1 (curseur invisible), on voit ce qu'il y a sous le curseur
  const mask = CreateBitmap(size, size, 1, 1, Buffer.alloc(Math.ceil(size / 16) * 2 * size, invisible ? 0xff : 0))
  const cursor = color && mask ? CreateIconIndirect({ fIcon: false, xHotspot: hotX, yHotspot: hotY, hbmMask: mask, hbmColor: color }) : null
  if (color) DeleteObject(color)
  if (mask) DeleteObject(mask)
  return cursor || null
}

/** Remplace un curseur de Windows par une COPIE du nôtre (Windows détruit le curseur qu'on lui donne). */
export function setSystemCursor(cursor: CursorHandle, id: number): boolean {
  const copy = CopyIcon(cursor)
  if (!copy) return false
  if (SetSystemCursor(copy, id)) return true
  DestroyIcon(copy)
  return false
}

/** Remet les curseurs choisis par le joueur dans Windows. */
export function restoreSystemCursors(): void {
  SystemParametersInfoW(SPI_SETCURSORS, 0, null, 0)
}

// ----------------------------------------------------------------------------
//  13. Minuterie précise (voir cursorWorker.ts)
// ----------------------------------------------------------------------------
//
//  Par défaut, Windows ne réveille un programme qu'environ toutes les 15,6 ms : trop peu pour un curseur
//  fluide sur un écran rapide. timeBeginPeriod(1) demande des réveils à la milliseconde (pour Gamer Room
//  seulement, depuis Windows 10 2004) ; à rendre avec timeEndPeriod dès qu'on n'en a plus besoin
//  (ça consomme un peu plus de batterie).

const winmm = koffi.load('winmm.dll')
const timeBeginPeriod = winmm.func('uint32 __stdcall timeBeginPeriod(uint32 ms)')
const timeEndPeriod = winmm.func('uint32 __stdcall timeEndPeriod(uint32 ms)')

/** Active (true) ou rend (false) la minuterie précise à 1 ms. Toujours appeler les deux par paires. */
export function setFineTimer(on: boolean): void {
  if (on) timeBeginPeriod(1)
  else timeEndPeriod(1)
}

// ----------------------------------------------------------------------------
//  14. Bouton gauche de la souris (voir launcherEmbed.ts : clic sur la croix d'une fenêtre du panneau)
// ----------------------------------------------------------------------------

const GetAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int key)')
const VK_LBUTTON = 0x01

/** Le bouton gauche de la souris est-il enfoncé en ce moment ? (vraie souris ou clic de la manette) */
export function isLeftMouseDown(): boolean {
  return (GetAsyncKeyState(VK_LBUTTON) & 0x8000) !== 0
}

// ----------------------------------------------------------------------------
//  15. Photo d'une zone de l'écran (voir snapTargets.ts : la croix « s'accroche » aux boutons)
// ----------------------------------------------------------------------------
//
//  On copie les pixels de l'écran (BitBlt), là où est la fenêtre du panneau : elle est tout devant, donc ce
//  qu'on voit, c'est elle. Le curseur n'est pas sur la photo. Rien n'est enregistré : l'image sert juste à
//  repérer où sont les boutons, puis elle est jetée.

const BITMAPINFOHEADER = koffi.struct('BITMAPINFOHEADER', {
  biSize: 'uint32',
  biWidth: 'int32',
  biHeight: 'int32',
  biPlanes: 'uint16',
  biBitCount: 'uint16',
  biCompression: 'uint32',
  biSizeImage: 'uint32',
  biXPelsPerMeter: 'int32',
  biYPelsPerMeter: 'int32',
  biClrUsed: 'uint32',
  biClrImportant: 'uint32'
})
void BITMAPINFOHEADER // (utilisé par son nom dans la signature de GetDIBits)
const GetDC = user32.func('void * __stdcall GetDC(void *hwnd)')
const ReleaseDC = user32.func('int __stdcall ReleaseDC(void *hwnd, void *dc)')
const CreateCompatibleDC = gdi32.func('void * __stdcall CreateCompatibleDC(void *dc)')
const DeleteDC = gdi32.func('bool __stdcall DeleteDC(void *dc)')
const CreateCompatibleBitmap = gdi32.func('void * __stdcall CreateCompatibleBitmap(void *dc, int w, int h)')
const SelectObject = gdi32.func('void * __stdcall SelectObject(void *dc, void *object)')
const BitBlt = gdi32.func('bool __stdcall BitBlt(void *dst, int x, int y, int w, int h, void *src, int sx, int sy, uint32 rop)')
const GetDIBits = gdi32.func(
  'int __stdcall GetDIBits(void *dc, void *bitmap, uint32 start, uint32 lines, _Out_ uint8_t *bits, BITMAPINFOHEADER *info, uint32 usage)'
)
const SRCCOPY = 0x00cc0020

const PrintWindow = user32.func('bool __stdcall PrintWindow(void *hwnd, void *dc, uint32 flags)')
/** PrintWindow : la fenêtre se dessine en entier, même les programmes dessinés avec DirectX (Epic) */
const PW_RENDERFULLCONTENT = 0x2

/** Les pixels d'une zone de l'écran (pixels réels) : 4 octets par pixel (bleu, vert, rouge, -), lignes de haut en bas. */
export function captureScreenRect(rect: Rect): { width: number; height: number; pixels: Buffer } | null {
  return captureInto(rect.right - rect.left, rect.bottom - rect.top, (memoryDc, screenDc) =>
    BitBlt(memoryDc, 0, 0, rect.right - rect.left, rect.bottom - rect.top, screenDc, rect.left, rect.top, SRCCOPY)
  )
}

/**
 * Photo d'UNE fenêtre (pixel (0, 0) = son coin en haut à gauche), même cachée derrière d'autres fenêtres ou
 * rendue invisible (setWindowInvisible) : Windows lui demande de se dessiner dans l'image (PrintWindow).
 * Même format que captureScreenRect.
 */
export function captureWindow(hwnd: Hwnd): { width: number; height: number; pixels: Buffer } | null {
  const rect = getWindowRect(hwnd)
  return captureInto(rect.right - rect.left, rect.bottom - rect.top, (memoryDc) =>
    PrintWindow(hwnd, memoryDc, PW_RENDERFULLCONTENT)
  )
}

/**
 * Comme captureWindow, mais dans un autre fil (.async) : un programme qui démarre peut faire attendre sa photo
 * plusieurs secondes, et le processus principal ne doit jamais rester bloqué. Pour une photo prise souvent.
 */
export async function captureWindowInBackground(hwnd: Hwnd): Promise<{ width: number; height: number; pixels: Buffer } | null> {
  if (!windowExists(hwnd)) return null
  const rect = getWindowRect(hwnd)
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  if (width <= 0 || height <= 0) return null
  const screenDc = GetDC(null)
  if (!screenDc) return null
  const memoryDc = CreateCompatibleDC(screenDc)
  const bitmap = CreateCompatibleBitmap(screenDc, width, height)
  try {
    if (!memoryDc || !bitmap) return null
    const old = SelectObject(memoryDc, bitmap)
    const drawn = await callInBackground<boolean>(PrintWindow, hwnd, memoryDc, PW_RENDERFULLCONTENT)
    SelectObject(memoryDc, old)
    return drawn ? readBitmap(memoryDc, bitmap, width, height) : null
  } finally {
    if (bitmap) DeleteObject(bitmap)
    if (memoryDc) DeleteDC(memoryDc)
    ReleaseDC(null, screenDc)
  }
}

/**
 * La fenêtre est-elle encore TOUTE BLANCHE ? C'est l'allure d'une fenêtre que son programme n'a pas encore dessinée
 * (Elden Ring : 3 à 4 s de blanc pur au démarrage). true / false, ou null si on ne peut pas le savoir.
 *
 * Windows lui demande de se dessiner dans une image (PrintWindow), même cachée derrière le rideau, puis on regarde
 * quelques centaines de points répartis dans l'image. ⚠️ Dans un autre fil (.async) : un jeu occupé à charger fait
 * parfois attendre PrintWindow plusieurs secondes (mesuré : jusqu'à 2,7 s), et le processus principal ne doit
 * jamais rester bloqué.
 */
export async function isWindowBlankWhite(hwnd: Hwnd): Promise<boolean | null> {
  if (!windowExists(hwnd)) return null
  const rect = getWindowRect(hwnd)
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  if (width < 200 || height < 200) return null
  const screenDc = GetDC(null)
  if (!screenDc) return null
  const memoryDc = CreateCompatibleDC(screenDc)
  const bitmap = CreateCompatibleBitmap(screenDc, width, height)
  try {
    if (!memoryDc || !bitmap) return null
    const old = SelectObject(memoryDc, bitmap)
    const drawn = await callInBackground<boolean>(PrintWindow, hwnd, memoryDc, PW_RENDERFULLCONTENT)
    SelectObject(memoryDc, old)
    if (!drawn) return null
    // 12 lignes réparties sur la hauteur, un point tous les 16 pixels (les bords sont laissés de côté)
    const line = Buffer.alloc(width * 4)
    for (let i = 1; i <= 12; i++) {
      const info = { biSize: 40, biWidth: width, biHeight: height, biPlanes: 1, biBitCount: 32, biCompression: 0,
        biSizeImage: 0, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 }
      if (GetDIBits(memoryDc, bitmap, Math.floor((height * i) / 13), 1, line, info, 0) !== 1) return null
      for (let x = Math.floor(width * 0.03); x < width * 0.97; x += 16) {
        if (line[x * 4] < 250 || line[x * 4 + 1] < 250 || line[x * 4 + 2] < 250) return false
      }
    }
    return true
  } finally {
    if (bitmap) DeleteObject(bitmap)
    if (memoryDc) DeleteDC(memoryDc)
    ReleaseDC(null, screenDc)
  }
}

/** Prépare une image vide de cette taille, la fait remplir par `draw`, et renvoie ses pixels. */
function captureInto(
  width: number,
  height: number,
  draw: (memoryDc: unknown, screenDc: unknown) => boolean
): { width: number; height: number; pixels: Buffer } | null {
  if (width <= 0 || height <= 0) return null
  const screenDc = GetDC(null)
  if (!screenDc) return null
  const memoryDc = CreateCompatibleDC(screenDc)
  const bitmap = CreateCompatibleBitmap(screenDc, width, height)
  try {
    if (!memoryDc || !bitmap) return null
    const old = SelectObject(memoryDc, bitmap)
    const copied = draw(memoryDc, screenDc)
    SelectObject(memoryDc, old)
    return copied ? readBitmap(memoryDc, bitmap, width, height) : null
  } finally {
    if (bitmap) DeleteObject(bitmap)
    if (memoryDc) DeleteDC(memoryDc)
    ReleaseDC(null, screenDc)
  }
}

/** Les pixels d'une image de Windows : 4 octets par pixel, lignes de haut en bas. */
function readBitmap(
  memoryDc: unknown,
  bitmap: unknown,
  width: number,
  height: number
): { width: number; height: number; pixels: Buffer } | null {
  const pixels = Buffer.alloc(width * height * 4)
  // biHeight négatif = lignes de haut en bas ; 32 bits, sans compression
  const info = { biSize: 40, biWidth: width, biHeight: -height, biPlanes: 1, biBitCount: 32, biCompression: 0,
    biSizeImage: 0, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 }
  const lines = GetDIBits(memoryDc, bitmap, 0, height, pixels, info, 0)
  return lines === height ? { width, height, pixels } : null
}


// ---------- Plein écran du hub, « fait maison » (voir hub.ts, setHubFullscreen) ----------

/** Les bords d'une fenêtre normale : barre de titre, bordure redimensionnable, boutons réduire / agrandir */
const FRAME_STYLES = WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX

/**
 * Retire les bords d'une fenêtre de Gamer Room et lui donne la taille de son écran (`screenRect`, pixels réels).
 * Renvoie son style d'avant, pour la remettre comme avant (restoreFramedWindow).
 */
export function makeOwnWindowBorderless(hwnd: Hwnd, screenRect: Rect): number {
  const style = getStyle(hwnd)
  SetWindowLongPtrW(hwnd, GWL_STYLE, (style & ~FRAME_STYLES) >>> 0)
  SetWindowPos(
    hwnd,
    null,
    screenRect.left,
    screenRect.top,
    screenRect.right - screenRect.left,
    screenRect.bottom - screenRect.top,
    SWP_FRAMECHANGED | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE
  )
  return style
}

/** L'inverse : la fenêtre retrouve ses bords (`style`, rendu par makeOwnWindowBorderless). */
export function restoreFramedWindow(hwnd: Hwnd, style: number): void {
  SetWindowLongPtrW(hwnd, GWL_STYLE, style >>> 0)
  SetWindowPos(hwnd, null, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE)
}

// ---------- Fenêtres « endormies » derrière le hub ou l'écran de chargement (voir hub.ts, keepBehindHubAwake) ----------
//
//  Steam, Epic… sont faits avec Chromium (le moteur de Chrome). Pour économiser la carte graphique, une fenêtre de
//  Chromium ENTIÈREMENT cachée par une fenêtre pleine arrête de se dessiner : elle « s'endort ». Une fenêtre qui se
//  prépare derrière le hub n'avait donc encore rien dessiné au moment de la montrer : cadre vide, puis fenêtre toute
//  noire un quart de seconde.
//  Mais Chromium ne compte pas comme « fenêtre pleine » celle qui a une forme compliquée (découpée). On donne donc au
//  hub une forme qui ne coupe RIEN : un rectangle bien plus grand que lui, plus un point très loin, hors de la
//  fenêtre. À l'écran, rien ne change (vérifié image par image) ; et les fenêtres derrière lui se dessinent.
//  Elles s'endorment et se réveillent en moins d'un dixième de seconde (mesuré), et le programme le sait : il croit alors que
//  sa fenêtre se voit, ou non (voir wakeHidden, launcherEmbed.ts : Steam en dépend).

const CreateRectRgn = gdi32.func('void * __stdcall CreateRectRgn(int left, int top, int right, int bottom)')
const CombineRgn = gdi32.func('int __stdcall CombineRgn(void *into, void *a, void *b, int mode)')
const SetWindowRgn = user32.func('int __stdcall SetWindowRgn(void *hwnd, void *region, bool redraw)')
const GetWindowRgnBox = user32.func('int __stdcall GetWindowRgnBox(void *hwnd, _Out_ RECT *box)')
const RGN_OR = 2 // CombineRgn : les deux formes ensemble
const COMPLEXREGION = 3 // GetWindowRgnBox : forme faite de plusieurs rectangles
/** Plus grand que n'importe quel écran (le hub peut changer de taille sans être coupé) */
const HUGE = 30_000

/**
 * Une de NOS fenêtres, sans bords : les fenêtres cachées derrière elle continuent-elles de se dessiner (`on`) ?
 * Ne change rien à ce qu'on voit d'elle. ⚠️ Jamais sur une fenêtre avec une barre de titre : Windows la dessinerait
 * à l'ancienne, coins carrés.
 */
export function keepAwakeBehind(hwnd: Hwnd, on: boolean): void {
  const already = GetWindowRgnBox(hwnd, {}) === COMPLEXREGION
  if (already === on) return
  if (!on) {
    SetWindowRgn(hwnd, null, false)
    return
  }
  const shape = CreateRectRgn(0, 0, HUGE, HUGE)
  const farPoint = CreateRectRgn(HUGE + 100, HUGE + 100, HUGE + 101, HUGE + 101)
  CombineRgn(shape, shape, farPoint, RGN_OR)
  DeleteObject(farPoint)
  // (Acceptée, la forme appartient à Windows, qui la supprimera lui-même)
  if (!SetWindowRgn(hwnd, shape, false)) DeleteObject(shape)
}

/**
 * Pareil pour une de NOS fenêtres AVEC une barre de titre (le hub en fenêtre), à qui une forme ferait perdre ses coins ronds :
 * elle devient transparente à 1/255. Ça ne se voit pas, et Chromium ne la compte plus comme une fenêtre pleine.
 */
export function keepAwakeBehindFramed(hwnd: Hwnd, on: boolean): void {
  const exStyle = getExStyle(hwnd)
  const layered = (exStyle & WS_EX_LAYERED) !== 0
  if (on) {
    if (!layered) SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle | WS_EX_LAYERED)
    SetLayeredWindowAttributes(hwnd, 0, 254, LWA_ALPHA)
  } else if (layered) {
    SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA)
    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle & ~WS_EX_LAYERED)
  }
}

// ----------------------------------------------------------------------------
//  Touches multimédia (menu « Musique et vocal », main/mediaApps.ts)
// ----------------------------------------------------------------------------
//  Les mêmes touches que « ⏯ ⏭ ⏮ » d'un clavier multimédia : Windows les donne au programme qui joue de la
//  musique en ce moment (Spotify, Deezer, Apple Music…), même s'il est caché ou près de l'horloge. Aucune
//  fenêtre n'a besoin d'avoir la main.

const MEDIA_KEYS = { playPause: 0xb3, next: 0xb0, previous: 0xb1 } as const
export type MediaKey = keyof typeof MEDIA_KEYS

/** Appuie puis relâche une touche multimédia. */
export function sendMediaKey(key: MediaKey): void {
  const vk = MEDIA_KEYS[key]
  keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY, 0)
  keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, 0)
}

/**
 * Cette fenêtre est-elle une boîte ouverte par une autre, à l'écran elle aussi (son « propriétaire ») ? Un propriétaire caché ne compte
 * pas : des programmes en donnent un à leur fenêtre principale, pour lui retirer son bouton de la barre des tâches.
 */
export function hasOwner(hwnd: Hwnd): boolean {
  const owner = GetWindow(hwnd, GW_OWNER)
  return owner !== null && Boolean(IsWindowVisible(owner))
}

/**
 * Cette fenêtre appartient-elle à `owner` (directement, ou via une chaîne de propriétaires) ? Une fenêtre
 * « possédée » est une boîte de dialogue de son propriétaire (ex. « Connectez-vous » d'Apple Music) : Windows la
 * garde toujours au-dessus de lui. Utilisé par le panneau (launcherEmbed.ts, boîtes de dialogue).
 */
export function isOwnedBy(hwnd: Hwnd, owner: Hwnd): boolean {
  const target = BigInt(owner)
  let current = GetWindow(hwnd, GW_OWNER) as Hwnd | null
  for (let depth = 0; current && depth < 10; depth++) {
    if (BigInt(current) === target) return true
    current = GetWindow(current, GW_OWNER) as Hwnd | null
  }
  return false
}

// ----------------------------------------------------------------------------
//  16. Fenêtres « appelées » par un autre programme (voir summonedWindows.ts)
// ----------------------------------------------------------------------------
//  Un launcher ouvre parfois la fenêtre d'un AUTRE programme pour que le joueur y fasse quelque chose (page de
//  connexion dans le navigateur…). Gamer Room l'EMPRUNTE pour la montrer dans son panneau, puis la remet comme
//  elle était. Il faut pour ça : retenir sa place, savoir qu'elle « demande l'attention » (son bouton clignote
//  dans la barre des tâches quand Windows lui refuse la main), et savoir si le joueur est parti exprès.

const WINDOWPLACEMENT = koffi.struct('WINDOWPLACEMENT', {
  length: 'uint32',
  flags: 'uint32',
  showCmd: 'uint32',
  ptMinPosition: POINT,
  ptMaxPosition: POINT,
  rcNormalPosition: RECT
})
const GetWindowPlacement = user32.func('bool __stdcall GetWindowPlacement(void *hwnd, _Inout_ WINDOWPLACEMENT *placement)')
const SetWindowPlacement = user32.func('bool __stdcall SetWindowPlacement(void *hwnd, WINDOWPLACEMENT *placement)')
const WPF_RESTORETOMAXIMIZED = 0x0002 // « réduite, mais agrandie quand on la rouvrira »
const WPF_ASYNCWINDOWPLACEMENT = 0x0004 // ne pas attendre le programme (il peut être occupé)

/** La place d'une fenêtre telle que le joueur l'avait laissée (voir saveWindowPlacement). */
export interface SavedPlacement {
  minimized: boolean
  maximized: boolean
  /** Sa place en taille normale (coordonnées « de travail » de Windows : à rendre telles quelles) */
  normal: Rect
}

/** Retient la place d'une fenêtre : réduite ? agrandie ? et où elle est en taille normale. null si refusé. */
export function saveWindowPlacement(hwnd: Hwnd): SavedPlacement | null {
  const placement = {
    length: koffi.sizeof(WINDOWPLACEMENT),
    flags: 0,
    showCmd: 0,
    ptMinPosition: { x: 0, y: 0 },
    ptMaxPosition: { x: 0, y: 0 },
    rcNormalPosition: { left: 0, top: 0, right: 0, bottom: 0 }
  }
  if (!GetWindowPlacement(hwnd, placement)) return null
  return {
    minimized: Boolean(IsIconic(hwnd)),
    maximized: Boolean(IsZoomed(hwnd)) || (Boolean(IsIconic(hwnd)) && (placement.flags & WPF_RESTORETOMAXIMIZED) !== 0),
    normal: { ...placement.rcNormalPosition }
  }
}

/**
 * Remet une fenêtre comme elle était (voir saveWindowPlacement), SANS lui donner la main.
 * Une fenêtre qui était agrandie est rendue RÉDUITE dans la barre des tâches, « à rouvrir agrandie » : Windows ne
 * sait pas agrandir une fenêtre sans lui donner la main (elle passerait devant Gamer Room). Un clic sur son
 * bouton de la barre des tâches la rouvre agrandie, comme avant.
 */
export function restoreWindowPlacement(hwnd: Hwnd, saved: SavedPlacement): void {
  if (!IsWindow(hwnd)) return
  SetWindowPlacement(hwnd, {
    length: koffi.sizeof(WINDOWPLACEMENT),
    flags: WPF_ASYNCWINDOWPLACEMENT | (saved.maximized ? WPF_RESTORETOMAXIMIZED : 0),
    showCmd: saved.minimized || saved.maximized ? SW_SHOWMINNOACTIVE : SW_SHOWNOACTIVATE,
    ptMinPosition: { x: -1, y: -1 },
    ptMaxPosition: { x: -1, y: -1 },
    rcNormalPosition: { ...saved.normal }
  })
}

const FLASHWINFO = koffi.struct('FLASHWINFO', {
  cbSize: 'uint32',
  hwnd: 'void *',
  dwFlags: 'uint32',
  uCount: 'uint32',
  dwTimeout: 'uint32'
})
const FlashWindowEx = user32.func('bool __stdcall FlashWindowEx(FLASHWINFO *info)')
const FLASHW_STOP = 0

/**
 * Arrête le clignotement d'une fenêtre dans la barre des tâches (elle « demandait l'attention »). Tant qu'elle
 * clignote, Windows re-prévient à chaque fois qu'elle se redessine : une fois que le joueur l'a vue, on arrête,
 * pour qu'un NOUVEAU clignotement veuille dire un nouvel appel (voir summonedWindows.ts).
 */
export function stopFlashing(hwnd: Hwnd): void {
  if (!IsWindow(hwnd)) return
  FlashWindowEx({ cbSize: koffi.sizeof(FLASHWINFO), hwnd, dwFlags: FLASHW_STOP, uCount: 0, dwTimeout: 0 })
}

const RegisterWindowMessageW = user32.func('uint32 __stdcall RegisterWindowMessageW(str16 name)')
const RegisterShellHookWindow = user32.func('bool __stdcall RegisterShellHookWindow(void *hwnd)')
/** Code « cette fenêtre clignote dans la barre des tâches » des messages de la barre des tâches (HSHELL_FLASH) */
export const SHELL_FLASH = 0x8006

/**
 * Demande à Windows de prévenir une de NOS fenêtres de ce qui se passe dans la barre des tâches (fenêtre qui
 * clignote…). Renvoie le numéro du message que la fenêtre recevra (à écouter avec hookWindowMessage d'Electron :
 * premier nombre = le code, ex. SHELL_FLASH ; deuxième = la fenêtre concernée). 0 si Windows refuse.
 */
export function registerShellMessages(hwnd: Hwnd): number {
  const message = RegisterWindowMessageW('SHELLHOOK')
  return message && RegisterShellHookWindow(hwnd) ? message : 0
}

const VK_MENU_KEY = 0x12 // Alt
const VK_LWIN = 0x5b
const VK_RWIN = 0x5c
/** Quand Gamer Room a lui-même « tapé » Alt (voir bringToFront) : ce n'est pas le joueur */
let syntheticAltAt = 0

/** À appeler quand Gamer Room imite un appui sur Alt (pour ne pas le prendre pour le joueur). */
function noteSyntheticAlt(): void {
  syntheticAltAt = Date.now()
}

/**
 * Le joueur tient-il une touche qui sert à CHANGER de programme (Alt, pour Alt+Tab ; touche Windows) ?
 * Sert à distinguer « le joueur est allé dans un autre programme » de « un programme a ouvert une fenêtre ».
 */
export function isSwitchKeyDown(): boolean {
  if (Date.now() - syntheticAltAt < 120) return false
  const down = (vk: number): boolean => (GetAsyncKeyState(vk) & 0x8000) !== 0
  return down(VK_MENU_KEY) || down(VK_LWIN) || down(VK_RWIN)
}

const KEYEVENTF_UNICODE = 0x4

/**
 * Tape un texte dans la fenêtre qui a la main, comme au clavier (clavier virtuel de la manette, voir
 * panelKeyboard.ts). Chaque caractère est envoyé tel quel (« Unicode ») : pas besoin de connaître la disposition
 * du clavier du joueur (AZERTY, QWERTY…), et les accents marchent.
 * ⚠️ Ne JAMAIS écrire ce texte dans le journal : ce peut être un mot de passe.
 */
export function typeText(text: string): void {
  for (let i = 0; i < text.length; i++) {
    for (const up of [false, true]) {
      const input = {
        type: INPUT_KEYBOARD_TYPE,
        ki: { wVk: 0, wScan: text.charCodeAt(i), dwFlags: KEYEVENTF_UNICODE | (up ? KEYEVENTF_KEYUP : 0), time: 0, dwExtraInfo: 0 },
        pad: [0, 0, 0, 0, 0, 0, 0, 0]
      }
      SendKeyboardInput(1, input, INPUT_SIZE)
    }
  }
}

/** La fenêtre est-elle une fenêtre « outil » (jamais dans la barre des tâches : infobulle, palette…) ? */
export function isToolWindow(hwnd: Hwnd): boolean {
  return (getExStyle(hwnd) & WS_EX_TOOLWINDOW) !== 0
}

// ---------------------------------------------------------------------------------------------------------
//  Bouton d'une fenêtre dans la barre des tâches
// ---------------------------------------------------------------------------------------------------------
// ITaskbarList : l'objet de Windows qui gère les boutons de la barre des tâches. DeleteTab retire le bouton d'une
// fenêtre SANS toucher à la fenêtre elle-même (pas de style changé : le panneau la voit toujours comme une vraie
// fenêtre, ce qui ne serait plus le cas d'une fenêtre « outil »). Windows peut remettre le bouton quand la fenêtre
// réapparaît : il faut donc le retirer de nouveau de temps en temps (webPlayers.ts le fait).

const ole32 = koffi.load('ole32.dll')
const TASKBAR_GUID = koffi.struct('TASKBAR_GUID', {
  data1: 'uint32',
  data2: 'uint16',
  data3: 'uint16',
  data4: koffi.array('uint8', 8)
})
const TaskbarCoInitializeEx = ole32.func('int32 __stdcall CoInitializeEx(void *reserved, uint32 mode)')
const TaskbarCoCreateInstance = ole32.func(
  'int32 __stdcall CoCreateInstance(TASKBAR_GUID *clsid, void *outer, uint32 context, TASKBAR_GUID *iid, _Out_ void **object)'
)
const TaskbarHrInit = koffi.proto('int32 __stdcall TaskbarHrInit(void *self)')
const TaskbarDeleteTab = koffi.proto('int32 __stdcall TaskbarDeleteTab(void *self, void *hwnd)')
const VT_TASKBAR_HRINIT = 3 // ITaskbarList : 0 à 2 = IUnknown, puis HrInit, AddTab, DeleteTab…
const VT_TASKBAR_DELETE_TAB = 5

function taskbarGuid(text: string): object {
  const hex = text.replace(/-/g, '')
  const data4: number[] = []
  for (let i = 16; i < 32; i += 2) data4.push(parseInt(hex.slice(i, i + 2), 16))
  return { data1: parseInt(hex.slice(0, 8), 16), data2: parseInt(hex.slice(8, 12), 16), data3: parseInt(hex.slice(12, 16), 16), data4 }
}

/** L'objet ITaskbarList (créé une fois), null s'il n'a pas pu l'être */
let taskbarList: unknown = undefined

function getTaskbarList(): unknown {
  if (taskbarList !== undefined) return taskbarList
  taskbarList = null
  TaskbarCoInitializeEx(null, 0x2) // (déjà fait par Electron sur ce fil : sans effet dans ce cas)
  const out = [null]
  const clsid = taskbarGuid('56FDF344-FD6D-11D0-958A-006097C9A090') // CLSID_TaskbarList
  const iid = taskbarGuid('56FDF342-FD6D-11D0-958A-006097C9A090') // IID_ITaskbarList
  if (TaskbarCoCreateInstance(clsid, null, 0x1 /* CLSCTX_INPROC_SERVER */, iid, out) < 0 || !out[0]) return null
  const self = out[0]
  const vtable = koffi.decode(self, 'void *')
  const hrInit = koffi.decode(vtable, VT_TASKBAR_HRINIT * 8, 'void *')
  if (koffi.call(hrInit, TaskbarHrInit, self) < 0) return null
  taskbarList = self
  return self
}

/** Retire le bouton de cette fenêtre de la barre des tâches (la fenêtre reste ouverte). false : impossible. */
export function removeTaskbarButton(hwnd: Hwnd): boolean {
  const self = getTaskbarList()
  if (!self) return false
  const vtable = koffi.decode(self, 'void *')
  const deleteTab = koffi.decode(vtable, VT_TASKBAR_DELETE_TAB * 8, 'void *')
  return koffi.call(deleteTab, TaskbarDeleteTab, self, hwnd) >= 0
}

// ----------------------------------------------------------------------------
//  17. Listes ouvertes, et éléments d'une fenêtre classique (voir panelPopups.ts et panelGamepad.ts)
// ----------------------------------------------------------------------------
//
//  Une liste déroulante ouverte, un menu, une bulle d'aide : pour Windows, ce sont de petites FENÊTRES à part, sans bords et
//  « toujours au-dessus », exactement comme un écran d'accueil. Ce qui les distingue : elles ont un style de menu, et ne
//  prennent jamais la main (la fenêtre qui les ouvre la garde). Mesuré sur les listes de Windows, de .NET et de WPF.

const GUITHREADINFO = koffi.struct('GUITHREADINFO', {
  cbSize: 'uint32',
  flags: 'uint32',
  hwndActive: 'void *', // la fenêtre active de ce programme : celle qui a le clavier (ou l'aurait, s'il avait la main)
  hwndFocus: 'void *',
  hwndCapture: 'void *',
  hwndMenuOwner: 'void *',
  hwndMoveSize: 'void *',
  hwndCaret: 'void *',
  rcCaret: RECT
})
const GetGUIThreadInfo = user32.func('bool __stdcall GetGUIThreadInfo(uint32 thread, _Inout_ GUITHREADINFO *info)')
const GetClassLongPtrW = user32.func('uintptr_t __stdcall GetClassLongPtrW(void *hwnd, int index)')
const GCL_STYLE = -26
const CS_DROPSHADOW = 0x00020000 // les listes et les menus : Windows leur dessine une petite ombre
const WS_EX_NOACTIVATE = 0x08000000 // ne prend jamais la main
const ES_READONLY = 0x0800 // zone de texte qui ne fait qu'afficher

/** Cette fenêtre est-elle celle que son programme tient pour active ? (vrai même si un autre programme a la main) */
function isActiveInItsProgram(hwnd: Hwnd): boolean {
  const info: Record<string, unknown> = { cbSize: koffi.sizeof(GUITHREADINFO) }
  if (!GetGUIThreadInfo(GetWindowThreadProcessId(hwnd, [0]), info)) return false
  const active = info.hwndActive as Hwnd | null
  return active !== null && BigInt(active) === BigInt(hwnd)
}

/**
 * `popup` est-elle une liste, un menu ou une bulle d'aide que la fenêtre `parent` vient d'ouvrir ? Il faut TOUT ça à la fois :
 * le même programme ; une petite fenêtre sans bords, au style de menu ; posée contre `parent` ; et qui ne prend pas la main.
 * Un écran d'accueil prend la main, une notification est loin de la fenêtre : ce n'en sont pas.
 */
export function isPopupOf(popup: Hwnd, parent: Hwnd): boolean {
  if (BigInt(popup) === BigInt(parent) || !IsWindow(parent) || !IsWindow(popup) || !IsWindowVisible(popup)) return false
  const info = getWindowInfo(popup)
  if (info.pid !== getWindowPid(parent) || !isFramelessWindow(info)) return false
  const likeMenu =
    (info.exStyle & (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE)) !== 0 || (Number(GetClassLongPtrW(popup, GCL_STYLE)) & CS_DROPSHADOW) !== 0
  if (!likeMenu || isActiveInItsProgram(popup)) return false
  const monitor = getMonitorRectForWindow(parent)
  const area = (r: Rect): number => (r.right - r.left) * (r.bottom - r.top)
  if (monitor && area(info.rect) > area(monitor) / 2) return false
  const near = getWindowRect(parent)
  const slack = 8 // (une liste s'ouvre parfois juste sous le bord de la fenêtre)
  return (
    info.rect.left < near.right + slack &&
    info.rect.right > near.left - slack &&
    info.rect.top < near.bottom + slack &&
    info.rect.bottom > near.top - slack
  )
}

/**
 * De quelle sorte est cette petite fenêtre (isPopupOf) ?
 *  - 'list'  : une liste ou un menu de Windows lui-même. Il obéit toujours au clavier (flèches, Entrée, Échap) ;
 *  - 'other' : un menu dessiné par le programme (il obéit au clavier… ou pas, comme ceux de Steam) ;
 *  - 'decor' : une ombre, une bulle d'aide. Rien à y choisir.
 */
export function popupKind(hwnd: Hwnd): 'list' | 'other' | 'decor' {
  if (getExStyle(hwnd) & WS_EX_TRANSPARENT) return 'decor'
  const name = getWindowClass(hwnd).toLowerCase()
  if (name === 'combolbox' || name === '#32768') return 'list'
  return /tooltip|shadow/.test(name) ? 'decor' : 'other'
}

/** Un élément d'une fenêtre classique (pixels réels de l'écran). `aim` : où cliquer dedans. `list` : une liste déroulante. */
export interface NativeControl {
  rect: Rect
  aim: { x: number; y: number }
  list: boolean
}

/**
 * Les éléments où l'on peut cliquer ou écrire, par leur « classe » (en .NET : « WindowsForms10.COMBOBOX.app… »). Pas les onglets
 * (systabcontrol32) : cette fenêtre-là couvre toute la page, ses onglets se voient mieux sur la photo (snapTargets.ts).
 */
const CLICKABLE = /^(button|combobox|edit|listbox|syslistview32|systreeview32|msctls_trackbar32|richedit\w*)$/

/**
 * Les boutons, cases, listes et zones de texte d'une fenêtre classique de Windows (réglages d'un jeu, installateur…). Chacun est
 * une petite fenêtre dans la grande : on sait exactement où il est, sans rien demander au programme. Vide pour les fenêtres
 * « web » (Steam, Epic…) : tout y est dessiné dans une seule fenêtre.
 */
export function listNativeControls(hwnd: Hwnd): NativeControl[] {
  const found: { kind: string; rect: Rect }[] = []
  EnumChildWindows(
    hwnd,
    (child: Hwnd) => {
      if (!IsWindowVisible(child) || !IsWindowEnabled(child)) return true
      const name = getWindowClass(child).toLowerCase()
      const kind = /^windowsforms\d*\.([^.]+)\./.exec(name)?.[1] ?? name
      if (!CLICKABLE.test(kind)) return true
      const style = getStyle(child)
      if (kind === 'button' && (style & BS_TYPEMASK) === BS_GROUPBOX) return true
      if ((kind === 'edit' || kind.startsWith('richedit')) && style & ES_READONLY) return true
      const rect = getWindowRect(child)
      if (rect.right - rect.left >= 6 && rect.bottom - rect.top >= 6) found.push({ kind, rect })
      return true
    },
    0
  )
  const combos = found.filter((c) => c.kind === 'combobox')
  return found
    .filter((c) => c.kind === 'combobox' || !combos.some((box) => isInsideRect(c.rect, box.rect))) // (la zone de texte D'UNE liste)
    .map(({ kind, rect }) => {
      const height = rect.bottom - rect.top
      const y = Math.round((rect.top + rect.bottom) / 2)
      // Une liste déroulante : sur sa flèche, à droite. (Au milieu, certaines ne font que placer un curseur de texte)
      const x = kind === 'combobox' ? Math.round(rect.right - Math.min(height, rect.right - rect.left) / 2) : Math.round((rect.left + rect.right) / 2)
      return { rect, aim: { x, y }, list: kind === 'combobox' }
    })
}

function isInsideRect(inner: Rect, outer: Rect): boolean {
  return inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom
}

// ----------------------------------------------------------------------------
//  18. Un jeu qui tient l'écran à lui tout seul (voir gameScreen.ts)
// ----------------------------------------------------------------------------

/** Absente d'un Windows très ancien : on ne peut pas savoir, donc « non ». */
const CheckExclusiveOwnership = ((): (() => number) | null => {
  try {
    return gdi32.func('uint8 __stdcall D3DKMTCheckExclusiveOwnership()')
  } catch {
    return null
  }
})()

/**
 * Un programme tient-il un écran À LUI TOUT SEUL en ce moment (plein écran « exclusif ») ? Windows ne montre alors que lui : une
 * fenêtre posée par-dessus existe, mais personne ne la voit. (Réponse immédiate, sans rien demander au programme.)
 */
export function isScreenHeldExclusively(): boolean {
  return !!CheckExclusiveOwnership && CheckExclusiveOwnership() !== 0
}

/** Cette fenêtre couvre-t-elle tout son écran ? (à l'écran, pas réduite ; à quelques pixels près) */
export function coversItsScreen(hwnd: Hwnd): boolean {
  if (!isWindowShown(hwnd) || IsIconic(hwnd)) return false
  const monitor = getMonitorRectForWindow(hwnd)
  if (!monitor) return false
  const r = getWindowRect(hwnd)
  const slack = 2
  return r.left <= monitor.left + slack && r.top <= monitor.top + slack && r.right >= monitor.right - slack && r.bottom >= monitor.bottom - slack
}

/**
 * La fenêtre d'un autre programme répond-elle, en `ms` au plus ? C'est demandé dans un autre fil : Gamer Room ne l'attend jamais.
 * Oui : son programme tourne, et il a déjà lu ce que Windows lui avait envoyé avant.
 */
export function answersWithin(hwnd: Hwnd, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    SendMessageTimeoutW.async(hwnd, WM_NULL, 0, 0, SMTO_ABORTIFHUNG, ms, [0n], (error: unknown, result: number | bigint) =>
      resolve(!error && Number(result) !== 0)
    )
  })
}
