// Amis et partie vocale : le « cerveau » côté main (voir docs/fonctionnalites/amis-et-partie-vocale.md).
//
//  - Devenir amis, au choix :
//     · le code d'invitation à 6 chiffres (inviteCode.ts) : l'un le crée, l'autre le tape, c'est fait tout de suite
//       (messages « pair » puis « pair-ok »). Les deux doivent avoir Gamer Room ouverte en même temps ;
//     · le code permanent « npub1… » : on colle celui de l'ami → il est dans notre liste « en attente », et on lui
//       envoie un « bonjour » (hello). Chez lui, ça devient une demande d'ami ; s'il accepte, il répond « d'accord »
//       (hello-ok). Le « bonjour » est renvoyé régulièrement tant qu'il n'a pas répondu.
//  - Présence : toutes les minutes, on dit à chaque ami qu'on est là, à quoi on joue, et dans quelle partie vocale
//    on est (il peut alors la rejoindre). Sans nouvelles depuis 2 min 30 : hors ligne.
//  - Partie vocale à plusieurs : tout est dans party.ts ; ici on lui passe ses messages et on la montre.
//  - Carnet de jeux (notes, avis) : la présence dit la version de notre carnet ; ses messages vont à
//    carnet/friendCarnets.ts.
//
// Tous les messages passent par nostrLink.ts (chiffrés, signés). On n'écoute que nos amis, sauf pour « bonjour »,
// la réponse à un code qu'on vient de taper, et les membres de notre partie vocale (amis de nos amis).

import { randomUUID } from 'node:crypto'
import * as nip19 from 'nostr-tools/nip19'
import { clipboard } from 'electron'
import { IPC } from '@shared/ipc'
import { compareNames, t } from '@shared/i18n'
import type { Friend, InviteCode, RedeemResult, SocialState } from '@shared/types'
import { getHub, sendToHub } from '../hub'
import { getPlayingGame } from '../gameLauncher'
import { isOverlayOpen, sendToOverlay } from '../gameOverlay'
import { cleanName, getIdentity, parseFriendCode, setMyName } from './identity'
import * as store from './friendsStore'
import * as party from './party'
import { cancelInviteCode, createInviteCode, getInviteCode, inviteCodeAddresses } from './inviteCode'
import { isLinkConnected, sendTo, startLink, stopLink, type LinkMessage } from './nostrLink'
import { initVoiceWindow } from './voiceWindow'
import { hidePartyToast, initPartyToast, showPartyToast } from './partyToast'
import { broadcastCarnet, carnetNameChanged, carnetNotice, setCarnetAnnouncer, startPublicCarnet } from '../carnet/carnet'
import { forgetFriendCarnet, initCarnetSharing, myPresenceVersion, onCarnetMessage, onFriendPresence } from '../carnet/friendCarnets'

/** Toutes les combien on redit « je suis là » à chaque ami. */
const PRESENCE_EVERY_MS = 60_000
/** Sans nouvelles depuis ce temps : l'ami est hors ligne. */
const OFFLINE_AFTER_MS = 150_000
/** Vérification régulière (amis partis, relais joignables). */
const TICK_MS = 15_000
/** Code d'un ami tapé : on attend sa réponse ce temps-là, en redemandant une fois. */
const REDEEM_RETRY_MS = 4_000
const REDEEM_MAX_MS = 12_000

/** Ce qu'on sait d'un ami en ce moment (pas enregistré). */
interface Live {
  lastSeen: number
  playing: string | null
  /** Numéro Steam du jeu en cours (pour afficher sa jaquette, même si on ne l'a pas). */
  playingSteamAppId: number | null
  /** La partie vocale où il se trouve (on peut la rejoindre). */
  party: { id: string; count: number } | null
}

const live = new Map<string, Live>()
/** Code d'un ami qu'on vient de taper : on attend sa réponse (« pair-ok » avec ce numéro). */
let redeeming: { nonce: string; done: (result: RedeemResult) => void } | null = null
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
    playingSteamAppId: f.status === 'ok' && isOnline(f.id) ? (live.get(f.id)?.playingSteamAppId ?? null) : null,
    party: f.status === 'ok' && isOnline(f.id) ? (live.get(f.id)?.party ?? null) : null
  }))
  // En ligne d'abord, puis par ordre alphabétique
  friends.sort((a, b) => Number(b.online) - Number(a.online) || compareNames(a.name, b.name))
  return {
    myName: me.name,
    myCode: me.code,
    friends,
    requests: store.listRequests(),
    ...party.getPartyState(),
    inviteCode: getInviteCode(),
    connected: isLinkConnected()
  }
}

