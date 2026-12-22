// Bandeau de mise à jour, affiché en haut quand une nouvelle version existe.
import { useEffect, useState } from 'react'
import type { UpdateStatus } from '@shared/types'
import { t } from '@shared/i18n'

export default function UpdateBanner() {
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' })

  useEffect(() => window.api.onUpdateStatus(setStatus), [])

  switch (status.state) {
    case 'available':
      return (
        <div className="update-banner">
          {t('Nouvelle version {version} disponible !', { version: status.version })}
          <button className="btn btn-primary" onClick={() => window.api.downloadUpdate()}>
            {t('Télécharger et installer')}
          </button>
          <button className="btn btn-ghost" onClick={() => setStatus({ state: 'idle' })}>
            {t('Plus tard')}
          </button>
        </div>
      )
    case 'downloading':
      return <div className="update-banner">{t('Téléchargement de la mise à jour… {percent} %', { percent: status.percent })}</div>
    case 'downloaded':
      return (
        <div className="update-banner">
          {t('Version {version} prête.', { version: status.version })}
          <button className="btn btn-primary" onClick={() => window.api.installUpdate()}>
            {t('Redémarrer et installer')}
          </button>
        </div>
      )
    case 'not-available':
      return (
        <div className="update-banner">
          {t('Tu as déjà la dernière version 👍')}
          <button className="btn btn-ghost" onClick={() => setStatus({ state: 'idle' })}>
            OK
          </button>
        </div>
      )
    case 'checking':
    case 'idle':
      return null
    case 'error':
      return (
        <div className="update-banner error-banner">
          {t('Mise à jour impossible : {message}', { message: status.message })}
          <button className="btn btn-ghost" onClick={() => setStatus({ state: 'idle' })}>
            OK
          </button>
        </div>
      )
  }
}
