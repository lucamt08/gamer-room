// La partie vocale à plusieurs (jusqu'à 6), façon console : on crée une partie en invitant un ami, d'autres
// peuvent être invités ou la rejoindre, chacun peut partir sans la casser
// (voir docs/decisions/0023-parties-vocales-en-maillage.md).
//
// Pas de serveur, pas de chef : c'est un « maillage ». Chaque membre est relié EN DIRECT à chaque autre (une
// connexion WebRTC par paire, dans la fenêtre cachée de la voix). Une partie = un numéro tiré au hasard ; qui
// connaît ce numéro peut y entrer (on ne le donne qu'à nos amis : invitation, ou présence « il est en partie »).
//
// Les messages (par la boîte aux lettres Nostr, nostrLink.ts), tous avec le numéro de la partie :
//  - invite / cancel / decline / busy : inviter un ami, annuler, refuser, « j'ai déjà une invitation » ;
//  - join   : « je veux entrer » (après une invitation acceptée, ou « Rejoindre » sur un ami en partie) ;
//  - roster : la liste des membres. Réponse à join, puis renvoyée régulièrement : chacun apprend ainsi
//             l'existence de ceux qu'il ne connaît pas encore et se relie à eux ;
//  - hi     : « je suis dans la partie, relie-toi à moi ». Règle simple pour ne jamais se marcher dessus : dans
//             une paire, c'est TOUJOURS celui dont l'identité est la plus petite qui écrit l'offre WebRTC ;
//             l'autre lui dit seulement « hi » ;
//  - signal : l'offre ou la réponse WebRTC (description de connexion) ;
//  - mute   : « j'ai coupé / remis mon micro » ; leave : « je pars » ; full : « c'est plein » ;
//  - gone   : « je ne suis pas (ou plus) dans cette partie » (réponse à quelqu'un qui nous y croit encore).
//
// Quand il ne reste personne de relié ni d'invité, la partie se termine toute seule : le micro n'est jamais pris
// pour rien.

import { randomUUID } from 'node:crypto'
import type { PartyInvite, PartyMember, VoiceEvent, VoiceParty, VoiceSignal } from '@shared/types'
import { t } from '@shared/i18n'
import { cleanName, getIdentity } from './identity'
import * as store from './friendsStore'
import { sendTo, type LinkMessage } from './nostrLink'
import { closeVoiceWindow, sendVoiceCommand } from './voiceWindow'

/** Nombre de personnes au plus dans une partie (nous compris) : au-delà, trop de connexions directes. */
export const MAX_PARTY = 6
/** Une invitation sans réponse s'arrête au bout de ce temps. */
const RING_MS = 35_000
/** Deux PC ont ce temps pour se relier, sinon : « injoignable ». */
const CONNECT_MS = 25_000
/** « Je veux entrer » sans réponse : on redemande une fois, puis on abandonne. */
const JOIN_RETRY_MS = 4_000
const JOIN_MAX_MS = 10_000
/** « hi » redit à cette cadence tant que l'autre n'a pas écrit son offre. */
const HI_EVERY_MS = 8_000
/** On ne réécrit pas une offre plus souvent que ça (l'autre vient peut-être juste de la recevoir). */
const REOFFER_MIN_MS = 6_000
/** La liste des membres est renvoyée à cette cadence. */
const GOSSIP_MS = 30_000
/** Nouvel essai vers un membre injoignable ; plus vite si on vient de perdre la connexion. */
const RETRY_MS = 60_000
const RETRY_LOST_MS = 10_000
/** Un membre injoignable dont plus personne ne parle depuis ce temps a quitté la partie. */
const FORGET_MS = 75_000
const TICK_MS = 1_000

/** Ce que ce fichier demande à friends.ts (il ne l'importe pas : friends.ts l'importe déjà). */
interface Hooks {
  /** L'état a changé : à renvoyer à l'interface. */
  changed(): void
  /** Petit message pour le joueur. 'invite' : une invitation vient d'arriver. */
  notice(text: string, kind?: 'info' | 'invite'): void
  /** L'invitation reçue n'attend plus de réponse (la notification peut partir). */
  inviteCleared(): void
  /** Notre partie a changé pour nos amis (créée, finie, nombre de membres) : présence à renvoyer. */
  presenceChanged(): void
}

