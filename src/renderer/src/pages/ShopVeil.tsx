// Ce qui arrive d'Internet dans la page Magasin, quand ce n'est pas une carte : le grand jeu du haut (ShopSpotlight.tsx),
// les prix et la description d'une fiche (ShopSheet.tsx). Tant que ça charge, sa place est dessinée (`bars` : des traits
// de la longueur des mots) et la lumière passe dessus ; puis elle dévoile le contenu (shopLight.ts, shopLoading.css).
//
// Arrivé tout de suite (la place n'a pas eu le temps de se voir) : il est là, sans cérémonie.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { PASS_MS, PERIOD_MS, lightLeaves } from './shopLight'
import { isCalm } from './shopMotion'

/** Une place dessinée moins longtemps que ça n'a pas été vue (ms) */
const SEEN_MS = 160

/** Un trait à la place d'un mot : sa longueur, sa hauteur, et l'espace au-dessus. */
export type Bar = [width: string, height: string, above?: string]

interface Props {
  className: string
  /** Le contenu est arrivé. */
  ready: boolean
  bars: Bar[]
  /** Dessous : la place de tant d’images (celles d’une fiche) */
  frames?: number
  /** Les places ne se voient pas avant ce temps (ms) : autre chose arrive d'abord. */
  from?: number
  /** Il se dévoile un peu après les autres (ms). */
  after?: number
  style?: CSSProperties
  children: ReactNode
}

export default function ShopVeil({ className, ready, bars, frames = 0, from = 0, after = 0, style, children }: Props) {
  const [phase, setPhase] = useState<'waiting' | 'unveiling' | 'there'>(ready ? 'there' : 'waiting')
  /** Il a été dévoilé par la lumière (sinon il a sa propre arrivée) */
  const [byLight, setByLight] = useState(false)
  /** Le temps que la lumière finisse de passer (ms) */
  const [hold, setHold] = useState(0)
  const [since] = useState(() => performance.now())
  // (la lumière est la même partout : elle passe ici en même temps que sur les cartes)
  const [lightAt] = useState(() => `${-Math.round(performance.now() % PERIOD_MS)}ms`)

  // (décidé pendant le dessin : le contenu est dans la page en même temps qu'il arrive, le choix peut s'y poser)
  if (ready && phase === 'waiting') {
    const seen = !isCalm() && performance.now() - since > from + SEEN_MS
    setByLight(seen)
    setHold(Math.round(lightLeaves(performance.now() % PERIOD_MS)) + after)
    setPhase(seen ? 'unveiling' : 'there')
  }
  useEffect(() => {
    if (phase !== 'unveiling') return
    const timer = setTimeout(() => setPhase('there'), PASS_MS + hold)
    return () => clearTimeout(timer)
  }, [phase, hold])

  return (
    <div
      className={`shp-veil ${className} is-${phase}${byLight ? ' is-by-light' : ''}`}
      style={{ ...style, '--shp-light-at': lightAt, '--shp-bars-from': `${from}ms`, '--shp-veil-after': `${hold}ms` } as CSSProperties}
    >
      {phase !== 'there' && (
        <div className="shp-bars" aria-hidden="true">
          {bars.map(([width, height, above], i) => (
            <i key={i} style={{ width, height, marginTop: above }} />
          ))}
          {frames > 0 && (
            <div className="shps-shots">
              {Array.from({ length: frames }, (_, i) => (
                <span key={i} className="shps-shot is-waiting" />
              ))}
            </div>
          )}
        </div>
      )}
      {phase !== 'waiting' && children}
    </div>
  )
}
