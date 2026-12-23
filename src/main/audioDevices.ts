// Sorties du son de Windows (casque, enceintes, écran…) : les lister, choisir celle par défaut, et régler son volume.
// C'est ce que fait Windows dans Paramètres → Son → « Choisir où lire le son ».
//
// Comment ça marche ?
// -------------------
// Windows range ses sorties du son dans des objets « COM » (un vieux système de Windows où chaque objet a une
// liste de fonctions, sa « vtable »). Avec koffi, on lit cette liste et on appelle la fonction voulue par son
// numéro (voir callMethod). Les objets utilisés :
//   - MMDeviceEnumerator (officiel) : donne la liste des sorties et celle par défaut ;
//   - AudioEndpointVolume (officiel) : le volume (et la coupure du son) d'une sortie ;
//   - PolicyConfig (NON officiel, mais utilisé par tous les outils du genre depuis Windows 7, Windows le garde) :
//     change la sortie par défaut.
//
// Pourquoi pas dans windowManager.ts ? Ce fichier-là, c'est les processus et les fenêtres ; le son n'a rien à
// voir avec eux (un fichier = une responsabilité). Ce fichier n'importe rien d'Electron non plus.
//
// On ne change que la sortie « principale » (rôles Console et Multimédia), comme les Paramètres de Windows :
// la sortie « communications » (Discord, Teams…) reste celle choisie par le joueur.

import koffi, { type TypeObject } from 'koffi'
import type { AudioDevice, AudioVolume } from '@shared/types'
import { compareNames, t } from '@shared/i18n'

const ole32 = koffi.load('ole32.dll')

/** Identifiant unique d'un objet COM (16 octets), ex. BCDE0395-E52F-467C-8E3D-C4579291692E. */
const GUID = koffi.struct('AUDIO_GUID', {
  data1: 'uint32',
  data2: 'uint16',
  data3: 'uint16',
  data4: koffi.array('uint8', 8)
})
/** Nom d'une propriété d'un périphérique (ex. son nom lisible). */
const PROPERTYKEY = koffi.struct('AUDIO_PROPERTYKEY', { fmtid: GUID, pid: 'uint32' })

const CoInitializeEx = ole32.func('int32 __stdcall CoInitializeEx(void *reserved, uint32 mode)')
const CoCreateInstance = ole32.func(
  'int32 __stdcall CoCreateInstance(AUDIO_GUID *clsid, void *outer, uint32 context, AUDIO_GUID *iid, _Out_ void **object)'
)
const CoTaskMemFree = ole32.func('void __stdcall CoTaskMemFree(void *memory)')
const PropVariantClear = ole32.func('int32 __stdcall PropVariantClear(void *value)')

// Les fonctions des objets COM qu'on appelle (le 1er paramètre est toujours l'objet lui-même)
const Release = koffi.proto('uint32 __stdcall AudioRelease(void *self)')
const EnumAudioEndpoints = koffi.proto(
  'int32 __stdcall AudioEnumEndpoints(void *self, int32 flow, uint32 states, _Out_ void **collection)'
)
const GetDefaultAudioEndpoint = koffi.proto(
  'int32 __stdcall AudioGetDefault(void *self, int32 flow, int32 role, _Out_ void **device)'
)
const GetCount = koffi.proto('int32 __stdcall AudioGetCount(void *self, _Out_ uint32 *count)')
const Item = koffi.proto('int32 __stdcall AudioItem(void *self, uint32 index, _Out_ void **device)')
const OpenPropertyStore = koffi.proto('int32 __stdcall AudioOpenProps(void *self, uint32 access, _Out_ void **store)')
const GetId = koffi.proto('int32 __stdcall AudioGetId(void *self, _Out_ void **id)')
const GetValue = koffi.proto('int32 __stdcall AudioGetValue(void *self, AUDIO_PROPERTYKEY *key, void *value)')
const SetDefaultEndpoint = koffi.proto('int32 __stdcall AudioSetDefault(void *self, str16 deviceId, int32 role)')
const Activate = koffi.proto(
  'int32 __stdcall AudioActivate(void *self, AUDIO_GUID *iid, uint32 context, void *params, _Out_ void **object)'
)
const SetMasterVolumeLevelScalar = koffi.proto('int32 __stdcall AudioSetVolume(void *self, float level, void *context)')
const GetMasterVolumeLevelScalar = koffi.proto('int32 __stdcall AudioGetVolume(void *self, _Out_ float *level)')
const SetMute = koffi.proto('int32 __stdcall AudioSetMute(void *self, int32 mute, void *context)')
const GetMute = koffi.proto('int32 __stdcall AudioGetMute(void *self, _Out_ int32 *mute)')

