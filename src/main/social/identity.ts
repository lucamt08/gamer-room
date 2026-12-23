// Notre identité pour les amis et la partie vocale : une « carte d'identité numérique » créée à la première
// ouverture, sans compte ni mot de passe (voir docs/fonctionnalites/amis-et-partie-vocale.md).
//
//  - Une CLÉ SECRÈTE (32 octets tirés au hasard) : elle prouve que nos messages viennent bien de nous (signature)
//    et sert à les chiffrer. Elle ne quitte JAMAIS ce PC en clair : rangée dans userData/social-identity.json, jamais
//    dans Git, jamais envoyée à personne (règle 1 du CLAUDE.md, comme la clé SteamGridDB). Seule exception : avec un
//    compte Gamer Room (facultatif, main/account/), elle part dans un COFFRE fermé sur ce PC, que le serveur ne peut
//    pas ouvrir ; un autre PC du joueur le rouvre avec son mot de passe.
//  - La CLÉ PUBLIQUE, calculée à partir de la secrète : c'est notre identité visible. Écrite en « npub1… »
//    (format du réseau Nostr), c'est notre CODE PERMANENT, à donner aux amis pour qu'ils nous ajoutent. Trop long
//    à dicter : le plus souvent on passe par un code à 6 chiffres (inviteCode.ts).
//  - Notre pseudo (le nom de la session Windows au départ, modifiable dans le menu « Partie vocale » → Mon profil).

import { userInfo } from 'node:os'
import { generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import * as nip19 from 'nostr-tools/nip19'
import { readJson, writeJson } from '../jsonStore'
import { t } from '@shared/i18n'

const FILE = 'social-identity.json'
const MAX_NAME = 24

interface StoredIdentity {
  /** Clé secrète en hexadécimal (64 caractères). */
  secretKey: string
  name: string
}

export interface Identity {
  secretKey: Uint8Array
  /** Clé publique en hexadécimal (64 caractères) : notre identité. */
  publicKey: string
  /** La même, en code permanent lisible (« npub1… »). */
  code: string
  name: string
}

let identity: Identity | null = null
/** L'identité du fichier a été remplacée (compte Gamer Room) : Gamer Room redémarre, plus rien ne s'écrit. */
let replaced = false

function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex')
}

function fromHex(hex: string): Uint8Array {
  return new Uint8Array(Buffer.from(hex, 'hex'))
}

/** Pseudo propre : sans retour à la ligne ni espaces autour, 24 caractères au plus. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME)
}

function defaultName(): string {
  try {
    return cleanName(userInfo().username) || t('Joueur')
  } catch {
    return t('Joueur')
  }
}

/** Notre identité (créée et enregistrée la toute première fois). */
export function getIdentity(): Identity {
  if (identity) return identity
  let stored = readJson<StoredIdentity | null>(FILE, null)
  if (!stored || !/^[0-9a-f]{64}$/.test(stored.secretKey ?? '')) {
    stored = { secretKey: toHex(generateSecretKey()), name: defaultName() }
    writeJson(FILE, stored)
    console.log('[amis] Nouvelle identité créée')
  }
  const secretKey = fromHex(stored.secretKey)
  const publicKey = getPublicKey(secretKey)
  identity = { secretKey, publicKey, code: nip19.npubEncode(publicKey), name: cleanName(stored.name) || defaultName() }
  return identity
}

/** Prévenu quand notre pseudo change (le compte Gamer Room le recopie dans son coffre : main/account/). */
const listeners = new Set<() => void>()
export function onIdentityChange(listener: () => void): void {
  listeners.add(listener)
}

/** Change notre pseudo (enregistré). */
export function setMyName(name: string): void {
  const me = getIdentity()
  const clean = cleanName(name)
  if (!clean || clean === me.name || replaced) return
  me.name = clean
  writeJson(FILE, { secretKey: toHex(me.secretKey), name: clean } satisfies StoredIdentity)
  for (const listener of listeners) listener()
}

/**
 * Notre identité telle qu'elle va dans le coffre du compte Gamer Room (main/account/vaultContent.ts) : clé secrète
 * en hexadécimal et pseudo. Le coffre est fermé SUR CE PC avant de partir : le serveur ne voit jamais la clé.
 */
export function exportIdentity(): { secretKey: string; name: string } {
  const me = getIdentity()
  return { secretKey: toHex(me.secretKey), name: me.name }
}

/**
 * Remplace l'identité de CE PC par celle d'un compte (connexion sur un autre PC). Une copie de l'ancienne est gardée
 * (social-identity.avant-compte.json). L'identité déjà chargée ne change PAS : les amis, la voix et le carnet ont
 * démarré avec elle, Gamer Room doit donc redémarrer juste après (main/account/account.ts).
 */
export function replaceIdentityFile(secretKey: string, name: string): void {
  if (!/^[0-9a-f]{64}$/.test(secretKey)) throw new Error(t('Clé secrète mal formée'))
  replaced = true
  const old = readJson<StoredIdentity | null>(FILE, null)
  if (old) writeJson('social-identity.avant-compte.json', old)
  writeJson(FILE, { secretKey, name: cleanName(name) || defaultName() } satisfies StoredIdentity)
}

/**
 * Lit un code permanent collé par le joueur (« npub1… », avec ou sans « nostr: » devant, espaces tolérés).
 * Renvoie la clé publique en hexadécimal, ou null si le code n'est pas valable.
 */
export function parseFriendCode(text: string): string | null {
  const code = text.replace(/\s+/g, '').replace(/^nostr:/i, '').toLowerCase()
  try {
    const decoded = nip19.decode(code)
    if (decoded.type === 'npub') return decoded.data
    if (decoded.type === 'nprofile') return decoded.data.pubkey
  } catch {
    // (code mal recopié)
  }
  return null
}
