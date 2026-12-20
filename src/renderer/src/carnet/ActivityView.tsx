// L'ACTIVITÉ, écran du rail : ce que nos amis ont fait de NOS avis, de nos clips et de nos conseils (« Luca aime ton
// avis sur Hades », « Léa a suivi ton conseil et a commencé Celeste »). Le chiffre à côté de « Activité » compte ce qui
// est arrivé depuis notre dernière visite ; il s'efface un instant après qu'on a ouvert l'écran.
// La plus belle récompense d'un conseil (un ami qui le suit) est mise en avant.
import { useEffect, useRef } from 'react'
import { reactionLabel, type ActivityItem } from '@shared/carnet'
import type { CarnetBook } from './useCarnetBook'
import Cover from './Cover'
import Face from './Face'
import { when } from './carnetView'

/** L'Activité est « vue » après ce temps passé dessus. */
const SEEN_AFTER_MS = 1200

function ActivityText({ item }: { item: ActivityItem }) {
  const game = <strong>{item.gameName}</strong>
  switch (item.kind) {
    case 'clip':
      return <>aime ton clip{item.caption ? <> « {item.caption} »</> : <> de {game}</>}</>
    case 'react':
      return (
        <>
          a réagi <span className="ck-said">« {reactionLabel(item.r ?? '')} »</span> à ton {item.caption !== undefined ? 'clip' : 'avis'} sur {game}
        </>
      )
    case 'followed':
      return <>a suivi ton conseil et a commencé {game}</>
    case 'pile':
      return <>a mis {game} dans sa pile, sur ton conseil</>
    case 'thanks':
      return <>te dit merci pour ton conseil : {game}</>
    default:
      return <>aime ton avis sur {game}</>
  }
}

export default function ActivityView({ book }: { book: CarnetBook }) {
  const state = book.state!
  const seenBefore = useRef(state.activitySeenAt)
  useEffect(() => {
    const timer = window.setTimeout(() => void window.api.markCarnetActivitySeen(), SEEN_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])

  const list = state.activity ?? []
  const seen = seenBefore.current
  const fresh = list.filter((item) => seen > 0 && item.at > seen)
  const older = list.filter((item) => !(seen > 0 && item.at > seen))
  const line = (item: ActivityItem, index: number) => {
    const mine = state.mine.find((e) => e.key === item.key)
    return (
      <button
        key={`${item.kind}-${item.friendId}-${item.key}-${item.at}`}
        type="button"
        className={`ck-notif${fresh.includes(item) ? ' is-new' : ''}${item.kind === 'followed' ? ' is-big' : ''}`}
        onClick={() => book.openCard(mine ?? { key: item.key, name: item.gameName, steamAppId: null, cover: item.cover, gameId: null })}
        data-first={index === 0 || undefined}
      >
        <Face person={book.personOf(item.friendId)} />
        <span className="ck-txt">
          <strong>{item.friendName}</strong> <ActivityText item={item} /> <span className="ck-t">· {when(item.at)}</span>
        </span>
        <Cover cover={item.cover} name={item.gameName} />
      </button>
    )
  }

  return (
    <div className="ck-scroll">
      <div className="ck-page ck-page-narrow">
        <h2 className="ck-page-title">Activité</h2>
        {list.length === 0 && (
          <p className="ck-hint">
            Rien pour l'instant. Quand un ami aimera ton avis, réagira à ton clip ou suivra un de tes conseils, ce sera écrit ici.
          </p>
        )}
        {fresh.length > 0 && (
          <>
            <h4 className="ck-group-title">Nouveau</h4>
            {fresh.map(line)}
          </>
        )}
        {older.length > 0 && (
          <>
            {fresh.length > 0 && <h4 className="ck-group-title">Plus tôt</h4>}
            {older.map((item, index) => line(item, fresh.length + index))}
          </>
        )}
      </div>
    </div>
  )
}
