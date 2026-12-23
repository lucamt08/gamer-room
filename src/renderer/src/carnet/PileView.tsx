// « À JOUER », écran du rail : les jeux en cours, et notre pile (ce qu'on veut faire), avec « Pioche au hasard » quand
// on n'arrive pas à choisir. Sous chaque jeu de la pile : l'ami qui nous l'a conseillé (« Conseillé par Luca »), ou à
// défaut ceux de nos amis qui l'ont adoré.
import type { CarnetBook } from './useCarnetBook'
import { Icon } from './carnetIcons'
import Cover from './Cover'
import Face from './Face'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { t } from '@shared/i18n'
import type { CarnetCard } from '@shared/carnet'
import { hoursText } from './carnetView'

export default function PileView({ book }: { book: CarnetBook }) {
  const state = book.state!
  const pile = state.mine.filter((e) => e.status === 'wishlist').sort((a, b) => b.updatedAt - a.updatedAt)
  const playing = state.mine.filter((e) => e.status === 'playing').sort((a, b) => b.updatedAt - a.updatedAt)
  /** Notre temps de jeu (celui de la bibliothèque, sinon celui noté dans la fiche). */
  const hoursOf = (card: CarnetCard): string => {
    const game = card.gameId ? book.games.find((g) => g.id === card.gameId) : undefined
    return hoursText(game ? Math.round(totalPlaytimeSeconds(game) / 60) : card.playtimeMinutes)
  }
  /** Les amis qui ont adoré ce jeu (4 étoiles ou plus). */
  const fansOf = (key: string): string[] => state.friends.filter((f) => f.entries.some((e) => e.key === key && (e.rating ?? 0) >= 8)).map((f) => f.id)

  return (
    <div className="ck-scroll">
      <div className="ck-page">
        <h2 className="ck-page-title">{t('À jouer')}</h2>

        {playing.length > 0 && (
          <>
            <h4 className="ck-section-title">{t('En cours')}</h4>
            <div className="ck-row">
              {playing.map((card, index) => (
                <div className="ck-tile" key={card.key}>
                  <Cover cover={card.cover} name={card.name} onClick={() => book.openCard(card)} first={index === 0} />
                  <div className="ck-under ck-muted">{hoursOf(card)}</div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="ck-section-row">
          <h4 className="ck-section-title">
            {t('Ta pile')} <span className="ck-n">{pile.length}</span>
          </h4>
          {pile.length > 0 && (
            <button type="button" className="ck-btn-soft" onClick={() => book.pioche()} data-first={playing.length === 0 || undefined}>
              <Icon name="dice" />
              {t('Pioche au hasard')}
            </button>
          )}
        </div>
        {pile.length === 0 ? (
          <p className="ck-hint">{t("Ta pile est vide : mets « À jouer » sur les jeux qui te tentent, depuis le fil de tes amis ou la fiche d'un jeu.")}</p>
        ) : (
          <div className="ck-row is-wrap">
            {pile.map((card) => {
              const reco = (state.recosIn ?? []).find((r) => r.key === card.key)
              const fans = reco ? [reco.from] : fansOf(card.key)
              const text = reco
                ? t('Conseillé par {fromName}', { fromName: reco.fromName })
                : fans.length === 1
                  ? t('{name} a adoré', { name: book.personOf(fans[0]).name })
                  : fans.length > 1
                    ? t('Tes amis ont adoré')
                    : ''
              return (
                <div className="ck-tile" key={card.key}>
                  <Cover cover={card.cover} name={card.name} onClick={() => book.openCard(card)} />
                  <div className="ck-under ck-fans">
                    {fans.slice(0, 3).map((id) => (
                      <Face key={id} person={book.personOf(id)} />
                    ))}
                    {text && <span className={reco ? 'ck-by' : 'ck-muted'}>{text}</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
