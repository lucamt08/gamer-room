// Les calculs du compte Gamer Room, faits SUR CE PC : tout ce que le serveur des comptes ne doit jamais voir.
// Doc : docs/fonctionnalites/compte-gamer-room.md. Le serveur : server/comptes (son index.js décrit le même « contrat »).
//
//  - Le MOT DE PASSE ne part jamais sur Internet. Un calcul lent (scrypt, ~0,5 s, dans un autre fil) en tire :
//      la PREUVE (envoyée au serveur, qui n'en garde que l'empreinte) et la CLÉ DU MOT DE PASSE (jamais envoyée).
//    Le « sel » du calcul est fait de l'adresse e-mail : rien à demander au serveur avant.
//  - Le COFFRE garde la clé secrète des amis et la liste d'amis. Il est fermé (AES-256-GCM) par une CLÉ DU COFFRE
//    tirée au hasard ; elle-même est rangée DEUX fois dans le coffre, fermée par la clé du mot de passe, et par celle
//    du CODE DE SECOURS (deuxième clé, si le mot de passe est oublié). Le serveur garde le coffre fermé.
//
// Format du coffre (texte JSON) : { v: 1, pub, mdp, secours, contenu }
//   pub      = la clé publique des amis (pas secrète : c'est le code ami) ; dit si ce PC a la même identité
//   mdp      = la clé du coffre, fermée par la clé du mot de passe
//   secours  = la clé du coffre, fermée par la clé du code de secours
//   contenu  = le contenu (vaultContent.ts), compressé puis fermé par la clé du coffre
// Chaque partie fermée s'écrit « iv.boîte » (base64url) : 12 octets de hasard, puis le contenu chiffré et son sceau.

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomInt, scrypt } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'

/** L'adresse e-mail rangée toujours de la même façon (le serveur fait pareil). */
export function normalizeEmail(email: string): string {
  return email.normalize('NFC').trim().toLowerCase()
}

/** Une adresse qui a l'air d'en être une (le serveur revérifie). */
export function looksLikeEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export interface PasswordKeys {
  /** Envoyée au serveur (32 octets en base64url). */
  proof: string
  /** Ferme la clé du coffre. Jamais envoyée. */
  passwordKey: Buffer
}

/** Tire la preuve et la clé du mot de passe (calcul lent, dans un autre fil : Gamer Room ne se fige pas). */
export function deriveKeys(email: string, password: string): Promise<PasswordKeys> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFC'),
      `gamer-room/compte/v1/${normalizeEmail(email)}`,
      64,
      { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, master) => {
        if (error) return reject(error)
        resolve({
          proof: Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'gamer-room/preuve', 32)).toString('base64url'),
          passwordKey: Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'gamer-room/coffre', 32))
        })
      }
    )
  })
}

/** Lettres du code de secours : sans I, L, O, U, 0 ni 1 (trop faciles à confondre en recopiant). */
const RESCUE_LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'

/** Un nouveau code de secours : 20 lettres tirées au hasard, en 5 groupes de 4 (« K7QD-M2XP-… »). */
export function newRescueCode(): string {
  const letters = Array.from({ length: 20 }, () => RESCUE_LETTERS[randomInt(RESCUE_LETTERS.length)])
  return letters.join('').replace(/(.{4})(?!$)/g, '$1-')
}

/** La clé du code de secours (il a assez de hasard pour se passer du calcul lent). Espaces et tirets ignorés. */
export function rescueKey(email: string, code: string): Buffer {
  const clean = code.replace(/[\s-]/g, '').toUpperCase()
  return Buffer.from(hkdfSync('sha256', clean, `gamer-room/secours/v1/${normalizeEmail(email)}`, 'gamer-room/coffre', 32))
}

/** Ferme des octets avec une clé (AES-256-GCM). */
export function seal(key: Buffer, data: Buffer): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const box = Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()])
  return `${iv.toString('base64url')}.${box.toString('base64url')}`
}

/** Ouvre ce que seal() a fermé. Mauvaise clé ou texte abîmé : null. */
export function unseal(key: Buffer, text: string): Buffer | null {
  try {
    const [iv, box] = text.split('.').map((part) => Buffer.from(part, 'base64url'))
    if (!iv || !box || iv.length !== 12 || box.length < 16) return null
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(box.subarray(-16))
    return Buffer.concat([decipher.update(box.subarray(0, -16)), decipher.final()])
  } catch {
    return null
  }
}

export interface Vault {
  v: 1
  pub: string
  mdp: string
  secours: string
  contenu: string
}

/** Lit le texte d'un coffre. Illisible : null. */
export function parseVault(text: string): Vault | null {
  try {
    const vault = JSON.parse(text) as Partial<Vault>
    const parts = [vault.pub, vault.mdp, vault.secours, vault.contenu]
    if (vault.v !== 1 || parts.some((part) => typeof part !== 'string')) return null
    return vault as Vault
  } catch {
    return null
  }
}

/** Ferme un contenu (compressé d'abord : la liste d'amis tient mieux dans le coffre). */
export function sealContent(vaultKey: Buffer, content: unknown): string {
  return seal(vaultKey, deflateRawSync(Buffer.from(JSON.stringify(content))))
}

/** Ouvre le contenu d'un coffre. Mauvaise clé : null. */
export function unsealContent(vaultKey: Buffer, vault: Vault): unknown {
  const packed = unseal(vaultKey, vault.contenu)
  if (!packed) return null
  try {
    return JSON.parse(inflateRawSync(packed).toString('utf8'))
  } catch {
    return null
  }
}

/** Un coffre tout neuf : `vaultKey` (32 octets au hasard) fermée par le mot de passe ET par le code de secours. */
export function buildVault(pub: string, content: unknown, vaultKey: Buffer, passwordKey: Buffer, rescue: Buffer): string {
  const vault: Vault = {
    v: 1,
    pub,
    mdp: seal(passwordKey, vaultKey),
    secours: seal(rescue, vaultKey),
    contenu: sealContent(vaultKey, content)
  }
  return JSON.stringify(vault)
}

/** La clé du coffre, avec la clé du mot de passe (`by: 'mdp'`) ou celle du code de secours. Mauvaise clé : null. */
export function openVaultKey(vault: Vault, key: Buffer, by: 'mdp' | 'secours'): Buffer | null {
  const vaultKey = unseal(key, vault[by])
  return vaultKey?.length === 32 ? vaultKey : null
}
