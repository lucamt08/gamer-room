// Ce que l'accueil montre du jeu choisi (Home.tsx) : sa grande image de fond, son logo, et une ligne d'infos
// (temps de jeu · genre · année · magasin).
//
// Les images viennent de main/gameArt.ts, le genre et l'année de la fiche du jeu (main/gameInfo.ts, la même que
// le panneau de détails). Les deux sont gardés ici en mémoire : revenir sur un jeu ne redemande rien.
// On attend un court instant avant de demander : en faisant défiler la rangée vite, on ne demande pas les images
// de chaque jeu traversé.

import { useEffect, useState } from 'react'
import type { Game, GameArt } from '@shared/types'
import { language, t } from '@shared/i18n'
import { formatPlaytime, totalPlaytimeSeconds } from '@shared/playtime'
import { originLabel } from '@shared/duplicates'
import { useLanguage } from '../i18n/language'

/** Attente avant de demander les images du jeu choisi (ms). */
const ASK_DELAY_MS = 180

/** Genre et année, lus dans la fiche du jeu. */
interface SheetBits {
  genre: string | null
  year: string | null
}

const artCache = new Map<string, GameArt>()
/** (rangé par jeu ET par langue : le genre est traduit) */
const sheetCache = new Map<string, SheetBits>()
const sheetKey = (gameId: string): string => `${language()}|${gameId}`

export interface Showcase {
  /** Le jeu dont on montre les images (celui choisi, une fois ses images connues). */
  gameId: string | null
  hero: string | null
  logo: string | null
  /** Ex. « 61 h de jeu · RPG · 2015 · Steam ». */
  meta: string
}

/** Ligne d'infos : temps de jeu, genre, année, magasin (on saute ce qu'on ne connaît pas). */
function metaLine(game: Game, sheet: SheetBits | undefined): string {
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  return [playtime ? t('{playtime} de jeu', { playtime }) : t('Jamais joué'), sheet?.genre, sheet?.year, originLabel(game)]
    .filter(Boolean)
    .join(' · ')
}

/** Les images et la ligne d'infos du jeu choisi (`game` absent = rien). */
export function useShowcase(game: Game | undefined): Showcase {
  const [, setVersion] = useState(0)
  const id = game?.id ?? null
  const lang = useLanguage()

  useEffect(() => {
    if (!id) return
    const key = sheetKey(id)
    if (artCache.has(id) && sheetCache.has(key)) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      const refresh = (): void => {
        if (!cancelled) setVersion((v) => v + 1)
      }
      if (!artCache.has(id)) {
        window.api
          .gameArt(id)
          .then((art) => artCache.set(id, art))
          .catch(() => artCache.set(id, { hero: null, logo: null }))
          .finally(refresh)
      }
      if (!sheetCache.has(key)) {
        window.api
          .gameInfo(id)
          .then(({ sheet }) =>
            sheetCache.set(key, {
              genre: sheet?.genres[0] ?? null,
              year: sheet?.releaseDate.match(/\d{4}/)?.[0] ?? null
            })
          )
          .catch(() => sheetCache.set(key, { genre: null, year: null }))
          .finally(refresh)
      }
    }, ASK_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id, lang])

  if (!game) return { gameId: null, hero: null, logo: null, meta: '' }
  const art = artCache.get(game.id)
  return {
    gameId: art ? game.id : null,
    hero: art?.hero ?? null,
    logo: art?.logo ?? null,
    meta: metaLine(game, sheetCache.get(sheetKey(game.id)))
  }
}

/** Les images d'un jeu (gardées en mémoire, comme pour l'accueil) : pour la fiche du jeu (GameCard.tsx). */
export async function loadArt(gameId: string): Promise<GameArt> {
  const known = artCache.get(gameId)
  if (known) return known
  const art = await window.api.gameArt(gameId).catch(() => ({ hero: null, logo: null }))
  artCache.set(gameId, art)
  return art
}

/** Adresse de la jaquette d'un jeu (protocole cover:// de main/covers.ts), ou null. */
export function coverUrl(game: Game): string | null {
  return game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
}
