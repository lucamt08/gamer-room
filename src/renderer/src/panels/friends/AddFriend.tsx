// « Ajouter un ami », sur un seul écran : mon code d'un côté, le sien de l'autre. Le code permanent (un ami pas connecté en ce
// moment) est rangé dessous. Le même dans le menu sur le côté et en plein écran.
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { useMenuData } from '../../gamemenu/data/menuData'
import { Face } from '../../gamemenu/parts'
import { rich } from '../../i18n/rich'
import { focusOptions } from '../../input/focusNav'
import { getInputMode } from '../../input/inputMode'
import { Fold, Head, Row, Word } from '../bricks'
import { usePageKeys } from '../frame'

const DIGITS = 6
type State = { is: 'searching' } | { is: 'found'; name: string } | { is: 'no'; text: string } | null

export function AddFriend({ back }: { back: () => void }): ReactElement {
  const { social } = useMenuData()

  const [digits, setDigits] = useState('')
  /** À la manette : on est « dans » les cases (haut et bas changent le chiffre). */
  const [typing, setTyping] = useState(false)
  const [state, setState] = useState<State>(null)
  const box = useRef<HTMLDivElement>(null)

  const send = (code: string): void => {
    setTyping(false)
    setState({ is: 'searching' })
    void window.api
      .redeemInviteCode(code)
      .catch(() => ({ ok: false as const, error: t('Impossible pour l’instant') }))
      .then((found) => {
        if (found.ok) return setState({ is: 'found', name: found.name })
        setState({ is: 'no', text: found.error })
        setDigits('')
        requestAnimationFrame(() => box.current?.focus(focusOptions()))
      })
  }
  const write = (text: string): void => {
    if (state?.is === 'searching') return
    const next = text.replace(/\D/g, '').slice(0, DIGITS)
    setDigits(next)
    if (state?.is === 'no') setState(null)
    if (next.length === DIGITS) send(next)
  }
  /** Haut / bas : le dernier chiffre tourne. */
  const spin = (step: number): void => {
    if (!digits) return setDigits(step > 0 ? '1' : '9')
    const last = digits.length - 1
    setDigits(digits.slice(0, last) + ((Number(digits[last]) + step + 10) % 10))
  }
  usePageKeys(back, (action, key) => {
    if (state?.is === 'found') return false
    // (un chiffre tapé au clavier est pour ce code, où qu'on soit dans la page)
    if (action === 'letter' && key && /^\d$/.test(key)) {
      box.current?.focus(focusOptions())
      write(digits + key)
      return true
    }
    if (document.activeElement !== box.current) return false
    if (!typing) {
      if (action !== 'confirm' || state?.is === 'searching') return false
      setTyping(true)
      if (!digits) setDigits('0')
      return true
    }
    if (action === 'up' || action === 'down') spin(action === 'up' ? 1 : -1)
    else if (action === 'right' || action === 'confirm') {
      if (digits.length === DIGITS) send(digits)
      else setDigits(`${digits}0`)
    } else if (action === 'left') {
      if (digits.length > 1) setDigits(digits.slice(0, -1))
    } else if (action === 'back') {
      setTyping(false)
      setDigits('')
    }
    return true
  })

  if (state?.is === 'found') {
    // (deux amis au même nom : le dernier arrivé)
    const friend = social?.friends.filter((one) => one.name === state.name).at(-1)
    return (
      <>
        <Head title={t('Ajouter un ami')} back={back} />
        <div className="pn-welcome">
          <span className="pn-face-xl">{friend && <Face id={friend.id} name={friend.name} />}</span>
          <p>{rich('<b>{name}</b> est dans tes amis.', { b: (children) => <b>{children}</b>, name: state.name })}</p>
          <div className="gm-words">
            {friend && (
              <Word
                first
                icon="voice"
                onPress={() => {
                  void window.api.inviteToVoice(friend.id)
                  back()
                }}
              >
                {t('Appeler')}
              </Word>
            )}
            <Word
              first={!friend}
              onPress={() => {
                setState(null)
                setDigits('')
              }}
            >
              {t('Ajouter quelqu’un d’autre')}
            </Word>
          </div>
        </div>
      </>
    )
  }
  const at = typing ? Math.max(0, digits.length - 1) : digits.length
  return (
    <>
      <Head title={t('Ajouter un ami')} back={back} />
      <div className="pn-code">
        <MyCode />
        <section>
          <h3>{t('Ou tape le sien')}</h3>
          <div
            ref={box}
            role="textbox"
            aria-label={t('Le code de ton ami')}
            tabIndex={0}
            data-k="code"
            className={`pn-boxes is-first${typing ? ' is-typing' : ''}${state?.is === 'searching' ? ' is-searching' : ''}`}
            onClick={() => {
              box.current?.focus(focusOptions())
              setTyping(getInputMode() === 'pad')
            }}
            onKeyDown={(event) => {
              const digit = /^\d$/.test(event.key)
              if (!digit && event.key !== 'Backspace') return
              event.preventDefault()
              event.stopPropagation()
              write(digit ? digits + event.key : digits.slice(0, -1))
            }}
            onBlur={() => setTyping(false)}
            onPaste={(event) => write(event.clipboardData.getData('text'))}
          >
            {Array.from({ length: DIGITS }, (_, i) => (
              <b key={i} className={i === at ? 'is-here' : ''}>
                {digits[i] ?? ''}
              </b>
            ))}
          </div>
          <small className={state?.is === 'no' ? 'pn-no' : ''}>
            {state?.is === 'searching'
              ? t('On le cherche…')
              : state?.is === 'no'
                ? state.text
                : typing
                  ? t('Haut et bas changent le chiffre, droite passe au suivant.')
                  : t('Il l’ouvre au même endroit que toi : Amis, « Ajouter un ami ».')}
          </small>
        </section>
      </div>
      <Permanent />
    </>
  )
}