interface Peer {
  id: string
  name: string
  state: 'connecting' | 'connected' | 'unreachable'
  muted: boolean
  speaking: boolean
  /** Début de l'essai de connexion en cours. */
  since: number
  lastOfferAt: number
  lastHiAt: number
  connectedAt: number
  /** Injoignable : moment du prochain essai. */
  retryAt: number
  /** Dernière preuve qu'il est dans la partie (il nous a écrit, ou un membre relié à lui le cite). */
  listedAt: number
  wasConnected: boolean
  /** Déjà dans la partie à notre arrivée : pas de message « a rejoint ». */
  quiet: boolean
  failNoticed: boolean
}

interface Party {
  id: string
  peers: Map<string, Peer>
  invited: Map<string, { name: string; until: number }>
  /** On a demandé à entrer : on attend la liste des membres de `via`. */
  joining: { via: string; viaName: string; since: number; retried: boolean } | null
  muted: boolean
  meSpeaking: boolean
  /** La fenêtre de la voix a pris le micro. */
  voiceStarted: boolean
  lastGossipAt: number
}

let hooks: Hooks = { changed() {}, notice() {}, inviteCleared() {}, presenceChanged() {} }
let party: Party | null = null
let invite: (PartyInvite & { until: number }) | null = null
let timer: NodeJS.Timeout | null = null
/** Parties qu'on vient de quitter (numéro → jusqu'à quand on répond « gone » à ceux qui nous y croient). */
const recentParties = new Map<string, number>()
/** Dernier « gone » envoyé à chacun (pas plus d'un toutes les 10 s). */
const goneSent = new Map<string, number>()

export function initParty(h: Hooks): void {
  hooks = h
}

function me(): string {
  return getIdentity().publicKey
}

function myName(): string {
  return getIdentity().name
}

function send(to: string, message: LinkMessage): void {
  void sendTo(to, message)
}

function newParty(id: string): Party {
  return {
    id,
    peers: new Map(),
    invited: new Map(),
    joining: null,
    muted: false,
    meSpeaking: false,
    voiceStarted: false,
    lastGossipAt: Date.now()
  }
}

function connectedCount(p: Party): number {
  let count = 0
  for (const peer of p.peers.values()) if (peer.state === 'connected') count++
  return count
}

/** La partie a-t-elle encore une raison d'exister (quelqu'un de relié, en cours, ou invité) ? */
function hasLife(p: Party): boolean {
  if (p.joining || p.invited.size > 0) return true
  for (const peer of p.peers.values()) if (peer.state !== 'unreachable') return true
  return false
}

// ---------- État pour l'interface et pour la présence ----------

export function getPartyState(): { party: VoiceParty | null; invite: PartyInvite | null } {
  const p = party
  const members: PartyMember[] = p
    ? [...p.peers.values()].map((peer) => ({
        id: peer.id,
        name: peer.name,
        state: peer.state,
        muted: peer.muted,
        speaking: peer.state === 'connected' && peer.speaking,
        volume: store.getVolume(peer.id),
        friend: store.getFriend(peer.id)?.status ?? 'none'
      }))
    : []
  return {
    party: p
      ? {
          id: p.id,
          members,
          invited: [...p.invited].map(([id, entry]) => ({ id, name: entry.name })),
          joining: !!p.joining,
          muted: p.muted,
          meSpeaking: p.meSpeaking
        }
      : null,
    invite: invite
      ? { partyId: invite.partyId, fromId: invite.fromId, fromName: invite.fromName, count: invite.count }
      : null
  }
}

/** Ce que nos amis voient de notre partie (seulement quand on y est vraiment relié à quelqu'un). */
export function presenceParty(): { id: string; n: number } | null {
  if (!party) return null
  const count = connectedCount(party)
  return count > 0 ? { id: party.id, n: count + 1 } : null
}

export function hasPendingInvite(): boolean {
  return invite !== null
}

/** Cette personne est-elle dans notre partie ? (pour « Ajouter en ami ») Renvoie son pseudo, ou null. */
export function partyMemberName(id: string): string | null {
  return party?.peers.get(id)?.name ?? null
}

// ---------- Minuteur ----------

function ensureTimer(): void {
  if (!timer && (party || invite)) timer = setInterval(tick, TICK_MS)
}

function stopTimerIfIdle(): void {
  if (timer && !party && !invite) {
    clearInterval(timer)
    timer = null
  }
}

function clearInvite(): void {
  if (!invite) return
  invite = null
  hooks.inviteCleared()
  stopTimerIfIdle()
}

