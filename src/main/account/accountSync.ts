// Garder le coffre du compte Gamer Room à jour, dans les deux sens, sans rien demander au joueur :
//  - un ami ajouté ou retiré, un pseudo changé sur CE PC → le coffre est refermé avec la nouvelle liste et renvoyé
//    (5 s après le dernier changement : plusieurs changements d'un coup ne partent qu'une fois) ;
//  - au démarrage, toutes les 30 min et à l'ouverture de Paramètres › Comptes, on regarde si un AUTRE PC du compte a changé le coffre : sa liste d'amis
//    arrive ici (mêlée à la nôtre si on avait aussi des changements pas encore envoyés).
// Internet coupé ou serveur en panne : on réessaie 2 min plus tard. Ce PC déconnecté par le serveur (mot de passe
// changé ailleurs…) : on oublie la connexion et on le dit dans les Paramètres.

import { cleanName, exportIdentity, onIdentityChange, setMyName } from '../social/identity'
import { onFriendsChange, replaceFriends } from '../social/friendsStore'
import { friendsReplaced } from '../social/friends'
import { AccountServerError, askAccountServer } from './accountApi'
import { parseVault, sealContent, unsealContent } from './accountCrypto'
import { announceAccountStatus } from './accountStatus'
import { clearSession, getSession, loadSession, saveSession } from './accountStore'
import { contentHash, currentContent, mergedFriends, parseContent } from './vaultContent'
import { t } from '@shared/i18n'

const PUSH_DELAY_MS = 5_000
const RETRY_MS = 2 * 60_000
const PULL_EVERY_MS = 30 * 60_000

let timer: ReturnType<typeof setTimeout> | null = null
/** Regarder aussi le coffre du serveur au prochain passage (démarrage, toutes les 30 min). */
let pullWanted = false
/** Quand on a regardé le coffre du serveur pour la dernière fois. */
let lastPull = 0
/** Gamer Room redémarre avec une autre identité : plus rien ne doit partir (ce serait l'ancienne). */
let frozen = false

/** Le pseudo est-il acceptable pour le serveur (2 à 24 caractères) ? Sinon, il reste seulement dans le coffre. */
const serverAcceptsPseudo = (name: string): boolean => [...name].length >= 2 && [...name].length <= 24

/**
 * Une seule chose à la fois touche au coffre (envoi automatique, nouveau mot de passe, nouveau code de secours…).
 * Sinon un envoi parti avec l'ANCIEN coffre pourrait arriver après le nouveau mot de passe, et le coffre du serveur
 * ne s'ouvrirait plus avec lui.
 */
let queue: Promise<unknown> = Promise.resolve()
export function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job)
  queue = next.catch(() => undefined)
  return next
}

export function freezeAccountSync(): void {
  frozen = true
  if (timer) clearTimeout(timer)
  timer = null
}

/** Renvoie le coffre bientôt (s'il a changé). `pull` : regarder d'abord celui du serveur. */
export function scheduleAccountSync(delay = PUSH_DELAY_MS, pull = false): void {
  if (frozen || !getSession()) return
  if (pull) pullWanted = true
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void syncNow()
  }, delay)
  announceAccountStatus()
}

function syncNow(): Promise<void> {
  return exclusive(syncInQueue)
}

async function syncInQueue(): Promise<void> {
  const pull = pullWanted
  pullWanted = false
  if (pull) lastPull = Date.now()
  try {
    if (pull) await pullFromServer()
    await pushToServer()
  } catch (error) {
    if (error instanceof AccountServerError && error.status === 401) {
      clearSession(t('Ce PC a été déconnecté de ton compte (mot de passe changé, ou connexion trop ancienne) : reconnecte-toi.'))
    } else {
      if (pull) pullWanted = true
      console.warn(`[compte] Coffre pas encore à jour (${error instanceof AccountServerError ? error.code : 'erreur'}) : nouvel essai dans 2 min`)
      if (!timer) scheduleAccountSync(RETRY_MS)
    }
  } finally {
    announceAccountStatus()
  }
}

/** Envoie le coffre refermé avec ce que ce PC a maintenant, s'il a changé depuis le dernier envoi. */
async function pushToServer(): Promise<void> {
  const session = getSession()
  if (!session || frozen) return
  const content = currentContent()
  const hash = contentHash(content)
  if (hash === session.syncedHash) return
  const vault = parseVault(session.vault)
  if (!vault) throw new Error('coffre illisible')
  const next = JSON.stringify({ ...vault, contenu: sealContent(session.vaultKey, content) })
  const body: { coffre: string; pseudo?: string } = { coffre: next }
  if (serverAcceptsPseudo(content.name)) body.pseudo = content.name
  const answer = await askAccountServer<{ compte: { pseudo: string } }>('PUT', '/moi', body, session.token)
  // (déconnecté, ou autre compte, pendant l'envoi : rien à noter)
  if (getSession() !== session || frozen) return
  saveSession({ ...session, vault: next, syncedHash: hash, pseudo: answer.compte.pseudo })
}

/** Regarde si un autre PC du compte a changé le coffre ; si oui, prend sa liste d'amis et son pseudo. */
async function pullFromServer(): Promise<void> {
  const session = getSession()
  if (!session || frozen) return
  const answer = await askAccountServer<{ compte: { pseudo: string }; coffre: string }>('GET', '/moi', undefined, session.token)
  if (getSession() !== session || frozen) return
  if (answer.coffre === session.vault) return
  const vault = parseVault(answer.coffre)
  const content = vault ? parseContent(unsealContent(session.vaultKey, vault)) : null
  // Coffre qu'on ne sait plus ouvrir, ou autre identité (mot de passe oublié sans code de secours, sur un autre PC)
  if (!content || content.secretKey !== exportIdentity().secretKey) {
    clearSession(t('Ton compte a changé sur un autre PC : reconnecte-toi pour le retrouver ici.'))
    return
  }
  const local = currentContent()
  const localChanged = contentHash(local) !== session.syncedHash
  // (noté AVANT de changer la liste : sinon ce changement serait renvoyé tel quel)
  saveSession({ ...session, vault: answer.coffre, syncedHash: contentHash(content), pseudo: answer.compte.pseudo })
  replaceFriends(localChanged ? mergedFriends(content.friends, local.friends) : content.friends)
  if (!localChanged && content.name) setMyName(cleanName(content.name))
  friendsReplaced()
}

/** Paramètres › Comptes ouvert : on regarde tout de suite si un autre PC a changé le coffre (une fois par minute au plus). */
export function refreshAccountSoon(): void {
  if (Date.now() - lastPull > 60_000) scheduleAccountSync(0, true)
}

/** Démarrage de Gamer Room : suivre les changements des amis et du pseudo, et regarder le coffre de temps en temps. */
export function startAccountSync(): void {
  onFriendsChange(() => scheduleAccountSync())
  onIdentityChange(() => scheduleAccountSync())
  void loadSession().then(announceAccountStatus)
  setTimeout(() => void loadSession().then(() => scheduleAccountSync(0, true)), 15_000)
  setInterval(() => scheduleAccountSync(0, true), PULL_EVERY_MS)
}
