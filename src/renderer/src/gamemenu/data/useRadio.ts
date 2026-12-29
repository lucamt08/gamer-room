// Les radios DANS le lecteur : une rangée de pochettes de plus, sans compte, dans le hub comme en jeu. D'abord les favorites du
// joueur, puis les plus écoutées de son pays (main/radio.ts). Une radio ne se met pas en pause : on l'arrête, et on retient
// laquelle c'était pour la relancer. Toutes les radios, la recherche et les favoris : components/RadioBrowser.tsx.
import { useEffect, useSyncExternalStore } from 'react'
import type { MusicPlaylist, NowPlaying, RadioState, RadioStation } from '@shared/types'
import { t } from '@shared/i18n'
import { readFavorites } from '../../components/RadioBrowser'
import type { Track } from '../../components/MusicNow'

const PREFIX = 'radio:'
/** Pochettes de radios dans le lecteur, au plus. */
const SHOWN = 24

interface Radios {
  stations: RadioStation[]
  state: RadioState
  /** La dernière écoutée (null : on a mis autre chose depuis). */
  last: RadioStation | null
}
let now: Radios = { stations: [], state: { station: null, playing: false }, last: null }
const listeners = new Set<() => void>()

function change(patch: Partial<Radios>): void {
  now = { ...now, ...patch }
  for (const listener of [...listeners]) listener()
}

/** La dernière station écoutée, même si l'on a mis autre chose depuis : « La radio » repart d'elle. */
let heard: RadioStation | null = null

let listening = false
function listen(): void {
  if (listening) return
  listening = true
  const hear = (state: RadioState): void => {
    heard = state.station ?? heard
    change({ state, last: state.station ?? now.last })
  }
  void window.api.radioState().then(hear)
  window.api.onRadioState(hear)
}

let popular: Promise<RadioStation[]> | null = null
/** La liste. L'annuaire n'est lu qu'une fois, et seulement quand on va la montrer ; les favorites, elles, ont pu changer depuis. */
async function loadStations(): Promise<RadioStation[]> {
  popular ??= window.api.searchRadios('top', 'top').catch(() => [])
  const top = await popular
  // (pas d'Internet : on redemandera)
  if (top.length === 0) popular = null
  const favorites = readFavorites()
  const known = new Set(favorites.map((one) => one.id))
  const stations = [...favorites, ...top.filter((one) => !known.has(one.id))].slice(0, SHOWN)
  if (stations.map((one) => one.id).join() !== now.stations.map((one) => one.id).join()) change({ stations })
  return stations
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Une station, comme une playlist du lecteur. */
export const stationAsPlaylist = (one: RadioStation): MusicPlaylist => ({
  uri: PREFIX + one.id,
  name: one.name,
  image: one.logo,
  count: null,
  about: one.tags.join(', ') || null
})

export const isRadio = (uri: string | null | undefined): boolean => !!uri?.startsWith(PREFIX)

const stationOf = (uri: string): RadioStation | undefined => [...now.stations, ...(now.last ? [now.last] : [])].find((one) => PREFIX + one.id === uri)

export interface Radio extends Radios {
  /** Où elle en est, en un mot (arrêtée : juste « Radio », le lecteur écrit déjà « En pause »). */
  says: string
  /** Lecture / arrêt, la suivante, la précédente. */
  press: (button: 'playPause' | 'next' | 'previous') => void
  /** Lance celle de cette pochette. */
  play: (uri: string) => void
  /** On met autre chose : elle s'arrête, et n'est plus « ce qui joue ». */
  leave: () => void
}

/** `stations` : on va montrer la liste (sinon, seulement ce qui joue). */
export function useRadio(stations = false): Radio {
  const radios = useSyncExternalStore(subscribe, () => now)
  useEffect(() => {
    listen()
    if (stations) void loadStations()
  }, [stations])
  const { state, last } = radios
  const tune = (one: RadioStation | undefined): void => {
    if (one) void window.api.playRadio(one)
  }
  const step = async (by: 1 | -1): Promise<void> => {
    const list = await loadStations()
    const from = state.station ?? last
    const at = list.findIndex((one) => one.id === from?.id)
    tune(list[at < 0 ? 0 : (at + by + list.length) % list.length])
  }
  return {
    ...radios,
    says: !state.station ? t('Radio') : state.error ? t('Cette radio ne répond pas') : state.playing ? t('En direct') : t('Connexion…'),
    press: (button) => {
      if (button === 'playPause') return state.station ? void window.api.stopRadio() : tune(last ?? undefined)
      void step(button === 'next' ? 1 : -1)
    },
    play: (uri) => tune(stationOf(uri)),
    leave: () => {
      if (now.state.station) void window.api.stopRadio()
      if (now.last) change({ last: null })
    }
  }
}

/** « La radio » : la dernière écoutée, sinon la première de la liste, démarre tout de suite. Faux : aucune (pas d'Internet). */
export async function playSomeRadio(): Promise<boolean> {
  listen()
  const one = heard ?? (await loadStations())[0]
  if (one) void window.api.playRadio(one)
  return !!one
}

/** Windows la voit aussi comme un lecteur de musique (main/radio.ts) : c'est elle qu'il annonce, pas autre chose. */
export const isRadioItself = (heard: NowPlaying | null, { state, last }: Radio): boolean =>
  !!heard && heard.artist === 'Radio' && heard.title === (state.station ?? last)?.name

/** Elle, comme un morceau du lecteur. */
export const radioTrack = (station: RadioStation, radio: Radio): Track => ({
  title: station.name,
  artist: radio.says,
  image: station.logo,
  from: t('Radio'),
  playing: !!radio.state.station,
  controlled: true,
  shuffle: false,
  progressMs: 0,
  durationMs: 0,
  contextUri: PREFIX + station.id,
  itemId: null,
  next: [],
  repeat: 'off',
  liked: null
})