// ---------- Connexions ----------

/** Prend le micro (la fenêtre de la voix est créée), une seule fois par partie. */
function ensureVoice(p: Party): void {
  if (p.voiceStarted) return
  p.voiceStarted = true
  sendVoiceCommand({ kind: 'start' })
  if (p.muted) sendVoiceCommand({ kind: 'mute', muted: true })
}

/** Écrit notre offre à ce membre (on est le plus petit), ou lui dit « hi » pour qu'il écrive la sienne. */
function reach(p: Party, peer: Peer): void {
  const now = Date.now()
  ensureVoice(p)
  sendVoiceCommand({ kind: 'volume', peer: peer.id, level: store.getVolume(peer.id) / 100 })
  if (me() < peer.id) {
    peer.lastOfferAt = now
    sendVoiceCommand({ kind: 'peer', peer: peer.id, offer: true })
  } else {
    peer.lastHiAt = now
    send(peer.id, { t: 'hi', party: p.id, name: myName() })
  }
}

/** Nouvel essai de connexion vers ce membre (le temps imparti repart de zéro). */
function attempt(p: Party, peer: Peer): void {
  peer.state = 'connecting'
  peer.since = Date.now()
  peer.speaking = false
  reach(p, peer)
}

/** Ajoute un membre (ou le retrouve). null : c'est nous, ou la partie est pleine. */
function addPeer(p: Party, id: string, name: string, quiet: boolean): Peer | null {
  if (id === me() || !/^[0-9a-f]{64}$/.test(id)) return null
  const now = Date.now()
  const existing = p.peers.get(id)
  if (existing) {
    existing.listedAt = now
    return existing
  }
  if (p.peers.size + 1 >= MAX_PARTY) return null
  const peer: Peer = {
    id,
    name: name || store.getFriend(id)?.name || t('Joueur'),
    state: 'connecting',
    muted: false,
    speaking: false,
    since: now,
    lastOfferAt: 0,
    lastHiAt: 0,
    connectedAt: 0,
    retryAt: 0,
    listedAt: now,
    wasConnected: false,
    quiet,
    failNoticed: false
  }
  p.peers.set(id, peer)
  p.invited.delete(id)
  return peer
}

/** Ce membre devient « injoignable » ; on réessaiera dans `retryIn`. */
function markUnreachable(p: Party, peer: Peer, retryIn: number): void {
  const lost = peer.state === 'connected'
  peer.state = 'unreachable'
  peer.speaking = false
  peer.retryAt = Date.now() + retryIn
  sendVoiceCommand({ kind: 'drop', peer: peer.id })
  if (lost) {
    hooks.notice(t('Connexion perdue avec {name}.', { name: peer.name }))
    hooks.presenceChanged()
  } else if (!peer.failNoticed) {
    peer.failNoticed = true
    hooks.notice(t('Impossible de se connecter à {name}. Un des deux réseaux bloque peut-être la connexion directe.', { name: peer.name }))
  }
}

function removePeer(p: Party, id: string, said: boolean): void {
  const peer = p.peers.get(id)
  if (!peer) return
  p.peers.delete(id)
  sendVoiceCommand({ kind: 'drop', peer: id })
  if (peer.wasConnected) hooks.notice(t('{name} a quitté la partie vocale.', { name: peer.name }))
  else if (said && !peer.failNoticed) hooks.notice(t("La connexion avec {name} n'a pas pu se faire.", { name: peer.name }))
  if (peer.state === 'connected') hooks.presenceChanged()
}

/** La liste qu'on annonce : nous, et ceux à qui on est vraiment reliés (on ne se porte garant que d'eux). */
function rosterOf(p: Party): { id: string; name: string }[] {
  const list = [{ id: me(), name: myName() }]
  for (const peer of p.peers.values()) if (peer.state === 'connected') list.push({ id: peer.id, name: peer.name })
  return list
}

/** Renvoie la liste des membres à ceux à qui on est reliés. */
function gossip(p: Party): void {
  p.lastGossipAt = Date.now()
  const message: LinkMessage = { t: 'roster', party: p.id, name: myName(), members: rosterOf(p) }
  for (const peer of p.peers.values()) if (peer.state === 'connected') send(peer.id, message)
}

