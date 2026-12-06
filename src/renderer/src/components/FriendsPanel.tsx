// Fenêtre « Amis et vocal » du hub (menu rapide → Amis et vocal) : voir docs/fonctionnalites/amis-et-partie-vocale.md.
//  - en haut, l'appel en cours (ou l'invitation reçue) : accepter / refuser, couper son micro, raccrocher ;
//  - les demandes d'ami reçues ;
//  - la liste d'amis : en ligne, à quoi ils jouent (avec la jaquette du jeu), bouton « Inviter » ;
//  - ajouter un ami en collant son code ami ;
//  - notre pseudo et NOTRE code ami (à copier et envoyer aux amis).
// Tout le travail (réseau, son) est fait par le main (main/social/) ; cette fenêtre ne fait qu'afficher et demander.

import { forwardRef, useEffect, useState, type ReactElement } from 'react'
import type { Friend, Game, SocialState, VoiceCall } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import Modal from './Modal'

interface Props {
  /** Notre bibliothèque : on y cherche la jaquette du jeu auquel joue un ami. */
  games: Game[]
  onClose: () => void
  /** Message en bas de l'écran (ex. « Code copié »). */
  onMessage: (text: string) => void
}

/** Dernier état connu (gardé d'une ouverture à l'autre) : la fenêtre s'affiche tout de suite complète. */
let lastState: SocialState | null = null

/** L'état des amis, tenu à jour par le main (utilisé aussi par la carte d'invitation, VoiceBadge.tsx). */
export function useSocialState(): SocialState | null {
  const [state, setState] = useState<SocialState | null>(lastState)
  useEffect(() => {
    const stop = window.api.onSocialState((next) => {
      lastState = next
      setState(next)
    })
    void window.api.socialState().then((next) => {
      lastState = next
      setState(next)
    })
    return stop
  }, [])
  return state
}

function callText(call: VoiceCall): string {
  switch (call.phase) {
    case 'calling':
      return `Invitation envoyée à ${call.friendName}… en attente de sa réponse`
    case 'ringing':
      return `${call.friendName} t'invite en partie vocale`
    case 'connecting':
      return `Connexion avec ${call.friendName}…`
    case 'connected':
      return `En vocal avec ${call.friendName}`
  }
}

/**
 * Jaquette du jeu auquel joue un ami (seulement dans cette fenêtre, jamais sur le hub) :
 *  1. le même jeu dans NOTRE bibliothèque (même numéro Steam, ou même nom) : notre jaquette ;
 *  2. sinon, un jeu Steam : sa jaquette chez Steam (on n'a pas besoin d'avoir le jeu) ;
 *  3. sinon : rien (un pictogramme à la place).
 */
function coverOf(friend: Friend, games: Game[]): string | null {
  if (!friend.playing) return null
  const key = gameKey(friend.playing)
  const mine =
    games.find((g) => g.coverFile && friend.playingSteamAppId && g.steamAppId === friend.playingSteamAppId) ??
    games.find((g) => g.coverFile && gameKey(g.name) === key)
  if (mine?.coverFile) return `cover://img/${encodeURIComponent(mine.coverFile)}`
  if (friend.playingSteamAppId) {
    return `https://cdn.cloudflare.steamstatic.com/steam/apps/${friend.playingSteamAppId}/library_600x900.jpg`
  }
  return null
}

/** Petite jaquette à gauche d'un ami qui joue (pictogramme si l'image manque ou ne charge pas). */
function FriendCover({ url }: { url: string | null }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [url])
  if (!url || broken) {
    return (
      <span className="friend-cover friend-cover-empty" aria-hidden="true">
        🎮
      </span>
    )
  }
  return <img className="friend-cover" src={url} alt="" onError={() => setBroken(true)} />
}

function friendText(friend: Friend): string {
  if (friend.status === 'pending') return 'En attente : il doit accepter ta demande'
  if (!friend.online) return 'Hors ligne'
  return friend.playing ? `Joue à ${friend.playing}` : 'En ligne'
}

