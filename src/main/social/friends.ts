// Amis et partie vocale : le « cerveau » côté main (voir docs/fonctionnalites/amis-et-partie-vocale.md).
//
//  - Ajouter un ami : on colle son code ami → il est dans notre liste « en attente », et on lui envoie un
//    « bonjour » (hello). Chez lui, ça devient une demande d'ami ; s'il accepte, il répond « d'accord »
//    (hello-ok) et nous voilà amis des deux côtés. Le « bonjour » est renvoyé régulièrement tant qu'il n'a pas
//    répondu (il n'avait peut-être pas Gamer Room ouverte).
//  - Présence : toutes les minutes, on dit à chaque ami qu'on est là (et à quoi on joue). Sans nouvelles depuis
//    2 min 30 : hors ligne. Au démarrage, on demande aussi aux amis de répondre tout de suite (ask).
//  - Appel : inviter (invite) → l'ami accepte (accept) ou refuse (decline) → les deux fenêtres cachées de la voix
//    (voiceWindow.ts) s'échangent leur « description de connexion » (signal) par la même boîte aux lettres,
//    puis la voix passe EN DIRECT d'un PC à l'autre. Raccrocher (hangup) prévient l'autre.
//
// Tous les messages passent par nostrLink.ts (chiffrés, signés). On n'écoute que nos amis, sauf pour « bonjour ».

import { randomUUID } from 'node:crypto'
import { Notification } from 'electron'
import { IPC } from '@shared/ipc'
import type { Friend, SocialState, VoiceCall, VoiceEvent, VoiceSignal } from '@shared/types'
import { getHub, sendToHub, showHub } from '../hub'
import { getPlayingGame } from '../gameLauncher'
import { cleanName, getIdentity, parseFriendCode, setMyName } from './identity'
import * as store from './friendsStore'
import { isLinkConnected, sendTo, startLink, stopLink, type LinkMessage } from './nostrLink'
import { closeVoiceWindow, initVoiceWindow, sendVoiceCommand } from './voiceWindow'

/** Toutes les combien on redit « je suis là » à chaque ami. */
const PRESENCE_EVERY_MS = 60_000
/** Sans nouvelles depuis ce temps : l'ami est hors ligne. */
const OFFLINE_AFTER_MS = 150_000
/** Vérification régulière (amis partis, relais joignables). */
const TICK_MS = 15_000
/** Une invitation sans réponse s'arrête au bout de ce temps. */
const RING_MS = 35_000
/** Les deux PC ont ce temps pour se connecter, sinon : échec. */
const CONNECT_MS = 25_000

/** Ce qu'on sait d'un ami en ce moment (pas enregistré). */
interface Live {
  lastSeen: number
  playing: string | null
  /** Numéro Steam du jeu en cours (pour afficher sa jaquette, même si on ne l'a pas). */
  playingSteamAppId: number | null
}

const live = new Map<string, Live>()
let call: VoiceCall | null = null
let callTimer: NodeJS.Timeout | null = null
let started = false
let lastConnected = false
/** Dernier jeu annoncé aux amis (pour prévenir tout de suite quand il change), et son numéro Steam. */
let lastPlaying: string | null = null
let lastPlayingSteamAppId: number | null = null

// ---------- État envoyé à l'interface ----------

function isOnline(id: string): boolean {
  const info = live.get(id)
  return !!info && Date.now() - info.lastSeen < OFFLINE_AFTER_MS
}

export function getSocialState(): SocialState {
  const me = getIdentity()
  const friends: Friend[] = store.listFriends().map((f) => ({
    id: f.id,
    name: f.name,
    status: f.status,
    online: f.status === 'ok' && isOnline(f.id),
    playing: f.status === 'ok' && isOnline(f.id) ? (live.get(f.id)?.playing ?? null) : null,
    playingSteamAppId: f.status === 'ok' && isOnline(f.id) ? (live.get(f.id)?.playingSteamAppId ?? null) : null
  }))
  // En ligne d'abord, puis par ordre alphabétique
  friends.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'fr'))
  return {
    myName: me.name,
    myCode: me.code,
    friends,
    requests: store.listRequests(),
    call,
    connected: isLinkConnected()
  }
}

function broadcast(): void {
  sendToHub(IPC.socialState, getSocialState())
}

function notice(text: string): void {
  sendToHub(IPC.socialNotice, text)
}

