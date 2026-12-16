// Connexion au compte PlayStation (PSN) du joueur, pour la Collection.
//
// Sony n'a pas d'API publique : on passe par celle de l'appli PlayStation pour téléphone (non officielle,
// docs/decisions/0030-compte-playstation.md). Trois « clés » :
//  - le NPSSO : le cookie de connexion du compte Sony (~60 jours). Le joueur le colle dans les Paramètres.
//    Il donne accès à TOUT le compte : on s'en sert UNE fois, puis on l'oublie (jamais écrit, jamais dans le journal) ;
//  - le token de rafraîchissement : ~10 jours, droits de l'appli mobile seulement. C'est LUI qu'on garde,
//    chiffré par Windows (safeStorage : illisible sur un autre PC ou par un autre compte Windows) ;
//  - le token d'accès : 1 heure, gardé seulement en mémoire, envoyé avec chaque demande.
// Mesuré (décembre 2026) : rafraîchir ne renouvelle PAS les 10 jours. Après, il faut un nouveau NPSSO ;
// la Collection garde en attendant la dernière copie des jeux (psnGames.ts).
//
// Ces clés ne partent JAMAIS ailleurs que chez Sony (ca.account.sony.com).

import { safeStorage } from 'electron'
import { existsSync, rmSync } from 'node:fs'
import { readJson, userDataPath, writeJson } from '../jsonStore'

const FILE = 'psn-auth.json'
const AUTH = 'https://ca.account.sony.com/api/authz/v3/oauth'
// Identifiant public de l'appli PlayStation pour téléphone (le même pour tout le monde, pas un secret du joueur)
const CLIENT_ID = '09515159-7237-4370-9b40-3806e67c0891'
const CLIENT_BASIC = 'MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A='
const REDIRECT = 'com.scee.psxandroid.scecompcall://redirect'
const SCOPE = 'psn:mobile.v2.core psn:clientapp'

/** Ce qui est écrit sur le disque : le token de rafraîchissement CHIFFRÉ, et sa date de fin. */
interface StoredAuth {
  refreshToken: string // chiffré par safeStorage, en base64
  refreshExpiresAt: string
}

interface TokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  refresh_token_expires_in?: number
  error?: string
}

/** Token d'accès en mémoire (jamais écrit). */
let access: { token: string; expiresAt: number } | null = null

function readStored(): StoredAuth | null {
  const stored = readJson<StoredAuth | null>(FILE, null)
  return stored?.refreshToken && stored.refreshExpiresAt ? stored : null
}

/** Fin de validité de la connexion gardée, ou null s'il n'y en a pas (ou plus). */
export function connectionExpiresAt(): string | null {
  const stored = readStored()
  if (!stored) return null
  return Date.parse(stored.refreshExpiresAt) > Date.now() ? stored.refreshExpiresAt : null
}

/** Oublie la connexion (bouton « Déconnecter », ou connexion refusée par Sony). */
export function disconnect(): void {
  access = null
  const path = userDataPath(FILE)
  if (existsSync(path)) rmSync(path, { force: true })
}

/** Demande des tokens à Sony. */
async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch(`${AUTH}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${CLIENT_BASIC}` },
    body: new URLSearchParams({ ...params, token_format: 'jwt' }),
    signal: AbortSignal.timeout(15_000)
  })
  const body = (await response.json().catch(() => ({}))) as TokenResponse
  if (!response.ok || !body.access_token) {
    throw new Error(`Sony a refusé la connexion (HTTP ${response.status}${body.error ? `, ${body.error}` : ''}).`)
  }
  return body
}

/** Retient les tokens reçus : celui d'accès en mémoire, celui de rafraîchissement chiffré sur le disque. */
function keep(tokens: TokenResponse): void {
  access = { token: tokens.access_token!, expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000 }
  if (tokens.refresh_token && tokens.refresh_token_expires_in) {
    writeJson(FILE, {
      refreshToken: safeStorage.encryptString(tokens.refresh_token).toString('base64'),
      refreshExpiresAt: new Date(Date.now() + tokens.refresh_token_expires_in * 1000).toISOString()
    } satisfies StoredAuth)
  }
}

/**
 * Se connecte avec le NPSSO collé par le joueur (le code seul, ou toute la ligne {"npsso":"…"}).
 * Le NPSSO n'est utilisé que dans cette fonction : il n'est gardé nulle part.
 */
export async function connectWithNpsso(pasted: string): Promise<void> {
  const npsso = (/"npsso"\s*:\s*"([^"]+)"/.exec(pasted)?.[1] ?? pasted).trim()
  if (!/^[A-Za-z0-9]{40,128}$/.test(npsso)) {
    throw new Error("Ce n'est pas un code NPSSO : il fait 64 lettres et chiffres (voir l'aide sous le champ).")
  }
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows ne peut pas chiffrer la connexion sur ce PC.')

  // 1. NPSSO → code d'autorisation (Sony répond par une redirection vers l'appli mobile, qui contient le code)
  const query = new URLSearchParams({
    access_type: 'offline',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT,
    response_type: 'code',
    scope: SCOPE
  })
  const response = await fetch(`${AUTH}/authorize?${query}`, {
    headers: { Cookie: `npsso=${npsso}` },
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000)
  })
  const location = response.headers.get('location') ?? ''
  const code = location.includes('code=') ? new URL(location).searchParams.get('code') : null
  if (!code) throw new Error('Code refusé par Sony : il a peut-être expiré. Reprends-en un nouveau.')

  // 2. Code → tokens
  keep(await tokenRequest({ code, redirect_uri: REDIRECT, grant_type: 'authorization_code' }))
}

/**
 * Token d'accès valable pour parler à Sony, ou null si la connexion a expiré (il faut alors un nouveau NPSSO).
 * Rafraîchi tout seul quand il lui reste moins d'une minute.
 */
export async function getAccessToken(): Promise<string | null> {
  if (access && access.expiresAt - Date.now() > 60_000) return access.token
  const stored = readStored()
  if (!stored) return null
  if (Date.parse(stored.refreshExpiresAt) <= Date.now()) {
    disconnect() // expiré : on n'a plus rien à garder
    return null
  }
  let refreshToken: string
  try {
    refreshToken = safeStorage.decryptString(Buffer.from(stored.refreshToken, 'base64'))
  } catch {
    disconnect() // chiffré sur un autre PC / un autre compte Windows : illisible
    return null
  }
  try {
    keep(await tokenRequest({ refresh_token: refreshToken, grant_type: 'refresh_token', scope: SCOPE }))
  } catch (error) {
    // Refus de Sony (mot de passe changé, déconnexion de tous les appareils…) : la connexion ne vaut plus rien.
    // Une coupure d'Internet, elle, ne doit pas déconnecter le joueur.
    if ((error as Error).message.includes('HTTP 4')) disconnect()
    throw error
  }
  return access!.token
}