/** Fin de notre partie. `tell` : prévenir les membres et les invités. */
function endParty(tell: boolean): void {
  const p = party
  if (!p) return
  if (tell) {
    for (const id of p.peers.keys()) send(id, { t: 'leave', party: p.id })
    for (const id of p.invited.keys()) send(id, { t: 'cancel', party: p.id })
  }
  recentParties.set(p.id, Date.now() + 10 * 60_000)
  if (recentParties.size > 20) recentParties.delete(recentParties.keys().next().value!)
  party = null
  closeVoiceWindow()
  hooks.presenceChanged()
  hooks.changed()
  stopTimerIfIdle()
}

/** Termine la partie s'il n'y reste plus personne. Renvoie true si elle est terminée. */
function endIfEmpty(p: Party): boolean {
  if (party !== p) return true
  if (hasLife(p)) return false
  endParty(true)
  return true
}

/** Répond « je ne suis pas dans cette partie » (au plus une fois toutes les 10 s par personne). */
function sayGone(to: string, partyId: string, isFriend: boolean): void {
  const until = recentParties.get(partyId)
  if (!isFriend && !(until && Date.now() < until)) return // (un inconnu qui écrit n'importe quoi : pas de réponse)
  const now = Date.now()
  if (now - (goneSent.get(to) ?? 0) < 10_000) return
  if (goneSent.size > 200) goneSent.clear()
  goneSent.set(to, now)
  send(to, { t: 'gone', party: partyId })
}

// ---------- Actions du joueur ----------

/** Invite un ami dans notre partie (créée s'il n'y en a pas). */
export function inviteFriend(id: string, name: string): void {
  if (id === me()) return
  // Il nous invite justement : l'inviter revient à accepter
  if (invite?.fromId === id) return answerInvite(true)
  if (!party) party = newParty(randomUUID())
  const p = party
  if (p.joining || p.invited.has(id)) return
  const peer = p.peers.get(id)
  if (peer && peer.state !== 'unreachable') return
  if (p.peers.size + p.invited.size + 1 >= MAX_PARTY) {
    hooks.notice(t('La partie vocale est pleine ({MAX_PARTY} personnes au plus).', { MAX_PARTY }))
    return
  }
  p.invited.set(id, { name, until: Date.now() + RING_MS })
  send(id, { t: 'invite', party: p.id, name: myName(), count: 1 + connectedCount(p) })
  ensureTimer()
  hooks.changed()
}

/** Entre dans une partie dont on connaît le numéro, en demandant la liste des membres à `via`. */
export function joinParty(partyId: string, via: string, viaName: string): void {
  if (!partyId || party?.id === partyId) return
  if (party) endParty(true)
  if (invite?.partyId === partyId) clearInvite()
  party = newParty(partyId)
  party.joining = { via, viaName, since: Date.now(), retried: false }
  send(via, { t: 'join', party: partyId, name: myName() })
  ensureTimer()
  hooks.changed()
}

/** Accepte (on quitte alors la partie où on était) ou refuse l'invitation reçue. */
export function answerInvite(accept: boolean): void {
  const current = invite
  if (!current) return
  clearInvite()
  if (!accept) {
    send(current.fromId, { t: 'decline', party: current.partyId })
    hooks.changed()
    return
  }
  joinParty(current.partyId, current.fromId, current.fromName)
}

export function leaveParty(): void {
  endParty(true)
}

export function setMuted(muted: boolean): void {
  const p = party
  if (!p || p.muted === muted) return
  p.muted = muted
  if (muted) p.meSpeaking = false
  if (p.voiceStarted) sendVoiceCommand({ kind: 'mute', muted })
  for (const peer of p.peers.values()) {
    if (peer.state === 'connected') send(peer.id, { t: 'mute', party: p.id, muted })
  }
  hooks.changed()
}

/** Règle le volume d'un membre chez nous (0 à 100), gardé pour les prochaines parties. */
export function setPeerVolume(id: string, level: number): void {
  if (!Number.isFinite(level)) return
  store.setVolume(id, level)
  if (party?.voiceStarted && party.peers.has(id)) {
    sendVoiceCommand({ kind: 'volume', peer: id, level: store.getVolume(id) / 100 })
  }
  hooks.changed()
}

/** Quelqu'un est retiré de nos amis : plus d'invitation en attente entre nous. */
export function forgetPerson(id: string): void {
  if (invite?.fromId === id) answerInvite(false)
  const p = party
  if (p?.invited.delete(id)) {
    send(id, { t: 'cancel', party: p.id })
    if (!endIfEmpty(p)) hooks.changed()
  }
}