/** Notification de Windows quand le hub n'est pas devant les yeux du joueur (en jeu, réduit…). */
function notifyIfHidden(body: string): void {
  const hub = getHub()
  if (hub && hub.isVisible() && hub.isFocused()) return
  if (!Notification.isSupported()) return
  const toast = new Notification({ title: 'Gamer Room', body, silent: false })
  toast.on('click', () => showHub())
  toast.show()
}

// ---------- Envoi ----------

function send(friendId: string, message: LinkMessage): void {
  void sendTo(friendId, message)
}

function presenceMessage(ask = false): LinkMessage {
  return { t: 'presence', name: getIdentity().name, playing: lastPlaying, steamAppId: lastPlayingSteamAppId, online: true, ask }
}

/** Dit à tous les amis qu'on est là (et redit « bonjour » à ceux qui n'ont pas encore répondu). */
function sayHello(ask = false): void {
  for (const friend of store.listFriends()) {
    if (friend.status === 'ok') send(friend.id, presenceMessage(ask))
    else send(friend.id, { t: 'hello', name: getIdentity().name })
  }
}

// ---------- Réception ----------

function onMessage(from: string, message: LinkMessage): void {
  const friend = store.getFriend(from)
  const name = typeof message.name === 'string' ? cleanName(message.name) : ''

  switch (message.t) {
    case 'hello': {
      // Quelqu'un a collé notre code ami
      if (friend) {
        // Déjà dans notre liste (on l'avait ajouté aussi) : ami des deux côtés
        store.putFriend({ ...friend, name: name || friend.name, status: 'ok' })
        seen(from, null)
        send(from, { t: 'hello-ok', name: getIdentity().name })
        send(from, presenceMessage())
        broadcast()
      } else if (name && store.putRequest(from, name)) {
        console.log(`[amis] Demande d'ami reçue de ${name}`)
        notice(`${name} veut devenir ton ami.`)
        notifyIfHidden(`${name} veut devenir ton ami.`)
        broadcast()
      }
      return
    }
    case 'hello-ok': {
      // Il a accepté notre demande
      if (!friend) return
      store.putFriend({ ...friend, name: name || friend.name, status: 'ok' })
      seen(from, null)
      if (friend.status === 'pending') notice(`${name || friend.name} a accepté ta demande d'ami.`)
      send(from, presenceMessage())
      broadcast()
      return
    }
  }

  // Tout le reste : seulement de nos amis
  if (!friend) return
  // Un ami « en attente » qui nous parle normalement : c'est qu'il nous a acceptés (réponse perdue en route)
  if (friend.status === 'pending' && message.t === 'presence') store.putFriend({ ...friend, status: 'ok' })
  if (name && name !== friend.name) store.putFriend({ ...store.getFriend(from)!, name })

  switch (message.t) {
    case 'presence': {
      const wasOnline = isOnline(from)
      if (message.online === false) {
        live.delete(from)
      } else {
        const playing = typeof message.playing === 'string' ? message.playing.slice(0, 80) : null
        const steamAppId =
          playing && Number.isInteger(message.steamAppId) && (message.steamAppId as number) > 0
            ? (message.steamAppId as number)
            : null
        seen(from, playing, steamAppId)
        // Il vient d'arriver (ou il le demande) : on lui répond tout de suite qu'on est là aussi
        if (message.ask === true || !wasOnline) send(from, presenceMessage())
      }
      broadcast()
      return
    }
    case 'invite':
      return onInvite(from, String(message.call ?? ''))
  }

  // Messages d'un appel : seulement de l'ami de l'appel en cours, et pour CET appel
  const current = call && call.friendId === from && call.callId === message.call ? call : null
  if (!current) return
  switch (message.t) {
    case 'cancel':
      if (current.phase === 'ringing') endCall(`${current.friendName} a annulé l'invitation.`, false)
      return
    case 'accept':
      if (current.phase === 'calling') {
        setCall({ ...current, phase: 'connecting' })
        startCallTimer(CONNECT_MS, () => failCall())
        sendVoiceCommand({ kind: 'start', role: 'caller' })
      }
      return
    case 'decline':
      if (current.phase === 'calling') endCall(`${current.friendName} a refusé l'invitation.`, false)
      return
    case 'busy':
      if (current.phase === 'calling') endCall(`${current.friendName} est déjà en appel.`, false)
      return
    case 'signal': {
      const data = message.data as VoiceSignal | undefined
      if (!data || (data.type !== 'offer' && data.type !== 'answer')) return
      if (typeof data.sdp !== 'string' || data.sdp.length > 20_000) return
      sendVoiceCommand({ kind: 'signal', data: { type: data.type, sdp: data.sdp } })
      return
    }
    case 'hangup':
      endCall(`${current.friendName} a raccroché.`, false)
      return
  }
}

