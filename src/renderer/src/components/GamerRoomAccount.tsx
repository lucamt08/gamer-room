// Paramètres › Comptes › « Compte Gamer Room » (facultatif) : le créer, s'y connecter, mot de passe oublié, et une
// fois connecté : changer de mot de passe, nouveau code de secours, se déconnecter, effacer le compte.
// Tout se passe dans le main (main/account/) : ici, on montre un pas à la fois et on envoie ce que le joueur tape.
// Le mot de passe ne reste que dans les champs, effacés dès que le pas a marché. Doc : docs/fonctionnalites/compte-gamer-room.md.
//
// (Jamais de bouton grisé : la manette ne peut pas l'atteindre. Pendant une demande, le bouton dit « … » et un 2e
// appui ne fait rien. Champ e-mail en type="text" : le clavier virtuel ne s'ouvre pas sur type="email".)
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import type { AccountAction, AccountReply, AccountStatus } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { rich } from '../i18n/rich'
import { focusOptions } from '../input/focusNav'

type View =
  | 'menu'
  | 'signup'
  | 'login'
  | 'code'
  | 'forgot'
  | 'new-password'
  | 'replace'
  | 'rescue'
  | 'restart'
  | 'change-password'
  | 'confirm-rescue'
  | 'delete'

/** Les champs de tous les pas (un seul pas visible à la fois). */
interface Fields {
  email: string
  pseudo: string
  password: string
  password2: string
  oldPassword: string
  code: string
  rescueCode: string
}

const EMPTY: Fields = { email: '', pseudo: '', password: '', password2: '', oldPassword: '', code: '', rescueCode: '' }

const friendsText = (n: number): string => (n === 0 ? t('aucun ami') : tn(n, '{n} ami', '{n} amis'))