/** Fermeture de Gamer Room : on quitte la partie et on refuse l'invitation en attente. */
export function stopParty(): void {
  if (invite) answerInvite(false)
  endParty(true)
}

// ---------- Messages reçus ----------

const PARTY_MESSAGES = new Set(['invite', 'cancel', 'decline', 'busy', 'join', 'roster', 'full', 'gone', 'hi', 'signal', 'leave', 'mute'])

function parseSignal(data: unknown): VoiceSignal | null {
  const signal = data as VoiceSignal | undefined
  if (!signal || (signal.type !== 'offer' && signal.type !== 'answer')) return null
  if (typeof signal.sdp !== 'string' || signal.sdp.length > 20_000) return null
  return { type: signal.type, sdp: signal.sdp }
}

function parseMembers(list: unknown): { id: string; name: string }[] {
  if (!Array.isArray(list)) return []
  const members: { id: string; name: string }[] = []
  for (const entry of list.slice(0, MAX_PARTY)) {
    const id = (entry as { id?: unknown })?.id
    const name = (entry as { name?: unknown })?.name
    if (typeof id === 'string' && /^[0-9a-f]{64}$/.test(id)) {
      members.push({ id, name: typeof name === 'string' ? cleanName(name) : '' })
    }
  }
  return members
}

/**
 * Un message d'une partie vocale. `friendName` : le pseudo de l'envoyeur s'il est notre ami (sinon null : un ami
 * d'ami, accepté seulement s'il connaît le numéro de notre partie). Renvoie false si ce n'est pas un message de partie.
 */
