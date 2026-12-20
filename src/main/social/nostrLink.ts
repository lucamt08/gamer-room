// La « boîte aux lettres » des amis : des messages chiffrés envoyés par le réseau public Nostr, sans serveur à
// nous (voir docs/decisions/0027-amis-sans-serveur-par-nostr.md).
//
// Nostr, c'est des « relais » : des serveurs publics et gratuits, tenus par des bénévoles, qui transmettent des
// messages signés. On en utilise plusieurs en même temps (s'il y en a un en panne, les autres suffisent).
//  - Chaque message est SIGNÉ avec notre clé secrète (identity.ts) : personne ne peut se faire passer pour nous.
//  - Son contenu est CHIFFRÉ pour un seul destinataire (NIP-44) : les relais ne voient que du charabia, plus
//    l'identité de l'envoyeur et du destinataire.
//  - C'est un message « éphémère » (numéro de sorte entre 20000 et 29999) : le relais le transmet à ceux qui
//    écoutent EN CE MOMENT et ne le garde pas. Un ami qui n'a pas Gamer Room ouverte ne le reçoit donc pas :
//    c'est pour ça que la présence et les demandes d'ami sont renvoyées régulièrement (friends.ts).
//
// Le carnet PUBLIC (carnet/publicCarnet.ts) passe aussi par ici, mais autrement : des messages DURABLES (les relais
// les gardent), signés et PAS chiffrés, que tout le monde peut lire (publishEvent, queryEvents).

import { SimplePool } from 'nostr-tools/pool'
import { finalizeEvent, getPublicKey, type Event } from 'nostr-tools/pure'
import type { EventTemplate } from 'nostr-tools/core'
import type { Filter } from 'nostr-tools/filter'
import * as nip44 from 'nostr-tools/nip44'
import { getIdentity } from './identity'

/**
 * Relais publics utilisés (testés le 06/12/2026 : ils transmettent les messages éphémères). Avec un profil de test
 * seulement (testProfile.ts), GAMER_ROOM_RELAYS peut les remplacer : un faux relais sur le PC, pour essayer sans
 * rien envoyer sur Internet.
 */
const RELAYS = testRelays() ?? ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.damus.io']