/** Nouvelles d'un ami : il est en ligne. */
function seen(id: string, playing: string | null, playingSteamAppId: number | null = null): void {
  live.set(id, { lastSeen: Date.now(), playing, playingSteamAppId })
}

function onInvite(from: string, callId: string): void {
  const friend = store.getFriend(from)
  if (!friend || friend.status !== 'ok' || !callId) return
  if (call) {
    if (call.callId !== callId) send(from, { t: 'busy', call: callId })
    return
  }
  seen(from, live.get(from)?.playing ?? null, live.get(from)?.playingSteamAppId ?? null)
  setCall({ callId, friendId: from, friendName: friend.name, phase: 'ringing', muted: false, meSpeaking: false, friendSpeaking: false })
  // Pas de réponse : l'invitation disparaît (l'autre arrête aussi de son côté)
  startCallTimer(RING_MS, () => endCall(`Invitation manquée de ${friend.name}.`, false))
  console.log(`[vocal] Invitation reçue de ${friend.name}`)
  notifyIfHidden(`${friend.name} t'invite en partie vocale. Ouvre Gamer Room pour répondre.`)
}

// ---------- Appel ----------

function setCall(next: VoiceCall | null): void {
  call = next
  broadcast()
}

function startCallTimer(ms: number, onTimeout: () => void): void {
  if (callTimer) clearTimeout(callTimer)
  callTimer = setTimeout(() => {
    callTimer = null
    onTimeout()
  }, ms)
}

/** Fin de l'appel. `tellFriend` : prévenir l'ami (on raccroche nous-mêmes). */
function endCall(message: string | null, tellFriend: boolean): void {
  if (!call) return
  const ended = call
  if (tellFriend) {
    const kind = ended.phase === 'calling' ? 'cancel' : ended.phase === 'ringing' ? 'decline' : 'hangup'
    send(ended.friendId, { t: kind, call: ended.callId })
  }
  if (callTimer) clearTimeout(callTimer)
  callTimer = null
  closeVoiceWindow()
  setCall(null)
  if (message) notice(message)
}

function failCall(): void {
  if (!call) return
  endCall(
    `Impossible de se connecter à ${call.friendName}. Un des deux réseaux bloque peut-être la connexion directe.`,
    true
  )
}

function onVoiceEvent(event: VoiceEvent): void {
  if (!call) return
  switch (event.kind) {
    case 'signal':
      send(call.friendId, { t: 'signal', call: call.callId, data: event.data })
      return
    case 'state':
      if (event.state === 'connected' && call.phase !== 'connected') {
        if (callTimer) clearTimeout(callTimer)
        callTimer = null
        console.log(`[vocal] Connecté à ${call.friendName}`)
        setCall({ ...call, phase: 'connected' })
      } else if (event.state === 'failed') {
        failCall()
      } else if (event.state === 'closed') {
        endCall(`L'appel avec ${call.friendName} est coupé.`, true)
      }
      return
    case 'speaking':
      if (event.me !== call.meSpeaking || event.friend !== call.friendSpeaking) {
        setCall({ ...call, meSpeaking: event.me, friendSpeaking: event.friend })
      }
      return
    case 'error':
      console.warn(`[vocal] ${event.message}`)
      endCall(
        event.reason === 'microphone'
          ? 'Micro introuvable ou refusé : branche un micro (ou vérifie Paramètres Windows → Confidentialité → Microphone).'
          : `Erreur de la partie vocale : ${event.message}`,
        true
      )
      return
  }
}

// ---------- Actions de l'interface ----------