const FriendsPanel = forwardRef<HTMLDivElement, Props>(function FriendsPanel({ games, onClose, onMessage }, ref) {
  const state = useSocialState()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState<string | null>(null)
  /** Ami dont on a cliqué « Retirer » une fois (il faut confirmer). */
  const [removing, setRemoving] = useState<string | null>(null)

  const addFriend = async (): Promise<void> => {
    if (!code.trim()) return
    const result = await window.api.addFriend(code)
    setError(result)
    if (!result) {
      setCode('')
      onMessage("Demande envoyée ! Ton ami la verra dans sa fenêtre « Amis et vocal ».")
    }
  }

  const copyCode = (): void => {
    if (!state) return
    void navigator.clipboard
      .writeText(state.myCode)
      .then(() => onMessage('Code ami copié : colle-le à ton ami (Discord, SMS…).'))
      .catch(() => onMessage('Impossible de copier le code.'))
  }

  const saveName = (): void => {
    if (name !== null && name.trim() && name.trim() !== state?.myName) void window.api.setMyName(name)
    setName(null)
  }

  if (!state) {
    return (
      <Modal ref={ref} title="Amis et vocal" onClose={onClose} className="friends-modal">
        <p className="hint">Chargement…</p>
      </Modal>
    )
  }

  const call = state.call
  const renderFriend = (friend: Friend): ReactElement => {
    const canInvite = friend.status === 'ok' && friend.online && !call
    return (
      <div key={friend.id} className={`friend-row${friend.online ? ' friend-online' : ''}`}>
        <span className="friend-dot" aria-hidden="true" />
        {friend.playing && <FriendCover url={coverOf(friend, games)} />}
        <div className="friend-text">
          <span className="friend-name">{friend.name}</span>
          <span className="friend-state">{friendText(friend)}</span>
        </div>
        {friend.status === 'ok' && (
          <button
            className="btn btn-primary"
            disabled={!canInvite}
            onClick={() => void window.api.inviteToVoice(friend.id)}
            title={friend.online ? 'Inviter en partie vocale' : 'Il doit avoir Gamer Room ouverte'}
          >
            🎧 Inviter
          </button>
        )}
        <button
          className={`btn ${removing === friend.id ? 'btn-danger' : 'btn-ghost'}`}
          onClick={() => {
            if (removing === friend.id) {
              void window.api.removeFriend(friend.id)
              setRemoving(null)
            } else {
              setRemoving(friend.id)
            }
          }}
          onBlur={() => setRemoving((current) => (current === friend.id ? null : current))}
          title="Retirer de la liste d'amis"
        >
          {removing === friend.id ? 'Retirer ?' : '✕'}
        </button>
      </div>
    )
  }

  return (
    <Modal ref={ref} title="Amis et vocal" onClose={onClose} className="friends-modal">
      {!state.connected && (
        <p className="hint friends-offline">
          Pas encore connecté au réseau des amis. Vérifie qu'Internet marche (ça peut prendre quelques secondes au
          démarrage).
        </p>
      )}

      {call && (
        <div className={`voice-call voice-call-${call.phase}`}>
          <div className="voice-call-people">
            <span className={`voice-person${call.meSpeaking ? ' voice-speaking' : ''}`}>
              {call.muted ? '🔇' : '🎙'} {state.myName}
            </span>
            <span className={`voice-person${call.friendSpeaking ? ' voice-speaking' : ''}`}>🎧 {call.friendName}</span>
          </div>
          <p className="voice-call-text">{callText(call)}</p>
          <div className="voice-call-buttons">
            {call.phase === 'ringing' ? (
              <>
                <button className="btn btn-primary" onClick={() => void window.api.answerVoiceInvite(true)}>
                  Accepter
                </button>
                <button className="btn btn-ghost" onClick={() => void window.api.answerVoiceInvite(false)}>
                  Refuser
                </button>
              </>
            ) : (
              <>
                {call.phase !== 'calling' && (
                  <button className="btn" onClick={() => void window.api.setVoiceMuted(!call.muted)}>
                    {call.muted ? '🎙 Réactiver mon micro' : '🔇 Couper mon micro'}
                  </button>
                )}
                <button className="btn btn-danger" onClick={() => void window.api.hangUpVoice()}>
                  {call.phase === 'calling' ? 'Annuler' : 'Raccrocher'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {state.requests.length > 0 && (
        <>
          <p className="form-section">Demandes d'ami</p>
          {state.requests.map((request) => (
            <div key={request.id} className="friend-row friend-request">
              <span className="friend-dot" aria-hidden="true" />
              <div className="friend-text">
                <span className="friend-name">{request.name}</span>
                <span className="friend-state">veut devenir ton ami</span>
              </div>
              <button className="btn btn-primary" onClick={() => void window.api.answerFriendRequest(request.id, true)}>
                Accepter
              </button>
              <button className="btn btn-ghost" onClick={() => void window.api.answerFriendRequest(request.id, false)}>
                Refuser
              </button>
            </div>
          ))}
        </>
      )}

      <p className="form-section">Mes amis</p>
      {state.friends.length === 0 ? (
        <p className="hint">
          Pas encore d'amis. Envoie ton code ami (en bas) à un ami qui a Gamer Room, ou colle le sien ci-dessous.
        </p>
      ) : (
        <div className="friend-list">{state.friends.map(renderFriend)}</div>
      )}

      <p className="form-section">Ajouter un ami</p>
      <form
        className="friend-add"
        onSubmit={(e) => {
          e.preventDefault()
          void addFriend()
        }}
      >
        <input
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            setError(null)
          }}
          placeholder="Colle ici le code ami de ton ami (npub1…)"
          spellCheck={false}
          autoComplete="off"
        />
        <button className="btn btn-primary" type="submit" disabled={!code.trim()}>
          Ajouter
        </button>
      </form>
      {error && <p className="hint friend-error">{error}</p>}

      <p className="form-section">Moi</p>
      <div className="friend-me">
        <label className="friend-me-name">
          <span className="hint">Mon pseudo (vu par mes amis)</span>
          <input
            type="text"
            value={name ?? state.myName}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && saveName()}
          />
        </label>
        <div className="friend-me-code">
          <span className="hint">Mon code ami (à envoyer à mes amis)</span>
          <code className="friend-code">{state.myCode}</code>
          <button className="btn" onClick={copyCode}>
            Copier mon code
          </button>
        </div>
      </div>
    </Modal>
  )
})

export default FriendsPanel
