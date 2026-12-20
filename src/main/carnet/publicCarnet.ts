// Notre carnet PUBLIC : quand le joueur choisit « Tout le monde voit mon carnet », chaque fiche part sur les relais
// Nostr comme un message DURABLE, signé et lisible par tous (docs/decisions/0047-carnet-public-sur-nostr.md).
// Ainsi ses amis la reçoivent même s'ils ne sont jamais connectés en même temps que lui, et les autres joueurs de
// Gamer Room peuvent la lire (fiche d'un jeu, « Tout le monde », son profil).
//
// Ce qu'on publie (les numéros : PUBLIC_KINDS, shared/carnet.ts) :
//  - une fiche par jeu (note, coup de cœur, où on en est, humeurs, avis) ;
//  - notre profil : notre pseudo et nos jeux de chevet ;
//  - nos J'aime et nos réactions, seulement sur les avis de gens dont le carnet est PUBLIC (sinon on dévoilerait
//    l'avis d'un ami qui ne veut le montrer qu'à ses amis).
// Jamais : nos conseils et nos « Merci ! » (entre amis, chiffrés), nos clips, ni rien d'autre.
//
// Comment ça marche :
//  1. Après chaque changement, on compare ce qu'on DEVRAIT avoir publié à ce qu'on a publié (carnet-public.json) :
//     ce qui a changé repart, ce qui a disparu est remplacé par une « pierre tombale » (« effacé »). Les relais ne
//     gardent que le dernier message de chaque fiche : la pierre tombale efface donc la fiche chez eux.
//  2. Une fois par jour, on demande à chaque relais ce qu'il a de nous, et on lui renvoie ce qui lui manque (un relais
//     gratuit peut faire le ménage). On renvoie le MÊME message (même date) : rien ne remonte dans les fils.
//  3. Carnet plus public : tout est remplacé par des pierres tombales.
// Les messages partent un par un, une seconde d'écart, et jamais plus de 30 par minute au même relais (4 pour un
// relais qui nous a déjà dit « trop vite » : nostrLink.ts, « Ne pas fâcher les relais »). Un relais sauté est « en
// retard », et la réparation le rattrape dans l'heure, au rythme qu'il accepte. Ceux qui lisent demandent à tous les relais : un seul qui a le message suffit.

import { createHash } from 'node:crypto'
import type { Event } from 'nostr-tools/pure'
import {
  PUBLIC_KINDS,
  PUBLIC_PROFILE_D,
  publicReactD,
  type CarnetEntry,
  type PublicProfile,
  type PublicReact
} from '@shared/carnet'
import { readJson, writeJson } from '../jsonStore'
import { getIdentity } from '../social/identity'
import { isLinkConnected, publishEvent, queryEvents, relayList, signEvent, waitAnyDurableRoom, waitDurableRoom } from '../social/nostrLink'
import * as mine from './carnetStore'
import { isPublicPerson } from './publicReader'

const FILE = 'carnet-public.json'
/** Pause entre deux messages publiés (les relais n'aiment pas les rafales). */
const GAP_MS = 1000
/** Un changement part après ce temps (plusieurs retouches d'affilée = un seul envoi). */
const SYNC_DELAY_MS = 3000
/** Réparation : une fois par jour… */
const REPAIR_EVERY_MS = 24 * 3600 * 1000
/** … ou dès l'heure suivante quand un relais n'a pas tout reçu (sauté parce qu'il était servi, ou au repos). */
const BEHIND_RETRY_MS = 3600 * 1000
/** Une pierre tombale est renvoyée aux relais qui l'ont perdue pendant ce temps, puis oubliée. */
const TOMBSTONE_KEEP_MS = 30 * 24 * 3600 * 1000
/** Taille d'une page quand on demande à un relais ce qu'il a de nous (beaucoup de relais n'en donnent pas plus). */
const PAGE = 400

/** Ce qu'on a publié pour une « adresse » (sorte + repère `d`). */
interface Sent {
  event: Event
  /** Empreinte du contenu (pour savoir s'il a changé). */
  hash: string
  /** C'est une pierre tombale. */
  gone: boolean
  /** Quand on l'a publiée (millisecondes). */
  at: number
}

interface Stored {
  sent: Record<string, Sent>
  repairedAt: number
  /** Un relais n'a pas reçu tous nos messages : on le rattrape à la prochaine heure. */
  behind: boolean
}