/** Ajoute un ami avec son code. Renvoie un message d'erreur, ou null si c'est bon. */
export function addFriend(code: string): string | null {
  const id = parseFriendCode(code)
  if (!id) return "Ce code ami n'est pas valable. Il commence par « npub1 » : vérifie qu'il est copié en entier."
  if (id === getIdentity().publicKey) return "C'est ton propre code ami !"
  const existing = store.getFriend(id)
  if (existing?.status === 'ok') return `${existing.name} est déjà ton ami.`
  // Il nous avait déjà envoyé une demande : ajouter son code revient à l'accepter
  const request = store.listRequests().find((r) => r.id === id)
  if (request) {
    answerRequest(id, true)
    return null
  }
  store.putFriend({ id, name: existing?.name ?? 'Ami en attente', status: 'pending' })
  send(id, { t: 'hello', name: getIdentity().name })
  broadcast()
  return null
}

/** Répond à une demande d'ami reçue. */
export function answerRequest(id: string, accept: boolean): void {
  const request = store.listRequests().find((r) => r.id === id)
  if (!request) return
  if (accept) {
    store.putFriend({ id, name: request.name, status: 'ok' })
    send(id, { t: 'hello-ok', name: getIdentity().name })
    send(id, presenceMessage(true))
  } else {
    store.dropRequest(id)
  }
  broadcast()
}

export function removeFriendById(id: string): void {
  if (call?.friendId === id) endCall(null, true)
  store.removeFriend(id)
  live.delete(id)
  broadcast()
}

export function changeMyName(name: string): void {
  setMyName(name)
  sayHello()
  broadcast()
}

/** Invite un ami en partie vocale. */
export function inviteFriend(id: string): void {
  const friend = store.getFriend(id)
  if (!friend || friend.status !== 'ok' || call) return
  const callId = randomUUID()
  setCall({ callId, friendId: id, friendName: friend.name, phase: 'calling', muted: false, meSpeaking: false, friendSpeaking: false })
  send(id, { t: 'invite', call: callId })
  startCallTimer(RING_MS, () => endCall(`${friend.name} ne répond pas.`, true))
}

/** Accepte ou refuse l'invitation reçue. */
export function answerInvite(accept: boolean): void {
  if (!call || call.phase !== 'ringing') return
  if (!accept) {
    endCall(null, true)
    return
  }
  send(call.friendId, { t: 'accept', call: call.callId })
  setCall({ ...call, phase: 'connecting' })
  startCallTimer(CONNECT_MS, () => failCall())
  // Celui qui accepte attend la « description de connexion » de celui qui a invité (voiceEngine.ts)
  sendVoiceCommand({ kind: 'start', role: 'callee' })
}

/** Raccroche (ou annule l'invitation envoyée, ou refuse celle reçue). */
export function hangUp(): void {
  endCall(null, true)
}

export function setMuted(muted: boolean): void {
  if (!call) return
  setCall({ ...call, muted })
  sendVoiceCommand({ kind: 'mute', muted })
}

// ---------- Démarrage / arrêt ----------

/** Le jeu en cours a changé (lancé, fermé) : les amis le voient tout de suite. */
export function noteGameChanged(): void {
  if (!started) return
  const game = getPlayingGame()?.game ?? null
  const playing = game?.name ?? null
  if (playing === lastPlaying) return
  lastPlaying = playing
  lastPlayingSteamAppId = game?.steamAppId ?? null
  for (const friend of store.listFriends()) if (friend.status === 'ok') send(friend.id, presenceMessage())
}

export function startSocial(): void {
  if (started) return
  started = true
  initVoiceWindow(onVoiceEvent)
  startLink(onMessage)
  // Laisse le temps aux relais de se connecter, puis : « je suis là, et vous ? »
  setTimeout(() => {
    sayHello(true)
    broadcast()
  }, 2500)
  setInterval(() => sayHello(), PRESENCE_EVERY_MS)
  setInterval(() => {
    const connected = isLinkConnected()
    let changed = connected !== lastConnected
    lastConnected = connected
    for (const [id, info] of live) {
      if (Date.now() - info.lastSeen >= OFFLINE_AFTER_MS) {
        live.delete(id)
        changed = true
      }
    }
    if (changed) broadcast()
  }, TICK_MS)
}

/** Fermeture de Gamer Room : on raccroche et on dit au revoir (au mieux : les messages partent peut-être pas). */
export function stopSocial(): void {
  if (!started) return
  endCall(null, true)
  for (const friend of store.listFriends()) {
    if (friend.status === 'ok') send(friend.id, { t: 'presence', name: getIdentity().name, online: false })
  }
  setTimeout(stopLink, 300)
}