/** Envoie l'état à ceux qui l'affichent : le hub (sa petite carte) et le menu sur le côté (la partie vocale). */
function broadcast(): void {
  const state = getSocialState()
  sendToHub(IPC.socialState, state)
  sendToOverlay(IPC.socialState, state)
}

/**
 * Petit message pour le joueur, montré là où il regarde : dans le menu sur le côté s'il est ouvert, dans le hub
 * s'il est devant, sinon par-dessus le jeu (partyToast.ts). Une invitation n'a besoin de la notification que
 * par-dessus le jeu : le menu et le hub l'affichent déjà eux-mêmes, avec ses boutons.
 */
function notice(text: string, kind: 'info' | 'invite' = 'info'): void {
  const hub = getHub()
  if (isOverlayOpen()) {
    if (kind === 'info') sendToOverlay(IPC.socialNotice, text)
  } else if (hub && hub.isVisible() && hub.isFocused()) {
    if (kind === 'info') sendToHub(IPC.socialNotice, text)
  } else {
    showPartyToast(text, kind)
  }
}

// ---------- Envoi ----------

function send(friendId: string, message: LinkMessage): void {
  void sendTo(friendId, message)
}

function presenceMessage(ask = false): LinkMessage {
  return {
    t: 'presence',
    name: getIdentity().name,
    playing: lastPlaying,
    steamAppId: lastPlayingSteamAppId,
    party: party.presenceParty(),
    // (version de notre carnet de jeux : l'ami nous le redemande s'il a changé, carnet/friendCarnets.ts)
    cv: myPresenceVersion(),
    online: true,
    ask
  }
}

/** Redit tout de suite à nos amis où on en est (jeu, partie vocale). */
function sendPresenceNow(): void {
  for (const friend of store.listFriends()) if (friend.status === 'ok') send(friend.id, presenceMessage())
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
    case 'pair-ok': {
      // La réponse au code à 6 chiffres qu'on vient de taper : l'ami nous donne sa vraie identité
      if (!redeeming || message.nonce !== redeeming.nonce || from === getIdentity().publicKey) return
      const friendName = name || friend?.name || t('Ami')
      store.putFriend({ id: from, name: friendName, status: 'ok' })
      seen(from, null)
      send(from, presenceMessage(true))
      redeeming.done({ ok: true, name: friendName })
      broadcast()
      return
    }
    case 'hello': {
      // Quelqu'un a collé notre code permanent
      if (friend) {
        // Déjà dans notre liste (on l'avait ajouté aussi) : ami des deux côtés
        store.putFriend({ ...friend, name: name || friend.name, status: 'ok' })
        seen(from, null)
        send(from, { t: 'hello-ok', name: getIdentity().name })
        send(from, presenceMessage())
        broadcast()
      } else if (name && store.putRequest(from, name)) {
        console.log(`[amis] Demande d'ami reçue de ${name}`)
        notice(t('{name} veut devenir ton ami.', { name }))
        broadcast()
      }
      return
    }
    case 'hello-ok': {
      // Il a accepté notre demande
      if (!friend) return
      store.putFriend({ ...friend, name: name || friend.name, status: 'ok' })
      seen(from, null)
      if (friend.status === 'pending') notice(t("{name} a accepté ta demande d'ami.", { name: name || friend.name }))
      send(from, presenceMessage())
      broadcast()
      return
    }
  }

  // Partie vocale : nos amis, et les amis de nos amis qui sont dans NOTRE partie (party.ts vérifie son numéro)
  if (party.onPartyMessage(from, message, friend?.status === 'ok' ? friend.name : null)) return

  // Tout le reste : seulement de nos amis
  if (!friend) return
  // Un ami « en attente » qui nous parle normalement : c'est qu'il nous a acceptés (réponse perdue en route)
  if (friend.status === 'pending' && message.t === 'presence') store.putFriend({ ...friend, status: 'ok' })
  if (name && name !== friend.name) store.putFriend({ ...store.getFriend(from)!, name })

  // Carnet de jeux : seulement entre amis confirmés
  if (message.t.startsWith('carnet-')) {
    const current = store.getFriend(from)
    if (current?.status === 'ok') onCarnetMessage(from, current.name, message)
    return
  }

  if (message.t !== 'presence') return
  const wasOnline = isOnline(from)
  if (message.online === false) {
    live.delete(from)
  } else {
    const playing = typeof message.playing === 'string' ? message.playing.slice(0, 80) : null
    const steamAppId =
      playing && Number.isInteger(message.steamAppId) && (message.steamAppId as number) > 0
        ? (message.steamAppId as number)
        : null
    seen(from, playing, steamAppId, parsePresenceParty(message.party))
    // Il vient d'arriver (ou il le demande) : on lui répond tout de suite qu'on est là aussi
    if (message.ask === true || !wasOnline) send(from, presenceMessage())
    // Son carnet de jeux a changé depuis notre copie : on le lui redemande
    const current = store.getFriend(from)
    if (current?.status === 'ok') onFriendPresence(from, current.name, message.cv)
  }
  broadcast()
}

