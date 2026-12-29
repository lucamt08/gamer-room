// Page « Flawless Widescreen » des paramètres (rubrique Général) :
//  - où il a été trouvé (ou bouton pour indiquer son dossier) ;
//  - l'autorisation administrateur, donnée une seule fois (sinon elle est demandée au premier lancement).
import { useEffect, useState } from 'react'
import type { FwsStatus } from '@shared/types'
import { t } from '@shared/i18n'
import { richn } from '../i18n/rich'
import { cleanError } from '../utils'

/**
 * `initial` : l'état déjà lu par la fenêtre des paramètres avant de s'ouvrir. Sans lui, cette section arrivait
 * un instant APRÈS la fenêtre, qui grandissait alors d'un coup de 200 pixels.
 */
export default function FlawlessSettings({ initial = null }: { initial?: FwsStatus | null }) {
  const [status, setStatus] = useState<FwsStatus | null>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!initial) window.api.fwsStatus().then(setStatus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Lance une action (choisir le dossier, autoriser) et affiche le nouvel état. */
  const run = async (action: () => Promise<FwsStatus>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      setStatus(await action())
    } catch (e) {
      setError(cleanError(e))
    } finally {
      setBusy(false)
    }
  }

  if (!status) return null

  return (
    <>
      {/* (le titre « Flawless Widescreen » est celui de sa page, dans les Paramètres) */}
      {status.folder ? (
        <p className="hint">
          {richn(status.moduleCount, 'Trouvé dans {dossier} — {n} correctif installé.', 'Trouvé dans {dossier} — {n} correctifs installés.', {
            dossier: <strong>{status.folder}</strong>
          })}{' '}
          {t("Au lancement d'un jeu qui a un correctif, Gamer Room ouvre Flawless Widescreen avec « Fix Enabled » déjà coché (réglable jeu par jeu dans « {bouton} »).", { bouton: t('Modifier') })}
        </p>
      ) : (
        <p className="hint">{t("Pas trouvé sur ce PC. S'il est installé, indique son dossier.")}</p>
      )}

      {status.folder && (
        <p className="hint">
          {status.authorized
            ? t('✔ Autorisation administrateur donnée : Flawless Widescreen se lance sans fenêtre de confirmation.')
            : t('Flawless Widescreen a besoin des droits administrateur. Autorise-le une seule fois (sinon ce sera demandé au premier lancement).')}
        </p>
      )}

      <div className="form-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => run(window.api.fwsPickFolder)}>
          {status.folder ? t('Changer de dossier…') : t('Indiquer son dossier…')}
        </button>
        {status.folder && !status.authorized && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(window.api.fwsAuthorize)}>
            {t('Autoriser (une seule fois)')}
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </>
  )
}
