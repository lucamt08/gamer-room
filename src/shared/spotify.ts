// Ce que le main et l'interface savent tous les deux de la connexion à Spotify (main/spotify/).

/**
 * L'identifiant (« Client ID ») de L'APPLI GAMER ROOM chez Spotify : une seule pour tous les joueurs, créée une fois
 * par le responsable du projet sur developer.spotify.com (voir docs/fonctionnalites/spotify.md). Les joueurs n'ont
 * rien à créer : ils voient seulement la page de connexion officielle de Spotify.
 * Ce n'est PAS un secret : avec la connexion PKCE il n'y a pas de « Client secret », et cet identifiant est écrit
 * en clair dans l'adresse de la page de connexion (comme dans toute appli de bureau). Le « Client secret » de
 * l'appli, lui, ne doit JAMAIS être écrit ici ni nulle part dans le dépôt.
 * '' = pas encore créé : Paramètres → Comptes dit que Spotify n'est pas prêt.
 */
export const SPOTIFY_CLIENT_ID = ''

/**
 * Adresse de retour, déclarée UNE fois dans la page de l'appli Gamer Room chez Spotify (« Redirect URI »). Avec la
 * connexion PKCE, Spotify accepte un autre port de ce PC si celui-ci est pris (même chemin).
 */
export const SPOTIFY_REDIRECT_PORT = 38457
export const SPOTIFY_REDIRECT_PATH = '/callback'
export const SPOTIFY_REDIRECT_URI = `http://127.0.0.1:${SPOTIFY_REDIRECT_PORT}${SPOTIFY_REDIRECT_PATH}`

/** Un identifiant d'appli Spotify (« Client ID ») a 32 lettres et chiffres */
export function isSpotifyClientId(text: string): boolean {
  return /^[0-9a-zA-Z]{32}$/.test(text)
}

/** L'identifiant de Gamer Room s'il est rempli, sinon '' (Spotify pas prêt dans cette version). */
export function spotifyClientId(): string {
  return isSpotifyClientId(SPOTIFY_CLIENT_ID) ? SPOTIFY_CLIENT_ID : ''
}