export default function GamerRoomAccount(): ReactElement | null {
  const [status, setStatus] = useState<AccountStatus | null>(null)
  const [view, setView] = useState<View>('menu')
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /** Ce que la dernière réponse a appris (adresse du code, code de secours, amis des deux côtés…). */
  const [reply, setReply] = useState<Extract<AccountReply, { ok: true }> | null>(null)
  /** Le code reçu par mail sert à finir l'inscription, ou à « mot de passe oublié ». */
  const [codeFor, setCodeFor] = useState<'signup' | 'forgot'>('signup')
  const cardRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    void window.api.accountStatus().then(setStatus)
    return window.api.onAccountStatus(setStatus)
  }, [])

  // Un nouveau pas : le focus va sur son premier champ (ou bouton). Pas à l'ouverture des Paramètres.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    cardRef.current?.querySelector<HTMLElement>('input, button')?.focus(focusOptions())
  }, [view])

  if (!status) return null

  const set = (key: keyof Fields) => (e: { target: { value: string } }) => setFields((f) => ({ ...f, [key]: e.target.value }))

  const go = (next: View): void => {
    setError('')
    setView(next)
  }

  /** Revenir au début (et oublier ce qui était en cours dans le main). */
  const backToStart = (): void => {
    void window.api.accountAction({ kind: 'cancel' })
    setFields(EMPTY)
    setReply(null)
    go('menu')
  }

  /** Envoie un pas au main ; `then` reçoit la réponse si elle a marché. */
  const send = async (action: AccountAction, then: (r: Extract<AccountReply, { ok: true }>) => void): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = await window.api.accountAction(action)
      if (!r.ok) {
        // (le serveur dit déjà combien d'essais il reste, dans son message)
        setError(r.message)
        return
      }
      setReply(r)
      then(r)
    } finally {
      setBusy(false)
    }
  }

  /** La suite à montrer, d'après la réponse du main. */
  const follow = (r: Extract<AccountReply, { ok: true }>): void => {
    if (r.next === 'done') {
      setFields(EMPTY)
      go('menu')
    } else {
      // (le mot de passe ne sert plus : effacé tout de suite, sauf au pas « nouveau mot de passe »)
      if (r.next !== 'new-password') setFields((f) => ({ ...EMPTY, email: f.email }))
      go(r.next)
    }
  }

  const submit = (e: FormEvent, run: () => void): void => {
    e.preventDefault()
    run()
  }

  const samePasswords = (): boolean => {
    if (fields.password === fields.password2) return true
    setError(t('Les deux mots de passe ne sont pas pareils.'))
    return false
  }

  const primary = (label: string): ReactElement => (
    <button type="submit" className="btn btn-primary">
      {busy ? '…' : label}
    </button>
  )
  const back = (onClick = backToStart, label = t('Retour')): ReactElement => (
    <button type="button" className="btn" onClick={onClick}>
      {label}
    </button>
  )
  const emailField = (
    <label>
      {t('Adresse e-mail')}
      <input
        type="text"
        inputMode="email"
        autoComplete="email"
        value={fields.email}
        onChange={set('email')}
        placeholder={t('nom@exemple.fr')}
        data-vk-label={t('Ton adresse e-mail')}
        data-vk-next
      />
    </label>
  )
  const passwordField = (key: 'password' | 'password2' | 'oldPassword', label: string, last = false): ReactElement => (
    <label>
      {label}
      <input
        type="password"
        autoComplete={key === 'oldPassword' ? 'current-password' : 'new-password'}
        value={fields[key]}
        onChange={set(key)}
        data-vk-label={label}
        {...(last ? { 'data-vk-submit': '' } : { 'data-vk-next': '' })}
      />
    </label>
  )

  let body: ReactElement

  switch (view) {
    case 'signup':
      body = (
        <form className="account-form" onSubmit={(e) => submit(e, () => samePasswords() && void send({ kind: 'signup', email: fields.email, password: fields.password, pseudo: fields.pseudo }, (r) => {
                setCodeFor('signup')
                follow(r)
              }))}>
          {emailField}
          <label>
            {t('Pseudo (ce que tes amis voient)')}
            <input type="text" value={fields.pseudo} onChange={set('pseudo')} maxLength={24} data-vk-label={t('Ton pseudo')} data-vk-next />
          </label>
          {passwordField('password', t('Mot de passe (8 caractères au moins)'))}
          {passwordField('password2', t('Le même, encore une fois'), true)}
          <span className="hint">
            {t('Ton mot de passe ne quitte jamais ce PC : Gamer Room en tire une preuve, et la clé qui ferme ton coffre.')}
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Créer mon compte'))}
            {back()}
          </div>
        </form>
      )
      break

    case 'login':
      body = (
        <form className="account-form" onSubmit={(e) => submit(e, () => void send({ kind: 'login', email: fields.email, password: fields.password }, follow))}>
          {emailField}
          {passwordField('password', t('Mot de passe'), true)}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Me connecter'))}
            <button type="button" className="btn" onClick={() => go('forgot')}>
              {t('Mot de passe oublié')}
            </button>
            {back()}
          </div>
        </form>
      )
      break

    case 'forgot':
      body = (
        <form className="account-form" onSubmit={(e) => submit(e, () => void send({ kind: 'forgot', email: fields.email }, (r) => {
                setCodeFor('forgot')
                follow(r)
              }))}>
          <span className="hint">{t('Un code à 6 chiffres va partir à ton adresse e-mail.')}</span>
          {emailField}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Envoyer le code'))}
            {back()}
          </div>
        </form>
      )
      break

    case 'code':
      body = (
        <form
          className="account-form"
          onSubmit={(e) => submit(e, () => void send({ kind: codeFor === 'signup' ? 'signup-code' : 'forgot-code', code: fields.code }, follow))}
        >
          <span className="hint">
            {rich('Un code à 6 chiffres est parti à {email} (regarde aussi dans les indésirables). Il marche 10 minutes.', {
              email: <strong>{reply?.email}</strong>
            })}
            {codeFor === 'signup' && ` ${t('Si cette adresse a déjà un compte, le mail te le dit : connecte-toi plutôt.')}`}
          </span>
          <label>
            {t('Code reçu par mail')}
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={fields.code}
              onChange={set('code')}
              placeholder="123456"
              data-vk-label={t('Le code à 6 chiffres')}
              data-vk-submit
            />
          </label>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Valider'))}
            <button type="button" className="btn" onClick={() => void send({ kind: 'resend-code' }, () => setError(''))}>
              {t('Renvoyer un code')}
            </button>
            {back()}
          </div>
        </form>
      )
      break

    case 'new-password':
      body = (
        <form
          className="account-form"
          onSubmit={(e) =>
            submit(e, () => samePasswords() && void send({ kind: 'forgot-finish', password: fields.password, rescueCode: fields.rescueCode }, follow))
          }
        >
          {passwordField('password', t('Nouveau mot de passe (8 caractères au moins)'))}
          {passwordField('password2', t('Le même, encore une fois'))}
          <label>
            {t('Code de secours (facultatif)')}
            <input
              type="text"
              autoComplete="off"
              value={fields.rescueCode}
              onChange={set('rescueCode')}
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
              data-vk-label={t('Ton code de secours')}
              data-vk-submit
            />
          </label>
          <span className="hint">
            {reply?.sameIdentity
              ? t("Ce PC a déjà ton identité pour les amis : même sans code de secours, rien n'est perdu (un nouveau code te sera donné).")
              : t("Sans ton code de secours, les amis gardés dans ton compte sont perdus : ton compte prendra l'identité et les amis de CE PC (un nouveau code te sera donné).")}
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Changer le mot de passe'))}
            {back()}
          </div>
        </form>
      )
      break

    case 'replace':
      body = (
        <div className="account-form">
          <span className="hint">
            {t('Ton compte a une autre identité pour les amis que ce PC. Sur ce PC : {ici}. Dans ton compte : {compte}. Prendre celle du compte remplace celle de ce PC (une copie est gardée), puis Gamer Room redémarre.', {
              ici: friendsText(reply?.localFriends ?? 0),
              compte: friendsText(reply?.accountFriends ?? 0)
            })}
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => void send({ kind: 'replace', accept: true }, follow)}>
              {busy ? '…' : t("Prendre l'identité du compte")}
            </button>
            <button type="button" className="btn" onClick={() => void send({ kind: 'replace', accept: false }, follow)}>
              {t('Ne pas me connecter')}
            </button>
          </div>
        </div>
      )
      break

    case 'rescue':
      body = (
        <div className="account-form">
          <span className="hint">
            {rich('Ton <b>code de secours</b> : la 2e clé de ton coffre. Si tu oublies ton mot de passe, il te rend tes amis. Note-le sur papier ou dans ton gestionnaire de mots de passe : il ne sera plus jamais affiché.', {
              b: (children) => <strong>{children}</strong>
            })}
          </span>
          <code className="account-rescue">{reply?.rescueCode}</code>
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => {
                setReply(null)
                go('menu')
              }}>
              {t("Je l'ai noté")}
            </button>
          </div>
        </div>
      )
      break

    case 'restart':
      body = <span className="hint">{t('Ton identité pour les amis arrive sur ce PC : Gamer Room redémarre…')}</span>
      break

    case 'change-password':
      body = (
        <form
          className="account-form"
          onSubmit={(e) =>
            submit(e, () => samePasswords() && void send({ kind: 'change-password', oldPassword: fields.oldPassword, newPassword: fields.password }, follow))
          }
        >
          {passwordField('oldPassword', t('Mot de passe actuel'))}
          {passwordField('password', t('Nouveau mot de passe (8 caractères au moins)'))}
          {passwordField('password2', t('Le même, encore une fois'), true)}
          <span className="hint">{t('Tes autres PC seront déconnectés : reconnecte-les avec le nouveau mot de passe.')}</span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary(t('Changer le mot de passe'))}
            {back()}
          </div>
        </form>
      )
      break

    case 'confirm-rescue':
      body = (
        <div className="account-form">
          <span className="hint">{t("Un nouveau code de secours remplace l'ancien : l'ancien ne marchera plus.")}</span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => void send({ kind: 'new-rescue-code' }, follow)}>
              {busy ? '…' : t('Me donner un nouveau code')}
            </button>
            {back()}
          </div>
        </div>
      )
      break

    case 'delete':
      body = (
        <form className="account-form" onSubmit={(e) => submit(e, () => void send({ kind: 'delete', password: fields.password }, follow))}>
          <span className="hint">
            {t('Ton compte et son coffre sont effacés du serveur, pour de bon. Sur ce PC, ton identité et tes amis restent.')}
          </span>
          {passwordField('password', t('Ton mot de passe, pour confirmer'), true)}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="submit" className="btn btn-danger">
              {busy ? '…' : t('Effacer mon compte')}
            </button>
            {back()}
          </div>
        </form>
      )
      break

    default:
      body =
        status.state === 'signed-in' ? (
          <div className="account-actions">
            <button type="button" className="btn" onClick={() => go('change-password')}>
              {t('Changer de mot de passe')}
            </button>
            <button type="button" className="btn" onClick={() => go('confirm-rescue')}>
              {t('Nouveau code de secours')}
            </button>
            <button type="button" className="btn" onClick={() => void send({ kind: 'logout' }, follow)}>
              {t('Me déconnecter')}
            </button>
            <button type="button" className="btn btn-danger" onClick={() => go('delete')}>
              {t('Effacer mon compte')}
            </button>
          </div>
        ) : (
          <div className="account-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setFields({ ...EMPTY, pseudo: status.localName })
                go('signup')
              }}
            >
              {t('Créer mon compte')}
            </button>
            <button type="button" className="btn" onClick={() => {
                setFields(EMPTY)
                go('login')
              }}>
              {t('Me connecter')}
            </button>
          </div>
        )
  }

  const signedIn = status.state === 'signed-in'
  return (
    <>
      <h3 className="form-section">{t('Compte Gamer Room')}</h3>
      <div className="account-card account-gamer-room" ref={cardRef}>
        <div className="account-head">
          <span className="account-avatar account-avatar-icon" aria-hidden="true">
            ◆
          </span>
          <div className="account-text">
            <span className="account-name">{signedIn ? t('Connecté : {pseudo}', { pseudo: status.pseudo }) : t('Pas de compte sur ce PC')}</span>
            <span className="hint">
              {signedIn
                ? `${status.email} · ${tn(status.friends, '{n} ami gardé dans ton coffre', '{n} amis gardés dans ton coffre')}${status.upToDate ? '' : ` ${t('(envoi en cours…)')}`}`
                : t("Facultatif. Un compte garde ton identité pour les amis et ta liste d'amis dans un coffre fermé sur ce PC : tu les retrouves sur un autre PC, ou après avoir réinstallé Gamer Room.")}
            </span>
          </div>
        </div>
        {status.notice && view === 'menu' && <p className="error">{status.notice}</p>}
        {view === 'menu' && error && <p className="error">{error}</p>}
        {body}
      </div>
    </>
  )
}
