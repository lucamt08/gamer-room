// La « boîte aux lettres » des amis : des messages chiffrés envoyés par le réseau public Nostr, sans serveur à
// nous (voir docs/decisions/0020-amis-sans-serveur-par-nostr.md).
//
// Nostr, c'est des « relais » : des serveurs publics et gratuits, tenus par des bénévoles, qui transmettent des
// messages signés. On en utilise plusieurs en même temps (s'il y en a un en panne, les autres suffisent).
//  - Chaque message est SIGNÉ avec notre clé secrète (identity.ts) : personne ne peut se faire passer pour nous.
//  - Son contenu est CHIFFRÉ pour un seul destinataire (NIP-44) : les relais ne voient que du charabia, plus
//    l'identité de l'envoyeur et du destinataire.
//  - C'est un message « éphémère » (numéro de sorte entre 20000 et 29999) : le relais le transmet à ceux qui
//    écoutent EN CE MOMENT et ne le garde pas. Un ami qui n'a pas Gamer Room ouverte ne le reçoit donc pas :
//    c'est pour ça que la présence et les demandes d'ami sont renvoyées régulièrement (friends.ts).

import { SimplePool } from 'nostr-tools/pool'
import { finalizeEvent, getPublicKey, type Event } from 'nostr-tools/pure'
import * as nip44 from 'nostr-tools/nip44'
import { getIdentity } from './identity'

/** Relais publics utilisés (testés le 06/12/2026 : ils transmettent les messages éphémères). */
const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.damus.io']

/** Notre sorte de message, à nous (éphémère). Rien d'autre sur Nostr ne l'utilise a priori. */
const KIND = 25418
/** Un message plus vieux que ça est ignoré (rejoué par un relais, horloge très décalée…). */
const MAX_AGE_S = 120

export type LinkMessage = Record<string, unknown> & { t: string }

let pool: SimplePool | null = null
let closeSubscription: (() => void) | null = null
/** Messages déjà reçus (un même message arrive par plusieurs relais). */
const seen = new Set<string>()
/** Clés de chiffrement déjà calculées, par personne (le calcul coûte un peu). */
const conversationKeys = new Map<string, Uint8Array>()

function conversationKey(friendId: string): Uint8Array {
  let key = conversationKeys.get(friendId)
  if (!key) {
    key = nip44.getConversationKey(getIdentity().secretKey, friendId)
    // Garde-fou : on n'en garde pas des milliers (des inconnus peuvent nous écrire)
    if (conversationKeys.size > 500) conversationKeys.clear()
    conversationKeys.set(friendId, key)
  }
  return key
}

/**
 * Se branche sur les relais et écoute les messages qui nous sont adressés. `onMessage` reçoit l'identité de
 * l'envoyeur (déjà vérifiée : signature correcte) et le message déchiffré.
 */
export function startLink(onMessage: (from: string, message: LinkMessage) => void): void {
  if (pool) return
  const me = getIdentity()
  // Reconnexion toute seule si un relais coupe (perte d'Internet, relais redémarré…)
  pool = new SimplePool({ enableReconnect: true, enablePing: true })
  const subscription = pool.subscribeMany(
    RELAYS,
    { kinds: [KIND], '#p': [me.publicKey], since: Math.floor(Date.now() / 1000) - 10 },
    {
      onevent(event: Event) {
        if (seen.has(event.id)) return
        seen.add(event.id)
        if (seen.size > 2000) seen.clear()
        if (event.pubkey === me.publicKey) return
        if (Math.abs(Date.now() / 1000 - event.created_at) > MAX_AGE_S) return
        let message: LinkMessage
        try {
          message = JSON.parse(nip44.decrypt(event.content, conversationKey(event.pubkey))) as LinkMessage
        } catch {
          return // pas pour nous, ou abîmé
        }
        if (!message || typeof message.t !== 'string') return
        onMessage(event.pubkey, message)
      }
    }
  )
  closeSubscription = () => subscription.close()
}

/**
 * Écoute EN PLUS les messages adressés à une autre identité, dont on donne la clé secrète. Sert au code
 * d'invitation à 6 chiffres (inviteCode.ts) : le code donne une identité de passage, connue seulement des deux
 * amis ; celui qui tape le code écrit à cette identité, et on reçoit son message ici.
 * Renvoie de quoi arrêter d'écouter. (Les relais doivent être branchés : startLink d'abord.)
 */
export function listenAs(secretKey: Uint8Array, onMessage: (from: string, message: LinkMessage) => void): () => void {
  if (!pool) return () => {}
  const me = getIdentity()
  const address = getPublicKey(secretKey)
  const subscription = pool.subscribeMany(
    RELAYS,
    { kinds: [KIND], '#p': [address], since: Math.floor(Date.now() / 1000) - 10 },
    {
      onevent(event: Event) {
        if (seen.has(event.id)) return
        seen.add(event.id)
        if (event.pubkey === me.publicKey) return
        if (Math.abs(Date.now() / 1000 - event.created_at) > MAX_AGE_S) return
        let message: LinkMessage
        try {
          message = JSON.parse(nip44.decrypt(event.content, nip44.getConversationKey(secretKey, event.pubkey))) as LinkMessage
        } catch {
          return
        }
        if (!message || typeof message.t !== 'string') return
        onMessage(event.pubkey, message)
      }
    }
  )
  return () => subscription.close()
}

/** Envoie un message chiffré à quelqu'un (son identité). Renvoie true si au moins un relais l'a pris. */
export async function sendTo(friendId: string, message: LinkMessage): Promise<boolean> {
  if (!pool) return false
  const me = getIdentity()
  let event: Event
  try {
    event = finalizeEvent(
      {
        kind: KIND,
        created_at: Math.floor(Date.now() / 1000),
        tags: [['p', friendId]],
        content: nip44.encrypt(JSON.stringify(message), conversationKey(friendId))
      },
      me.secretKey
    )
  } catch {
    return false // (identité qui n'en est pas une : reçue d'un autre PC, on ne plante pas pour ça)
  }
  try {
    await Promise.any(pool.publish(RELAYS, event, { maxWait: 4000 }))
    return true
  } catch {
    // Les relais refusent souvent les messages éphémères avec un « will not be stored » : ce n'est pas un échec
    // (ils le transmettent quand même). On ne compte comme échec que l'absence totale de relais joignable.
    return isLinkConnected()
  }
}

/** Au moins un relais est-il joignable ? */
export function isLinkConnected(): boolean {
  if (!pool) return false
  for (const connected of pool.listConnectionStatus().values()) if (connected) return true
  return false
}

/** Ferme tout (fermeture de Gamer Room). */
export function stopLink(): void {
  closeSubscription?.()
  closeSubscription = null
  pool?.destroy()
  pool = null
}