/** Un message qu'on voudrait voir sur les relais. */
interface Wanted {
  kind: number
  d: string
  tags: string[][]
  content: string
}

let data: Stored | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let running = false
let again = false

function load(): Stored {
  if (!data) {
    const read = readJson<Partial<Stored>>(FILE, {})
    data = {
      sent: read.sent && typeof read.sent === 'object' ? read.sent : {},
      repairedAt: typeof read.repairedAt === 'number' ? read.repairedAt : 0,
      behind: read.behind === true
    }
  }
  return data
}

function save(): void {
  writeJson(FILE, load())
}

const address = (kind: number, d: string): string => `${kind}:${d}`
const hashOf = (wanted: Pick<Wanted, 'tags' | 'content'>): string => createHash('sha256').update(JSON.stringify([wanted.tags, wanted.content])).digest('hex')

/** Une fiche telle qu'on la publie (la clé est le repère `d` : on ne la répète pas). */
function entryContent(entry: CarnetEntry): string {
  const { key: _key, ...rest } = entry
  return JSON.stringify(rest)
}

/** Tout ce qu'on devrait avoir sur les relais en ce moment (rien si le carnet n'est pas public). */
function wantedNow(): Map<string, Wanted> {
  const wanted = new Map<string, Wanted>()
  if (!mine.isPublic()) return wanted
  const put = (item: Wanted): void => {
    wanted.set(address(item.kind, item.d), item)
  }
  const entries = mine.listEntries()
  const profile: PublicProfile = {
    name: getIdentity().name,
    favorites: mine
      .getFavorites()
      .map((key) => entries.find((e) => e.key === key))
      .filter((e): e is CarnetEntry => !!e)
      .map((e) => ({ key: e.key, name: e.name, steamAppId: e.steamAppId }))
  }
  put({ kind: PUBLIC_KINDS.profile, d: PUBLIC_PROFILE_D, tags: [], content: JSON.stringify(profile) })
  for (const entry of entries) put({ kind: PUBLIC_KINDS.entry, d: entry.key, tags: [], content: entryContent(entry) })

  // Nos J'aime et nos réactions, rangés par avis (un seul message par avis : les deux ensemble)
  const reacts = new Map<string, { owner: string; key: string } & PublicReact>()
  const target = (owner: string, key: string) => {
    const id = publicReactD(owner, key)
    let item = reacts.get(id)
    if (!item) reacts.set(id, (item = { owner, key, r: null, cheer: false }))
    return item
  }
  for (const cheer of mine.listCheers()) if (isPublicPerson(cheer.owner)) target(cheer.owner, cheer.key).cheer = true
  for (const reaction of mine.listReactions()) if (isPublicPerson(reaction.owner)) target(reaction.owner, reaction.key).r = reaction.r
  for (const [d, item] of reacts) {
    const content: PublicReact = { r: item.r, cheer: item.cheer }
    put({ kind: PUBLIC_KINDS.react, d, tags: [['p', item.owner]], content: JSON.stringify(content) })
  }
  return wanted
}

/** La pierre tombale d'une adresse (même sorte, même repère, même destinataire : « effacé »). */
function tombstoneOf(sent: Sent): Wanted {
  const d = sent.event.tags.find((tag) => tag[0] === 'd')?.[1] ?? ''
  return { kind: sent.event.kind, d, tags: sent.event.tags.filter((tag) => tag[0] === 'p'), content: JSON.stringify({ gone: true }) }
}

/** Prévient qu'il faut republier (après un changement du carnet ou du pseudo). */
export function publicCarnetChanged(): void {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void syncPublic()
  }, SYNC_DELAY_MS)
}

/** Publie ce qui a changé depuis la dernière fois (une seule fois en même temps ; un changement pendant : on refait). */
export async function syncPublic(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  try {
    do {
      again = false
      await syncOnce()
    } while (again)
  } finally {
    running = false
  }
}