/** Mon code à 6 chiffres : créé en arrivant, il marche 10 minutes (pour plusieurs amis : main/social/inviteCode.ts). */
function MyCode(): ReactElement {
  const { social } = useMenuData()
  const code = social?.inviteCode ?? null
  const connected = !!social?.connected
  const [now, setNow] = useState(Date.now())
  const [said, setSaid] = useState('')
  const create = async (): Promise<void> => {
    setSaid('')
    const made = await window.api.createInviteCode().catch(() => null)
    if (!made) setSaid(t('Impossible de créer un code pour le moment.'))
  }
  const left = code ? Math.max(0, code.expiresAt - now) : 0
  const asked = useRef(false)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  // (dès qu'on est connecté au réseau des amis ; une seule fois : après, c'est « Créer un code »)
  useEffect(() => {
    if (!connected || asked.current) return
    asked.current = true
    if (!code || code.expiresAt < Date.now()) void create()
  }, [connected])
  const good = !!code && left > 0
  const seconds = Math.floor(left / 1000)
  return (
    <section>
      <h3>{t('Donne-lui ton code')}</h3>
      <p className="pn-digits" aria-label={t('Ton code')}>
        {(good ? code.code : '·'.repeat(DIGITS)).split('').map((digit, i) => (
          <b key={i}>{digit}</b>
        ))}
      </p>
      <small>
        {said || (good ? t('Il marche encore {minutes} min {secondes} s.', { minutes: Math.floor(seconds / 60), secondes: String(seconds % 60).padStart(2, '0') }) : connected && !code ? t('Un instant…') : ' ')}
      </small>
      <div className="gm-words">
        {good ? (
          <>
            <Word k="copy" onPress={() => void window.api.copyMyCode('invite').then((ok) => ok && setSaid(t('Code copié.')))}>
              {t('Copier le code')}
            </Word>
            <Word k="cancel" onPress={() => void window.api.cancelInviteCode()}>
              {t('Annuler ce code')}
            </Word>
          </>
        ) : (
          connected && (
            <Word k="create" onPress={() => void create()}>
              {t("Créer un code d'invitation")}
            </Word>
          )
        )}
      </div>
    </section>
  )
}

/** Le long code qui marche toujours : à envoyer par message à un ami qui n'est pas là en ce moment. */
function Permanent(): ReactElement {
  const [open, setOpen] = useState(false)
  const [said, setSaid] = useState('')
  return (
    <Fold k="permanent" className="pn-more" title={t('Code permanent')} about={t("Pour un ami qui n'est pas connecté maintenant")} open={open} onToggle={() => setOpen(!open)}>
      <div className="gm-list">
        {open && (
          <>
            <Row k="copy-permanent" icon="note" title={t('Copier mon code permanent')} onPress={() => void window.api.copyMyCode('permanent').then((ok) => ok && setSaid(t('Code copié.')))} />
            <Row k="paste-permanent" icon="plus" title={t("Coller le code d'un ami")} onPress={() => void window.api.addFriendFromClipboard().then((error) => setSaid(error ?? t("Demande d'ami envoyée.")))} />
            {said && <p className="gm-say">{said}</p>}
          </>
        )}
      </div>
    </Fold>
  )
}