export function onPartyMessage(from: string, message: LinkMessage, friendName: string | null): boolean {
  if (!PARTY_MESSAGES.has(message.t)) return false
  const partyId = typeof message.party === 'string' && message.party.length <= 64 ? message.party : ''
  if (!partyId || from === me()) return true
  const now = Date.now()
  const name = (typeof message.name === 'string' ? cleanName(message.name) : '') || friendName || ''
  const p = party && party.id === partyId ? party : null

  switch (message.t) {
    case 'invite':
      if (friendName) onInvite(from, friendName, partyId, Number(message.count))
      return true
    case 'cancel':
      if (invite && invite.partyId === partyId && invite.fromId === from) {
        const cancelled = invite
        clearInvite()
        hooks.notice(t('{fromName} a annulé son invitation.', { fromName: cancelled.fromName }))
        hooks.changed()
      }
      return true
    case 'decline':
    case 'busy': {
      const entry = p?.invited.get(from)
      if (!p || !entry) return true
      p.invited.delete(from)
      hooks.notice(
        message.t === 'decline' ? t("{name} a refusé l'invitation.", { name: entry.name }) : t('{name} répond déjà à une autre invitation.', { name: entry.name })
      )
      if (!endIfEmpty(p)) hooks.changed()
      return true
    }
  }

  // Le reste : entre membres d'une même partie
  if (!p) {
    if (message.t === 'join' || message.t === 'hi' || message.t === 'signal' || message.t === 'roster') {
      sayGone(from, partyId, !!friendName)
    }
    return true
  }

  switch (message.t) {
    case 'join': {
      if (p.joining) return true // (on arrive tout juste nous-mêmes : il redemandera)
      const known = p.peers.get(from)
      const peer = known ?? addPeer(p, from, name, false)
      if (!peer) {
        send(from, { t: 'full', party: p.id })
        return true
      }
      if (name) peer.name = name
      p.invited.delete(from)
      send(from, { t: 'roster', party: p.id, name: myName(), members: rosterOf(p) })
      if (!known || known.state === 'unreachable') attempt(p, peer)
      hooks.changed()
      return true
    }
    case 'roster': {
      const members = parseMembers(message.members)
      if (p.joining) {
        if (from !== p.joining.via) return true
        p.joining = null
        for (const member of [{ id: from, name }, ...members]) {
          if (p.peers.has(member.id)) continue
          const peer = addPeer(p, member.id, member.name, true)
          if (peer) attempt(p, peer)
        }
        if (!endIfEmpty(p)) hooks.changed()
        return true
      }
      const sender = p.peers.get(from)
      if (!sender) return true
      sender.listedAt = now
      for (const member of members) {
        const existing = p.peers.get(member.id)
        if (existing) {
          existing.listedAt = now
          continue
        }
        const peer = addPeer(p, member.id, member.name, false)
        if (peer) attempt(p, peer)
      }
      hooks.changed()
      return true
    }
    case 'full':
      if (p.joining?.via === from) {
        endParty(false)
        hooks.notice(t('Cette partie vocale est pleine ({MAX_PARTY} personnes au plus).', { MAX_PARTY }))
      }
      return true
    case 'gone':
    case 'leave':
      if (p.joining?.via === from) {
        const viaName = p.joining.viaName
        endParty(false)
        hooks.notice(t('La partie vocale de {viaName} est terminée.', { viaName }))
        return true
      }
      p.invited.delete(from)
      removePeer(p, from, true)
      if (!endIfEmpty(p)) hooks.changed()
      return true
    case 'hi': {
      const known = p.peers.get(from)
      const peer = known ?? addPeer(p, from, name, false)
      if (!peer) return true
      peer.listedAt = now
      if (name) peer.name = name
      if (!known) {
        attempt(p, peer)
      } else if (me() < from) {
        // C'est à nous d'écrire l'offre. Déjà reliés et il redit « hi » : de son côté la connexion est tombée.
        if (peer.state === 'unreachable' || (peer.state === 'connected' && now - peer.connectedAt > 5_000)) {
          if (peer.state === 'connected') hooks.presenceChanged()
          attempt(p, peer)
        } else if (peer.state === 'connecting' && now - peer.lastOfferAt > REOFFER_MIN_MS) {
          reach(p, peer)
        }
      }
      hooks.changed()
      return true
    }
    case 'signal': {
      const data = parseSignal(message.data)
      if (!data) return true
      // Règle : l'offre vient toujours de la plus petite identité, la réponse de la plus grande
      if (data.type === 'offer' ? !(from < me()) : !(from > me())) return true
      let peer = p.peers.get(from)
      if (!peer) {
        if (data.type !== 'offer') return true
        peer = addPeer(p, from, name, false) ?? undefined
        if (!peer) return true
      }
      peer.listedAt = now
      if (name) peer.name = name
      if (data.type === 'offer') {
        // Une offre toute neuve : on repart sur une connexion neuve avec lui
        if (peer.state !== 'connecting') {
          if (peer.state === 'connected') hooks.presenceChanged()
          peer.state = 'connecting'
          peer.since = now
          peer.speaking = false
        }
        ensureVoice(p)
        sendVoiceCommand({ kind: 'volume', peer: from, level: store.getVolume(from) / 100 })
        sendVoiceCommand({ kind: 'peer', peer: from, offer: false })
      }
      sendVoiceCommand({ kind: 'signal', peer: from, data })
      hooks.changed()
      return true
    }
    case 'mute': {
      const peer = p.peers.get(from)
      if (peer) {
        peer.muted = message.muted === true
        hooks.changed()
      }
      return true
    }
  }
  return true
}

function onInvite(from: string, friendName: string, partyId: string, count: number): void {
  const now = Date.now()
  if (party?.id === partyId) return // (on y est déjà)
  if (invite && invite.partyId === partyId && invite.fromId === from) {
    invite.until = now + RING_MS
    return
  }
  // Invitations croisées : on vient de l'inviter, et lui aussi, chacun dans sa partie toute neuve. La partie au
  // plus petit numéro gagne : l'autre la rejoint tout seul (sinon les deux sonneraient sans jamais se rejoindre).
  if (party && party.peers.size === 0 && !party.joining && party.invited.has(from)) {
    if (partyId < party.id) joinParty(partyId, from, friendName)
    return
  }
  if (invite) {
    send(from, { t: 'busy', party: partyId })
    return
  }
  invite = {
    partyId,
    fromId: from,
    fromName: friendName,
    count: Number.isInteger(count) ? Math.min(MAX_PARTY, Math.max(1, count)) : 1,
    until: now + RING_MS
  }
  ensureTimer()
  console.log(`[vocal] Invitation reçue de ${friendName}`)
  hooks.notice(t("{friendName} t'invite en partie vocale.", { friendName }), 'invite')
  hooks.changed()
}

// ---------- Nouvelles de la fenêtre de la voix ----------

