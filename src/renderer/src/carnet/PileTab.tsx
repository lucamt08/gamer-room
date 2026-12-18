// Onglet « À jouer » du carnet : notre pile de jeux à faire (et « Pioche un jeu » quand on n'arrive pas à choisir),
// les jeux en cours, et « À noter » : les jeux joués ces derniers temps qu'on n'a pas encore notés.
import { useEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { carnetKey, type CarnetCard, type CarnetState } from '@shared/carnet'
import { GameCover, Stars } from './Stars'
import { refFromGame, relativeDay, type CarnetGameRef } from './carnetView'

interface Props {
  state: CarnetState
  games: Game[]
  onOpen: (game: CarnetGameRef) => void
  onOpenCard: (card: CarnetCard) => void
  onPickGame: () => void
  onGoToGame: (gameId: string) => void
  onStart: (card: CarnetCard) => void
}

/** « À noter » : joués depuis moins de tant de jours. */
const RECENT_DAYS = 45
const TO_RATE_MAX = 6
/** Durée du tirage au sort (les jaquettes défilent), et vitesse du défilement (ms). */
const DRAW_MS = 1300
const DRAW_STEP_MS = 85

export default function PileTab({ state, games, onOpen, onOpenCard, onPickGame, onGoToGame, onStart }: Props) {
  const pile = state.mine.filter((e) => e.status === 'wishlist').sort((a, b) => b.updatedAt - a.updatedAt)
  const playing = state.mine.filter((e) => e.status === 'playing').sort((a, b) => b.updatedAt - a.updatedAt)

  // Les jeux joués récemment et pas encore notés (depuis leur dernière partie)
  const byKey = new Map(state.mine.map((e) => [e.key, e]))
  const seen = new Set<string>()
  const toRate = games
    .filter((game) => game.lastPlayedAt && Date.now() - Date.parse(game.lastPlayedAt) < RECENT_DAYS * 86_400_000)
    .sort((a, b) => Date.parse(b.lastPlayedAt!) - Date.parse(a.lastPlayedAt!))
    .filter((game) => {
      const key = carnetKey(game.name)
      if (seen.has(key)) return false
      seen.add(key)
      const entry = byKey.get(key)
      return !entry?.rating
    })
    .slice(0, TO_RATE_MAX)

  // Tirage au sort dans la pile
  const [draw, setDraw] = useState<{ shown: CarnetCard; done: boolean } | null>(null)
  const timer = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current)
  }, [])
  const startDraw = (): void => {
    if (pile.length === 0) return
    if (timer.current) window.clearInterval(timer.current)
    const final = pile[Math.floor(Math.random() * pile.length)]
    const started = performance.now()
    let index = 0
    setDraw({ shown: pile[0], done: pile.length === 1 })
    if (pile.length === 1) return
    timer.current = window.setInterval(() => {
      index = (index + 1) % pile.length
      if (performance.now() - started >= DRAW_MS) {
        window.clearInterval(timer.current!)
        timer.current = null
        setDraw({ shown: final, done: true })
      } else {
        setDraw({ shown: pile[index], done: false })
      }
    }, DRAW_STEP_MS)
  }

  return (
    <div className="cn-page-inner">
      <section className="cn-draw">
        <div className={`cn-draw-stage${draw && !draw.done ? ' is-rolling' : ''}${draw?.done ? ' is-done' : ''}`}>
          {draw ? (
            <GameCover key={draw.done ? 'final' : 'rolling'} cover={draw.shown.cover} name={draw.shown.name} className="cn-draw-cover" />
          ) : (
            <span className="cn-draw-cover is-placeholder" aria-hidden="true">
              ?
            </span>
          )}
        </div>
        <div className="cn-draw-text">
          <h3>{draw?.done ? draw.shown.name : 'Pioche un jeu'}</h3>
          <p>
            {draw?.done
              ? 'Le sort a parlé. On y va ?'
              : pile.length > 0
                ? `Tu n'arrives pas à choisir parmi les ${pile.length} jeux de ta pile ? Laisse le hasard décider.`
                : 'Ta pile est vide : mets « À jouer » sur les jeux qui te tentent (dans leur fiche, ou depuis le fil de tes amis).'}
          </p>
          <div className="cn-draw-actions">
            <button className="btn btn-primary" disabled={pile.length === 0 || (!!draw && !draw.done)} onClick={startDraw}>
              {draw?.done ? 'Repiocher' : 'Piocher'}
            </button>
            {draw?.done && draw.shown.gameId && (
              <button className="btn" onClick={() => onGoToGame(draw.shown.gameId!)}>
                Aller au jeu
              </button>
            )}
            {draw?.done && (
              <button className="btn" onClick={() => onStart(draw.shown)}>
                Je commence !
              </button>
            )}
          </div>
        </div>
      </section>

      {toRate.length > 0 && (
        <section>
          <p className="cn-label">À noter <span className="cn-label-hint">joués ces derniers temps</span></p>
          <div className="cn-shelf">
            {toRate.map((game) => (
              <button key={game.id} className="cn-shelf-item" onClick={() => onOpen(refFromGame(game))}>
                <GameCover cover={refFromGame(game).cover} name={game.name} />
                <span className="cn-shelf-name">{game.name}</span>
                <span className="cn-shelf-sub">Joué {relativeDay(Date.parse(game.lastPlayedAt!))}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {playing.length > 0 && (
        <section>
          <p className="cn-label">En cours</p>
          <div className="cn-shelf">
            {playing.map((card) => (
              <button key={card.key} className="cn-shelf-item" onClick={() => onOpenCard(card)}>
                <GameCover cover={card.cover} name={card.name} />
                <span className="cn-shelf-name">{card.name}</span>
                <Stars rating={card.rating} size={12} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <p className="cn-label">
          Ma pile <span className="cn-label-hint">{pile.length > 0 ? `${pile.length} jeu${pile.length > 1 ? 'x' : ''}` : 'vide'}</span>
        </p>
        <div className="cn-shelf">
          {pile.map((card) => (
            <button key={card.key} className="cn-shelf-item" onClick={() => onOpenCard(card)}>
              <GameCover cover={card.cover} name={card.name} />
              <span className="cn-shelf-name">{card.name}</span>
              <span className="cn-shelf-sub">{card.gameId ? 'Dans ta bibliothèque' : 'Pas encore à toi'}</span>
            </button>
          ))}
          <button className="cn-shelf-item is-add" onClick={onPickGame}>
            <span className="cn-cover is-blank cn-add-cover" aria-hidden="true">
              +
            </span>
            <span className="cn-shelf-name">Noter un jeu</span>
            <span className="cn-shelf-sub">de ta bibliothèque</span>
          </button>
        </div>
      </section>
    </div>
  )
}
