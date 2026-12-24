// La page « Partie vocale » du menu sur le côté (appui long sur le bouton Xbox / PS, en jeu comme dans le hub) :
// voir docs/fonctionnalites/amis-et-partie-vocale.md.
//  - l'invitation reçue (Rejoindre / Refuser) ;
//  - notre partie : qui est là, qui parle (halo), couper son micro, quitter ;
//  - les demandes d'ami, puis les amis (en ligne, à quoi ils jouent, en partie ou non) ;
//  - « Ajouter un ami » (code à 6 chiffres, ou code permanent) et « Mon profil » (pseudo).
// A sur une personne ouvre sa fiche : l'inviter, rejoindre sa partie, régler son volume, la retirer.
//
// Navigation : comme les fenêtres du hub (input/focusNav.ts), l'élément choisi est celui qui a le focus. C'est le menu
// autour qui écoute la manette et le clavier (gamemenu/GameMenu.tsx, ou components/OverlayPanel.tsx dans les DA de test),
// et nous passe les actions par `actionRef`.
// Tout le travail (réseau, son) est fait par le main (main/social/) ; ici on ne fait qu'afficher et demander.

import { useEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { Friend, Game, PartyMember, SocialState } from '@shared/types'
import { formatPercent, t, tn } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { focusElement, handleModalNav } from '../input/focusNav'
import ControlHints from '../components/ControlHints'
import { friendCover } from './friendCover'
import {
  ICON_ADD_FRIEND,
  ICON_BACK,
  ICON_CHECK,
  ICON_CHEVRON,
  ICON_CLOSE,
  ICON_CODE,
  ICON_COPY,
  ICON_ERASE,
  ICON_INFINITE,
  ICON_JOIN,
  ICON_KEYPAD,
  ICON_LEAVE,
  ICON_MIC,
  ICON_MIC_OFF,
  ICON_PARTY,
  ICON_PASTE,
  ICON_PROFILE,
  ICON_TRASH
} from './partyIcons'

/** Nombre de personnes au plus dans une partie (comme MAX_PARTY de main/social/party.ts). */
const MAX_PARTY = 6

type View =
  | { kind: 'home' }
  | { kind: 'person'; id: string }
  | { kind: 'add' }
  | { kind: 'enter' }
  | { kind: 'permanent' }
  | { kind: 'profile' }

interface Props {
  state: SocialState | null
  /** Notre bibliothèque : on y cherche la jaquette du jeu auquel joue un ami. */
  games: Game[]
  /** Le menu y trouve notre fonction qui réagit à la manette et au clavier. */
  actionRef: MutableRefObject<((action: NavAction, key?: string) => boolean | void) | null>
  /** Retour au menu (B sur la première page). */
  onExit: () => void
  /** S'ouvre directement sur la fiche de cette personne (menu « Un seul trait »). */
  person?: string
}

/** Rond avec l'initiale du pseudo. Sa teinte (entre les deux couleurs de la palette) dépend de la personne. */
function Avatar({ id, name, speaking, dim }: { id: string; name: string; speaking?: boolean; dim?: boolean }) {
  const mix = (parseInt(id.slice(0, 4) || '0', 16) % 5) * 25
  return (
    <span
      className={`party-avatar${speaking ? ' speaking' : ''}${dim ? ' dim' : ''}`}
      style={{ background: `color-mix(in srgb, var(--accent) ${mix}%, var(--accent-2))` }}
      aria-hidden="true"
    >
      {(name.trim().charAt(0) || '?').toUpperCase()}
    </span>
  )
}

function friendText(friend: Friend, inMyParty: boolean): string {
  if (friend.status === 'pending') return t('En attente de sa réponse')
  if (!friend.online) return t('Hors ligne')
  if (inMyParty) return t('Dans ta partie')
  if (friend.party) return `${t('En partie vocale')} (${friend.party.count})${friend.playing ? ` · ${friend.playing}` : ''}`
  return friend.playing ? t('Joue à {playing}', { playing: friend.playing }) : t('En ligne')
}

function memberText(member: PartyMember): string {
  if (member.state === 'connecting') return t('Connexion…')
  if (member.state === 'unreachable') return t('Injoignable (réseau)')
  return member.muted ? t('Micro coupé') : t('Dans la partie')
}

/** Temps restant lisible : « 9 min 05 ». */
function formatLeft(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return t('{minutes} min {secondes}', { minutes: Math.floor(seconds / 60), secondes: String(seconds % 60).padStart(2, '0') })
}

export default function PartyPanel({ state, games, actionRef, onExit, person }: Props) {
  const [view, setView] = useState<View>(person ? { kind: 'person', id: person } : { kind: 'home' })
  const root = useRef<HTMLDivElement>(null)
  /** L'élément d'où on est partis (son `data-key`) : on y revient avec B. */
  const cameFrom = useRef<string | null>(person ? `m-${person}` : null)
  /** Petit message de la page (code copié, erreur…). */
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  /** « Retirer des amis » demande une 2e pression. */
  const [confirmRemove, setConfirmRemove] = useState(false)
  // Code à 6 chiffres tapé
  const [digits, setDigits] = useState('')
  const [checking, setChecking] = useState(false)
  // Pseudo en cours de modification
  const [name, setName] = useState('')
  const [now, setNow] = useState(Date.now())

  const party = state?.party ?? null
  const invite = state?.invite ?? null
  const inviteCode = state?.inviteCode ?? null

  const open = (next: View, from?: string): void => {
    if (from) cameFrom.current = from
    setMessage(null)
    setConfirmRemove(false)
    setView(next)
  }

  /** B : page précédente (ou retour au menu). */
  const goBack = (): void => {
    setMessage(null)
    setConfirmRemove(false)
    if (view.kind === 'home') return onExit()
    if (view.kind === 'enter' || view.kind === 'permanent') return setView({ kind: 'add' })
    setView({ kind: 'home' })
  }

  // À chaque changement de page : le focus va sur l'action principale (ou sur l'élément d'où on venait)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const panel = root.current
      if (!panel) return
      const back = view.kind === 'home' && cameFrom.current ? panel.querySelector<HTMLElement>(`[data-key="${cameFrom.current}"]`) : null
      const target =
        back ?? panel.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? panel.querySelector<HTMLElement>('button:not([disabled])')
      if (target) focusElement(target)
      if (view.kind === 'home') cameFrom.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [view.kind, state === null])

  // L'élément choisi a disparu (un ami a changé de liste, la partie vient de commencer…) : on en reprend un
  useEffect(() => {
    const panel = root.current
    if (!panel || panel.contains(document.activeElement)) return
    const target = panel.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? panel.querySelector<HTMLElement>('button:not([disabled])')
    if (target) focusElement(target)
  })

  // Compte à rebours du code d'invitation
  useEffect(() => {
    if (view.kind !== 'add' || !inviteCode) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [view.kind, inviteCode?.code])

  // La fiche d'une personne qui n'existe plus (retirée, partie de la partie et pas amie) : retour à la liste
  const personId = view.kind === 'person' ? view.id : null
  const friend = personId ? state?.friends.find((f) => f.id === personId) : undefined
  const member = personId ? party?.members.find((m) => m.id === personId) : undefined
  useEffect(() => {
    if (state && personId && !friend && !member) setView({ kind: 'home' })
  }, [state, personId, friend, member])

  const toggleMute = (): void => {
    if (party) void window.api.setVoiceMuted(!party.muted)
  }

  // ----- Code à 6 chiffres -----
  const submitCode = async (code: string): Promise<void> => {
    setChecking(true)
    setMessage(null)
    const result = await window.api.redeemInviteCode(code)
    setChecking(false)
    setDigits('')
    if (result.ok) {
      setView({ kind: 'home' })
      setMessage({ text: t('{name} est maintenant ton ami !', { name: result.name }) })
    } else {
      setMessage({ text: result.error, error: true })
    }
  }
  const typeDigit = (digit: string): void => {
    if (checking || digits.length >= 6) return
    const next = digits + digit
    setDigits(next)
    setMessage(null)
    if (next.length === 6) void submitCode(next)
  }
  const eraseDigit = (): void => {
    if (!checking) setDigits(digits.slice(0, -1))
  }
  // Au vrai clavier : on tape les chiffres directement
  const typing = useRef({ typeDigit, eraseDigit })
  typing.current = { typeDigit, eraseDigit }
  useEffect(() => {
    if (view.kind !== 'enter') return
    const onKey = (event: KeyboardEvent): void => {
      if (/^[0-9]$/.test(event.key)) typing.current.typeDigit(event.key)
      else if (event.key === 'Backspace') typing.current.eraseDigit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view.kind])

  // ----- Manette et clavier (appelés par le menu) -----
  actionRef.current = (action, key) => {
    if (action === 'letter') return false // (chiffres tapés au clavier : voir ci-dessus)
    if (action === 'back') return goBack()
    // Bouton de gauche (X / carré), touche C : couper ou remettre son micro, depuis n'importe quelle page
    if (action === 'cover') return party ? toggleMute() : undefined
    // Entrée dans le champ du pseudo : enregistrer (au vrai clavier)
    if (action === 'confirm' && key !== undefined && document.activeElement instanceof HTMLInputElement) return false
    handleModalNav(root.current, action)
  }
  useEffect(
    () => () => {
      actionRef.current = null
    },
    [actionRef]
  )

  if (!state) {
    return (
      <div className="party" ref={root}>
        <p className="party-hint">{t('Chargement…')}</p>
      </div>
    )
  }

  const partyCount = party ? 1 + party.members.length + party.invited.length : 0
  const partyFull = partyCount >= MAX_PARTY
  const memberIds = new Set(party?.members.map((m) => m.id))
  const invitedIds = new Set(party?.invited.map((i) => i.id))
  const header = (title: string): ReactElement => (
    <div className="party-header">
      <button className="party-back" onClick={goBack} aria-label={t('Retour')} tabIndex={-1}>
        {ICON_BACK}
      </button>
      <h3>{title}</h3>
    </div>
  )
  const notice = message && <p className={`party-message${message.error ? ' error' : ''}`}>{message.text}</p>
  const hints = (extra: Parameters<typeof ControlHints>[0]['hints'] = []): ReactElement => (
    <ControlHints
      placement="inline"
      className="game-overlay-help"
      hints={[
        { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Valider') },
        ...extra,
        party && { pad: 'face-left', keys: ['C'], label: party.muted ? t('Remettre mon micro') : t('Couper mon micro') },
        { pad: 'face-right', keys: [t('Échap')], label: t('Retour') }
      ]}
    />
  )

  // ===================== Fiche d'une personne =====================
  if (view.kind === 'person' && (friend || member)) {
    const id = (friend ?? member)!.id
    const personName = member?.name ?? friend!.name
    const inMyParty = !!member
    const invited = invitedIds.has(id)
    const canJoin = !!friend?.party && friend.online && friend.party.id !== party?.id
    // (un ami déjà en partie : on la rejoint, on ne l'invite dans la nôtre que si on en a une)
    const canInvite = !!friend && friend.status === 'ok' && friend.online && !inMyParty && !invited && !partyFull && (!canJoin || !!party)
    const cover = friend ? friendCover(friend, games) : null
    return (
      <div className="party" ref={root}>
        {header(personName)}
        <div className="party-person">
          <Avatar id={id} name={personName} speaking={member?.speaking} dim={friend ? !friend.online : false} />
          <div className="party-text">
            <span className="party-name">{personName}</span>
            <span className="party-status">{member ? memberText(member) : friendText(friend!, false)}</span>
          </div>
          {cover && <img className="party-cover" src={cover} alt="" />}
        </div>
        {member?.state === 'unreachable' && (
          <p className="party-hint">
            {t("Vos deux PC n'arrivent pas à se joindre directement (un des deux réseaux bloque). Les autres membres l'entendent ; Gamer Room réessaie toute seule.")}
          </p>
        )}
        <div className="party-list">
          {member && (
            <label className="party-volume">
              <span>{t('Son volume')}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={member.volume}
                style={{ ['--at' as string]: member.volume / 100 }}
                data-autofocus
                aria-label={t('Volume de {personName}', { personName })}
                onChange={(e) => void window.api.setVoiceVolume(id, Number(e.target.value))}
              />
              <span className="party-volume-value">{formatPercent(member.volume)}</span>
            </label>
          )}
          {canJoin && (
            <button className="party-row" data-autofocus onClick={() => (void window.api.joinVoiceParty(id), open({ kind: 'home' }))}>
              <span className="party-icon">{ICON_JOIN}</span>
              <span className="party-text">
                <span className="party-name">{t('Rejoindre sa partie')}</span>
                <span className="party-status">
                  {tn(friend!.party!.count, '{n} personne', '{n} personnes')}
                  {party ? ` · ${t('tu quitteras la tienne')}` : ''}
                </span>
              </span>
            </button>
          )}
          {canInvite && (
            <button className="party-row" data-autofocus={!canJoin || undefined} onClick={() => (void window.api.inviteToVoice(id), open({ kind: 'home' }))}>
              <span className="party-icon">{ICON_PARTY}</span>
              <span className="party-text">
                <span className="party-name">{party ? t('Inviter dans ma partie') : t('Inviter en partie vocale')}</span>
              </span>
            </button>
          )}
          {invited && <p className="party-hint">{t('Invitation envoyée : en attente de sa réponse.')}</p>}
          {friend?.status === 'ok' && !friend.online && (
            <p className="party-hint">{t("Pour l'inviter, il doit avoir Gamer Room ouverte.")}</p>
          )}
          {friend?.status === 'pending' && (
            <p className="party-hint">{t("Il doit accepter ta demande d'ami (dans son menu « Partie vocale »).")}</p>
          )}
          {member && member.friend === 'none' && (
            <button className="party-row" onClick={() => void window.api.addPartyMember(id)}>
              <span className="party-icon">{ICON_ADD_FRIEND}</span>
              <span className="party-text">
                <span className="party-name">{t('Demander en ami')}</span>
              </span>
            </button>
          )}
          {member && member.friend === 'pending' && !friend && <p className="party-hint">{t("Demande d'ami envoyée.")}</p>}
          {friend && (
            <button
              className="party-row danger"
              onBlur={() => setConfirmRemove(false)}
              onClick={() => {
                if (!confirmRemove) return setConfirmRemove(true)
                void window.api.removeFriend(id)
                open({ kind: 'home' })
              }}
            >
              <span className="party-icon">{ICON_TRASH}</span>
              <span className="party-text">
                <span className="party-name">{confirmRemove ? t('Appuie encore pour confirmer') : t('Retirer de mes amis')}</span>
              </span>
            </button>
          )}
        </div>
        {hints([!!member && { pad: 'dpad-h', keys: ['← →'], label: t('Volume') }])}
      </div>
    )
  }

  // ===================== Ajouter un ami =====================
  if (view.kind === 'add') {
    return (
      <div className="party" ref={root}>
        {header(t('Ajouter un ami'))}
        {inviteCode ? (
          <div className="party-code-card">
            <span className="party-status">{t("Ton code d'invitation")}</span>
            <span className="party-code">
              {inviteCode.code.slice(0, 3)} {inviteCode.code.slice(3)}
            </span>
            <span className="party-status">{t('Valable encore {left}', { left: formatLeft(inviteCode.expiresAt - now) })}</span>
            <p className="party-hint">
              {t("Dis-le à ton ami. Chez lui : Partie vocale → Ajouter un ami → J'ai un code. Vous devenez amis tout de suite.")}
            </p>
          </div>
        ) : (
          <p className="party-hint">
            {t('Crée un code à 6 chiffres et dis-le à ton ami (ou tape le sien). Il faut avoir Gamer Room ouverte tous les deux en même temps.')}
          </p>
        )}
        {notice}
        <div className="party-list">
          {inviteCode ? (
            <>
              <button
                className="party-row"
                data-autofocus
                onClick={() =>
                  void window.api.copyMyCode('invite').then((ok) => setMessage(ok ? { text: t('Code copié.') } : null))
                }
              >
                <span className="party-icon">{ICON_COPY}</span>
                <span className="party-text">
                  <span className="party-name">{t('Copier le code')}</span>
                </span>
              </button>
              <button className="party-row" onClick={() => void window.api.cancelInviteCode()}>
                <span className="party-icon">{ICON_CLOSE}</span>
                <span className="party-text">
                  <span className="party-name">{t('Annuler ce code')}</span>
                </span>
              </button>
            </>
          ) : (
            <button
              className="party-row"
              data-autofocus
              disabled={!state.connected}
              onClick={() =>
                void window.api.createInviteCode().then((created) => {
                  if (!created) setMessage({ text: t('Impossible de créer un code pour le moment.'), error: true })
                })
              }
            >
              <span className="party-icon">{ICON_CODE}</span>
              <span className="party-text">
                <span className="party-name">{t("Créer un code d'invitation")}</span>
                <span className="party-status">{t('6 chiffres, valable 10 minutes')}</span>
              </span>
            </button>
          )}
          <button className="party-row" disabled={!state.connected} onClick={() => (setDigits(''), open({ kind: 'enter' }))}>
            <span className="party-icon">{ICON_KEYPAD}</span>
            <span className="party-text">
              <span className="party-name">{t("J'ai un code")}</span>
              <span className="party-status">{t("Taper le code d'un ami")}</span>
            </span>
            <span className="party-chevron">{ICON_CHEVRON}</span>
          </button>
          <button className="party-row" onClick={() => open({ kind: 'permanent' })}>
            <span className="party-icon">{ICON_INFINITE}</span>
            <span className="party-text">
              <span className="party-name">{t('Code permanent')}</span>
              <span className="party-status">{t("Pour un ami qui n'est pas connecté maintenant")}</span>
            </span>
            <span className="party-chevron">{ICON_CHEVRON}</span>
          </button>
        </div>
        {hints()}
      </div>
    )
  }

  // ===================== Taper un code =====================
  if (view.kind === 'enter') {
    return (
      <div className="party" ref={root}>
        {header(t("J'ai un code"))}
        <div className={`party-digits${checking ? ' checking' : ''}`} aria-label={t('Code tapé')}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={`party-digit${i === digits.length && !checking ? ' current' : ''}${i === 2 ? ' gap' : ''}`}>
              {digits[i] ?? ''}
            </span>
          ))}
        </div>
        {checking ? <p className="party-hint">{t('Recherche de ton ami…')}</p> : notice}
        <div className="party-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button key={digit} className="party-key" data-autofocus={digit === '5' || undefined} disabled={checking} onClick={() => typeDigit(digit)}>
              {digit}
            </button>
          ))}
          <span />
          <button className="party-key" disabled={checking} onClick={() => typeDigit('0')}>
            0
          </button>
          <button className="party-key" disabled={checking || digits.length === 0} onClick={eraseDigit} aria-label={t('Effacer')}>
            {ICON_ERASE}
          </button>
        </div>
        {hints()}
      </div>
    )
  }

  // ===================== Code permanent =====================
  if (view.kind === 'permanent') {
    return (
      <div className="party" ref={root}>
        {header(t('Code permanent'))}
        <p className="party-hint">
          {t("Ton code permanent est long, mais il marche même si ton ami n'est pas connecté en même temps que toi : copie-le et envoie-le-lui (Discord, SMS…). Il te verra dans ses demandes d'ami.")}
        </p>
        {notice}
        <div className="party-list">
          <button
            className="party-row"
            data-autofocus
            onClick={() =>
              void window.api
                .copyMyCode('permanent')
                .then(() => setMessage({ text: t('Code permanent copié : colle-le à ton ami.') }))
            }
          >
            <span className="party-icon">{ICON_COPY}</span>
            <span className="party-text">
              <span className="party-name">{t('Copier mon code permanent')}</span>
            </span>
          </button>
          <button
            className="party-row"
            onClick={() =>
              void window.api
                .addFriendFromClipboard()
                .then((error) =>
                  setMessage(error ? { text: error, error: true } : { text: t('Demande envoyée ! Ton ami la verra dans son menu « Partie vocale ».') })
                )
            }
          >
            <span className="party-icon">{ICON_PASTE}</span>
            <span className="party-text">
              <span className="party-name">{t("Coller le code d'un ami")}</span>
              <span className="party-status">{t("Copie d'abord le code qu'il t'a envoyé")}</span>
            </span>
          </button>
        </div>
        {hints()}
      </div>
    )
  }

  // ===================== Mon profil =====================
  if (view.kind === 'profile') {
    const saveName = (): void => {
      if (name.trim() && name.trim() !== state.myName) void window.api.setMyName(name)
      open({ kind: 'home' })
    }
    return (
      <div className="party" ref={root}>
        {header(t('Mon profil'))}
        <div className="party-person">
          <Avatar id="" name={name || state.myName} />
          <div className="party-text">
            <span className="party-name">{name || state.myName}</span>
            <span className="party-status">{t("C'est le nom que voient tes amis")}</span>
          </div>
        </div>
        <form
          className="party-list"
          onSubmit={(e) => {
            e.preventDefault()
            saveName()
          }}
        >
          <input
            type="text"
            value={name}
            maxLength={24}
            data-autofocus
            data-vk-label={t('Mon pseudo')}
            aria-label={t('Mon pseudo')}
            placeholder={t('Mon pseudo')}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
          <button className="party-row" type="submit" disabled={!name.trim()}>
            <span className="party-icon">{ICON_CHECK}</span>
            <span className="party-text">
              <span className="party-name">{t('Enregistrer')}</span>
            </span>
          </button>
        </form>
        {hints()}
      </div>
    )
  }

  // ===================== Première page =====================
  const others = state.friends.filter((f) => !memberIds.has(f.id))
  return (
    <div className="party" ref={root}>
      {header(t('Partie vocale'))}
      {!state.connected && (
        <p className="party-message error">
          {t("Pas encore connecté au réseau des amis. Vérifie qu'Internet marche (ça peut prendre quelques secondes).")}
        </p>
      )}
      {notice}

      {invite && (
        <div className="party-invite">
          <div className="party-person">
            <Avatar id={invite.fromId} name={invite.fromName} />
            <div className="party-text">
              <span className="party-name">{t("{fromName} t'invite", { fromName: invite.fromName })}</span>
              <span className="party-status">
                {t('Partie vocale')}
                {invite.count > 1 ? ` · ${tn(invite.count, '{n} personne', '{n} personnes')}` : ''}
                {party && party.members.length > 0 ? ` · ${t('tu quitteras la tienne')}` : ''}
              </span>
            </div>
          </div>
          <div className="party-buttons">
            <button className="party-pill primary" data-autofocus onClick={() => void window.api.answerVoiceInvite(true)}>
              {t('Rejoindre')}
            </button>
            <button className="party-pill" onClick={() => void window.api.answerVoiceInvite(false)}>
              {t('Refuser')}
            </button>
          </div>
        </div>
      )}

      {party && (
        <section className="party-section">
          <p className="party-title">
            {t('Ma partie')} <span>{partyCount} / {MAX_PARTY}</span>
          </p>
          <div className="party-list">
            <div className="party-row static">
              <Avatar id="" name={state.myName} speaking={party.meSpeaking} />
              <span className="party-text">
                <span className="party-name">{state.myName}</span>
                <span className="party-status">{party.muted ? t('Micro coupé') : t('Toi')}</span>
              </span>
              {party.muted && <span className="party-badge muted">{ICON_MIC_OFF}</span>}
            </div>
            {party.joining && <p className="party-hint">{t('Entrée dans la partie…')}</p>}
            {party.members.map((m) => (
              <button key={m.id} className="party-row" data-key={`m-${m.id}`} onClick={() => open({ kind: 'person', id: m.id }, `m-${m.id}`)}>
                <Avatar id={m.id} name={m.name} speaking={m.speaking} dim={m.state !== 'connected'} />
                <span className="party-text">
                  <span className="party-name">{m.name}</span>
                  <span className="party-status">{memberText(m)}</span>
                </span>
                {m.muted && m.state === 'connected' && <span className="party-badge muted">{ICON_MIC_OFF}</span>}
                <span className="party-chevron">{ICON_CHEVRON}</span>
              </button>
            ))}
            {party.invited.map((i) => (
              <div key={i.id} className="party-row static">
                <Avatar id={i.id} name={i.name} dim />
                <span className="party-text">
                  <span className="party-name">{i.name}</span>
                  <span className="party-status">{t('Invitation envoyée…')}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="party-buttons">
            <button className={`party-pill${party.muted ? ' on' : ''}`} data-autofocus={!invite || undefined} onClick={toggleMute}>
              <span className="party-pill-icon">{party.muted ? ICON_MIC_OFF : ICON_MIC}</span>
              {party.muted ? t('Remettre mon micro') : t('Couper mon micro')}
            </button>
            <button className="party-pill danger" onClick={() => void window.api.hangUpVoice()}>
              <span className="party-pill-icon">{ICON_LEAVE}</span>
              {t('Quitter')}
            </button>
          </div>
        </section>
      )}

      {state.requests.length > 0 && (
        <section className="party-section">
          <p className="party-title">{t("Demandes d'ami")}</p>
          {state.requests.map((request) => (
            <div key={request.id} className="party-invite">
              <div className="party-person">
                <Avatar id={request.id} name={request.name} />
                <div className="party-text">
                  <span className="party-name">{request.name}</span>
                  <span className="party-status">{t('veut devenir ton ami')}</span>
                </div>
              </div>
              <div className="party-buttons">
                <button className="party-pill primary" onClick={() => void window.api.answerFriendRequest(request.id, true)}>
                  {t('Accepter')}
                </button>
                <button className="party-pill" onClick={() => void window.api.answerFriendRequest(request.id, false)}>
                  {t('Refuser')}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="party-section">
        <p className="party-title">
          {t('Amis')} <span>{tn(state.friends.filter((f) => f.online).length, '{n} en ligne', '{n} en ligne¦plusieurs')}</span>
        </p>
        <div className="party-list">
          {state.friends.length === 0 && <p className="party-hint">{t("Pas encore d'amis : ajoute-en un avec un code à 6 chiffres.")}</p>}
          {others.length === 0 && state.friends.length > 0 && <p className="party-hint">{t('Tous tes amis sont dans ta partie.')}</p>}
          {others.map((f, index) => {
            const cover = friendCover(f, games)
            return (
              <button
                key={f.id}
                className={`party-row${f.online ? '' : ' offline'}`}
                data-key={`f-${f.id}`}
                data-autofocus={(!party && !invite && index === 0) || undefined}
                onClick={() => open({ kind: 'person', id: f.id }, `f-${f.id}`)}
              >
                <Avatar id={f.id} name={f.name} dim={!f.online} />
                <span className="party-text">
                  <span className="party-name">{f.name}</span>
                  <span className="party-status">{invitedIds.has(f.id) ? t('Invitation envoyée…') : friendText(f, false)}</span>
                </span>
                {f.online && f.party && <span className="party-badge">{ICON_PARTY}</span>}
                {cover && <img className="party-cover" src={cover} alt="" />}
                <span className="party-chevron">{ICON_CHEVRON}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="party-list">
        <button className="party-row" data-key="add" data-autofocus={(!party && !invite && others.length === 0) || undefined} onClick={() => open({ kind: 'add' }, 'add')}>
          <span className="party-icon">{ICON_ADD_FRIEND}</span>
          <span className="party-text">
            <span className="party-name">{t('Ajouter un ami')}</span>
            <span className="party-status">{t('Avec un code à 6 chiffres')}</span>
          </span>
          <span className="party-chevron">{ICON_CHEVRON}</span>
        </button>
        <button className="party-row" data-key="profile" onClick={() => (setName(state.myName), open({ kind: 'profile' }, 'profile'))}>
          <span className="party-icon">{ICON_PROFILE}</span>
          <span className="party-text">
            <span className="party-name">{t('Mon profil')}</span>
            <span className="party-status">{state.myName}</span>
          </span>
          <span className="party-chevron">{ICON_CHEVRON}</span>
        </button>
      </div>
      {hints()}
    </div>
  )
}
