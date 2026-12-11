// Le code d'invitation : 6 chiffres à dire à un ami pour devenir amis, à la place du long code « npub1… »
// (voir docs/decisions/0022-code-d-invitation-a-6-chiffres.md).
//
// Comment deux PC se trouvent avec seulement 6 chiffres, sans serveur à nous :
//  1. celui qui crée le code tire 6 chiffres au hasard. Avec ces chiffres (et l'heure, par tranche de 10 minutes),
//     un calcul LENT et toujours identique (scrypt) fabrique une clé secrète « de passage », donc une identité de
//     passage sur le réseau des amis (Nostr). Il écoute les messages adressés à cette identité ;
//  2. l'ami tape les 6 chiffres : son PC refait le même calcul, trouve la même identité de passage, et lui écrit
//     « c'est moi, voici mon pseudo » (message « pair », chiffré et signé avec sa VRAIE identité) ;
//  3. le créateur reçoit le message, connaît donc la vraie identité de son ami, l'ajoute, et lui répond avec sa
//     vraie identité à lui (message « pair-ok »). Les voilà amis des deux côtés (friends.ts).
//
// Pourquoi c'est raisonnablement sûr malgré 6 chiffres seulement :
//  - le code ne marche que 10 minutes, et on peut l'annuler ;
//  - le calcul est lent exprès (environ 0,1 s) et dépend de l'heure : pour deviner un code en regardant passer
//    les messages, il faudrait refaire un million de calculs lents toutes les 10 minutes ;
//  - chaque personne ajoutée avec le code s'affiche (« Luca est maintenant ton ami ») : rien ne se fait en cachette.
// Le long code permanent reste là pour un ami qui n'est pas connecté en même temps (identity.ts).

import { randomInt, scrypt } from 'node:crypto'
import { getPublicKey } from 'nostr-tools/pure'
import type { InviteCode } from '@shared/types'
import { listenAs, type LinkMessage } from './nostrLink'

/** Durée de vie d'un code (ms). */
const VALID_MS = 10 * 60_000
/** Le calcul dépend de l'heure, par tranches de cette durée (ms). */
const SLOT_MS = 10 * 60_000
/** Au plus ce nombre d'amis ajoutés avec un même code (un code qui aurait fuité ne sert pas à l'infini). */
const MAX_USES = 12

let current: { code: string; expiresAt: number; users: Set<string>; stop: () => void; timer: NodeJS.Timeout } | null = null

/**
 * La clé secrète de passage d'un code pour une tranche d'heure. Calcul lent (scrypt) fait dans un autre fil :
 * le processus principal reste libre (souris, clavier, manette).
 */
function passKey(code: string, slot: number): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    scrypt(code, `gamer-room/code-ami/v1/${slot}`, 32, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (error, key) => {
      if (error) return resolve(null)
      const secret = new Uint8Array(key)
      try {
        getPublicKey(secret) // (une clé sur des milliards de milliards n'est pas valable : on vérifie)
        resolve(secret)
      } catch {
        resolve(null)
      }
    })
  })
}

function slotOf(time: number): number {
  return Math.floor(time / SLOT_MS)
}

/** Notre code du moment (null : aucun, ou périmé). */
export function getInviteCode(): InviteCode | null {
  if (!current || Date.now() >= current.expiresAt) return null
  return { code: current.code, expiresAt: current.expiresAt }
}

/**
 * Crée un nouveau code (l'ancien s'arrête) et écoute ceux qui le tapent : `onPair` reçoit leur vraie identité et
 * leur message. `onEnd` : le code s'est arrêté tout seul (10 minutes passées). Renvoie null si le calcul a échoué.
 */
export async function createInviteCode(
  onPair: (from: string, message: LinkMessage) => void,
  onEnd: () => void
): Promise<InviteCode | null> {
  cancelInviteCode()
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const secret = await passKey(code, slotOf(Date.now()))
  if (!secret) return null
  cancelInviteCode() // (un autre code a pu être créé pendant le calcul)
  const created = {
    code,
    expiresAt: Date.now() + VALID_MS,
    users: new Set<string>(),
    stop: listenAs(secret, (from, message) => {
      if (current !== created || message.t !== 'pair') return
      // (le même ami peut écrire deux fois : son PC réessaie s'il n'a pas eu de réponse)
      if (!created.users.has(from) && created.users.size >= MAX_USES) return
      created.users.add(from)
      onPair(from, message)
    }),
    timer: setTimeout(() => {
      if (current !== created) return
      cancelInviteCode()
      onEnd()
    }, VALID_MS)
  }
  current = created
  return { code, expiresAt: created.expiresAt }
}

/** Arrête le code en cours : plus personne ne peut l'utiliser. */
export function cancelInviteCode(): void {
  if (!current) return
  current.stop()
  clearTimeout(current.timer)
  current = null
}

/**
 * Les identités de passage auxquelles écrire quand on tape le code d'un ami : celle de la tranche d'heure
 * actuelle, de la précédente (code créé il y a quelques minutes) et de la suivante (horloges un peu décalées).
 * Une seule est la bonne : les autres messages se perdent, personne ne les écoute.
 */
export async function inviteCodeAddresses(code: string): Promise<string[]> {
  const slot = slotOf(Date.now())
  const keys = await Promise.all([slot - 1, slot, slot + 1].map((s) => passKey(code, s)))
  return keys.filter((key): key is Uint8Array => key !== null).map((key) => getPublicKey(key))
}
