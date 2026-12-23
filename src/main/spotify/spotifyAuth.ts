// Connexion à Spotify : la « clé » qui permet à Gamer Room de lire les playlists du joueur et de piloter sa musique.
//
// Comment ça marche (« Authorization Code + PKCE », la méthode de Spotify pour les applis de bureau) :
//  1. Gamer Room invente un mot secret au hasard (le « vérificateur ») et en envoie seulement l'empreinte.
//  2. La page de connexion de Spotify s'ouvre dans le navigateur du joueur (spotifyAccount.ts la montre dans le
//     panneau). Il clique « Accepter ».
//  3. Spotify renvoie le navigateur vers http://127.0.0.1:<port>/callback : c'est Gamer Room qui écoute là (un
//     tout petit serveur web, seulement sur ce PC, seulement le temps de la connexion). L'adresse porte un code.
//  4. Gamer Room échange ce code (et le mot secret du 1.) contre deux jetons : un « jeton d'accès » (valable 1 h)
//     et un « jeton de renouvellement » (pour en redemander un sans se reconnecter).
//
// Pas de « Client secret » : une seule appli « Gamer Room » chez Spotify pour tous les joueurs, dont l'identifiant
// (public) est dans shared/spotify.ts. Rien de secret n'est dans le code. Le jeton de renouvellement est gardé
// CHIFFRÉ par Windows (safeStorage) dans userData/spotify-auth.json. Aucun jeton n'est jamais écrit dans le journal.

import { createServer, type Server } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { net, safeStorage } from 'electron'
import { SPOTIFY_REDIRECT_PATH, SPOTIFY_REDIRECT_PORT, SPOTIFY_REDIRECT_URI } from '@shared/spotify'
import { language, t } from '@shared/i18n'
import { readJson, writeJson } from '../jsonStore'

const FILE = 'spotify-auth.json'
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
/**
 * Port de retour : celui écrit dans la page de l'appli Spotify du joueur (Paramètres → Comptes l'affiche).
 * Avec PKCE, Spotify accepte un autre port de ce PC tant que le chemin est le même : s'il est pris, on en prend un libre.
 */
const REDIRECT_PORT = SPOTIFY_REDIRECT_PORT
const REDIRECT_PATH = SPOTIFY_REDIRECT_PATH
const REDIRECT_URI = SPOTIFY_REDIRECT_URI
/** Ce que Gamer Room demande le droit de faire (lire ce qui joue, le piloter, lire les playlists et les titres likés) */
const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read'
].join(' ')
/** Le joueur a ce temps pour se connecter, ensuite le petit serveur s'arrête */
const LOGIN_TIMEOUT_MS = 5 * 60_000

/** Ce qui est gardé sur le disque */
interface StoredAuth {
  /** L'identifiant d'appli avec lequel la connexion a été faite (un autre identifiant = plus connecté) */
  clientId: string
  /** Jeton de renouvellement, chiffré par Windows (base64) */
  refresh: string
}

/** Jeton d'accès en mémoire seulement */
let access: { token: string; expiresAt: number; clientId: string } | null = null
/** Jeton de renouvellement en clair, en mémoire (quand Windows ne sait pas chiffrer : rien n'est gardé sur le disque) */
let refreshInMemory: { clientId: string; token: string } | null = null
/** Connexion en cours (le petit serveur qui attend le retour du navigateur) */
let pending: { server: Server; timer: NodeJS.Timeout; cancel: () => void } | null = null

const base64url = (buffer: Buffer): string => buffer.toString('base64url')

function readRefresh(clientId: string): string | null {
  if (refreshInMemory?.clientId === clientId) return refreshInMemory.token
  const stored = readJson<StoredAuth | null>(FILE, null)
  if (!stored || stored.clientId !== clientId || typeof stored.refresh !== 'string') return null
  try {
    return safeStorage.decryptString(Buffer.from(stored.refresh, 'base64'))
  } catch {
    return null // (fichier abîmé, ou copié depuis un autre PC : Windows ne sait pas le lire)
  }
}

function saveRefresh(clientId: string, token: string): void {
  refreshInMemory = { clientId, token }
  if (!safeStorage.isEncryptionAvailable()) {
    console.log("[spotify] Windows ne peut pas chiffrer : la connexion n'est gardée que jusqu'à la fermeture de Gamer Room")
    return
  }
  writeJson(FILE, { clientId, refresh: safeStorage.encryptString(token).toString('base64') } satisfies StoredAuth)
}

/** Une connexion est-elle gardée pour cet identifiant d'appli ? */
export function hasConnection(clientId: string): boolean {
  return !!clientId && readRefresh(clientId) !== null
}

/** Oublie la connexion (bouton « Se déconnecter », ou Spotify qui l'a retirée). */
export function forgetConnection(): void {
  access = null
  refreshInMemory = null
  writeJson(FILE, null)
}

/** Réponse de Spotify quand il donne des jetons */
interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  error?: string
}

async function requestTokens(params: Record<string, string>): Promise<TokenResponse> {
  const response = await net.fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(15_000)
  })
  return ((await response.json().catch(() => ({}))) as TokenResponse) ?? {}
}

function keepTokens(clientId: string, answer: TokenResponse): boolean {
  if (!answer.access_token) return false
  access = { token: answer.access_token, expiresAt: Date.now() + (answer.expires_in ?? 3600) * 1000, clientId }
  // (Spotify en donne parfois un nouveau : l'ancien ne marche alors plus)
  if (answer.refresh_token) saveRefresh(clientId, answer.refresh_token)
  return true
}

