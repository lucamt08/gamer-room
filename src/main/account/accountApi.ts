// Parler au serveur des comptes (server/comptes) : une demande en JSON, une réponse en JSON.
// Le serveur répond aux erreurs par { erreur: un mot court, message: une phrase pour le joueur } : on garde les deux.
// Rien de ce qui part ou arrive n'est écrit dans le journal (adresse e-mail, preuve, jeton, coffre).

import { app, net } from 'electron'
import { ACCOUNT_SERVER_URL } from '@shared/accountServer'
import { locale, t } from '@shared/i18n'
import { accountServerText } from './accountServerTexts'

/** Une demande refusée par le serveur (ou qui n'a pas pu l'atteindre : code « reseau »). */
export class AccountServerError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly triesLeft?: number
  ) {
    super(message)
  }
}

/** L'adresse du serveur. En développement seulement, GAMER_ROOM_ACCOUNT_SERVER peut la remplacer (« wrangler dev »). */
function serverUrl(): string {
  const local = app.isPackaged ? '' : (process.env['GAMER_ROOM_ACCOUNT_SERVER'] ?? '')
  return (local || ACCOUNT_SERVER_URL).replace(/\/+$/, '')
}

/** Envoie une demande au serveur des comptes. `token` : le jeton de connexion de ce PC, si la demande en a besoin. */
export async function askAccountServer<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object, token?: string): Promise<T> {
  // (la langue : celle des mails que le serveur envoie, server/comptes/src/langues.js)
  const headers: Record<string, string> = { 'Accept-Language': locale() }
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`
  let response: Response
  try {
    response = await net.fetch(serverUrl() + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000)
    })
  } catch {
    throw new AccountServerError('reseau', t('Le serveur des comptes ne répond pas. Vérifie ta connexion à Internet et réessaie.'), 0)
  }
  let data: Record<string, unknown> | null = null
  try {
    data = (await response.json()) as Record<string, unknown>
  } catch {
    // (réponse illisible : traitée juste en dessous)
  }
  if (!response.ok || !data) {
    const code = typeof data?.['erreur'] === 'string' ? data['erreur'] : 'serveur'
    const triesLeft = typeof data?.['essaisRestants'] === 'number' ? data['essaisRestants'] : undefined
    throw new AccountServerError(
      code,
      typeof data?.['message'] === 'string'
        ? accountServerText(data['message'], code, triesLeft)
        : t('Le serveur des comptes a eu un problème ({status}). Réessaie dans un moment.', { status: response.status }),
      response.status,
      triesLeft
    )
  }
  return data as T
}
