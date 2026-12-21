// Paramètres › Comptes › « Compte Gamer Room » (facultatif) : le créer, s'y connecter, mot de passe oublié, et une
// fois connecté : changer de mot de passe, nouveau code de secours, se déconnecter, effacer le compte.
// Tout se passe dans le main (main/account/) : ici, on montre un pas à la fois et on envoie ce que le joueur tape.
// Le mot de passe ne reste que dans les champs, effacés dès que le pas a marché. Doc : docs/fonctionnalites/compte-gamer-room.md.
//
// (Jamais de bouton grisé : la manette ne peut pas l'atteindre. Pendant une demande, le bouton dit « … » et un 2e
// appui ne fait rien. Champ e-mail en type="text" : le clavier virtuel ne s'ouvre pas sur type="email".)
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import type { AccountAction, AccountReply, AccountStatus } from '@shared/types'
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

const friendsText = (n: number): string => (n === 0 ? 'aucun ami' : n === 1 ? '1 ami' : `${n} amis`)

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
    setError('Les deux mots de passe ne sont pas pareils.')
    return false
  }

  const primary = (label: string): ReactElement => (
    <button type="submit" className="btn btn-primary">
      {busy ? '…' : label}
    </button>
  )
  const back = (onClick = backToStart, label = 'Retour'): ReactElement => (
    <button type="button" className="btn" onClick={onClick}>
      {label}
    </button>
  )
  const emailField = (
    <label>
      Adresse e-mail
      <input
        type="text"
        inputMode="email"
        autoComplete="email"
        value={fields.email}
        onChange={set('email')}
        placeholder="toi@exemple.fr"
        data-vk-label="Ton adresse e-mail"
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
            Pseudo (ce que tes amis voient)
            <input type="text" value={fields.pseudo} onChange={set('pseudo')} maxLength={24} data-vk-label="Ton pseudo" data-vk-next />
          </label>
          {passwordField('password', 'Mot de passe (8 caractères au moins)')}
          {passwordField('password2', 'Le même, encore une fois', true)}
          <span className="hint">
            Ton mot de passe ne quitte jamais ce PC : Gamer Room en tire une preuve, et la clé qui ferme ton coffre.
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Créer mon compte')}
            {back()}
          </div>
        </form>
      )
      break

    case 'login':
      body = (
        <form className="account-form" onSubmit={(e) => submit(e, () => void send({ kind: 'login', email: fields.email, password: fields.password }, follow))}>
          {emailField}
          {passwordField('password', 'Mot de passe', true)}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Me connecter')}
            <button type="button" className="btn" onClick={() => go('forgot')}>
              Mot de passe oublié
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
          <span className="hint">Un code à 6 chiffres va partir à ton adresse e-mail.</span>
          {emailField}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Envoyer le code')}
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
            Un code à 6 chiffres est parti à <strong>{reply?.email}</strong> (regarde aussi dans les indésirables). Il
            marche 10 minutes.
            {codeFor === 'signup' && ' Si cette adresse a déjà un compte, le mail te le dit : connecte-toi plutôt.'}
          </span>
          <label>
            Code reçu par mail
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={fields.code}
              onChange={set('code')}
              placeholder="123456"
              data-vk-label="Le code à 6 chiffres"
              data-vk-submit
            />
          </label>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Valider')}
            <button type="button" className="btn" onClick={() => void send({ kind: 'resend-code' }, () => setError(''))}>
              Renvoyer un code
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
          {passwordField('password', 'Nouveau mot de passe (8 caractères au moins)')}
          {passwordField('password2', 'Le même, encore une fois')}
          <label>
            Code de secours (facultatif)
            <input
              type="text"
              autoComplete="off"
              value={fields.rescueCode}
              onChange={set('rescueCode')}
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
              data-vk-label="Ton code de secours"
              data-vk-submit
            />
          </label>
          <span className="hint">
            {reply?.sameIdentity
              ? "Ce PC a déjà ton identité pour les amis : même sans code de secours, rien n'est perdu (un nouveau code te sera donné)."
              : "Sans ton code de secours, les amis gardés dans ton compte sont perdus : ton compte prendra l'identité et les amis de CE PC (un nouveau code te sera donné)."}
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Changer le mot de passe')}
            {back()}
          </div>
        </form>
      )
      break

    case 'replace':
      body = (
        <div className="account-form">
          <span className="hint">
            Ton compte a une autre identité pour les amis que ce PC. Ce PC a {friendsText(reply?.localFriends ?? 0)}, ton
            compte en a {friendsText(reply?.accountFriends ?? 0)}. Prendre celle du compte remplace celle de ce PC (une
            copie est gardée), puis Gamer Room redémarre.
          </span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => void send({ kind: 'replace', accept: true }, follow)}>
              {busy ? '…' : "Prendre l'identité du compte"}
            </button>
            <button type="button" className="btn" onClick={() => void send({ kind: 'replace', accept: false }, follow)}>
              Ne pas me connecter
            </button>
          </div>
        </div>
      )
      break

    case 'rescue':
      body = (
        <div className="account-form">
          <span className="hint">
            Ton <strong>code de secours</strong> : la 2e clé de ton coffre. Si tu oublies ton mot de passe, il te rend tes
            amis. Note-le sur papier ou dans ton gestionnaire de mots de passe : il ne sera plus jamais affiché.
          </span>
          <code className="account-rescue">{reply?.rescueCode}</code>
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => {
                setReply(null)
                go('menu')
              }}>
              Je l'ai noté
            </button>
          </div>
        </div>
      )
      break

    case 'restart':
      body = <span className="hint">Ton identité pour les amis arrive sur ce PC : Gamer Room redémarre…</span>
      break

    case 'change-password':
      body = (
        <form
          className="account-form"
          onSubmit={(e) =>
            submit(e, () => samePasswords() && void send({ kind: 'change-password', oldPassword: fields.oldPassword, newPassword: fields.password }, follow))
          }
        >
          {passwordField('oldPassword', 'Mot de passe actuel')}
          {passwordField('password', 'Nouveau mot de passe (8 caractères au moins)')}
          {passwordField('password2', 'Le même, encore une fois', true)}
          <span className="hint">Tes autres PC seront déconnectés : reconnecte-les avec le nouveau mot de passe.</span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            {primary('Changer le mot de passe')}
            {back()}
          </div>
        </form>
      )
      break

    case 'confirm-rescue':
      body = (
        <div className="account-form">
          <span className="hint">Un nouveau code de secours remplace l'ancien : l'ancien ne marchera plus.</span>
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="button" className="btn btn-primary" onClick={() => void send({ kind: 'new-rescue-code' }, follow)}>
              {busy ? '…' : 'Me donner un nouveau code'}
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
            Ton compte et son coffre sont effacés du serveur, pour de bon. Sur ce PC, ton identité et tes amis restent.
          </span>
          {passwordField('password', 'Ton mot de passe, pour confirmer', true)}
          {error && <p className="error">{error}</p>}
          <div className="account-actions">
            <button type="submit" className="btn btn-danger">
              {busy ? '…' : 'Effacer mon compte'}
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
              Changer de mot de passe
            </button>
            <button type="button" className="btn" onClick={() => go('confirm-rescue')}>
              Nouveau code de secours
            </button>
            <button type="button" className="btn" onClick={() => void send({ kind: 'logout' }, follow)}>
              Me déconnecter
            </button>
            <button type="button" className="btn btn-danger" onClick={() => go('delete')}>
              Effacer mon compte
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
              Créer mon compte
            </button>
            <button type="button" className="btn" onClick={() => {
                setFields(EMPTY)
                go('login')
              }}>
              Me connecter
            </button>
          </div>
        )
  }

  const signedIn = status.state === 'signed-in'
  return (
    <>
      <h3 className="form-section">Compte Gamer Room</h3>
      <div className="account-card account-gamer-room" ref={cardRef}>
        <div className="account-head">
          <span className="account-avatar account-avatar-icon" aria-hidden="true">
            ◆
          </span>
          <div className="account-text">
            <span className="account-name">{signedIn ? `Connecté : ${status.pseudo}` : 'Pas de compte sur ce PC'}</span>
            <span className="hint">
              {signedIn
                ? `${status.email} · ${friendsText(status.friends)} gardé${status.friends > 1 ? 's' : ''} dans ton coffre${status.upToDate ? '' : ' (envoi en cours…)'}`
                : "Facultatif. Un compte garde ton identité pour les amis et ta liste d'amis dans un coffre fermé sur ce PC : tu les retrouves sur un autre PC, ou après avoir réinstallé Gamer Room."}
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