// Numéro de chaque fonction dans la liste (vtable) de son objet. Les 3 premières (0, 1, 2) sont communes à
// tous les objets COM : QueryInterface, AddRef, Release.
const VT_RELEASE = 2
const VT_ENUM_ENDPOINTS = 3 // IMMDeviceEnumerator
const VT_GET_DEFAULT = 4 // IMMDeviceEnumerator
const VT_GET_COUNT = 3 // IMMDeviceCollection
const VT_ITEM = 4 // IMMDeviceCollection
const VT_OPEN_PROPS = 4 // IMMDevice
const VT_GET_ID = 5 // IMMDevice
const VT_GET_VALUE = 5 // IPropertyStore
const VT_SET_DEFAULT = 13 // IPolicyConfig
const VT_ACTIVATE = 3 // IMMDevice
const VT_SET_VOLUME = 7 // IAudioEndpointVolume : SetMasterVolumeLevelScalar
const VT_GET_VOLUME = 9 // IAudioEndpointVolume : GetMasterVolumeLevelScalar
const VT_SET_MUTE = 14 // IAudioEndpointVolume
const VT_GET_MUTE = 15 // IAudioEndpointVolume

const CLSCTX_ALL = 0x17
const COINIT_APARTMENTTHREADED = 0x2
const E_RENDER = 0 // sorties (pas les micros)
const DEVICE_STATE_ACTIVE = 0x1 // branchées et activées
const STGM_READ = 0
const VT_LPWSTR = 31 // type « texte » d'une PROPVARIANT
const ROLE_CONSOLE = 0
const ROLE_MULTIMEDIA = 1

/** Transforme "BCDE0395-E52F-…" en structure GUID. */
function guid(text: string): object {
  const hex = text.replace(/-/g, '')
  const data4: number[] = []
  for (let i = 16; i < 32; i += 2) data4.push(parseInt(hex.slice(i, i + 2), 16))
  return {
    data1: parseInt(hex.slice(0, 8), 16),
    data2: parseInt(hex.slice(8, 12), 16),
    data3: parseInt(hex.slice(12, 16), 16),
    data4
  }
}

const CLSID_MMDeviceEnumerator = guid('BCDE0395-E52F-467C-8E3D-C4579291692E')
const IID_IMMDeviceEnumerator = guid('A95664D2-9614-4F35-A746-DE8DB63617E6')
const CLSID_PolicyConfigClient = guid('870AF99C-171D-4F9E-AF0D-E63DF40C2BC9')
const IID_IPolicyConfig = guid('F8679F50-850A-41CF-9C72-430F290290C8')
const IID_IAudioEndpointVolume = guid('5CDF2C82-841E-4546-9722-0CF74078229A')
/** PKEY_Device_FriendlyName : le nom affiché par Windows, ex. « Casque (Razer Nari Ultimate - Game) ». */
const PKEY_Device_FriendlyName = { fmtid: guid('A45C254E-DF1C-4EFD-8020-67D146A850E0'), pid: 14 }

type ComObject = unknown

/** Appelle la fonction numéro `index` de l'objet COM `self`. */
function callMethod(self: ComObject, index: number, proto: TypeObject, ...args: unknown[]): number {
  const vtable = koffi.decode(self, 'void *')
  const fn = koffi.decode(vtable, index * 8, 'void *') // 8 octets par adresse (Windows 64 bits)
  return koffi.call(fn, proto, self, ...args)
}

/** Lâche un objet COM (Windows le libère quand plus personne ne l'utilise). */
function release(self: ComObject | null): void {
  if (self) callMethod(self, VT_RELEASE, Release)
}

/** Lève une erreur lisible si un appel Windows a échoué (code négatif). */
function check(hr: number, what: string): void {
  if (hr < 0) throw new Error(`${what} a échoué (code 0x${(hr >>> 0).toString(16)})`)
}

let comReady = false
/** COM doit être « allumé » une fois sur ce fil (Electron l'a souvent déjà fait : le code renvoyé l'indique). */
function ensureCom(): void {
  if (comReady) return
  CoInitializeEx(null, COINIT_APARTMENTTHREADED)
  comReady = true
}

/** Crée un objet COM. */
function create(clsid: object, iid: object, what: string): ComObject {
  ensureCom()
  const out: unknown[] = [null]
  check(CoCreateInstance(clsid, null, CLSCTX_ALL, iid, out), what)
  return out[0]
}

