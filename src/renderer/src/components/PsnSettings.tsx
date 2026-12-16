// Paramètres → Général → « Compte PlayStation » (pour la Collection) : le champ où coller le code NPSSO,
// comme la clé SteamGridDB, et l'état de la connexion (Actualiser, Déconnecter).
// Le code est envoyé au main à l'enregistrement (SettingsPanel.tsx), qui s'en sert UNE fois et l'oublie :
// il n'est jamais gardé, ni ici ni sur le disque (main/psn/psnAuth.ts).

import { useEffect, useState } from 'react'
import type { PsnStatus } from '@shared/types'

interface Props {
  /** Code collé (vidé après l'enregistrement). */
  code: string
  onCodeChange: (code: string) => void
}

/** « 26 déc. 2026 » */
function dateText(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function PsnSettings({ code, onCodeChange }: Props) {
  const [status, setStatus] = useState<PsnStatus | null>(null)

  useEffect(() => {
    void window.api.psnStatus().then(setStatus)
    return window.api.onPsnChanged(setStatus)
  }, [])

  return (
    <>
    <label>
      Compte PlayStation (Collection)
      <input
        type="password"
        value={code}
        onChange={(e) => onCodeChange(e.target.value)}
        placeholder={status?.connected ? 'Connecté : colle un nouveau code pour changer de compte' : 'Colle ton code NPSSO ici'}
        autoComplete="off"
        data-vk-label="Code NPSSO de ton compte PlayStation"
      />
      <span className="hint">
        Pour voir tes jeux PS4 / PS5, tes heures de jeu et tes trophées dans la Collection. Connecte-toi sur{' '}
        <a href="https://www.playstation.com" target="_blank" rel="noreferrer">
          playstation.com
        </a>
        , puis ouvre{' '}
        <a href="https://ca.account.sony.com/api/v1/ssocookie" target="_blank" rel="noreferrer">
          cette page de Sony
        </a>{' '}
        et copie le code « npsso ». Ce code ouvre ton compte : Gamer Room ne s'en sert qu'une fois et ne le garde pas.
        Il garde seulement une connexion en lecture de 10 jours, chiffrée sur ce PC. Ensuite, ta Collection reste
        affichée ; colle un nouveau code pour l'actualiser. Gamer Room n'est pas affilié à Sony.
      </span>
    </label>
      {/* (hors du <label> : un clic sur ces boutons ne doit pas aller dans le champ) */}
      {status && (status.connected || status.updatedAt) && (
        <div className="psn-status">
          <span>
            {status.connected ? '✔ Connecté' : 'Connexion expirée'}
            {status.onlineId ? ` (${status.onlineId})` : ''}
            {status.connected && status.expiresAt ? ` · jusqu'au ${dateText(status.expiresAt)}` : ''}
            {status.updatedAt ? ` · ${status.gameCount} jeux, mis à jour le ${dateText(status.updatedAt)}` : ''}
            {status.refreshing ? ' · mise à jour…' : ''}
          </span>
          {status.error && <span className="error">{status.error}</span>}
          <span className="psn-status-actions">
            {status.connected && (
              <button type="button" className="btn" disabled={status.refreshing} onClick={() => void window.api.psnRefresh()}>
                Actualiser
              </button>
            )}
            <button type="button" className="btn" onClick={() => void window.api.psnDisconnect().then(setStatus)}>
              Déconnecter et tout effacer
            </button>
          </span>
        </div>
      )}
    </>
  )
}
