// Ce que le coffre du compte Gamer Room garde : la clé secrète des amis, le pseudo, la liste d'amis.
// Avec ça, un autre PC (ou Gamer Room réinstallée) retrouve la même identité pour les amis ET la même liste.
// Le coffre est fermé sur ce PC avant de partir (accountCrypto.ts) : le serveur ne voit rien de tout ça.

import { createHash } from 'node:crypto'
import { getPublicKey } from 'nostr-tools/pure'
import { cleanName, exportIdentity, replaceIdentityFile } from '../social/identity'
import { listFriends, replaceFriends, type StoredFriend } from '../social/friendsStore'
import { t } from '@shared/i18n'

export interface VaultContent {
  v: 1
  /** Clé secrète des amis (64 caractères hexadécimaux). */
  secretKey: string
  name: string
  friends: StoredFriend[]
}

/** Au plus tant d'amis dans le coffre (il est limité à 24 Ko sur le serveur). */
const MAX_FRIENDS = 200

/** Le contenu du coffre pour CE PC, maintenant (amis rangés dans un ordre fixe : même liste = même empreinte). */
export function currentContent(): VaultContent {
  const { secretKey, name } = exportIdentity()
  const friends = listFriends()
    .map(({ id, name: friendName, status }) => ({ id, name: friendName, status }))
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, MAX_FRIENDS)
  return { v: 1, secretKey, name, friends }
}

/** L'empreinte d'un contenu : change dès qu'un ami, le pseudo ou la clé change. */
export function contentHash(content: VaultContent): string {
  const friends = [...content.friends].sort((a, b) => a.id.localeCompare(b.id))
  return createHash('sha256').update(JSON.stringify({ ...content, friends })).digest('base64url')
}

/** La clé publique (le code ami) d'un contenu. */
export function publicKeyOf(content: VaultContent): string {
  return getPublicKey(new Uint8Array(Buffer.from(content.secretKey, 'hex')))
}

/** Vérifie un contenu sorti d'un coffre (il pourrait venir d'une vieille version, ou être abîmé). */
export function parseContent(value: unknown): VaultContent | null {
  const raw = value as Partial<VaultContent> | null
  if (!raw || raw.v !== 1 || typeof raw.secretKey !== 'string' || !/^[0-9a-f]{64}$/.test(raw.secretKey)) return null
  const friends = (Array.isArray(raw.friends) ? raw.friends : [])
    .filter((f) => f && /^[0-9a-f]{64}$/.test(f.id) && typeof f.name === 'string')
    .map((f) => ({ id: f.id, name: cleanName(f.name) || t('Ami'), status: f.status === 'ok' ? ('ok' as const) : ('pending' as const) }))
  return { v: 1, secretKey: raw.secretKey, name: typeof raw.name === 'string' ? cleanName(raw.name) : '', friends }
}

/** Les amis des deux listes (connexion sur un PC qui a la même identité : rien n'est perdu). Confirmé l'emporte. */
export function mergedFriends(a: StoredFriend[], b: StoredFriend[]): StoredFriend[] {
  const byId = new Map<string, StoredFriend>()
  for (const friend of [...a, ...b]) {
    const known = byId.get(friend.id)
    if (!known || (known.status !== 'ok' && friend.status === 'ok')) byId.set(friend.id, friend)
  }
  return [...byId.values()]
}

/**
 * Met l'identité et les amis du compte sur CE PC, à la place des siens (copies gardées : *.avant-compte.json).
 * Gamer Room doit redémarrer ensuite (l'identité déjà chargée ne change pas).
 */
export function installContent(content: VaultContent): void {
  replaceIdentityFile(content.secretKey, content.name)
  replaceFriends(content.friends, true)
}
