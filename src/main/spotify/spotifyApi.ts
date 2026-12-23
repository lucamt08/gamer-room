// Les demandes à l'API de Spotify (https://api.spotify.com/v1/…), avec le jeton d'accès du joueur.
//  - 401 : le jeton est périmé → on en redemande un, une fois ;
//  - 429 : trop de demandes → Spotify dit combien attendre (Retry-After) : on n'envoie plus rien jusque-là ;
//  - 403 « PREMIUM_REQUIRED » : piloter la lecture demande Spotify Premium (le profil ne dit plus si le joueur
//    l'a : on le découvre à la réponse) ;
//  - 403 « pas inscrit » : l'appli Gamer Room est en « mode développement » chez Spotify, seuls les comptes ajoutés
//    à sa liste (5 au plus) y ont droit. Le joueur s'est bien connecté, mais Spotify refuse tout le reste.
// Depuis février 2026, certaines adresses ont changé (ex. les titres d'une playlist : /playlists/{id}/items) :
// voir docs/fonctionnalites/spotify.md.

import { net } from 'electron'
import { spotifyClientId } from '@shared/spotify'
import { t } from '@shared/i18n'
import { dropAccessToken, getAccessToken } from './spotifyAuth'

const API = 'https://api.spotify.com/v1'

/** Pourquoi une demande n'a pas marché, en clair pour l'interface */
export class SpotifyError extends Error {
  constructor(
    message: string,
    /**
     * 'auth' : plus connecté ; 'premium' : il faut Premium ; 'device' : aucun appareil ; 'unlisted' : compte pas
     * sur la liste de l'appli Gamer Room ; 'rate' : trop de demandes ; 'other' : le reste
     */
    readonly kind: 'auth' | 'premium' | 'device' | 'unlisted' | 'rate' | 'other'
  ) {
    super(message)
  }
}

/** Pas de demande avant cette heure (Spotify a demandé d'attendre) */
let quietUntil = 0

/**
 * Une demande à l'API. Renvoie la réponse lue (JSON), ou null quand Spotify ne renvoie rien (204 : « c'est fait »,
 * ou « rien ne joue »). Lance une SpotifyError sinon.
 */
export async function spotifyRequest<T>(method: 'GET' | 'PUT' | 'POST', path: string, body?: unknown): Promise<T | null> {
  if (Date.now() < quietUntil) throw new SpotifyError(t('Spotify demande de patienter un peu.'), 'rate')
  const clientId = spotifyClientId()
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(clientId)
    if (!token) throw new SpotifyError(t("Gamer Room n'est pas connecté à Spotify."), 'auth')
    let response: Response
    try {
      response = await net.fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10_000)
      })
    } catch {
      throw new SpotifyError(t('Spotify ne répond pas.'), 'other')
    }
    if (response.status === 401 && attempt === 0) {
      dropAccessToken()
      continue
    }
    if (response.status === 204 || response.status === 202) return null
    const text = await response.text().catch(() => '')
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null // (réponse qui n'est pas du JSON : une page d'erreur)
    }
    if (response.ok) return data as T
    if (response.status === 429) {
      const wait = Number(response.headers.get('Retry-After')) || 5
      quietUntil = Date.now() + wait * 1000
      console.log(`[spotify] Trop de demandes : pause de ${wait} s`)
      throw new SpotifyError(t('Spotify demande de patienter un peu.'), 'rate')
    }
    const reason = (data as { error?: { reason?: string; message?: string } } | null)?.error
    if (response.status === 401) throw new SpotifyError(t("Gamer Room n'est plus connecté à Spotify."), 'auth')
    if (response.status === 403 && reason?.reason === 'PREMIUM_REQUIRED') {
      throw new SpotifyError(t('Piloter la musique demande Spotify Premium.'), 'premium')
    }
    // (réponse en texte, pas en JSON : « User not registered in the Developer Dashboard »)
    if (response.status === 403 && /not registered|developer dashboard/i.test(text)) {
      throw new SpotifyError(
        t("Ce compte Spotify n'est pas encore sur la liste de l'appli Gamer Room (5 joueurs au plus) : demande au responsable de Gamer Room de l'y ajouter."),
        'unlisted'
      )
    }
    if (response.status === 404 && reason?.reason === 'NO_ACTIVE_DEVICE') {
      throw new SpotifyError(t("Aucun appareil Spotify n'est ouvert."), 'device')
    }
    console.log(`[spotify] ${method} ${path.split('?')[0]} : erreur ${response.status}${reason?.reason ? ` (${reason.reason})` : ''}`)
    throw new SpotifyError(t('Spotify a répondu une erreur ({status}).', { status: response.status }), 'other')
  }
  throw new SpotifyError(t("Gamer Room n'est plus connecté à Spotify."), 'auth')
}