async function syncOnce(): Promise<void> {
  if (!isLinkConnected()) return // (relais pas encore branchés : on refera au prochain changement ou à la réparation)
  const store = load()
  const wanted = wantedNow()
  const todo: Wanted[] = []
  for (const [addr, item] of wanted) {
    const sent = store.sent[addr]
    if (!sent || sent.gone || sent.hash !== hashOf(item)) todo.push(item)
  }
  for (const [addr, sent] of Object.entries(store.sent)) {
    if (!wanted.has(addr) && !sent.gone) todo.push(tombstoneOf(sent))
  }
  if (todo.length === 0) return

  // Dates : chaque message a la sienne, à la seconde (une rafale de 400 fiches = 400 secondes différentes, dans le
  // passé proche), et toujours plus récente que le message qu'il remplace (sinon le relais garderait l'ancien)
  const now = Math.floor(Date.now() / 1000)
  for (let index = 0; index < todo.length; index++) {
    const item = todo[index]
    const addr = address(item.kind, item.d)
    const previous = store.sent[addr]?.event.created_at ?? 0
    const createdAt = Math.max(previous + 1, now - (todo.length - 1 - index))
    const event = signEvent({ kind: item.kind, created_at: createdAt, tags: [['d', item.d], ...item.tags], content: item.content })
    if (!event) return
    // (au rythme des relais ; s'ils se reposent tous, la suite partira à la prochaine heure : startPublicCarnet)
    if (!(await waitAnyDurableRoom())) {
      console.log(`[carnet public] relais au repos : ${index} message(s) publié(s) sur ${todo.length}, la suite dans l'heure`)
      return
    }
    const kept = await publishEvent(event)
    if (kept > 0) {
      store.sent[addr] = { event, hash: hashOf(item), gone: item.content === JSON.stringify({ gone: true }), at: Date.now() }
      // (un relais l'a raté : la réparation le lui donnera dans l'heure)
      if (kept < relayList().length) store.behind = true
      save()
    }
    await new Promise((resolve) => setTimeout(resolve, GAP_MS))
  }
  console.log(`[carnet public] ${todo.length} message(s) publié(s)`)
}

/** Tout ce qu'un relais a de nous (page après page). null : il n'a pas répondu. */
async function whatRelayHas(relay: string, me: string): Promise<Set<string> | null> {
  const ids = new Set<string>()
  let until: number | undefined
  for (let page = 0; page < 20; page++) {
    const events = await queryEvents(
      { authors: [me], kinds: [PUBLIC_KINDS.entry, PUBLIC_KINDS.profile, PUBLIC_KINDS.react], limit: PAGE, ...(until ? { until } : {}) },
      6000,
      [relay]
    )
    if (!events) return page === 0 ? null : ids
    const before = ids.size
    for (const event of events) ids.add(event.id)
    if (events.length < PAGE || ids.size === before) break
    until = Math.min(...events.map((e) => e.created_at))
  }
  return ids
}

/**
 * Renvoie à chaque relais ce qu'il n'a pas de nous (une fois par jour, ou dans l'heure quand un relais est en retard),
 * au rythme qu'il accepte, et oublie les vieilles pierres tombales.
 */
export async function repairPublic(force = false): Promise<void> {
  const store = load()
  const since = Date.now() - store.repairedAt
  if (!force && since < REPAIR_EVERY_MS && !(store.behind && since >= BEHIND_RETRY_MS)) return
  if (!isLinkConnected() || running) return
  const sent = Object.entries(store.sent)
  if (sent.length === 0) {
    store.repairedAt = Date.now()
    store.behind = false
    save()
    return
  }
  running = true
  try {
    const me = getIdentity().publicKey
    let resent = 0
    let behind = false
    for (const relay of relayList()) {
      const has = await whatRelayHas(relay, me)
      if (!has) {
        behind = true // (relais injoignable, ou au repos : on réessaiera dans l'heure)
        continue
      }
      for (const [, item] of sent) {
        if (has.has(item.event.id)) continue
        // (au rythme du relais : il peut falloir attendre ; s'il se repose, on le laisse pour cette fois)
        if (!(await waitDurableRoom(relay))) {
          behind = true
          break
        }
        if ((await publishEvent(item.event, [relay])) > 0) resent++
        else behind = true
        await new Promise((resolve) => setTimeout(resolve, GAP_MS))
      }
    }
    for (const [addr, item] of sent) if (item.gone && Date.now() - item.at > TOMBSTONE_KEEP_MS) delete store.sent[addr]
    store.repairedAt = Date.now()
    store.behind = behind
    save()
    if (resent > 0) console.log(`[carnet public] ${resent} message(s) renvoyé(s) à des relais qui les avaient perdus`)
  } finally {
    running = false
  }
  // (un changement arrivé pendant la réparation)
  if (again) void syncPublic()
}
