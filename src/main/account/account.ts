// Le compte Gamer Room de ce PC (FACULTATIF) : le créer, s'y connecter, mot de passe oublié, nouveau mot de passe,
// nouveau code de secours, se déconnecter, l'effacer. Doc : docs/fonctionnalites/compte-gamer-room.md.
//
// Ce qu'il apporte : la clé secrète des amis et la liste d'amis, gardées dans un COFFRE fermé sur ce PC
// (accountCrypto.ts), qu'un autre PC (ou Gamer Room réinstallée) retrouve avec l'e-mail et le mot de passe.
// Le serveur (server/comptes) garde le coffre sans pouvoir l'ouvrir.
//
// L'interface avance un pas à la fois (runAccountAction) ; ce qui est en cours (inscription qui attend son code,
// mot de passe oublié…) reste ici, en mémoire seulement. Le mot de passe et le code de secours ne sont JAMAIS gardés
// ni écrits dans le journal : on n'en garde que les clés qui en sont tirées, le temps de finir.
//
// Se connecter sur un PC qui a une AUTRE identité d'amis : l'identité du compte prend sa place (copie de l'ancienne
// gardée, *.avant-compte.json), et Gamer Room redémarre (les amis, la voix et le carnet ont démarré avec l'ancienne).
// Si ce PC avait des amis, on demande d'abord (« replace »).

import { app } from 'electron'
import { randomBytes } from 'node:crypto'
import type { AccountAction, AccountReply } from '@shared/types'
import { later, t } from '@shared/i18n'
import { cleanName, getIdentity, setMyName } from '../social/identity'
import { replaceFriends } from '../social/friendsStore'
import { friendsReplaced } from '../social/friends'
import { AccountServerError, askAccountServer } from './accountApi'
import {
  buildVault,
  deriveKeys,
  looksLikeEmail,
  newRescueCode,
  normalizeEmail,
  openVaultKey,
  parseVault,
  rescueKey,
  seal,
  sealContent,
  unsealContent,
  type Vault
} from './accountCrypto'
import { announceAccountStatus } from './accountStatus'
import { clearSession, getSession, loadSession, saveSession } from './accountStore'
import { exclusive, freezeAccountSync, scheduleAccountSync } from './accountSync'
import { contentHash, currentContent, installContent, mergedFriends, parseContent, publicKeyOf, type VaultContent } from './vaultContent'

interface Profile {
  email: string
  pseudo: string
}

/** Ce qui est en cours (un seul à la fois). */
type Pending =
  | { kind: 'signup'; email: string; pseudo: string; proof: string; vault: string; vaultKey: Buffer; syncedHash: string; rescueCode: string }
  | { kind: 'forgot'; email: string }
  | { kind: 'forgot-new'; email: string; reprise: string; vault: Vault }
  /** Connecté, mais le compte a une autre identité d'amis que ce PC : on attend la réponse du joueur. */
  | { kind: 'replace'; email: string; token: string; pseudo: string; vault: string; vaultKey: Buffer; content: VaultContent }

let pending: Pending | null = null
/** Gamer Room va redémarrer : plus rien ne se fait. */
let restarting = false

const MIN_PASSWORD = 8

const fail = (message: string): AccountReply => ({ ok: false, message })

/** Le pseudo tel que le serveur l'accepte (2 à 24 caractères). */
function checkPseudo(pseudo: string): string | null {
  const clean = cleanName(pseudo)
  return [...clean].length >= 2 ? clean : null
}

function checkPassword(password: string): string | null {
  if ([...password].length < MIN_PASSWORD) return t('Le mot de passe doit faire au moins {min} caractères.', { min: MIN_PASSWORD })
  if (password.length > 200) return t('Ce mot de passe est trop long.')
  return null
}

/** Notre clé publique d'amis (notre code ami). */
const myPublicKey = (): string => getIdentity().publicKey

/** Redémarre Gamer Room (après avoir mis l'identité du compte sur ce PC). */
function restartSoon(): void {
  restarting = true
  freezeAccountSync()
  console.log('[compte] Identité du compte mise sur ce PC : Gamer Room redémarre')
  setTimeout(() => {
    // (en développement, « npm run dev » s'arrête avec l'appli : il faut la relancer à la main)
    if (app.isPackaged) app.relaunch()
    else console.log('[compte] En développement : relance « npm run dev »')
    app.quit()
  }, 2_500)
}