function testRelays(): string[] | null {
  if (!process.env['GAMER_ROOM_PROFILE']) return null
  const list = (process.env['GAMER_ROOM_RELAYS'] ?? '').split(',').map((url) => url.trim()).filter((url) => /^wss?:\/\//.test(url))
  return list.length > 0 ? list : null
}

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

// ---------- Ne pas fâcher les relais ----------
// Les relais gratuits limitent ce qu'on leur envoie : relay.damus.io refuse plus d'environ 8 messages par minute
// (tous compris), et BLOQUE un moment celui qui insiste (vu en essayant le carnet public, 20/12/2026). Donc :
//  - un relais qui répond « trop vite » (ou « bloqué ») est laissé tranquille 15 min : on ne lui envoie plus rien, ni
//    on ne lui demande rien, le temps qu'il nous pardonne (les autres relais continuent) ;
//  - les messages DURABLES (le carnet public) ont un débit par relais : 30 par minute au plus, et seulement 4 pour un
//    relais qui nous a déjà dit « trop vite » (de la place reste pour les messages des amis). Un relais servi trop
//    souvent est sauté, et le carnet public le rattrape plus tard, à son rythme (publicCarnet.ts : la réparation).
//    Ceux qui lisent demandent à TOUS les relais : il suffit qu'un seul ait le message.

/** Un relais qui demande de ralentir est laissé tranquille ce temps-là. */
const REST_MS = 15 * 60_000
/** Messages durables par minute, au plus, à un même relais… */
const DURABLE_PER_MINUTE = 30
/** … et à un relais qui nous a déjà demandé de ralentir (jusqu'à la fermeture de Gamer Room). */
const STRICT_PER_MINUTE = 4
/** Ce que répond un relais qui trouve qu'on va trop vite (ou qui nous bloque pour ça). */
const SLOW_DOWN = /rate.?limit|too many|slow down|throttl|banned|blocked/i

const restingUntil = new Map<string, number>()
/** Les relais qui nous ont déjà demandé de ralentir. */
const strict = new Set<string>()
/** Quand on a envoyé les derniers messages durables, par relais. */
const durableTimes = new Map<string, number[]>()

/** Les relais de la liste qui ne se reposent pas. */
function awake(relays: string[]): string[] {
  const now = Date.now()
  return relays.filter((url) => (restingUntil.get(url) ?? 0) <= now)
}

/** Un relais a refusé un message : s'il trouve qu'on va trop vite, on le laisse tranquille un moment. */
function noteRefusal(url: string, reason: unknown): void {
  const text = reason instanceof Error ? reason.message : String(reason)
  if (!SLOW_DOWN.test(text) || (restingUntil.get(url) ?? 0) > Date.now()) return
  restingUntil.set(url, Date.now() + REST_MS)
  strict.add(url)
  console.warn(`[nostr] ${url} demande de ralentir : laissé tranquille ${REST_MS / 60_000} min`)
}

/** Envoie un message aux relais (pas à ceux qui se reposent). Une promesse par relais. */
function publishTo(relays: string[], event: Event, maxWait: number): Promise<string>[] {
  if (!pool || relays.length === 0) return []
  const promises = pool.publish(relays, event, { maxWait })
  promises.forEach((promise, index) => promise.catch((reason: unknown) => noteRefusal(relays[index], reason)))
  return promises
}

/** Dans combien de temps ce relais peut reprendre un message durable (0 : tout de suite). */
function durableWait(url: string, now = Date.now()): number {
  const times = (durableTimes.get(url) ?? []).filter((at) => now - at < 60_000)
  durableTimes.set(url, times)
  const most = strict.has(url) ? STRICT_PER_MINUTE : DURABLE_PER_MINUTE
  return times.length < most ? 0 : times[times.length - most] + 60_000 - now
}

/**
 * Attend que ce relais puisse reprendre un message durable (la réparation, qui ne sert qu'un relais à la fois).
 * Renvoie false s'il se repose : inutile d'attendre, on réessaiera plus tard.
 */
export async function waitDurableRoom(url: string): Promise<boolean> {
  for (;;) {
    if (awake([url]).length === 0) return false
    const wait = durableWait(url)
    if (wait <= 0) return true
    await new Promise((resolve) => setTimeout(resolve, wait + 50))
  }
}

/**
 * Attend qu'au moins UN relais puisse reprendre un message durable (une rafale du carnet public avance au rythme du
 * relais le plus rapide ; les autres seront rattrapés). Renvoie false s'ils se reposent tous.
 */
export async function waitAnyDurableRoom(relays: string[] = RELAYS): Promise<boolean> {
  for (;;) {
    const open = awake(relays)
    if (open.length === 0) return false
    const wait = Math.min(...open.map((url) => durableWait(url)))
    if (wait <= 0) return true
    await new Promise((resolve) => setTimeout(resolve, wait + 50))
  }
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
    await Promise.any(publishTo(awake(RELAYS), event, 4000))
    return true
  } catch {
    // Les relais refusent souvent les messages éphémères avec un « will not be stored » : ce n'est pas un échec
    // (ils le transmettent quand même). On ne compte comme échec que l'absence totale de relais joignable.
    return isLinkConnected()
  }
}

// ---------- Messages DURABLES (le carnet public) ----------

/** Les relais utilisés (le carnet public répare chacun à part : il lui faut leur liste). */
export function relayList(): string[] {
  return [...RELAYS]
}

/** Signe un message avec notre clé (null : identité inutilisable). Il n'est PAS chiffré : tout le monde peut le lire. */
export function signEvent(template: EventTemplate): Event | null {
  try {
    return finalizeEvent(template, getIdentity().secretKey)
  } catch {
    return null
  }
}

/**
 * Envoie un message signé (durable) aux relais. Renvoie le nombre de relais qui l'ont GARDÉ (0 : aucun). Un relais qui
 * se repose, ou qui a déjà eu ses messages durables de la minute, est sauté (« Ne pas fâcher les relais »).
 */
export async function publishEvent(event: Event, relays: string[] = RELAYS): Promise<number> {
  if (!pool) return 0
  const now = Date.now()
  const targets = awake(relays).filter((url) => durableWait(url, now) === 0)
  for (const url of targets) durableTimes.get(url)?.push(now)
  const results = await Promise.allSettled(publishTo(targets, event, 6000))
  return results.filter((result) => result.status === 'fulfilled').length
}

/**
 * Demande aux relais les messages qui correspondent à `filter` (la signature de chacun est vérifiée par le pool).
 * Renvoie null si les relais ne sont pas branchés. Un même message arrive par plusieurs relais : on n'en garde qu'un.
 */
export async function queryEvents(filter: Filter, maxWait = 5000, relays: string[] = RELAYS): Promise<Event[] | null> {
  const asked = awake(relays)
  if (!pool || asked.length === 0) return null
  try {
    const events = await pool.querySync(asked, filter, { maxWait })
    const byId = new Map<string, Event>()
    for (const event of events) byId.set(event.id, event)
    return [...byId.values()]
  } catch {
    return null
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