export function onVoiceEvent(event: VoiceEvent): void {
  const p = party
  if (!p) return
  switch (event.kind) {
    case 'signal':
      if (p.peers.has(event.peer)) send(event.peer, { t: 'signal', party: p.id, name: myName(), data: event.data })
      return
    case 'state': {
      const peer = p.peers.get(event.peer)
      if (!peer) return
      if (event.state === 'connected') {
        if (peer.state === 'connected') return
        const back = peer.wasConnected
        const first = connectedCount(p) === 0
        peer.state = 'connected'
        peer.wasConnected = true
        peer.connectedAt = Date.now()
        peer.listedAt = peer.connectedAt
        peer.failNoticed = false
        console.log(`[vocal] Connecté à ${peer.name}`)
        if (p.muted) send(peer.id, { t: 'mute', party: p.id, muted: true })
        if (back) hooks.notice(t('{name} est de retour dans la partie vocale.', { name: peer.name }))
        else if (!peer.quiet) hooks.notice(t('{name} a rejoint la partie vocale.', { name: peer.name }))
        else if (first) hooks.notice(t('Tu es dans la partie vocale.'))
        gossip(p)
        hooks.presenceChanged()
        hooks.changed()
        return
      }
      // 'failed' ou 'closed' : la connexion directe n'a pas pu se faire, ou elle est tombée
      if (peer.state === 'unreachable') return
      markUnreachable(p, peer, peer.state === 'connected' ? RETRY_LOST_MS : RETRY_MS)
      if (!endIfEmpty(p)) hooks.changed()
      return
    }
    case 'speaking': {
      let changed = p.meSpeaking !== event.me
      p.meSpeaking = event.me
      const talking = new Set(event.peers)
      for (const peer of p.peers.values()) {
        const speaking = talking.has(peer.id)
        if (peer.speaking !== speaking) {
          peer.speaking = speaking
          changed = true
        }
      }
      if (changed) hooks.changed()
      return
    }
    case 'error': {
      console.warn(`[vocal] ${event.message}`)
      if (event.reason === 'microphone') {
        endParty(true)
        hooks.notice(t('Micro introuvable ou refusé : branche un micro (ou vérifie Paramètres Windows → Confidentialité → Microphone).'))
        return
      }
      const peer = event.peer ? p.peers.get(event.peer) : undefined
      if (peer && peer.state !== 'unreachable') {
        markUnreachable(p, peer, peer.state === 'connected' ? RETRY_LOST_MS : RETRY_MS)
        if (!endIfEmpty(p)) hooks.changed()
      }
      return
    }
  }
}

// ---------- Vérifications régulières (chaque seconde, seulement pendant une partie ou une invitation) ----------

function tick(): void {
  const now = Date.now()
  if (invite && now >= invite.until) {
    const missed = invite
    clearInvite()
    hooks.notice(t('Invitation manquée de {fromName}.', { fromName: missed.fromName }))
    hooks.changed()
  }
  const p = party
  if (!p) return stopTimerIfIdle()
  let dirty = false

  for (const [id, entry] of [...p.invited]) {
    if (now < entry.until) continue
    p.invited.delete(id)
    send(id, { t: 'cancel', party: p.id })
    hooks.notice(t('{name} ne répond pas.', { name: entry.name }))
    dirty = true
  }

  if (p.joining) {
    const waited = now - p.joining.since
    if (waited >= JOIN_MAX_MS) {
      const viaName = p.joining.viaName
      endParty(false)
      hooks.notice(t('Impossible de rejoindre la partie vocale de {viaName} : pas de réponse.', { viaName }))
      return
    }
    if (waited >= JOIN_RETRY_MS && !p.joining.retried) {
      p.joining.retried = true
      send(p.joining.via, { t: 'join', party: p.id, name: myName() })
    }
  }

  for (const peer of [...p.peers.values()]) {
    if (peer.state === 'connecting') {
      if (now - peer.since >= CONNECT_MS) {
        markUnreachable(p, peer, RETRY_MS)
        dirty = true
      } else if (me() > peer.id && now - peer.lastHiAt >= HI_EVERY_MS) {
        peer.lastHiAt = now
        send(peer.id, { t: 'hi', party: p.id, name: myName() })
      }
    } else if (peer.state === 'unreachable') {
      if (now - peer.listedAt >= FORGET_MS) {
        removePeer(p, peer.id, false)
        dirty = true
      } else if (now >= peer.retryAt) {
        attempt(p, peer)
        dirty = true
      }
    }
  }

  if (now - p.lastGossipAt >= GOSSIP_MS) gossip(p)
  if (!endIfEmpty(p) && dirty) hooks.changed()
}
