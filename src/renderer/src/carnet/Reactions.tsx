// Les GESTES sous une publication du carnet, en icônes (le mot apparaît quand on s'arrête dessus) :
//  - <LikeButton> : J'aime, avec le nombre de « J'aime » ; le cœur éclate quand on aime (fx.ts) ;
//  - <ActionRow> : la rangée des gestes, terminée par « Réagir ». Choisir « Réagir » remplace la rangée par les
//    réactions rapides (« GG », « Pareil ! »…) ; en choisir une la pose (la même encore : retirée), B referme ;
//  - <ReactSummary> : les réactions déjà posées, en bulles, avec les visages de ceux qui les ont dites.
import type { CSSProperties, ReactNode } from 'react'
import { REACTIONS, reactionLabel, type ReactionId, type ReactionView } from '@shared/carnet'
import { t, tn } from '@shared/i18n'
import type { CarnetBook } from './useCarnetBook'
import { Icon, type IconName } from './carnetIcons'
import { Burst } from './Stars'
import Face from './Face'

interface LikeProps {
  book: CarnetBook
  /** L'ami à qui est l'avis (ou le clip), et sa clé (celle du jeu, ou postCheerKey). */
  owner: string
  keyId: string
  cheers: { count: number; mine: boolean }
}

export function LikeButton({ book, owner, keyId, cheers }: LikeProps) {
  return (
    <button
      type="button"
      className={`ck-act ck-act-like${cheers.mine ? ' is-liked' : ''}`}
      aria-pressed={cheers.mine}
      onClick={(event) => book.like(owner, keyId, cheers.mine, event.currentTarget)}
    >
      <span className="ck-ico">
        <Icon name={cheers.mine ? 'heartOn' : 'heart'} />
        <Burst />
      </span>
      {cheers.count > 0 && <span className="ck-n">{cheers.count}</span>}
      <span className="ck-say">{t("J'aime")}</span>
    </button>
  )
}

/** Combien d'amis aiment un de NOS avis ou clips (on ne s'aime pas soi-même : un simple chiffre). */
export function LikeCount({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ck-act is-static" title={tn(count, 'Aimé par {n} ami', 'Aimé par {n} amis')}>
      <span className="ck-ico">
        <Icon name="heartOn" />
      </span>
      <span className="ck-n">{count}</span>
    </span>
  )
}

interface ActProps {
  icon: IconName
  label: string
  on?: boolean
  /** Le mot reste affiché (pas seulement quand on s'arrête dessus). */
  labelled?: boolean
  onClick: (button: HTMLButtonElement) => void
  children?: ReactNode
  first?: boolean
}

/** Un geste en icône (le mot apparaît quand on s'arrête dessus, ou tout le temps avec `labelled`). */
export function ActButton({ icon, label, on = false, labelled = false, onClick, children, first }: ActProps) {
  return (
    <button
      type="button"
      className={`ck-act${on ? ' is-on' : ''}${labelled ? ' is-labelled' : ''}`}
      onClick={(event) => onClick(event.currentTarget)}
      data-first={first || undefined}
    >
      {children ?? <Icon name={icon} />}
      <span className="ck-say">{label}</span>
    </button>
  )
}

interface RowProps {
  book: CarnetBook
  owner: string
  keyId: string
  /** Notre réaction sur cette publication (null : aucune). */
  mine: ReactionId | null
  /** Les autres gestes (J'aime, À jouer…), avant « Réagir ». */
  children?: ReactNode
}

export function ActionRow({ book, owner, keyId, mine, children }: RowProps) {
  const id = book.reactId(owner, keyId)
  if (book.reacting === id) {
    return (
      <div className="ck-actions is-reacting" data-react-row={id}>
        {REACTIONS.map((reaction, index) => (
          <button
            key={reaction.id}
            type="button"
            className={`ck-react-pick${mine === reaction.id ? ' is-on' : ''}`}
            style={{ ['--i' as string]: index } as CSSProperties}
            onClick={() => book.pickReaction(owner, keyId, reaction.id, mine)}
          >
            {reaction.label}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="ck-actions">
      {children}
      <button type="button" className={`ck-act${mine ? ' is-on' : ''}`} data-react={id} onClick={() => book.openReact(owner, keyId)}>
        <Icon name="react" />
        <span className="ck-say">{mine ? reactionLabel(mine) : t('Réagir')}</span>
      </button>
    </div>
  )
}

interface SummaryProps {
  book: CarnetBook
  owner: string
  keyId: string
  list: ReactionView[] | undefined
}

export function ReactSummary({ book, owner, keyId, list }: SummaryProps) {
  if (!list?.length) return null
  const groups = REACTIONS.map((reaction) => ({ reaction, who: list.filter((x) => x.r === reaction.id).map((x) => x.who) })).filter(
    (group) => group.who.length > 0
  )
  const id = book.reactId(owner, keyId)
  return (
    <div className="ck-reacts">
      {groups.map(({ reaction, who }) => (
        <span
          key={reaction.id}
          className={`ck-react-chip${who.includes('me') ? ' is-mine' : ''}`}
          data-rx={`${id} ${reaction.id}`}
          title={who.map((w) => book.personOf(w).name).join(', ')}
        >
          <span className="ck-faces">
            {who.map((w) => (
              <Face key={w} person={book.personOf(w)} />
            ))}
          </span>
          {reaction.label}
        </span>
      ))}
    </div>
  )
}

/** Notre réaction dans une liste (celle dont `who` vaut 'me'). */
export function myReaction(list: ReactionView[] | undefined): ReactionId | null {
  return list?.find((x) => x.who === 'me')?.r ?? null
}