/** Identifiant d'un périphérique (texte), ex. "{0.0.0.00000000}.{2e963423-…}". */
function deviceId(device: ComObject): string {
  const out: unknown[] = [null]
  check(callMethod(device, VT_GET_ID, GetId, out), 'GetId')
  const id = koffi.decode(out[0], 'char16_t', -1) as string
  CoTaskMemFree(out[0]) // Windows a réservé ce texte pour nous : on le rend
  return id
}

/** Nom lisible d'un périphérique (celui des Paramètres de Windows). */
function deviceName(device: ComObject): string {
  const out: unknown[] = [null]
  if (callMethod(device, VT_OPEN_PROPS, OpenPropertyStore, STGM_READ, out) < 0) return t('Sortie inconnue')
  const store = out[0]
  // PROPVARIANT : 24 octets ; son type au début, et pour un texte, l'adresse du texte à l'octet 8
  const value = koffi.alloc('uint8', 24)
  try {
    koffi.encode(value, 'uint8', new Array(24).fill(0), 24)
    if (callMethod(store, VT_GET_VALUE, GetValue, PKEY_Device_FriendlyName, value) < 0) return t('Sortie inconnue')
    const type = koffi.decode(value, 'uint16') as number
    const name = type === VT_LPWSTR ? (koffi.decode(koffi.decode(value, 8, 'void *'), 'char16_t', -1) as string) : ''
    PropVariantClear(value)
    return name || t('Sortie inconnue')
  } finally {
    koffi.free(value)
    release(store)
  }
}

/** Les sorties du son branchées, avec celle utilisée en ce moment (`isDefault`). */
export function listAudioOutputs(): AudioDevice[] {
  const enumerator = create(CLSID_MMDeviceEnumerator, IID_IMMDeviceEnumerator, 'MMDeviceEnumerator')
  let collection: ComObject | null = null
  try {
    // La sortie par défaut (peut ne pas exister : aucune sortie branchée)
    let defaultId: string | null = null
    const def: unknown[] = [null]
    if (callMethod(enumerator, VT_GET_DEFAULT, GetDefaultAudioEndpoint, E_RENDER, ROLE_CONSOLE, def) >= 0) {
      defaultId = deviceId(def[0])
      release(def[0])
    }

    const out: unknown[] = [null]
    check(callMethod(enumerator, VT_ENUM_ENDPOINTS, EnumAudioEndpoints, E_RENDER, DEVICE_STATE_ACTIVE, out), 'EnumAudioEndpoints')
    collection = out[0]
    const count = [0]
    check(callMethod(collection, VT_GET_COUNT, GetCount, count), 'GetCount')

    const devices: AudioDevice[] = []
    for (let i = 0; i < count[0]; i++) {
      const item: unknown[] = [null]
      if (callMethod(collection, VT_ITEM, Item, i, item) < 0) continue
      try {
        const id = deviceId(item[0])
        devices.push({ id, name: deviceName(item[0]), isDefault: id === defaultId })
      } finally {
        release(item[0])
      }
    }
    return devices.sort((a, b) => compareNames(a.name, b.name))
  } finally {
    release(collection)
    release(enumerator)
  }
}

/** Fait sortir le son de Windows par ce périphérique (les jeux déjà lancés suivent en général tout seuls). */
export function setAudioOutput(id: string): void {
  const policy = create(CLSID_PolicyConfigClient, IID_IPolicyConfig, 'PolicyConfig')
  try {
    check(callMethod(policy, VT_SET_DEFAULT, SetDefaultEndpoint, id, ROLE_CONSOLE), 'SetDefaultEndpoint')
    check(callMethod(policy, VT_SET_DEFAULT, SetDefaultEndpoint, id, ROLE_MULTIMEDIA), 'SetDefaultEndpoint')
  } finally {
    release(policy)
  }
}

/**
 * Ouvre le réglage de volume de la sortie utilisée en ce moment, le passe à `use`, puis le relâche.
 * null s'il n'y a aucune sortie.
 */
function withDefaultVolume<T>(use: (volume: ComObject) => T): T | null {
  const enumerator = create(CLSID_MMDeviceEnumerator, IID_IMMDeviceEnumerator, 'MMDeviceEnumerator')
  let device: ComObject | null = null
  let volume: ComObject | null = null
  try {
    const out: unknown[] = [null]
    if (callMethod(enumerator, VT_GET_DEFAULT, GetDefaultAudioEndpoint, E_RENDER, ROLE_CONSOLE, out) < 0) return null
    device = out[0]
    const vol: unknown[] = [null]
    check(callMethod(device, VT_ACTIVATE, Activate, IID_IAudioEndpointVolume, CLSCTX_ALL, null, vol), 'Activate')
    volume = vol[0]
    return use(volume)
  } finally {
    release(volume)
    release(device)
    release(enumerator)
  }
}

