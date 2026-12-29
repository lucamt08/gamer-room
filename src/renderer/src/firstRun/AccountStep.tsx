// Premier démarrage, étape « Compte » : créer son compte Gamer Room, retrouver le sien, ou « Plus tard » (le compte
// est facultatif). Tout passe par le main (main/account/, comme Paramètres › Compte : GamerRoomAccount.tsx).
//   Créer : e-mail + mot de passe → code reçu par mail → pseudo → code de secours (montré une seule fois)
//   Retrouver : e-mail + mot de passe (ou « mot de passe oublié ») ; si le compte a une autre identité d'amis que ce
//   PC, Gamer Room redémarre pour la prendre, et le premier démarrage reprend à l'étape suivante.
// Le mot de passe ne reste que dans les champs, effacés dès que le pas a marché. Champ e-mail en type="text" (le
// clavier virtuel ne s'ouvre pas sur type="email").
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import type { AccountAction, AccountReply, AccountStatus } from '@shared/types'
import { t } from '@shared/i18n'
import { rich } from '../i18n/rich'
import { changeSettings, saveNow } from '../settingsStore'
import type { StepProps } from './FirstRun'
import ProfileCard from './ProfileCard'

type View =
  | 'choice'
  | 'signup'
  | 'code'
  | 'pseudo'
  | 'rescue'
  | 'login'
  | 'forgot'
  | 'forgot-code'
  | 'new-password'
  | 'replace'
  | 'restart'
  | 'signed-in'

type Ok = Extract<AccountReply, { ok: true }>

/** Où B / Échap ramène, depuis chaque vue (absent : on quitte l'étape ; null : on ne bouge pas). */
const BACK: Partial<Record<View, View | null>> = {
  signup: 'choice',
  code: 'signup',
  pseudo: null, // (le compte est créé : on ne revient plus en arrière)
  rescue: null,
  login: 'choice',
  forgot: 'login',
  'forgot-code': 'forgot',
  'new-password': 'forgot',
  replace: 'login',
  restart: null
}

