// Premier démarrage, étape « Amis » : ton code à 6 chiffres (à donner à un ami), et le champ pour écrire le sien.
// Les mêmes codes que le menu « Partie vocale » (main/social/inviteCode.ts) : un code marche 10 minutes.
import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import type { InviteCode } from '@shared/types'
import { listText, t } from '@shared/i18n'
import type { StepProps } from './FirstRun'

const FEATURES = [
  { get title() { return t('Partie vocale') }, get text() { return t('Parlez entre vous pendant que vous jouez, même en plein jeu.') } },
  { get title() { return t('Carnet de jeux') }, get text() { return t('Vois ce qu’ils notent, et conseille-leur tes jeux préférés.') } },
  { get title() { return t('Jouer ensemble') }, get text() { return t('Invite-les dans ta partie vocale, d’un seul bouton.') } }
]

/** « 237953 » → « 237 953 » (plus facile à lire à voix haute). */
const spaced = (code: string): string => code.replace(/^(\d{3})(\d{3})$/, '$1 $2')

export default function FriendsStep({ next }: StepProps): ReactElement {
  const [mine, setMine] = useState<InviteCode | null | undefined>(undefined)
  const [now, setNow] = useState(Date.now())
  const [theirs, setTheirs] = useState('')
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<string[]>([])
  const [error, setError] = useState('')

  // Notre code : demandé en arrivant, oublié en partant
  useEffect(() => {
    void window.api.createInviteCode().then(setMine)
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(timer)
      void window.api.cancelInviteCode()
    }
  }, [])

  // Code périmé : on en demande un autre
  const minutesLeft = mine ? Math.max(0, Math.ceil((mine.expiresAt - now) / 60_000)) : 0
  useEffect(() => {
    if (mine && mine.expiresAt <= now) void window.api.createInviteCode().then(setMine)
  }, [mine, now])

  const redeem = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const code = theirs.replace(/\D/g, '')
    if (busy) return
    if (code.length !== 6) return setError(t('Un code d’ami a 6 chiffres.'))
    setBusy(true)
    setError('')
    try {
      const result = await window.api.redeemInviteCode(code)
      if (!result.ok) return setError(result.error)
      setFound((list) => [...list, result.name])
      setTheirs('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fr-split">
      <div className="fr-left">
        <form className="fr-form" onSubmit={(e) => void redeem(e)}>
          <h1 className="fr-title">{t('Joue avec tes amis')}</h1>
          <p className="fr-text">{t('Donne ton code à un ami, ou écris le sien. Un code marche 10 minutes.')}</p>

          <span className="fr-label">{t('Ton code')}</span>
          <div className="fr-my-code">
            {mine === undefined ? (
              <span className="fr-note">{t('Un instant…')}</span>
            ) : mine ? (
              <>
                <span className="fr-my-code-digits">{spaced(mine.code)}</span>
                <span className="fr-note">{t('Encore {minutesLeft} min', { minutesLeft })}</span>
              </>
            ) : (
              <span className="fr-note">{t('Pas de code pour l’instant (Internet coupé ?). Tu en auras un dans « Partie vocale ».')}</span>
            )}
          </div>

          <label className="fr-field fr-field-code">
            <span className="fr-label">{t('Le code d’un ami')}</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={7}
              value={theirs}
              onChange={(e) => setTheirs(e.target.value)}
              placeholder="• • • • • •"
              data-vk-label={t('Le code de ton ami')}
              data-vk-submit
              data-autofocus
            />
          </label>
          {found.length > 0 && (
            <p className="fr-success">
              {found.length > 1 ? t('{amis} sont maintenant tes amis !', { amis: listText(found) }) : t('{name} est maintenant ton ami !', { name: found[0] })}
            </p>
          )}
          {error && <p className="fr-error">{error}</p>}

          <div className="fr-actions">
            <button type="submit" className="fr-btn">
              {busy ? '…' : t('Ajouter cet ami')}
            </button>
            <button type="button" className={`fr-btn${found.length ? ' fr-btn-main' : ''}`} onClick={next}>
              {found.length ? t('Continuer') : t('Plus tard')}
            </button>
          </div>
        </form>
      </div>
      <div className="fr-right">
        <ul className="fr-features">
          {FEATURES.map((f, index) => (
            <li key={index}>
              <span className="fr-feature-title">{f.title}</span>
              <span className="fr-feature-text">{f.text}</span>
            </li>
          ))}
        </ul>
        <p className="fr-note">{t('Vos messages sont chiffrés : ils passent par des relais publics sans que personne puisse les lire, pas même nous.')}</p>
      </div>
    </div>
  )
}