/**
 * Fin commune d'une connexion (connexion, ou mot de passe oublié avec le code de secours) : on a le jeton, le coffre
 * et sa clé. Même identité que ce PC : les amis des deux côtés sont gardés. Autre identité : elle remplace celle de
 * ce PC, et Gamer Room redémarre (en demandant d'abord si ce PC avait des amis).
 */
function finishSignIn(email: string, token: string, profile: Profile, vaultText: string, vaultKey: Buffer, content: VaultContent): AccountReply {
  const local = currentContent()
  if (content.secretKey === local.secretKey) {
    saveSession({ email, pseudo: profile.pseudo, token, vaultKey, vault: vaultText, syncedHash: contentHash(content) })
    replaceFriends(mergedFriends(content.friends, local.friends))
    if (content.name) setMyName(content.name)
    friendsReplaced()
    scheduleAccountSync(0)
    return { ok: true, next: 'done' }
  }
  if (local.friends.length > 0) {
    pending = { kind: 'replace', email, token, pseudo: profile.pseudo, vault: vaultText, vaultKey, content }
    return { ok: true, next: 'replace', localFriends: local.friends.length, accountFriends: content.friends.length }
  }
  return installAccountIdentity(email, token, profile.pseudo, vaultText, vaultKey, content)
}

function installAccountIdentity(email: string, token: string, pseudo: string, vault: string, vaultKey: Buffer, content: VaultContent): AccountReply {
  saveSession({ email, pseudo, token, vaultKey, vault, syncedHash: contentHash(content) })
  installContent(content)
  restartSoon()
  return { ok: true, next: 'restart' }
}

/** Ouvre le contenu d'un coffre avec sa clé. */
function openContent(vault: Vault, vaultKey: Buffer): VaultContent | null {
  const content = parseContent(unsealContent(vaultKey, vault))
  // (la clé publique en clair doit être celle du contenu : sinon le coffre a été abîmé)
  return content && publicKeyOf(content) === vault.pub ? content : null
}

const BROKEN_VAULT = later('Le coffre de ton compte est illisible. Utilise « Mot de passe oublié » pour le refaire.')

