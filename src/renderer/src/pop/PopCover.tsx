// L'image d'une tuile CARRÉE de la DA « Pop » (la rangée de l'accueil, PopRow.tsx, et l'écran de chargement,
// DaLoadingScreen.tsx).
//
// Les jaquettes sont en hauteur : dans un carré, on en coupait le haut et le bas. Alors, dans cet ordre :
//  1. si le jeu a une jaquette CARRÉE sur SteamGridDB, on montre celle-là (main/squareCover.ts la télécharge) ;
//  2. sinon, la grande image de fond du jeu (le « hero », en largeur, la même que sur l'accueil des autres DA :
//     main/gameArt.ts) recadrée en carré, avec le LOGO du jeu posé dessus (ou son nom écrit, s'il n'a pas de logo) ;
//  3. pas d'image de fond non plus : la jaquette normale EN ENTIER au milieu, sur un fond fait de la même image
//     agrandie et floutée ;
//  4. pas de jaquette du tout : le nom du jeu en texte.
// Le temps de savoir quoi montrer (une fraction de seconde, ou un peu plus la toute première fois), la tuile reste
// vide : sinon on verrait l'image changer sous nos yeux. Au bout de WAIT_MS, on montre le 3 en attendant.

import { useEffect, useState } from 'react'
import type { Game } from '@shared/types'
import { loadArt } from '../home/useShowcase'
import './popCover.css'

/** Au-delà, on montre la jaquette normale en attendant (et on passe à la bonne image quand elle arrive). */
const WAIT_MS = 1200

/** Quoi montrer dans la tuile. */
type Plan =
  | { kind: 'square'; file: string }
  | { kind: 'hero'; hero: string; logo: string | null }
  | { kind: 'whole' }

/** Ce qu'on sait déjà (id du jeu + son numéro SteamGridDB → quoi montrer). */
const known = new Map<string, Plan>()

const coverSrc = (file: string): string => `cover://img/${encodeURIComponent(file)}`

/** Cherche quoi montrer : jaquette carrée, sinon image de fond + logo, sinon la jaquette entière. */
async function findPlan(gameId: string): Promise<Plan> {
  const square = await window.api.squareCover(gameId).catch(() => null)
  if (square) return { kind: 'square', file: square }
  const art = await loadArt(gameId)
  if (art.hero) return { kind: 'hero', hero: art.hero, logo: art.logo }
  return { kind: 'whole' }
}

interface Props {
  game: Game
  /** Les images se chargent quand elles approchent de l'écran (rangée de l'accueil). */
  lazy?: boolean
}

export default function PopCover({ game, lazy }: Props) {
  // Le numéro SteamGridDB fait partie de la clé : autre jeu choisi sur SteamGridDB → on redemande
  const key = `${game.id}|${game.steamGridDbId ?? ''}`
  // undefined = on ne sait pas encore
  const [plan, setPlan] = useState<Plan | undefined>(() => known.get(key))
  const [waitedEnough, setWaitedEnough] = useState(false)

  useEffect(() => {
    if (known.has(key)) {
      setPlan(known.get(key))
      return
    }
    setPlan(undefined)
    setWaitedEnough(false)
    let alive = true
    const timer = window.setTimeout(() => alive && setWaitedEnough(true), WAIT_MS)
    void findPlan(game.id).then((found) => {
      known.set(key, found)
      if (alive) setPlan(found)
    })
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [key, game.id])

  const loading = lazy ? 'lazy' : undefined

  if (plan?.kind === 'square') {
    return (
      <span className="pop-cover">
        <img className="pop-cover-square" src={coverSrc(plan.file)} alt="" loading={loading} draggable={false} />
      </span>
    )
  }
  if (plan?.kind === 'hero') {
    return (
      <span className="pop-cover pop-cover-poster">
        <img className="pop-cover-hero" src={plan.hero} alt="" loading={loading} draggable={false} />
        {plan.logo ? (
          <img className="pop-cover-logo" src={plan.logo} alt="" loading={loading} draggable={false} />
        ) : (
          <span className="pop-cover-title">{game.name}</span>
        )}
      </span>
    )
  }
  // Pas encore de réponse : tuile vide un instant
  if (!plan && !waitedEnough) return <span className="pop-cover" />

  if (!game.coverFile) return <span className="pop-tile-name">{game.name}</span>
  const src = coverSrc(game.coverFile)
  return (
    <span className="pop-cover">
      <img className="pop-cover-blur" src={src} alt="" aria-hidden="true" loading={loading} draggable={false} />
      <img className="pop-cover-whole" src={src} alt="" loading={loading} draggable={false} />
    </span>
  )
}