/** La partie vocale annoncée par un ami dans sa présence (null : aucune, ou annonce abîmée). */
function parsePresenceParty(value: unknown): Live['party'] {
  const info = value as { id?: unknown; n?: unknown } | null
  if (!info || typeof info.id !== 'string' || !info.id || info.id.length > 64) return null
  const count = Number.isInteger(info.n) ? Math.min(party.MAX_PARTY, Math.max(2, info.n as number)) : 2
  return { id: info.id, count }
}

/** Nouvelles d'un ami : il est en ligne. */
function seen(
  id: string,
  playing: string | null,
  playingSteamAppId: number | null = null,
  inParty: Live['party'] = live.get(id)?.party ?? null
): void {
  live.set(id, { lastSeen: Date.now(), playing, playingSteamAppId, party: inParty })
}

// ---------- Actions de l'interface ----------

/** Ajoute un ami avec son code. Renvoie un message d'erreur, ou null si c'est bon. */
export function addFriend(code: string): string | null {
  const id = parseFriendCode(code)
  if (!id) return t("Ce n'est pas un code permanent. Il commence par « npub1 » : demande à ton ami de le recopier en entier.")
  if (id === getIdentity().publicKey) return t("C'est ton propre code !")
  const existing = store.getFriend(id)
  if (existing?.status === 'ok') return t('{name} est déjà ton ami.', { name: existing.name })
  // Il nous avait déjà envoyé une demande : ajouter son code revient à l'accepter
  const request = store.listRequests().find((r) => r.id === id)
  if (request) {
    answerRequest(id, true)
    return null
  }
  store.putFriend({ id, name: existing?.name ?? t('Ami en attente'), status: 'pending' })
  send(id, { t: 'hello', name: getIdentity().name })
  broadcast()
  return null
}

/** Demande en ami quelqu'un vu dans le carnet public (sa clé publique) : il reçoit une demande d'ami normale. */
export function addFriendById(id: string): string | null {
  if (!/^[0-9a-f]{64}$/.test(id)) return t("Ce n'est pas quelqu'un de Gamer Room.")
  return addFriend(nip19.npubEncode(id))
}

/** Ajoute l'ami dont le code permanent est dans le presse-papiers. Renvoie un message d'erreur, ou null. */
export async function addFriendFromClipboard(): Promise<string | null> {
  const text = String(await clipboard.readText()).trim()
  if (!text) return t("Le presse-papiers est vide : copie d'abord le code permanent que ton ami t'a envoyé.")
  return addFriend(text.slice(0, 400))
}

/** Copie notre code dans le presse-papiers : celui à 6 chiffres du moment, ou le permanent. */
export function copyMyCode(kind: 'invite' | 'permanent'): boolean {
  const code = kind === 'invite' ? getInviteCode()?.code : getIdentity().code
  if (!code) return false
  clipboard.writeText(code)
  return true
}

/** Demande en ami quelqu'un de notre partie vocale (l'ami d'un ami) : il reçoit une demande d'ami normale. */
export function addPartyMember(id: string): void {
  const name = party.partyMemberName(id)
  if (!name || store.getFriend(id)) return
  if (store.listRequests().some((r) => r.id === id)) return answerRequest(id, true)
  store.putFriend({ id, name, status: 'pending' })
  send(id, { t: 'hello', name: getIdentity().name })
  broadcast()
}

// ---------- Code d'invitation à 6 chiffres (inviteCode.ts) ----------

/** Crée notre code d'invitation (10 minutes). Chaque ami qui le tape est ajouté tout de suite. */
export async function createCode(): Promise<InviteCode | null> {
  const created = await createInviteCode(
    (from, message) => {
      if (from === getIdentity().publicKey) return
      const existing = store.getFriend(from)
      const name = (typeof message.name === 'string' ? cleanName(message.name) : '') || existing?.name || t('Ami')
      const nonce = typeof message.nonce === 'string' ? message.nonce.slice(0, 64) : ''
      store.putFriend({ id: from, name, status: 'ok' })
      seen(from, null)
      send(from, { t: 'pair-ok', name: getIdentity().name, nonce })
      if (existing?.status !== 'ok') {
        console.log(`[amis] ${name} ajouté avec le code d'invitation`)
        notice(t('{name} est maintenant ton ami.', { name }))
      }
      broadcast()
    },
    () => broadcast()
  )
  broadcast()
  return created
}

