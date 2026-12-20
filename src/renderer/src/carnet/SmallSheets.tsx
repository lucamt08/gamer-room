// Les petits calques du carnet :
//  - <PiocheSheet> : un jeu pioché au hasard dans notre pile « À jouer » (Aller au jeu, Voir la fiche, Un autre) ;
//  - <StatusMenu>  : « Où tu en es » (À jouer, En cours, Terminé…) ;
//  - <MoreMenu>    : les réglages du carnet (mes amis voient-ils mon carnet ? tout le monde ? les personnes masquées).
import { STATUSES, type CarnetStatus } from '@shared/carnet'
import type { CarnetBook } from './useCarnetBook'
import type { CarnetGameRef } from './carnetView'
import { Icon } from './carnetIcons'
import Cover from './Cover'

export function PiocheSheet({ book, gameKey, onGoToGame }: { book: CarnetBook; gameKey: string; onGoToGame: (gameId: string) => void }) {
  const state = book.state!
  const card = state.mine.find((e) => e.key === gameKey)
  if (!card) return null
  const pileSize = state.mine.filter((e) => e.status === 'wishlist').length
  return (
    <div className="ck-sheet ck-pioche" role="dialog" aria-label="Pioché dans ta pile">
      {/* (une clé par jeu : la jaquette arrive à chaque nouveau tirage) */}
      <div className="ck-pioche-cover" key={card.key}>
        <Cover cover={card.cover} name={card.name} />
      </div>
      <h2>{card.name}</h2>
      <div className="ck-sub">Pioché dans ta pile</div>
      <div className="ck-btns">
        {card.gameId ? (
          <button type="button" className="ck-btn-main" data-first onClick={() => book.closeModal(() => onGoToGame(card.gameId!), true)}>
            Aller au jeu
          </button>
        ) : null}
        <button type="button" className="ck-btn-soft" data-first={!card.gameId || undefined} onClick={() => book.openCard(card)}>
          Voir la fiche
        </button>
        {pileSize > 1 && (
          <button type="button" className="ck-btn-soft" onClick={() => book.pioche()}>
            <Icon name="dice" />
            Un autre
          </button>
        )}
      </div>
    </div>
  )
}

export function StatusMenu({ book, game }: { book: CarnetBook; game: CarnetGameRef }) {
  const current = book.draftFor(game).status
  const choices: { id: CarnetStatus | null; label: string }[] = [...STATUSES, { id: null, label: 'Rien de dit' }]
  return (
    <div className="ck-menu" role="menu" aria-label="Où tu en es">
      <div className="ck-menu-title">Où tu en es</div>
      {choices.map((choice) => (
        <button
          key={choice.id ?? 'none'}
          type="button"
          role="menuitemradio"
          aria-checked={current === choice.id}
          className="ck-menu-item"
          data-first={current === choice.id || undefined}
          onClick={() => {
            book.edit(game, { status: choice.id })
            book.closeModal(undefined, true)
          }}
        >
          {choice.label}
          {current === choice.id && <Icon name="check" />}
        </button>
      ))}
    </div>
  )
}

export function MoreMenu({ book }: { book: CarnetBook }) {
  const state = book.state!
  const share = state.share
  const muted = state.muted ?? []
  return (
    <div className="ck-menu" role="menu" aria-label="Ton carnet">
      <div className="ck-menu-title">Ton carnet</div>
      <button type="button" role="menuitemcheckbox" aria-checked={share} className="ck-menu-item" data-first onClick={() => book.setSharing(!share)}>
        Mes amis voient mon carnet
        {share && <Icon name="check" />}
      </button>
      {/* (public : on passe d'abord par « Rendre mon carnet public ? », qui dit ce que ça veut dire) */}
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={state.public}
        className="ck-menu-item"
        onClick={() => book.swapModal({ kind: 'public' })}
      >
        Tout le monde voit mon carnet
        {state.public && <Icon name="check" />}
      </button>
      <p className="ck-menu-note">
        {state.public
          ? `Tout le monde peut lire tes notes et tes avis, sous le pseudo « ${state.myName} ». Tes conseils et tes clips restent entre amis.`
          : share
            ? 'Tes notes, tes avis et tes clips publiés partent chez tes amis (seulement eux).'
            : 'Ton carnet reste sur ce PC : tes amis ne voient rien.'}
      </p>
      {muted.length > 0 && (
        <button
          type="button"
          className="ck-menu-item"
          onClick={() => {
            for (const id of muted) book.mute(id, false, true)
            book.say('Tu revois les avis de tout le monde')
          }}
        >
          Réafficher les personnes masquées ({muted.length})
        </button>
      )}
    </div>
  )
}
