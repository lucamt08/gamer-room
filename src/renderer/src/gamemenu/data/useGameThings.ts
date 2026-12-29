// Menu en jeu : ce qui parle du JEU en cours. Ses succès, notre note dans le carnet, la copie de ses sauvegardes, et ce
// qui s'installe pendant qu'on joue.
import { useEffect, useRef, useState } from 'react'
import type { Downloads } from '@shared/downloads'
import type { Game, SteamAchievement } from '@shared/types'
import type { SaveOneResult } from '@shared/saves'
import { carnetKey } from '@shared/carnet'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { applyCarnetState, useCarnet } from '../../carnet/useCarnet'
import { downloadBadge, downloadFacts, downloadGauge, downloadLabel, updateText } from '../../downloads/downloadTexts'
import { withoutQuiet } from '../../downloads/useDownloads'

/** Les succès déjà lus, par jeu : le menu les montre tout de suite, puis les relit (on vient peut-être d'en gagner un). */
const knownTrophies = new Map<string, SteamAchievement[] | null>()

export interface Trophies {
  won: number
  total: number
  /** Ceux qui manquent, du plus courant au plus rare : le premier est le plus facile à viser. */
  next: SteamAchievement[]
}

/** `undefined` : pas encore lus ; `null` : ce jeu n'en a pas (ou ce n'est pas un jeu Steam). */
export function useTrophies(game: Game | undefined, wanted: boolean): Trophies | null | undefined {
  const [list, setList] = useState<SteamAchievement[] | null | undefined>(game && knownTrophies.get(game.id))
  const id = game?.steamAppId && wanted ? game.id : null
  useEffect(() => {
    if (!id) return
    let here = true
    window.api
      .gameInfo(id)
      .then((info) => {
        knownTrophies.set(id, info.achievements)
        if (here) setList(info.achievements)
      })
      .catch(() => here && setList((old) => old ?? null))
    return () => {
      here = false
    }
  }, [id])
  // (pas un jeu Steam : on le sait tout de suite, sa case n'apparaît même pas)
  if (!id) return null
  if (list === undefined) return undefined
  if (!list || list.length === 0) return null
  const missing = list.filter((one) => !one.unlockedAt)
  return {
    won: list.length - missing.length,
    total: list.length,
    // (les succès cachés à la fin : Steam ne dit pas comment les avoir)
    next: missing.sort((a, b) => Number(a.hidden) - Number(b.hidden) || (b.globalPercent ?? 0) - (a.globalPercent ?? 0))
  }
}

export interface MenuNote {
  /** De 1 à 10, en demi-étoiles (null : pas noté). */
  rating: number | null
  set: (rating: number | null) => void
  /** Coup de cœur. */
  liked: boolean
  toggleLiked: () => void
}

/** On règle les étoiles cran par cran : enregistré quand on s'arrête, pas à chaque cran (sinon : dix lignes au journal). */
const NOTE_REST = 900

export function useNote(game: Game | undefined): MenuNote {
  const carnet = useCarnet()
  const key = game ? carnetKey(game.name) : ''
  const card = carnet?.mine.find((one) => one.key === key)
  /** Ce qu'on est en train de régler (null : rien, on montre le carnet). */
  const [draft, setDraft] = useState<{ rating: number | null; liked: boolean } | null>(null)
  const shown = draft ?? { rating: card?.rating ?? null, liked: card?.liked ?? false }
  const save = useRef<(() => void) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const flush = (): void => {
    clearTimeout(timer.current)
    save.current?.()
    save.current = null
  }
  // (menu refermé avant : la note n'est pas perdue)
  useEffect(() => flush, [])

  const change = (next: { rating: number | null; liked: boolean }): void => {
    // (le carnet pas encore lu : on ne sait pas ce qu'il contient déjà, et l'avis écrit serait remplacé par du vide)
    if (!game || !carnet) return
    setDraft(next)
    save.current = () =>
      void window.api
        .saveCarnetEntry({
          key,
          name: game.name,
          steamAppId: game.steamAppId ?? null,
          ...next,
          status: card?.status ?? null,
          moods: card?.moods ?? [],
          review: card?.review ?? '',
          spoiler: card?.spoiler ?? false,
          playtimeMinutes: Math.round(totalPlaytimeSeconds(game) / 60) || null
        })
        .then((state) => {
          applyCarnetState(state)
          setDraft((now) => (now === next ? null : now))
        })
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, NOTE_REST)
  }
  return {
    ...shown,
    set: (rating) => change({ ...shown, rating: !rating || rating <= 0 ? null : Math.min(10, Math.round(rating)) }),
    toggleLiked: () => change({ ...shown, liked: !shown.liked })
  }
}

export interface MenuSave {
  state: 'idle' | 'busy' | SaveOneResult
  copy: () => void
}

/** « Copier la sauvegarde » : Gamer Room copie les fichiers du jeu à part (il n'y touche jamais, main/saves/). */
export function useSave(game: Game | undefined): MenuSave {
  const [state, setState] = useState<MenuSave['state']>('idle')
  return {
    state,
    copy: () => {
      if (!game || state === 'busy') return
      setState('busy')
      void window.api
        .makeSavePoint(game.id)
        .then(setState)
        .catch(() => setState('failed'))
    }
  }
}

export interface Download {
  id: string
  name: string
  /** De 0 à 100, pour sa jauge. */
  percent: number
  /** Le magasin dit où il en est (sinon : pas de nombre à montrer). */
  counted: boolean
  /** « 42 % », « En pause », « Préparation… ». */
  text: string
  /** Tout ce qu'on en sait : « Installation 42 % · 21 Go sur 50 Go · Encore 14 min ». */
  facts: string
  /** Une mise à jour d'un jeu déjà installé. */
  update: boolean
}

let lastDownloads: Downloads = {}

/** Les jeux en cours de téléchargement, le plus avancé d'abord. (Pas les mises à jour que Steam garde pour plus tard.) */
export function useDownloads(games: Game[]): Download[] {
  const [downloads, setDownloads] = useState(lastDownloads)
  useEffect(() => {
    const keep = (next: Downloads): void => setDownloads((lastDownloads = withoutQuiet(next)))
    const read = (): void => void window.api.getDownloads().then(keep)
    read()
    // La liste elle-même n'est envoyée qu'au hub (sa page « Téléchargements »), et seulement quand il se voit (main/downloads/downloads.ts) :
    // le menu en jeu, lui, la redemande chaque fois que ça avance
    const stops = [window.api.onDownloads(keep), window.api.onInstallProgress(read)]
    return () => stops.forEach((stop) => stop())
  }, [])
  return Object.entries(downloads)
    .flatMap(([id, one]) => {
      const game = games.find((other) => other.id === id)
      if (!game) return []
      return {
        id,
        name: game.name,
        percent: downloadGauge(one) ?? 0,
        counted: one.percent !== null,
        text: downloadBadge(one),
        facts: [one.update ? updateText(one) : downloadLabel(one), ...downloadFacts(game, one)].join(' · '),
        update: one.update
      }
    })
    .sort((a, b) => b.percent - a.percent)
}
