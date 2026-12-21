// La connexion de ce PC au compte Gamer Room, rangée dans userData/account.json.
// Le jeton de connexion et la clé du coffre y sont CHIFFRÉS par Windows (safeStorage : seule ta session Windows, sur
// ce PC, peut les relire). Ils ne vont jamais dans le journal ni dans Git. Si Windows ne sait pas chiffrer, rien
// n'est écrit : la connexion ne dure que jusqu'à la fermeture de Gamer Room.
// (Versions « …Async » de safeStorage : les autres vont disparaître d'Electron. Le fichier est lu une fois au
// démarrage, loadSession ; ensuite tout se lit en mémoire, et chaque écriture attend la précédente.)

import { safeStorage } from 'electron'
import { rm } from 'node:fs/promises'
import { readJson, userDataPath, writeJson } from '../jsonStore'

const FILE = 'account.json'

/** Ce PC, connecté au compte. */
export interface AccountSession {
  email: string
  pseudo: string
  /** Jeton de connexion (« grc_… »), envoyé à chaque demande au serveur. */
  token: string
  /** Clé du coffre (32 octets) : rouvre et referme le coffre sans redemander le mot de passe. */
  vaultKey: Buffer
  /** Le coffre tel qu'il est sur le serveur (texte JSON, fermé). */
  vault: string
  /** Empreinte du contenu déjà envoyé (vaultContent.ts) : rien à renvoyer s'il n'a pas changé. */
  syncedHash: string
}

interface StoredSession {
  email: string
  pseudo: string
  token: string
  vaultKey: string
  vault: string
  syncedHash: string
}

let session: AccountSession | null = null
/** Pourquoi on a été déconnecté (affiché dans les Paramètres jusqu'à la prochaine connexion). */
let notice: string | undefined
let loading: Promise<void> | null = null
/** Les écritures du fichier, l'une après l'autre (sinon une ancienne pourrait passer après une nouvelle). */
let writes: Promise<void> = Promise.resolve()

const lock = async (text: string): Promise<string> => (await safeStorage.encryptStringAsync(text)).toString('base64')
const unlock = async (text: string): Promise<string> => (await safeStorage.decryptStringAsync(Buffer.from(text, 'base64'))).result

/** Lit account.json (une seule fois, au démarrage). Tout ce qui touche au compte attend d'abord ceci. */
export function loadSession(): Promise<void> {
  loading ??= (async () => {
    const stored = readJson<Partial<StoredSession> | null>(FILE, null)
    if (!stored?.email || !stored.token || !stored.vaultKey || !stored.vault) return
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return
      session = {
        email: stored.email,
        pseudo: stored.pseudo ?? '',
        token: await unlock(stored.token),
        vaultKey: Buffer.from(await unlock(stored.vaultKey), 'base64'),
        vault: stored.vault,
        syncedHash: stored.syncedHash ?? ''
      }
    } catch {
      // (fichier copié depuis un autre PC ou une autre session Windows : illisible ici, on repart déconnecté)
      session = null
    }
  })()
  return loading
}

/** La connexion de ce PC au compte, ou null. */
export function getSession(): AccountSession | null {
  return session
}

/** Enregistre la connexion (en mémoire tout de suite, puis dans account.json si Windows sait chiffrer). */
export function saveSession(next: AccountSession): void {
  session = next
  notice = undefined
  writes = writes
    .then(async () => {
      if (session !== next || !(await safeStorage.isAsyncEncryptionAvailable())) return
      const stored: StoredSession = {
        email: next.email,
        pseudo: next.pseudo,
        token: await lock(next.token),
        vaultKey: await lock(next.vaultKey.toString('base64')),
        vault: next.vault,
        syncedHash: next.syncedHash
      }
      // (déjà remplacée, ou déconnecté, pendant le chiffrement : l'écriture suivante fera le travail)
      if (session === next) writeJson(FILE, stored)
    })
    .catch(() => console.warn('[compte] Connexion pas enregistrée sur le disque'))
}

/** Oublie la connexion de ce PC (l'identité des amis, elle, reste sur le PC). `why` : à dire au joueur. */
export function clearSession(why?: string): void {
  session = null
  notice = why
  writes = writes.then(() => rm(userDataPath(FILE), { force: true })).catch(() => undefined)
}

export function getNotice(): string | undefined {
  return notice
}
