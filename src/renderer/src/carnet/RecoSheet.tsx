// « CONSEILLER UN JEU » à un ou plusieurs amis : on choisit à qui (leurs visages ; sous chacun, s'il a déjà joué au
// jeu), un petit mot si on veut (« Tu vas adorer », « Joue-le avec moi »…), puis « Envoyer ». Le calque s'envole
// alors vers le haut, avec un petit son (la « récompense » d'avoir partagé).
// Le conseil ne voyage que vers l'ami choisi (main/carnet/friendCarnets.ts) ; on saura s'il l'a suivi (Activité).
import { useRef, useState } from 'react'
import { RECO_WORDS } from '@shared/carnet'
import { t } from '@shared/i18n'
import type { CarnetBook } from './useCarnetBook'
import type { CarnetGameRef } from './carnetView'
import { Icon } from './carnetIcons'
import { Stars } from './Stars'
import Cover from './Cover'
import Face from './Face'
import { carnetSounds } from './carnetSounds'

/** Le temps que le calque s'envole, après « Envoyer ». */
const FLY_MS = 420

export default function RecoSheet({ book, game }: { book: CarnetBook; game: CarnetGameRef }) {
  const state = book.state!
  const [to, setTo] = useState<string[]>([])
  const [word, setWord] = useState('')
  const sheet = useRef<HTMLDivElement>(null)
  const sent = useRef(false)
  const already = new Set((state.recosOut ?? []).filter((r) => r.key === game.key).map((r) => r.to))

  const send = (): void => {
    if (to.length === 0 || sent.current) return
    sent.current = true
    carnetSounds.send()
    sheet.current?.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(-46px) scale(0.96)', opacity: 0 }
      ],
      { duration: FLY_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' }
    )
    window.setTimeout(() => book.closeModal(() => book.sendReco(game, to, word), true), FLY_MS - 200)
  }

  return (
    <div className="ck-sheet ck-reco-sheet" role="dialog" aria-label={t('Conseiller {name}', { name: game.name })} ref={sheet}>
      <div className="ck-sheet-head">
        <Cover cover={game.cover} name={game.name} />
        <div>
          <h2>{t('Conseiller {name}', { name: game.name })}</h2>
          <div className="ck-sub">{t('À qui ?')}</div>
        </div>
        <button type="button" className="ck-icon-btn ck-close" aria-label={t('Fermer')} onClick={() => book.closeModal()}>
          <Icon name="close" />
        </button>
      </div>

      <div className="ck-reco-friends">
        {book.okFriends.map((friend, index) => {
          const theirs = state.friends.find((f) => f.id === friend.id)?.entries.find((e) => e.key === game.key && e.status !== 'wishlist')
          const on = to.includes(friend.id)
          const done = already.has(friend.id)
          return (
            <button
              key={friend.id}
              type="button"
              className={`ck-reco-friend${on ? ' is-on' : ''}`}
              aria-pressed={on}
              disabled={done}
              data-first={index === 0 || undefined}
              onClick={() => setTo(on ? to.filter((id) => id !== friend.id) : [...to, friend.id])}
            >
              <span className="ck-reco-face">
                <Face person={book.personOf(friend.id)} />
                <span className="ck-tick">
                  <Icon name="check" />
                </span>
              </span>
              <span className="ck-name">{friend.name}</span>
              <span className="ck-sub">
                {done ? t('Déjà conseillé') : theirs ? theirs.rating ? <>{t("L'a déjà")} <Stars rating={theirs.rating} size={13} /></> : t("L'a déjà commencé") : t('Ne l’a pas encore')}
              </span>
            </button>
          )
        })}
      </div>

      <div className="ck-reco-words">
        {RECO_WORDS.map((w) => (
          <button key={w} type="button" className={`ck-chip${word === w ? ' is-on' : ''}`} aria-pressed={word === w} onClick={() => setWord(word === w ? '' : w)}>
            {t(w)}
          </button>
        ))}
      </div>

      <div className="ck-compose-options">
        <button type="button" className={`ck-btn-main${to.length ? '' : ' is-off'}`} aria-disabled={to.length === 0} onClick={send}>
          <Icon name="send" />
          {t('Envoyer')}
        </button>
      </div>
    </div>
  )
}
