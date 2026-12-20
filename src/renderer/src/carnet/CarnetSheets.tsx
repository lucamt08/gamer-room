// Le CONTENU du carnet, commun à la page en plein écran (pages/CarnetPage.tsx) et à la fenêtre (CarnetPanel.tsx) :
// l'onglet affiché (Mon profil, Journal, Amis, À jouer), et l'écran posé par-dessus s'il y en a un (la fiche d'un
// jeu, le carnet d'un ami, « Noter un jeu »). L'onglet reste là, caché, sous un écran : en revenant, on retrouve
// l'élément d'où l'on était parti. Qui est affiché : useCarnetBook.ts.
import type { Game } from '@shared/types'
import type { CarnetBook } from './useCarnetBook'
import ProfileTab from './ProfileTab'
import DiaryTab from './DiaryTab'
import FriendsTab from './FriendsTab'
import PileTab from './PileTab'
import EntryEditor from './EntryEditor'
import FriendProfile from './FriendProfile'
import GamePicker from './GamePicker'
import ClipScreen from './ClipScreen'

interface Props {
  book: CarnetBook
  games: Game[]
  /** « Aller au jeu » : le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
  /**
   * `page` : en plein écran, notre carte (pseudo, chiffres, notes) est déjà sur le côté : l'onglet Mon profil ne la
   * répète pas, et montre nos derniers jeux notés à la place.
   */
  layout?: 'window' | 'page'
}

export default function CarnetSheets({ book, games, onGoToGame, layout = 'window' }: Props) {
  const { state, tab, screen, screens, friend } = book
  if (!state) return null
  return (
    <>
      <div className="cn-page" hidden={!!screen} key={tab}>
        {tab === 'profile' && <ProfileTab state={state} myName={book.myName} onOpen={book.openCard} layout={layout} />}
        {tab === 'diary' && <DiaryTab state={state} onOpen={book.openKey} />}
        {tab === 'friends' && (
          <FriendsTab
            state={state}
            onOpenFriend={(id) => book.push({ kind: 'friend', id })}
            onCheer={book.cheer}
            onAddToPile={book.addToPile}
            onOpenMine={book.openCard}
            book={book}
          />
        )}
        {tab === 'pile' && (
          <PileTab
            state={state}
            games={games}
            onOpen={book.openGame}
            onOpenCard={book.openCard}
            onPickGame={() => book.push({ kind: 'picker' })}
            onGoToGame={onGoToGame}
            onStart={book.startGame}
          />
        )}
      </div>

      {screen && (
        <div className={`cn-page cn-screen${screen.kind === 'clip' ? ' cn-screen-clip' : ''}`} ref={book.screenRef} key={`${screens.length}-${screen.kind}`}>
          {screen.kind === 'clip' &&
            (book.clip ? <ClipScreen key={`${screen.owner}-${screen.id}`} book={book} clip={book.clip} state={state} /> : <p className="cn-hint">Ce clip n'existe plus.</p>)}
          {screen.kind === 'entry' && <EntryEditor game={screen.game} state={state} onBack={() => void book.back()} onSaved={book.say} />}
          {screen.kind === 'friend' &&
            (friend ? (
              <FriendProfile
                friend={friend}
                state={state}
                onCheer={(card) => book.cheer(friend, card)}
                onAddToPile={book.addToPile}
                onOpenMine={book.openCard}
              />
            ) : (
              <p className="cn-hint">Ce carnet n'est plus disponible.</p>
            ))}
          {screen.kind === 'picker' && <GamePicker games={games} state={state} onChoose={book.openGame} />}
        </div>
      )}
    </>
  )
}