/** Volume de la sortie actuelle : de 0 à 100, et le son est-il coupé ? null s'il n'y a aucune sortie. */
export function getAudioVolume(): AudioVolume | null {
  return withDefaultVolume((volume) => {
    const level = [0]
    check(callMethod(volume, VT_GET_VOLUME, GetMasterVolumeLevelScalar, level), 'GetMasterVolumeLevelScalar')
    const mute = [0]
    check(callMethod(volume, VT_GET_MUTE, GetMute, mute), 'GetMute')
    return { level: Math.round(level[0] * 100), muted: mute[0] !== 0 }
  })
}

/**
 * Règle le volume de la sortie actuelle (0 à 100). Monter le son le remet aussi (comme les touches du clavier) ;
 * le descendre à 0 ne le coupe pas. Renvoie le nouvel état.
 */
export function setAudioVolume(level: number): AudioVolume | null {
  const clamped = Math.min(100, Math.max(0, Math.round(level)))
  withDefaultVolume((volume) => {
    check(callMethod(volume, VT_SET_VOLUME, SetMasterVolumeLevelScalar, clamped / 100, null), 'SetMasterVolumeLevelScalar')
    if (clamped > 0) callMethod(volume, VT_SET_MUTE, SetMute, 0, null)
  })
  return getAudioVolume()
}

/** Coupe ou remet le son de la sortie actuelle. Renvoie le nouvel état. */
export function setAudioMuted(muted: boolean): AudioVolume | null {
  withDefaultVolume((volume) => check(callMethod(volume, VT_SET_MUTE, SetMute, muted ? 1 : 0, null), 'SetMute'))
  return getAudioVolume()
}

// ---------------------------------------------------------------------------------------------------------
//  Volume de chaque programme (le « Mélangeur de volume » de Windows) : menu Musique, musicVolume.ts
// ---------------------------------------------------------------------------------------------------------
//  Chaque programme qui joue du son a sa « session » sur la sortie du son, avec son propre volume (de 0 à 1),
//  en plus du volume général. On baisse celle de Spotify, Deezer, Apple Music… sans toucher au reste (jeu,
//  Discord, Gamer Room). Objets COM : IAudioSessionManager2 → liste des sessions → pour chacune, son processus
//  (IAudioSessionControl2) et son volume (ISimpleAudioVolume).
//  ⚠️ Windows RETIENT le volume d'un programme d'une fois sur l'autre : on note celui d'avant (`original`) pour
//  multiplier dessus, et le remettre quand Gamer Room se ferme (restoreProgramVolumes).
//  ⚠️ Sauf pour les programmes À NOUS (le navigateur à part de la musique sur le web, `isOwn`) : leur volume d'avant
//  compte pour 100 %. Windows retient UN volume pour tous les chrome.exe : après une fermeture brutale de Gamer Room
//  (sans restoreProgramVolumes), le volume baissé restait, était noté comme « celui d'avant », et la baisse suivante
//  se faisait par-dessus (55 % de 55 %… : la musique, et le Chrome du joueur, à 8 %).

const QueryInterface = koffi.proto('int32 __stdcall AudioQueryInterface(void *self, AUDIO_GUID *iid, _Out_ void **object)')
const GetSessionEnumerator = koffi.proto('int32 __stdcall AudioGetSessionEnum(void *self, _Out_ void **sessions)')
const GetSession = koffi.proto('int32 __stdcall AudioGetSession(void *self, int32 index, _Out_ void **session)')
const GetSessionCount = koffi.proto('int32 __stdcall AudioGetSessionCount(void *self, _Out_ int32 *count)')
const GetProcessId = koffi.proto('int32 __stdcall AudioGetProcessId(void *self, _Out_ uint32 *pid)')
const SetSessionVolume = koffi.proto('int32 __stdcall AudioSetSessionVolume(void *self, float level, void *context)')
const GetSessionVolume = koffi.proto('int32 __stdcall AudioGetSessionVolume(void *self, _Out_ float *level)')