async function step(action: AccountAction): Promise<AccountReply> {
  if (restarting) return fail(t('Gamer Room redémarre…'))
  const session = getSession()

  switch (action.kind) {
    case 'cancel': {
      // (une connexion acceptée par le serveur mais refusée par le joueur : on la ferme aussi là-bas)
      if (pending?.kind === 'replace') void askAccountServer('POST', '/deconnexion', undefined, pending.token).catch(() => undefined)
      pending = null
      return { ok: true, next: 'done' }
    }

    case 'signup': {
      if (session) return fail(t('Ce PC est déjà connecté à un compte.'))
      const email = normalizeEmail(action.email)
      if (!looksLikeEmail(email)) return fail(t("Cette adresse e-mail n'a pas l'air complète."))
      const pseudo = checkPseudo(action.pseudo)
      if (!pseudo) return fail(t('Ton pseudo doit faire au moins 2 caractères.'))
      const weak = checkPassword(action.password)
      if (weak) return fail(weak)
      const keys = await deriveKeys(email, action.password)
      const rescueCode = newRescueCode()
      const vaultKey = randomBytes(32)
      const content = { ...currentContent(), name: pseudo }
      const vault = buildVault(publicKeyOf(content), content, vaultKey, keys.passwordKey, rescueKey(email, rescueCode))
      await askAccountServer('POST', '/inscription', { email, preuve: keys.proof, pseudo, coffre: vault })
      pending = { kind: 'signup', email, pseudo, proof: keys.proof, vault, vaultKey, syncedHash: contentHash(content), rescueCode }
      return { ok: true, next: 'code', email }
    }

    case 'resend-code': {
      if (pending?.kind === 'signup') {
        const { email, proof, pseudo, vault } = pending
        await askAccountServer('POST', '/inscription', { email, preuve: proof, pseudo, coffre: vault })
        return { ok: true, next: 'code', email }
      }
      if (pending?.kind === 'forgot') {
        await askAccountServer('POST', '/oubli', { email: pending.email })
        return { ok: true, next: 'code', email: pending.email }
      }
      return fail(t('Recommence depuis le début.'))
    }

    case 'signup-code': {
      if (pending?.kind !== 'signup') return fail(t('Recommence la création du compte.'))
      const signup = pending
      const answer = await askAccountServer<{ jeton: string; compte: Profile }>('POST', '/inscription/code', {
        email: signup.email,
        code: action.code.replace(/\D/g, '')
      })
      pending = null
      saveSession({
        email: signup.email,
        pseudo: answer.compte.pseudo,
        token: answer.jeton,
        vaultKey: signup.vaultKey,
        vault: signup.vault,
        syncedHash: signup.syncedHash
      })
      setMyName(signup.pseudo)
      scheduleAccountSync()
      // Le code de secours est montré UNE fois, puis oublié
      return { ok: true, next: 'rescue', rescueCode: signup.rescueCode }
    }

    case 'login': {
      if (session) return fail(t('Ce PC est déjà connecté à un compte.'))
      const email = normalizeEmail(action.email)
      if (!looksLikeEmail(email)) return fail(t("Cette adresse e-mail n'a pas l'air complète."))
      if (!action.password) return fail(t('Écris ton mot de passe.'))
      const keys = await deriveKeys(email, action.password)
      const answer = await askAccountServer<{ jeton: string; compte: Profile; coffre: string }>('POST', '/connexion', {
        email,
        preuve: keys.proof
      })
      const vault = parseVault(answer.coffre)
      const vaultKey = vault && openVaultKey(vault, keys.passwordKey, 'mdp')
      const content = vault && vaultKey && openContent(vault, vaultKey)
      if (!vault || !vaultKey || !content) {
        void askAccountServer('POST', '/deconnexion', undefined, answer.jeton).catch(() => undefined)
        return fail(t(BROKEN_VAULT))
      }
      return finishSignIn(email, answer.jeton, answer.compte, answer.coffre, vaultKey, content)
    }

    case 'replace': {
      if (pending?.kind !== 'replace') return fail(t('Recommence la connexion.'))
      const { email, token, pseudo, vault, vaultKey, content } = pending
      pending = null
      if (!action.accept) {
        void askAccountServer('POST', '/deconnexion', undefined, token).catch(() => undefined)
        return { ok: true, next: 'done' }
      }
      return installAccountIdentity(email, token, pseudo, vault, vaultKey, content)
    }

    case 'forgot': {
      if (session) return fail(t('Ce PC est déjà connecté à un compte.'))
      const email = normalizeEmail(action.email)
      if (!looksLikeEmail(email)) return fail(t("Cette adresse e-mail n'a pas l'air complète."))
      await askAccountServer('POST', '/oubli', { email })
      pending = { kind: 'forgot', email }
      return { ok: true, next: 'code', email }
    }

    case 'forgot-code': {
      if (pending?.kind !== 'forgot') return fail(t('Recommence depuis « Mot de passe oublié ».'))
      const email = pending.email
      const answer = await askAccountServer<{ reprise: string; coffre: string }>('POST', '/oubli/code', {
        email,
        code: action.code.replace(/\D/g, '')
      })
      const vault = parseVault(answer.coffre)
      // (coffre illisible : on le refera à neuf avec l'identité de ce PC, comme sans code de secours)
      const safeVault: Vault = vault ?? { v: 1, pub: '', mdp: '', secours: '', contenu: '' }
      pending = { kind: 'forgot-new', email, reprise: answer.reprise, vault: safeVault }
      return { ok: true, next: 'new-password', sameIdentity: safeVault.pub === myPublicKey() }
    }

    case 'forgot-finish': {
      if (pending?.kind !== 'forgot-new') return fail(t('Recommence depuis « Mot de passe oublié ».'))
      const { email, reprise, vault } = pending
      const weak = checkPassword(action.password)
      if (weak) return fail(weak)
      const keys = await deriveKeys(email, action.password)

      if (action.rescueCode.trim()) {
        // Avec le code de secours : le même coffre, rouvert, puis refermé avec le nouveau mot de passe
        const vaultKey = vault.pub ? openVaultKey(vault, rescueKey(email, action.rescueCode), 'secours') : null
        const content = vaultKey && openContent(vault, vaultKey)
        if (!vaultKey || !content) {
          return { ok: false, code: 'secours', message: t("Ce code de secours n'ouvre pas le coffre. Vérifie-le, ou continue sans lui.") }
        }
        const next = JSON.stringify({ ...vault, mdp: seal(keys.passwordKey, vaultKey) } satisfies Vault)
        const answer = await askAccountServer<{ jeton: string; compte: Profile; coffre: string }>('POST', '/oubli/nouveau', {
          email,
          reprise,
          preuve: keys.proof,
          coffre: next
        })
        pending = null
        return finishSignIn(email, answer.jeton, answer.compte, next, vaultKey, content)
      }

      // Sans code de secours : un coffre tout neuf avec l'identité et les amis de CE PC (et un nouveau code)
      const rescueCode = newRescueCode()
      const vaultKey = randomBytes(32)
      const content = currentContent()
      const next = buildVault(publicKeyOf(content), content, vaultKey, keys.passwordKey, rescueKey(email, rescueCode))
      const answer = await askAccountServer<{ jeton: string; compte: Profile; coffre: string }>('POST', '/oubli/nouveau', {
        email,
        reprise,
        preuve: keys.proof,
        coffre: next
      })
      pending = null
      saveSession({ email, pseudo: answer.compte.pseudo, token: answer.jeton, vaultKey, vault: next, syncedHash: contentHash(content) })
      return { ok: true, next: 'rescue', rescueCode }
    }

    case 'change-password': {
      if (!session) return fail(t("Ce PC n'est pas connecté à un compte."))
      const weak = checkPassword(action.newPassword)
      if (weak) return fail(weak)
      const vault = parseVault(session.vault)
      if (!vault) return fail(t(BROKEN_VAULT))
      const oldKeys = await deriveKeys(session.email, action.oldPassword)
      const newKeys = await deriveKeys(session.email, action.newPassword)
      const content = currentContent()
      const next = JSON.stringify({
        ...vault,
        mdp: seal(newKeys.passwordKey, session.vaultKey),
        contenu: sealContent(session.vaultKey, content)
      } satisfies Vault)
      await askAccountServer('POST', '/mot-de-passe', { preuve: oldKeys.proof, nouvellePreuve: newKeys.proof, coffre: next }, session.token)
      saveSession({ ...session, vault: next, syncedHash: contentHash(content) })
      return { ok: true, next: 'done' }
    }

    case 'new-rescue-code': {
      if (!session) return fail(t("Ce PC n'est pas connecté à un compte."))
      const vault = parseVault(session.vault)
      if (!vault) return fail(t(BROKEN_VAULT))
      const rescueCode = newRescueCode()
      const content = currentContent()
      const next = JSON.stringify({
        ...vault,
        secours: seal(rescueKey(session.email, rescueCode), session.vaultKey),
        contenu: sealContent(session.vaultKey, content)
      } satisfies Vault)
      await askAccountServer('PUT', '/moi', { coffre: next }, session.token)
      saveSession({ ...session, vault: next, syncedHash: contentHash(content) })
      return { ok: true, next: 'rescue', rescueCode }
    }

    case 'logout': {
      if (session) await askAccountServer('POST', '/deconnexion', undefined, session.token).catch(() => undefined)
      clearSession()
      return { ok: true, next: 'done' }
    }

    case 'delete': {
      if (!session) return fail(t("Ce PC n'est pas connecté à un compte."))
      const keys = await deriveKeys(session.email, action.password)
      await askAccountServer('DELETE', '/moi', { preuve: keys.proof }, session.token)
      clearSession()
      return { ok: true, next: 'done' }
    }
  }
}

/** Un pas demandé par l'interface (Paramètres › Comptes). Les erreurs deviennent une phrase pour le joueur. */
export async function runAccountAction(action: AccountAction): Promise<AccountReply> {
  try {
    await loadSession()
    return await exclusive(() => step(action))
  } catch (error) {
    if (error instanceof AccountServerError) {
      // Ce PC déconnecté par le serveur pendant qu'on était connecté : on l'oublie ici aussi
      if (error.code === 'deconnecte' && getSession()) clearSession()
      return { ok: false, code: error.code, message: error.message, triesLeft: error.triesLeft }
    }
    console.warn(`[compte] Demande « ${action.kind} » ratée :`, error instanceof Error ? error.message : 'erreur')
    return fail(t("Ça n'a pas marché. Réessaie dans un moment."))
  } finally {
    announceAccountStatus()
  }
}
