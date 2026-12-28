// La GRANDE IMAGE d'un jeu, dans la page Magasin : en haut des lignes, dans la grande case d'une ligne déployée
// (ShopRows.tsx) et dans la fiche (ShopSheet.tsx). Elle remplit l'élément qui la contient.
//
// Elle ne change JAMAIS d'un coup, et on ne voit JAMAIS deux images mêlées : la nouvelle est d'abord chargée (cachée),
// puis elle arrive par-dessus l'ancienne, qui n'est retirée qu'une fois couverte.
//
// Quelle image : la très grande image du jeu (Steam « library_hero », sans titre dessus) quand elle existe, cherchée par le
// nom du jeu si sa carte vient d'un autre magasin (shopPictures.ts) ; sinon la
// petite bannière du magasin. Agrandie sur tout le haut de l'écran, elle serait pixellisée : elle y est FLOUTÉE (elle ne
// donne que ses couleurs) ; dans un cadre net (--shp-net, shopStage.ts), le flou s'efface et on la voit telle quelle.
import { useEffect, useRef, useState } from 'react'
import type { ShopGame } from '@shared/types'
import { useSteamPicture } from './shopPictures'
import type { FeatureLook } from './shopStage'

/** Adresse des images du magasin Steam, pour un jeu dont on n'a que le numéro */
const STEAM_ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/'
/** Les images déjà arrivées (vrai) ou introuvables (faux) depuis l'ouverture de Gamer Room. */
const known = new Map<string, boolean>()

export interface HeroPicture {
  url: string
  /** Petite bannière : floutée tant qu'elle n'est pas dans un cadre net. */
  small: boolean
}
interface Layer extends HeroPicture {
  id: number
  gameId: string
  arrive: 'none' | 'quick' | 'calm' | 'late'
}

/** Charge une image ; répond true si elle est prête à s'afficher. */
function preload(url: string): Promise<boolean> {
  if (known.get(url) !== undefined) return Promise.resolve(known.get(url)!)
  return new Promise((resolve) => {
    const img = new Image()
    const done = (ok: boolean) => (): void => {
      known.set(url, ok)
      resolve(ok)
    }
    img.onload = done(true)
    img.onerror = done(false)
    img.src = url
  })
}

/** Les images à essayer pour ce jeu, la meilleure d'abord. */
function candidates(game: ShopGame, found: string | null): HeroPicture[] {
  const list: HeroPicture[] = []
  if (found) list.push({ url: found, small: false })
  else if (game.hero) list.push({ url: game.hero, small: false })
  else if (game.steamAppId) list.push({ url: `${STEAM_ASSETS}${game.steamAppId}/library_hero.jpg`, small: false })
  if (game.image) list.push({ url: game.image, small: true })
  return list
}

interface Props {
  game: ShopGame | null
  /** En fondu (`calm`) ; vite (`quick`) ou d'un coup (`cut`) : la bannière d'abord, si la grande image n'est pas prête. */
  look?: FeatureLook
  /** L'image à montrer dès l'ouverture (la fiche part de celle de la carte). */
  first?: HeroPicture | null
  /** L'image retourne dans sa carte : elle redevient celle de la carte, en chemin. */
  returning?: boolean
}

export default function ShopHero({ game, look = 'calm', first = null, returning = false }: Props) {
  const found = useSteamPicture(game)
  const nextId = useRef(1)
  const [layers, setLayers] = useState<Layer[]>(() => (first && game ? [{ ...first, id: 0, gameId: game.id, arrive: 'none' }] : []))
  /** Ce qui est montré (ou en train d'arriver) */
  const shown = useRef<Layer | null>(layers[0] ?? null)

  useEffect(() => {
    if (!game) return
    let stale = false
    const show = (picture: HeroPicture, arrive: Layer['arrive']): void => {
      if (shown.current?.url === picture.url && shown.current.gameId === game.id) return
      const layer = { ...picture, id: nextId.current++, gameId: game.id, arrive }
      shown.current = layer
      setLayers((list) => (arrive === 'none' ? [layer] : [...list.slice(-2), layer]))
    }
    if (returning) {
      if (first) show(first, 'late')
      return
    }
    const list = candidates(game, found)
    // On déploie sans attendre : la bannière (déjà dans la carte) prend la place tout de suite, la grande arrive dessus
    if (look !== 'calm' && shown.current?.gameId !== game.id && game.image && known.get(list[0].url) !== true) {
      show({ url: game.image, small: true }, look === 'cut' ? 'none' : 'quick')
    }
    void (async () => {
      for (const picture of list) {
        const ready = known.get(picture.url) === true
        if (!(await preload(picture.url))) continue
        if (stale) return
        return show(picture, look === 'cut' && (ready || !shown.current) ? 'none' : look === 'calm' ? 'calm' : 'quick')
      }
    })()
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id, game?.steamAppId, game?.hero, found, look, returning])

  return (
    <span className="shp-hero" aria-hidden="true">
      {layers.map((layer) => (
        <span
          key={layer.id}
          className={`shp-picture is-${layer.arrive}`}
          data-game={layer.gameId}
          data-url={layer.url}
          data-small={layer.small || undefined}
          // (elle a fini d'arriver : celles qu'elle couvre sont retirées)
          onAnimationEnd={() => setLayers((list) => list.filter((other) => other.id >= layer.id))}
        >
          <img src={layer.url} alt="" draggable={false} />
          {layer.small && <img className="shp-picture-blur" src={layer.url} alt="" draggable={false} />}
        </span>
      ))}
    </span>
  )
}