const VT_QUERY_INTERFACE = 0
const VT_GET_SESSION_ENUMERATOR = 5 // IAudioSessionManager2
const VT_SESSION_COUNT = 3 // IAudioSessionEnumerator
const VT_GET_SESSION = 4 // IAudioSessionEnumerator
const VT_GET_PROCESS_ID = 14 // IAudioSessionControl2
const VT_SESSION_SET_VOLUME = 3 // ISimpleAudioVolume : SetMasterVolume
const VT_SESSION_GET_VOLUME = 4 // ISimpleAudioVolume : GetMasterVolume

const IID_IAudioSessionManager2 = guid('77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F')
const IID_IAudioSessionControl2 = guid('BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D')
const IID_ISimpleAudioVolume = guid('87CE5498-68D6-44E5-9215-6DA47EF883D8')

/** Volume de chaque processus AVANT qu'on y touche (pid → 0 à 1), pour multiplier dessus et le remettre. */
const original = new Map<number, number>()

/** Passe chaque session de son (processus + son volume) de la sortie actuelle à `use`. */
function forEachSession(use: (pid: number, volume: ComObject) => void): void {
  const enumerator = create(CLSID_MMDeviceEnumerator, IID_IMMDeviceEnumerator, 'MMDeviceEnumerator')
  let device: ComObject | null = null
  let manager: ComObject | null = null
  let sessions: ComObject | null = null
  try {
    const out: unknown[] = [null]
    if (callMethod(enumerator, VT_GET_DEFAULT, GetDefaultAudioEndpoint, E_RENDER, ROLE_MULTIMEDIA, out) < 0) return
    device = out[0]
    const mgr: unknown[] = [null]
    check(callMethod(device, VT_ACTIVATE, Activate, IID_IAudioSessionManager2, CLSCTX_ALL, null, mgr), 'Activate')
    manager = mgr[0]
    const list: unknown[] = [null]
    check(callMethod(manager, VT_GET_SESSION_ENUMERATOR, GetSessionEnumerator, list), 'GetSessionEnumerator')
    sessions = list[0]
    const count = [0]
    check(callMethod(sessions, VT_SESSION_COUNT, GetSessionCount, count), 'GetCount')
    for (let i = 0; i < count[0]; i++) {
      const session: unknown[] = [null]
      if (callMethod(sessions, VT_GET_SESSION, GetSession, i, session) < 0) continue
      const control2: unknown[] = [null]
      const simple: unknown[] = [null]
      try {
        if (callMethod(session[0], VT_QUERY_INTERFACE, QueryInterface, IID_IAudioSessionControl2, control2) < 0) continue
        const pid = [0]
        if (callMethod(control2[0], VT_GET_PROCESS_ID, GetProcessId, pid) < 0 || pid[0] === 0) continue
        if (callMethod(session[0], VT_QUERY_INTERFACE, QueryInterface, IID_ISimpleAudioVolume, simple) < 0) continue
        use(pid[0], simple[0])
      } finally {
        release(simple[0] ?? null)
        release(control2[0] ?? null)
        release(session[0])
      }
    }
  } finally {
    release(sessions)
    release(manager)
    release(device)
    release(enumerator)
  }
}

/**
 * Règle le volume des programmes choisis par `isTarget` (pid → oui / non) à `factor` (0 à 1) fois leur volume
 * d'avant. Les autres programmes ne sont pas touchés. `isOwn` : programmes de Gamer Room, dont le volume d'avant
 * compte pour 100 % (et qui sont remis à 100 % à la fermeture).
 */
export function setProgramVolumes(
  isTarget: (pid: number) => boolean,
  factor: number,
  isOwn: (pid: number) => boolean = () => false
): void {
  const level = Math.max(0, Math.min(1, factor))
  forEachSession((pid, volume) => {
    if (!isTarget(pid)) return
    if (!original.has(pid) && isOwn(pid)) original.set(pid, 1)
    if (!original.has(pid)) {
      const current = [1]
      callMethod(volume, VT_SESSION_GET_VOLUME, GetSessionVolume, current)
      original.set(pid, current[0])
    }
    callMethod(volume, VT_SESSION_SET_VOLUME, SetSessionVolume, (original.get(pid) ?? 1) * level, null)
  })
}

/** Remet le volume d'avant à chaque programme touché (Gamer Room se ferme). */
export function restoreProgramVolumes(): void {
  if (original.size === 0) return
  forEachSession((pid, volume) => {
    const before = original.get(pid)
    if (before !== undefined) callMethod(volume, VT_SESSION_SET_VOLUME, SetSessionVolume, before, null)
  })
  original.clear()
}
