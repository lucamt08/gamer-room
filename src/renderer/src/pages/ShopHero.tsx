// La grande image du jeu choisi, en haut à droite de la page Magasin (ShopPage.tsx). Elle s'efface vers la gauche et
// vers le bas, dans le fond des pages (sombre et uni, pages.css).
//
// Elle ne change JAMAIS d'un coup : la nouvelle image est d'abord chargée (cachée), puis posée par-dessus l'ancienne
// en fondu ; l'ancienne n'est retirée qu'ensuite. Pas d'écran vide entre deux jeux, pas d'image qui se remplit sous
// nos yeux. Pendant qu'on fait défiler les cartes, on attend d'être arrêté (`SETTLE_MS`) : sinon tout clignote.
//
// Quelle image : la très grande image du jeu (Steam « library_hero », sans titre dessus) quand on la connaît ;
// sinon sa bannière du magasin, FLOUTÉE (elle est petite : agrandie telle quelle, elle serait toute pixellisée ;
// floue, elle donne juste ses couleurs).
import { useEffect, useRef, useState } from 'react'
import type { ShopGame } from '@shared/types'

/** Temps sans changer de jeu avant de charger son image (ms) */
const SETTLE_MS = 240
/** Durée du fondu (ms) : l'ancienne image est retirée après (voir shopPage.css, shp-hero-in) */
const FADE_MS = 700
/** Adresse des images du magasin Steam, pour un jeu dont on n'a que le numéro */
const STEAM_ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/'

interface Layer {
  id: number
  url: string
  /** Petite image agrandie : floutée. */
  soft: boolean
}

/** Charge une image ; répond true si elle est prête à s'afficher. */
function preload(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = url
  })
}

/** Les images à essayer pour ce jeu, la meilleure d'abord. */
function candidates(game: ShopGame): { url: string; soft: boolean }[] {
  const list: { url: string; soft: boolean }[] = []
  if (game.hero) list.push({ url: game.hero, soft: false })
  else if (game.steamAppId) list.push({ url: `${STEAM_ASSETS}${game.steamAppId}/library_hero.jpg`, soft: false })
  if (game.image) list.push({ url: game.image, soft: true })
  return list
}

export default function ShopHero({ game }: { game: ShopGame | null }) {
  const [layers, setLayers] = useState<Layer[]>([])
  const nextId = useRef(0)
  /** L'image affichée (ou en train d'arriver) */
  const shownUrl = useRef<string | null>(null)
  const gameId = game?.id

  useEffect(() => {
    if (!game) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      for (const candidate of candidates(game)) {
        if (!(await preload(candidate.url))) continue
        if (cancelled) return
        // (la même image que celle affichée : rien à faire)
        if (shownUrl.current === candidate.url) return
        shownUrl.current = candidate.url
        const id = ++nextId.current
        setLayers((list) => [...list.slice(-1), { id, ...candidate }])
        // Le fondu fini, l'ancienne image (dessous) est retirée. (Ce ménage n'est jamais annulé : un fondu déjà
        // parti doit se finir, même si on a changé de jeu entre-temps.)
        window.setTimeout(() => setLayers((list) => list.filter((layer) => layer.id >= id)), FADE_MS + 60)
        return
      }
    }, SETTLE_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId])

  return (
    <div className="shp-hero" aria-hidden="true">
      {layers.map((layer) => (
        <div
          key={layer.id}
          className={`shp-hero-layer${layer.soft ? ' is-soft' : ''}`}
          style={{ backgroundImage: `url("${layer.url}")` }}
        />
      ))}
    </div>
  )
}