export function cancelCode(): void {
  cancelInviteCode()
  broadcast()
}

/** Tape le code à 6 chiffres d'un ami : on lui écrit, il répond avec sa vraie identité (voir « pair-ok »). */
export async function redeemCode(text: string): Promise<RedeemResult> {
  const code = text.replace(/\D/g, '')
  if (code.length !== 6) return { ok: false, error: t('Le code fait 6 chiffres.') }
  if (getInviteCode()?.code === code) return { ok: false, error: t("C'est ton propre code : c'est à ton ami de le taper.") }
  if (!isLinkConnected()) return { ok: false, error: t("Pas de connexion au réseau des amis. Vérifie qu'Internet marche.") }
  if (redeeming) redeeming.done({ ok: false, error: t('Annulé.') })
  const addresses = await inviteCodeAddresses(code)
  const nonce = randomUUID()
  const ask = (): void => {
    for (const address of addresses) send(address, { t: 'pair', name: getIdentity().name, nonce })
  }
  return new Promise((resolve) => {
    const retry = setTimeout(ask, REDEEM_RETRY_MS)
    const giveUp = setTimeout(
      () =>
        current.done({
          ok: false,
          error: t('Ce code ne répond pas. Vérifie les 6 chiffres, et que ton ami a toujours son code affiché (il dure 10 minutes).')
        }),
      REDEEM_MAX_MS
    )
    const current = {
      nonce,
      done: (result: RedeemResult): void => {
        if (redeeming !== current) return
        redeeming = null
        clearTimeout(retry)
        clearTimeout(giveUp)
        resolve(result)
      }
    }
    redeeming = current
    ask()
  })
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
  party.forgetPerson(id)
  store.removeFriend(id)
  live.delete(id)
  forgetFriendCarnet(id)
  broadcast()
  broadcastCarnet()
}

export function changeMyName(name: string): void {
  setMyName(name)
  sayHello()
  broadcast()
  // (notre profil public, si le carnet l'est, porte notre pseudo)
  carnetNameChanged()
}

/** Invite un ami dans notre partie vocale (créée s'il n'y en a pas encore). */
export function inviteFriend(id: string): void {
  const friend = store.getFriend(id)
  if (friend?.status === 'ok') party.inviteFriend(id, friend.name)
}

/** Rejoint la partie vocale où se trouve un ami, sans invitation (elle est ouverte à ses amis). */
export function joinFriend(id: string): void {
  const friend = store.getFriend(id)
  const theirs = isOnline(id) ? live.get(id)?.party : null
  if (friend?.status === 'ok' && theirs) party.joinParty(theirs.id, id, friend.name)
}

/** Accepte ou refuse l'invitation reçue. */
export function answerInvite(accept: boolean): void {
  party.answerInvite(accept)
}

/** Quitte la partie vocale (les autres continuent sans nous). */
export function hangUp(): void {
  party.leaveParty()
}

export function setMuted(muted: boolean): void {
  party.setMuted(muted)
}

/** Volume d'un membre de la partie, chez nous (0 à 100). */
export function setMemberVolume(id: string, level: number): void {
  party.setPeerVolume(id, level)
}

/** Une invitation attend-elle une réponse ? (le menu sur le côté s'ouvre alors directement dessus) */
export function hasPendingInvite(): boolean {
  return party.hasPendingInvite()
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
  sendPresenceNow()
}

/**
 * La liste d'amis vient d'être changée par le compte Gamer Room (main/account/ : amis arrivés d'un autre PC) :
 * on dit bonjour aux nouveaux et l'interface se met à jour.
 */
export function friendsReplaced(): void {
  if (!started) return
  sayHello(true)
  broadcast()
}

export function startSocial(): void {
  if (started) return
  started = true
  party.initParty({
    changed: broadcast,
    notice,
    inviteCleared: () => hidePartyToast(true),
    presenceChanged: sendPresenceNow
  })
  initPartyToast()
  initVoiceWindow(party.onVoiceEvent)
  initCarnetSharing({ send, myId: () => getIdentity().publicKey, changed: broadcastCarnet, notice: carnetNotice })
  setCarnetAnnouncer(sendPresenceNow)
  startLink(onMessage)
  startPublicCarnet()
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

/** Fermeture de Gamer Room : on quitte la partie et on dit au revoir (au mieux : les messages partent peut-être pas). */
export function stopSocial(): void {
  if (!started) return
  party.stopParty()
  cancelInviteCode()
  for (const friend of store.listFriends()) {
    if (friend.status === 'ok') send(friend.id, { t: 'presence', name: getIdentity().name, online: false })
  }
  setTimeout(stopLink, 300)
}
