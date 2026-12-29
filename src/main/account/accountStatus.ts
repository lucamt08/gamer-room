// Où en est le compte Gamer Room de ce PC, tel que l'interface l'affiche (Paramètres › Compte), et l'annonce de ses
// changements au hub et au menu en jeu (ses paramètres le montrent aussi).

import { IPC } from '@shared/ipc'
import type { AccountStatus } from '@shared/types'
import { sendToHubAndMenu } from '../toWindows'
import { getNotice, getSession } from './accountStore'
import { contentHash, currentContent } from './vaultContent'

export function getAccountStatus(): AccountStatus {
  const session = getSession()
  const content = currentContent()
  if (!session) {
    return { state: 'signed-out', localName: content.name, localFriends: content.friends.length, notice: getNotice() }
  }
  return {
    state: 'signed-in',
    email: session.email,
    pseudo: content.name || session.pseudo,
    friends: content.friends.length,
    upToDate: contentHash(content) === session.syncedHash,
    notice: getNotice()
  }
}

export function announceAccountStatus(): void {
  sendToHubAndMenu(IPC.accountStatus, getAccountStatus())
}