const PLUS = (
  <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
const KEY = (
  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
    <circle cx="8" cy="15" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10.6 12.4L19 4m-3 3l2.2 2.2M13.8 9.2l2 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

export default function AccountStep({ next, nextScreen, backRef, focusFirst }: StepProps): ReactElement | null {
  const [status, setStatus] = useState<AccountStatus | null>(null)
  const [view, setView] = useState<View>('choice')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [code, setCode] = useState('')
  const [pseudo, setPseudo] = useState('')
  const [rescueInput, setRescueInput] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState<Ok | null>(null)
  /** Le code de secours, gardé ici le temps de le montrer (après le pseudo). */
  const [rescueCode, setRescueCode] = useState('')
  const [copied, setCopied] = useState(false)
  const first = useRef(true)

  useEffect(() => {
    void window.api.accountStatus().then((s) => {
      setStatus(s)
      // (déjà connecté : après le redémarrage qui suit une connexion, ou un compte créé avant)
      if (s.state === 'signed-in') setView('signed-in')
      setPseudo(s.state === 'signed-in' ? s.pseudo : s.localName)
    })
    return window.api.onAccountStatus(setStatus)
  }, [])

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    focusFirst()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  const go = (to: View): void => {
    setError('')
    setView(to)
  }

  // B / Échap : d'abord un cran en arrière dans l'étape
  backRef.current = () => {
    if (!(view in BACK)) return false
    const to = BACK[view]
    if (to) {
      if (view === 'code' || view === 'forgot-code' || view === 'new-password' || view === 'replace') {
        void window.api.accountAction({ kind: 'cancel' })
      }
      go(to)
    }
    return true
  }

  if (!status) return null

  const send = async (action: AccountAction, then: (r: Ok) => void): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = await window.api.accountAction(action)
      if (!r.ok) return setError(r.message)
      setReply(r)
      then(r)
    } finally {
      setBusy(false)
    }
  }

  /** Après une connexion (ou un mot de passe oublié) : la suite d'après la réponse du main. */
  const afterSignIn = (r: Ok): void => {
    setPassword('')
    setPassword2('')
    if (r.next === 'replace') return go('replace')
    if (r.next === 'restart') {
      // Gamer Room redémarre dans un instant : le premier démarrage reprendra à l'étape suivante
      changeSettings({ firstRunStep: nextScreen })
      void saveNow()
      return go('restart')
    }
    if (r.next === 'rescue' && r.rescueCode) {
      setRescueCode(r.rescueCode)
      return go('rescue')
    }
    next()
  }

  const samePasswords = (): boolean => {
    if (password === password2) return true
    setError(t('Les deux mots de passe ne sont pas pareils.'))
    return false
  }

  const submit = (run: () => void) => (e: FormEvent) => {
    e.preventDefault()
    run()
  }

  const primary = (label: string): ReactElement => (
    <button type="submit" className="fr-btn fr-btn-main">
      {busy ? '…' : label}
    </button>
  )
  const emailField = (
    <label className="fr-field">
      <span className="fr-label">{t('Ton e-mail')}</span>
      <input
        type="text"
        inputMode="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t('nom@exemple.fr')}
        data-vk-label={t('Ton adresse e-mail')}
        data-vk-next
        data-autofocus
      />
    </label>
  )
  const passwordField = (label: string, value: string, set: (v: string) => void, last: boolean, autofocus = false): ReactElement => (
    <label className="fr-field">
      <span className="fr-label">{label}</span>
      <input
        type="password"
        autoComplete="new-password"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={label === t('Mot de passe') ? t('8 caractères au moins') : undefined}
        data-vk-label={label}
        {...(last ? { 'data-vk-submit': '' } : { 'data-vk-next': '' })}
        {...(autofocus ? { 'data-autofocus': '' } : {})}
      />
    </label>
  )
  const codeField = (
    <label className="fr-field fr-field-code">
      <span className="fr-label">{t('Le code reçu')}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="• • • • • •"
        data-vk-label={t('Le code à 6 chiffres')}
        data-vk-submit
        data-autofocus
      />
    </label>
  )
  const errorLine = error && <p className="fr-error">{error}</p>

  let left: ReactElement
  let card: ReactElement | null = <ProfileCard name={view === 'pseudo' || view === 'rescue' ? pseudo : undefined} sub={email || t('Bientôt à toi')} />

  switch (view) {
    case 'signup':
      left = (
        <form className="fr-form" onSubmit={submit(() => samePasswords() && void send({ kind: 'signup', email, password, pseudo: pseudo.trim().length >= 2 ? pseudo : t('Joueur') }, () => {
          setCode('')
          go('code')
        }))}>
          <h1 className="fr-title">{t('Créer ton compte')}</h1>
          <p className="fr-text">{t('Ton e-mail sert seulement à te reconnecter et à retrouver ton compte sur un autre PC.')}</p>
          {emailField}
          {passwordField(t('Mot de passe'), password, setPassword, false)}
          {passwordField(t('Le même, encore une fois'), password2, setPassword2, true)}
          <p className="fr-note">{t('Ton mot de passe ne quitte jamais ce PC : même nous, on ne le connaît pas.')}</p>
          {errorLine}
          <div className="fr-actions">{primary(t('Continuer'))}</div>
        </form>
      )
      break

    case 'code':
    case 'forgot-code':
      left = (
        <form className="fr-form" onSubmit={submit(() => void send({ kind: view === 'code' ? 'signup-code' : 'forgot-code', code }, (r) => {
          setCode('')
          if (view === 'forgot-code') return go('new-password')
          setRescueCode(r.rescueCode ?? '')
          go('pseudo')
        }))}>
          <h1 className="fr-title">{t('Vérifie tes mails')}</h1>
          <p className="fr-text">
            {rich('On vient d’envoyer un code à 6 chiffres à {email}. Regarde aussi dans les indésirables : il marche 10 minutes.', {
              email: <strong>{reply?.email ?? email}</strong>
            })}
          </p>
          {codeField}
          {view === 'code' && <p className="fr-note">{t('Si cette adresse a déjà un compte, le mail te le dit : reviens en arrière et retrouve-le.')}</p>}
          {errorLine}
          <div className="fr-actions">
            {primary(t('Valider'))}
            <button type="button" className="fr-btn" onClick={() => void send({ kind: 'resend-code' }, () => setError(''))}>
              {t('Renvoyer le code')}
            </button>
          </div>
        </form>
      )
      break

    case 'pseudo':
      left = (
        <form className="fr-form" onSubmit={submit(() => {
          const clean = pseudo.trim()
          if (clean.length < 2) return setError(t('Ton pseudo doit faire au moins 2 caractères.'))
          void window.api.setMyName(clean).then(() => go('rescue'))
        })}>
          <h1 className="fr-title">{t('Comment on t’appelle ?')}</h1>
          <p className="fr-text">{t('C’est le nom que verront tes amis. Tu pourras le changer quand tu veux.')}</p>
          <label className="fr-field">
            <span className="fr-label">{t('Ton pseudo')}</span>
            <input type="text" value={pseudo} onChange={(e) => setPseudo(e.target.value)} maxLength={24} data-vk-label={t('Ton pseudo')} data-vk-submit data-autofocus />
          </label>
          {errorLine}
          <div className="fr-actions">{primary(t('Continuer'))}</div>
        </form>
      )
      card = <ProfileCard name={pseudo} sub={t('Sur Gamer Room depuis aujourd’hui')} />
      break

    case 'rescue':
      left = (
        <div className="fr-form">
          <h1 className="fr-title">{t('Ton code de secours')}</h1>
          <p className="fr-text">
            {t('La 2e clé de ton compte : si tu oublies ton mot de passe, il te rend tes amis. Personne d’autre ne l’a, même pas nous, et il ne sera plus jamais affiché.')}
          </p>
          <div className="fr-rescue" aria-label={rescueCode}>
            {rescueCode.split('-').map((group, i) => (
              <span key={i}>{group}</span>
            ))}
          </div>
          <p className="fr-note fr-note-lock">{t('Note-le sur papier ou dans ton gestionnaire de mots de passe, et garde-le comme un mot de passe.')}</p>
          <div className="fr-actions">
            <button type="button" className="fr-btn fr-btn-main" onClick={next} data-autofocus>
              {t('Je l’ai noté')}
            </button>
            <button
              type="button"
              className="fr-btn"
              onClick={() => void navigator.clipboard.writeText(rescueCode).then(() => setCopied(true), () => setError(t('Impossible de le copier : recopie-le à la main.')))}
            >
              {copied ? t('Copié') : t('Le copier')}
            </button>
          </div>
          {errorLine}
        </div>
      )
      card = <ProfileCard name={pseudo} sub={t('Sur Gamer Room depuis aujourd’hui')} badge={t('Protégé par ton code de secours')} />
      break

    case 'login':
      left = (
        <form className="fr-form" onSubmit={submit(() => void send({ kind: 'login', email, password }, afterSignIn))}>
          <h1 className="fr-title">{t('Retrouver ton compte')}</h1>
          <p className="fr-text">{t('Ton identité pour les amis et ta liste d’amis reviennent sur ce PC.')}</p>
          {emailField}
          {passwordField(t('Mot de passe'), password, setPassword, true)}
          {errorLine}
          <div className="fr-actions">
            {primary(t('Me connecter'))}
            <button type="button" className="fr-btn" onClick={() => go('forgot')}>
              {t('Mot de passe oublié')}
            </button>
          </div>
        </form>
      )
      break

    case 'forgot':
      left = (
        <form className="fr-form" onSubmit={submit(() => void send({ kind: 'forgot', email }, () => {
          setCode('')
          go('forgot-code')
        }))}>
          <h1 className="fr-title">{t('Mot de passe oublié')}</h1>
          <p className="fr-text">{t('Un code à 6 chiffres va partir à ton adresse e-mail.')}</p>
          {emailField}
          {errorLine}
          <div className="fr-actions">{primary(t('Envoyer le code'))}</div>
        </form>
      )
      break

    case 'new-password':
      left = (
        <form className="fr-form" onSubmit={submit(() => samePasswords() && void send({ kind: 'forgot-finish', password, rescueCode: rescueInput }, afterSignIn))}>
          <h1 className="fr-title">{t('Nouveau mot de passe')}</h1>
          {passwordField(t('Mot de passe'), password, setPassword, false, true)}
          {passwordField(t('Le même, encore une fois'), password2, setPassword2, false)}
          <label className="fr-field">
            <span className="fr-label">{t('Ton code de secours (facultatif)')}</span>
            <input type="text" autoComplete="off" value={rescueInput} onChange={(e) => setRescueInput(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" data-vk-label={t('Ton code de secours')} data-vk-submit />
          </label>
          <p className="fr-note">
            {reply?.sameIdentity
              ? t('Ce PC a déjà ton identité pour les amis : même sans code de secours, rien n’est perdu.')
              : t('Sans ton code de secours, les amis gardés dans ton compte sont perdus : ton compte repartira avec ce PC.')}
          </p>
          {errorLine}
          <div className="fr-actions">{primary(t('Continuer'))}</div>
        </form>
      )
      break

    case 'replace':
      left = (
        <div className="fr-form">
          <h1 className="fr-title">{t('Un autre profil')}</h1>
          <p className="fr-text">
            {t('Ton compte a une autre identité pour les amis que ce PC. La prendre remplace celle de ce PC (une copie est gardée), puis Gamer Room redémarre.')}
          </p>
          {errorLine}
          <div className="fr-actions">
            <button type="button" className="fr-btn fr-btn-main" onClick={() => void send({ kind: 'replace', accept: true }, afterSignIn)} data-autofocus>
              {busy ? '…' : t('Prendre celle du compte')}
            </button>
            <button type="button" className="fr-btn" onClick={() => void send({ kind: 'replace', accept: false }, () => go('choice'))}>
              {t('Ne pas me connecter')}
            </button>
          </div>
        </div>
      )
      break

    case 'restart':
      left = (
        <div className="fr-form">
          <h1 className="fr-title">{t('Te revoilà !')}</h1>
          <p className="fr-text">{t('Ton identité et tes amis arrivent sur ce PC : Gamer Room redémarre, et on continue juste après.')}</p>
        </div>
      )
      card = <ProfileCard name={status.state === 'signed-in' ? status.pseudo : undefined} sub={email} />
      break

    case 'signed-in':
      left = (
        <div className="fr-form">
          <h1 className="fr-title">{status.state === 'signed-in' ? t('Te revoilà, {pseudo} !', { pseudo: status.pseudo }) : t('Te revoilà !')}</h1>
          <p className="fr-text">{t('Ce PC est connecté à ton compte : ton identité et tes amis sont là.')}</p>
          <div className="fr-actions">
            <button type="button" className="fr-btn fr-btn-main" onClick={next} data-autofocus>
              {t('Continuer')}
            </button>
          </div>
        </div>
      )
      card = status.state === 'signed-in' ? <ProfileCard name={status.pseudo} sub={status.email} /> : null
      break

    default:
      // Le choix : créer, retrouver, ou plus tard
      card = null
      left = (
        <div className="fr-choice">
          <h1 className="fr-title fr-center">{t('Bienvenue sur Gamer Room')}</h1>
          <p className="fr-text fr-center">{t('Ton compte garde ton identité pour les amis et ta liste d’amis. Il est facultatif : Gamer Room marche sans.')}</p>
          <div className="fr-cards">
            <button type="button" className="fr-card" onClick={() => go('signup')} data-autofocus>
              <span className="fr-card-icon is-main">{PLUS}</span>
              <span className="fr-card-title">{t('Créer mon compte')}</span>
              <span className="fr-card-sub">{t('Je suis nouveau sur Gamer Room')}</span>
            </button>
            <button type="button" className="fr-card" onClick={() => go('login')}>
              <span className="fr-card-icon">{KEY}</span>
              <span className="fr-card-title">{t('J’ai déjà un compte')}</span>
              <span className="fr-card-sub">{t('Le retrouver avec mon e-mail')}</span>
            </button>
          </div>
          <div className="fr-actions fr-center">
            <button type="button" className="fr-btn" onClick={next}>
              {t('Plus tard')}
            </button>
          </div>
          <p className="fr-note fr-center">{t('Plus tard : tu pourras le créer dans Paramètres › Compte.')}</p>
        </div>
      )
  }

  return (
    <div className={`fr-split${card ? '' : ' is-alone'}`}>
      <div className="fr-left">{left}</div>
      {card && <div className="fr-right">{card}</div>}
    </div>
  )
}
