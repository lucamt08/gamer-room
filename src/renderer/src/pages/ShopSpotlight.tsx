// Le jeu regardé, en GRAND, en haut à gauche de la page Magasin (ShopPage.tsx) : son nom, son prix, et un seul mot à
// presser (« Voir les prix » : sa fiche). Sa grande image est derrière (ShopHero.tsx).
// Il suit la carte choisie : l'ancien texte s'efface, PUIS le nouveau arrive (jamais deux textes l'un sur l'autre).
// Quand on déploie une ligne, c'est shopStage.ts qui l'emmène vers le haut en l'effaçant.
import { forwardRef, useEffect, useRef, useState } from 'react'
import type { ShopGame } from '@shared/types'
import { t } from '@shared/i18n'
import { BigPrice, isUpcoming } from './ShopPrice'
import ShopVeil, { type Bar } from './ShopVeil'
import { NO_GAME } from './shopGhosts'

/** Le temps que l'ancien texte s'efface (ms ; shopPage.css, .shp-spot > *) */
const LEAVE_MS = 170
/** Tant que le Magasin s'ouvre : la place du nom, du prix, et du mot à presser */
const BARS: Bar[] = [
  ['56%', '3.8vh', '1.6vh'],
  ['32%', '2.4vh', '3.8vh'],
  ['17%', '1.7vh', '4.5vh']
]

interface Props {
  game: ShopGame | null
  /** Déjà dans la bibliothèque du joueur. */
  owned: (game: ShopGame) => boolean
  /** La page est effacée à ce moment-là : le texte change tout de suite. */
  atOnce: boolean
  onOpen: () => void
}

const ShopSpotlight = forwardRef<HTMLDivElement, Props>(function ShopSpotlight({ game, owned, atOnce, onOpen }, ref) {
  const [shown, setShown] = useState(game)
  const latest = useRef(game)
  latest.current = game
  // (une place vide ne s'efface pas : le texte la remplace)
  const empty = !shown || shown === NO_GAME
  const leaving = shown !== game
  useEffect(() => {
    if (!leaving) return
    // (le jeu peut encore changer pendant que l'ancien texte s'efface : c'est le dernier qui compte)
    const timer = setTimeout(() => setShown(latest.current), empty || atOnce ? 0 : LEAVE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, atOnce])

  return (
    <div className={`shp-spot${leaving && !empty ? ' is-leaving' : ''}`} ref={ref}>
      {shown && (
        <ShopVeil className="shp-spot-text" ready={!empty} bars={BARS}>
          <h2 className="shp-title">{shown.name}</h2>
          <BigPrice game={shown} owned={owned(shown)} />
          <button type="button" tabIndex={-1} className="shp-open" onClick={onOpen}>
            {isUpcoming(shown) ? t('Voir le jeu') : t('Voir les prix')}
          </button>
        </ShopVeil>
      )}
    </div>
  )
})

export default ShopSpotlight
