// Le compte Spotify du joueur dans Gamer Room (« Ma musique », panels/Service.tsx ; dans les DA de test, Paramètres → Comptes) :
//   - où en est la connexion (pas connecté, en cours, connecté avec son nom) ;
//   - « Se connecter » : la page de Spotify s'ouvre dans le navigateur du joueur, MONTRÉE DANS LE PANNEAU du hub
//     (launcherEmbed.ts, openBrowserPagePanel), jamais par-dessus Gamer Room. Dès que Spotify a répondu, le
//     panneau se referme tout seul et rend la fenêtre du navigateur à sa place ;
//   - « Se déconnecter » : la connexion est oubliée (rien ne reste sur le PC).
// Le nom du compte n'est jamais écrit dans le journal.

import { shell } from 'electron'
import { IPC } from '@shared/ipc'
import { t } from '@shared/i18n'
import type { SpotifyStatus } from '@shared/types'
import { spotifyClientId } from '@shared/spotify'
import { sendToHubAndMenu } from '../toWindows'
import { closeLauncherPanel, getPanelTarget, isPanelOpen, openBrowserPagePanel } from '../launcherEmbed'
import { cancelLogin, forgetConnection, hasConnection, prepareLogin } from './spotifyAuth'
import { SpotifyError, spotifyRequest } from './spotifyApi'

/** Titre du panneau pendant la connexion (pour savoir si c'est encore NOTRE panneau qui est ouvert) */
const panelTitle = (): string => t('Connexion à Spotify')

let connecting = false
let lastError: string | undefined
/** Le profil, lu une fois par connexion */
let profile: { clientId: string; id: string; name: string; image?: string } | null = null

/** Où en est la connexion (lue tout de suite : le nom vient de la dernière lecture du profil). */
export function getSpotifyStatus(): SpotifyStatus {
  const clientId = spotifyClientId()
  // (identifiant de Gamer Room pas encore écrit dans shared/spotify.ts : Spotify n'est pas prêt dans cette version)
  if (!clientId) return { state: 'missing-id' }
  if (connecting) return { state: 'connecting' }
  if (!hasConnection(clientId)) return { state: 'disconnected', error: lastError }
  const known = profile?.clientId === clientId ? profile : null
  if (!known && !lastError) void readProfile(clientId)
  return { state: 'connected', name: known?.name, image: known?.image, error: lastError }
}

/** Prévient l'interface (Paramètres → Comptes, Musique et vocal) que la connexion a changé. */
export function announceSpotifyStatus(): void {
  sendToHubAndMenu(IPC.spotifyStatus, getSpotifyStatus())
}

let readingProfile = false
async function readProfile(clientId: string): Promise<void> {
  if (readingProfile) return
  readingProfile = true
  try {
    const me = await spotifyRequest<{ display_name?: string; id?: string; images?: { url: string }[] }>('GET', '/me')
    profile = { clientId, id: me?.id ?? '', name: me?.display_name || me?.id || 'Spotify', image: me?.images?.[0]?.url }
    announceSpotifyStatus()
  } catch (error) {
    // Compte pas sur la liste de l'appli : Paramètres → Comptes le dit. Le reste n'est pas grave : on réessaiera à la
    // prochaine lecture (si la connexion est perdue, hasConnection le dira)
    if (error instanceof SpotifyError && error.kind === 'unlisted') {
      lastError = error.message
      announceSpotifyStatus()
    }
  } finally {
    readingProfile = false
  }
}

/** Le numéro du compte (pour jouer ses titres likés), lu avec le profil. */
export async function getSpotifyUserId(): Promise<string | null> {
  const clientId = spotifyClientId()
  if (profile?.clientId !== clientId || !profile.id) await readProfile(clientId)
  return profile?.clientId === clientId && profile.id ? profile.id : null
}

/** « Se connecter à Spotify » */
export async function loginToSpotify(): Promise<void> {
  const clientId = spotifyClientId()
  if (!clientId) return announceSpotifyStatus()
  lastError = undefined
  connecting = true
  announceSpotifyStatus()
  let url: string
  try {
    url = await prepareLogin(clientId, (problem) => {
      connecting = false
      lastError = problem ?? undefined
      if (!problem) void readProfile(clientId)
      announceSpotifyStatus()
      // Fini : le panneau se referme (après un instant, pour que le joueur voie « C'est bon ! »), et la fenêtre
      // du navigateur retourne à sa place. Seulement si c'est encore NOTRE panneau.
      setTimeout(() => {
        if (!problem && isPanelOpen('hub') && getPanelTarget()?.store === panelTitle()) closeLauncherPanel()
      }, 1_500)
    })
  } catch {
    connecting = false
    lastError = t("Gamer Room n'a pas pu préparer la connexion (port déjà utilisé ?).")
    return announceSpotifyStatus()
  }
  console.log('[spotify] Page de connexion ouverte dans le navigateur')
  openBrowserPagePanel(panelTitle(), () => void shell.openExternal(url))
}

/** « Se déconnecter » */
export function logoutFromSpotify(): void {
  cancelLogin()
  forgetConnection()
  profile = null
  lastError = undefined
  connecting = false
  console.log('[spotify] Déconnecté')
  announceSpotifyStatus()
}

/** Plus connecté (Spotify a retiré l'accès) : l'interface le montre. */
export function noteSpotifyLost(): void {
  profile = null
  announceSpotifyStatus()
}