/**
 * Un jeton d'accès valable (redemandé tout seul quand il expire), ou null si le joueur n'est pas connecté ou si
 * Spotify a retiré la connexion (mot de passe changé, accès retiré dans son compte).
 */
export async function getAccessToken(clientId: string): Promise<string | null> {
  if (!clientId) return null
  if (access && access.clientId === clientId && Date.now() < access.expiresAt - 60_000) return access.token
  const refresh = readRefresh(clientId)
  if (!refresh) return null
  try {
    const answer = await requestTokens({ grant_type: 'refresh_token', refresh_token: refresh, client_id: clientId })
    if (keepTokens(clientId, answer)) return access!.token
    if (answer.error === 'invalid_grant' || answer.error === 'invalid_client') {
      console.log(`[spotify] Connexion refusée par Spotify (${answer.error}) : à refaire`)
      forgetConnection()
    }
  } catch {
    console.log('[spotify] Spotify ne répond pas (jeton non renouvelé)')
  }
  return null
}

/** Le jeton d'accès actuel est refusé (401) : le prochain getAccessToken en redemande un. */
export function dropAccessToken(): void {
  access = null
}

/** Petite page affichée dans le navigateur à la fin (le joueur la voit dans le panneau). */
function page(title: string, text: string): string {
  return `<!doctype html><html lang="${language()}"><head><meta charset="utf-8"><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0">
<div style="text-align:center;max-width:520px"><h1 style="font-weight:600">${title}</h1><p>${text}</p></div></body></html>`
}

/** Écoute sur ce PC seulement ; renvoie le port obtenu (REDIRECT_PORT s'il est libre, sinon un autre). */
function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (error: NodeJS.ErrnoException): void => {
      if (error.code !== 'EADDRINUSE') return reject(error)
      server.listen(0, '127.0.0.1') // (port pris : n'importe quel port libre, accepté par Spotify avec PKCE)
    }
    server.on('error', onError)
    server.on('listening', () => {
      server.off('error', onError)
      const address = server.address()
      resolve(typeof address === 'object' && address ? address.port : REDIRECT_PORT)
    })
    server.listen(REDIRECT_PORT, '127.0.0.1')
  })
}

/** Arrête une connexion en cours (nouvelle demande, ou Gamer Room qui se ferme). */
export function cancelLogin(): void {
  pending?.cancel()
}

/**
 * Prépare la connexion : démarre le petit serveur de retour et renvoie l'adresse de la page de connexion de
 * Spotify, à ouvrir dans le navigateur. `done` est appelé une seule fois : null si c'est bon, sinon le problème
 * (en français, pour l'interface).
 */
export async function prepareLogin(clientId: string, done: (problem: string | null) => void): Promise<string> {
  cancelLogin()
  const verifier = base64url(randomBytes(64))
  const challenge = base64url(createHash('sha256').update(verifier).digest())
  const state = base64url(randomBytes(16))
  let finished = false
  let redirectUri = REDIRECT_URI

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (url.pathname !== REDIRECT_PATH) {
      response.writeHead(404).end()
      return
    }
    const reply = (title: string, text: string): void => {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page(title, text))
    }
    if (finished) return reply('Gamer Room', t('Tu peux fermer cet onglet.'))
    if (url.searchParams.get('state') !== state) return reply(t('Lien inattendu'), t('Recommence depuis Gamer Room.'))
    const code = url.searchParams.get('code')
    if (!code) {
      reply(t('Pas connecté'), t('La connexion a été refusée. Tu peux fermer cet onglet et réessayer depuis Gamer Room.'))
      return finish(t('Connexion refusée sur la page de Spotify.'))
    }
    void requestTokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId, code_verifier: verifier })
      .then((answer) => {
        if (keepTokens(clientId, answer)) {
          reply(t('C’est bon !'), t('Gamer Room est connecté à ton compte Spotify. Tu peux fermer cet onglet.'))
          finish(null)
        } else {
          reply(t('Pas connecté'), t('Spotify a refusé la connexion. Vérifie ton identifiant dans Gamer Room.'))
          finish(t('Spotify a refusé la connexion ({error}).', { error: answer.error ?? t('erreur inconnue') }))
        }
      })
      .catch(() => {
        reply(t('Pas connecté'), t('Spotify ne répond pas. Réessaie dans un moment.'))
        finish(t('Spotify ne répond pas.'))
      })
  })

  function finish(problem: string | null): void {
    if (finished) return
    finished = true
    clearTimeout(timer)
    // (laisse au navigateur le temps de recevoir la page de fin)
    setTimeout(() => server.close(), 1_000)
    if (pending?.server === server) pending = null
    console.log(problem ? `[spotify] Connexion pas faite : ${problem}` : '[spotify] Connecté')
    done(problem)
  }

  const timer = setTimeout(() => finish(t('Temps dépassé : la page de connexion est restée ouverte trop longtemps.')), LOGIN_TIMEOUT_MS)
  pending = { server, timer, cancel: () => finish(t('Connexion annulée.')) }
  const port = await listen(server)
  redirectUri = `http://127.0.0.1:${port}${REDIRECT_PATH}`
  if (port !== REDIRECT_PORT) console.log(`[spotify] Port ${REDIRECT_PORT} pris : retour sur le port ${port}`)

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
    scope: SCOPES
  })
  return `${AUTHORIZE_URL}?${params.toString()}`
}
