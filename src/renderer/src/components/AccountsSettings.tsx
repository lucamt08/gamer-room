// Onglet « Comptes » des Paramètres : le compte Gamer Room (facultatif, GamerRoomAccount.tsx), puis les services de musique.
//  - Pour l'instant (appli Gamer Room pas encore inscrite chez Spotify, shared/spotify.ts) : « Ouvrir Spotify » et
//    « Ouvrir Apple Music » ouvrent leur SITE officiel dans un navigateur à part de Gamer Room, montré dans le
//    panneau (main/webPlayers.ts). Le joueur s'y connecte une fois, la musique joue là, le curseur Musique la règle.
//    Apple Music connecté : ses playlists et ce qui joue sont lus dans la page (main/appleMusicWeb.ts).
//  - Plus tard, si l'appli est inscrite : « Se connecter à Spotify » relie le compte (playlists dans le Lecteur).
import { useEffect, useState, type ReactElement } from 'react'
import type { AppleWebStatus, SpotifyStatus } from '@shared/types'
import { t } from '@shared/i18n'
import GamerRoomAccount from './GamerRoomAccount'

/** Le texte de la carte Apple Music, selon sa fenêtre */
const APPLE_TEXT: Record<AppleWebStatus['state'], { name: string; hint: string }> = {
  closed: {
    get name() { return t('Apple Music sur le web') },
    get hint() { return t("Le site d'Apple Music, dans Gamer Room. Connecte-toi une fois avec ton identifiant Apple (même si tu l'es déjà dans ton navigateur) : tes playlists arrivent dans Musique › Lecteur.") }
  },
  'signed-out': {
    get name() { return t('Apple Music est ouvert') },
    get hint() { return t('Connecte-toi dans sa fenêtre avec ton identifiant Apple : Gamer Room ne voit jamais ton mot de passe.') }
  },
  connected: {
    get name() { return t('Connecté à Apple Music') },
    get hint() { return t('Tes playlists et ce qui joue sont dans Musique › Lecteur. Le curseur Musique règle son volume.') }
  }
}

/** Le texte sous le nom, selon où en est la connexion */
function spotifyHint(status: SpotifyStatus | null): string {
  switch (status?.state) {
    case 'connected':
      return t('Tes playlists et ta musique sont dans Musique › Lecteur. Il faut Spotify Premium pour piloter la lecture.')
    case 'connecting':
      return t('La page de Spotify est ouverte : connecte-toi, puis clique sur « Accepter ».')
    case 'missing-id':
      return t('Le site de Spotify, dans Gamer Room : connecte-toi avec ton compte habituel. Ta musique joue là, et Gamer Room affiche ce qui joue.')
    default:
      return t('Connecte-toi avec ton compte Spotify habituel pour lancer tes playlists depuis Gamer Room.')
  }
}

export default function AccountsSettings(): ReactElement {
  const [status, setStatus] = useState<SpotifyStatus | null>(null)
  const [apple, setApple] = useState<AppleWebStatus['state']>('closed')

  useEffect(() => {
    void window.api.spotifyStatus().then(setStatus)
    return window.api.onSpotifyStatus(setStatus)
  }, [])
  useEffect(() => {
    void window.api.appleWebStatus().then((s) => setApple(s.state))
    return window.api.onAppleWebStatus((s) => setApple(s.state))
  }, [])

  return (
    <>
      <GamerRoomAccount />

      <h3 className="form-section">Spotify</h3>
      <div className="account-card account-spotify">
        <div className="account-head">
          {status?.state === 'connected' && status.image ? (
            <img className="account-avatar" src={status.image} alt="" />
          ) : (
            <span className="account-avatar account-avatar-icon" aria-hidden="true">
              ♫
            </span>
          )}
          <div className="account-text">
            <span className="account-name">
              {status?.state === 'missing-id'
                ? t('Spotify sur le web')
                : status?.state === 'connected'
                ? status.name
                  ? t('Connecté : {pseudo}', { pseudo: status.name })
                  : t('Connecté')
                : status?.state === 'connecting'
                  ? t('Connexion en cours…')
                  : t('Pas connecté')}
            </span>
            <span className="hint">{spotifyHint(status)}</span>
          </div>
        </div>

        {status?.error && <p className="error">{status.error}</p>}

        {/* (Jamais de bouton grisé : la manette ne peut pas l'atteindre, on croirait que l'écran ne marche pas.
            « Connexion en cours » : le bouton reste, pour rouvrir la page si elle a été fermée) */}
        <div className="account-actions">
          {status?.state === 'missing-id' ? (
            <button type="button" className="btn btn-primary" onClick={() => void window.api.openWebPlayer('spotify')}>
              {t('Ouvrir Spotify')}
            </button>
          ) : status?.state === 'connected' ? (
            <button type="button" className="btn" onClick={() => void window.api.spotifyLogout()}>
              {t('Se déconnecter')}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void window.api.spotifyLogin()}
            >
              {status?.state === 'connecting' ? t('Rouvrir la page de Spotify') : t('Se connecter à Spotify')}
            </button>
          )}
        </div>
      </div>

      <h3 className="form-section">Apple Music</h3>
      <div className="account-card account-apple">
        <div className="account-head">
          <span className="account-avatar account-avatar-icon" aria-hidden="true">
            ♬
          </span>
          <div className="account-text">
            <span className="account-name">{APPLE_TEXT[apple].name}</span>
            <span className="hint">{APPLE_TEXT[apple].hint}</span>
          </div>
        </div>
        <div className="account-actions">
          <button type="button" className="btn btn-primary" onClick={() => void window.api.openWebPlayer('applemusic')}>
            {apple === 'closed' ? t('Ouvrir Apple Music') : t('Montrer sa fenêtre')}
          </button>
        </div>
      </div>
    </>
  )
}
