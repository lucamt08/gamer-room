// Relie App.tsx au metteur en scène du hub (director.ts) : « l'avant-lancement s'ouvre », « ce mot est choisi », « les infos
// du jeu ont changé »… Et l'inverse : le processus principal demande au hub de se mettre sur un jeu (orders.ts).
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { FilmState } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import type { Game } from '@shared/types'
import type { HubBackdrop } from '@shared/carousel'
import { backgroundStyle } from '../../lava/backgroundStyles'
import { useLook } from '../../theme/look'
import { film } from '../run'
import { hubDirector } from './director'
import { hubNow, leaving, listenToOrders } from './orders'

/** Le carrousel ne bouge plus depuis ce temps : l'animation du jeu choisi est préparée (ms). */
const CALM_MS = 450

interface Setting {
  /** L'animation choisie. null : celle d'origine, rien de ceci ne sert. */
  style: StageStyle | null
  stage: 'off' | 'open' | 'leaving' | 'launch'
  game: Game | undefined
  /** C'est le jeu de la partie en cours. */
  playing: boolean
  /** Le hub est encore sous le rideau. */
  hidden: boolean
  /** Les infos affichées ne sont pas encore celles du jeu choisi (on vient de s'arrêter dessus). */
  swapping: boolean
  /** Tout ce qui est écrit à côté du jeu : quand ça change, les places changent. */
  content: string
  /** Bouton choisi dans l'avant-lancement. */
  focus: number
  /** La grande fiche du jeu est ouverte par-dessus. */
  covered: boolean
  backdrop: HubBackdrop
  /** L'avant-lancement s'est refermé : tout est de retour à sa place. */
  onClosed: () => void
  /** Le processus principal a besoin de ce jeu, dans l'accueil. */
  onNeed: (gameId: string, state: FilmState) => void
  /** Il dit où en est l'avant-lancement. */
  onStage: (now: 'open' | 'off') => void
}

export function useHubFilm(p: Setting): void {
  const { style, stage, game, playing, hidden, focus, covered, content, swapping, backdrop } = p
  const look = useLook()
  const fond = backgroundStyle(look.background)
  const closed = useRef(p.onClosed)
  closed.current = p.onClosed
  hubNow.shown = { game, playing, settled: !swapping }
  hubNow.ask = { need: p.onNeed, stage: p.onStage }

  useLayoutEffect(() => {
    if (!style) return
    const plain = backdrop === 'motion'
    hubDirector.setting = { style, gathers: plain && fond === 'waves', scrim: !plain || fond === 'lava' || fond === 'bubbles' }
  }, [style, backdrop, fond])

  useLayoutEffect(() => (style ? hubDirector.mount() : undefined), [style])
  // (même sans animation choisie : le processus principal ne doit jamais attendre une réponse pour rien)
  useEffect(listenToOrders, [])

  // Le rideau d'origine couvre le hub : l'animation n'a pas pu se jouer (elle n'annonce jamais « couvert »). On repart de rien.
  useLayoutEffect(() => {
    if (!style || !hidden) return
    if (film.on) hubDirector.finish()
    if (stage === 'launch' && playing && game) hubDirector.show(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, hidden])

  // Arrêté sur un jeu : tout ce que son animation demande de calculer l'est maintenant, pas quand elle jouera
  useEffect(() => {
    if (!style || !game || stage !== 'off' || hidden || swapping) return
    let over = false
    const timer = window.setTimeout(() => void hubDirector.warm(game, () => over), CALM_MS)
    return () => {
      over = true
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, stage, hidden, swapping, game?.id, game?.coverFile, content])

  const before = useRef(stage)
  useLayoutEffect(() => {
    const last = before.current
    before.current = stage
    if (!style || last === stage) return
    if (stage === 'leaving') hubDirector.close(() => closed.current())
    if (!game || hubDirector.holds(game.id)) return
    if (stage === 'open' || (stage === 'launch' && playing && !hidden)) hubDirector.open(game, swapping, () => closed.current())
    // (le hub revient pendant une partie, encore caché : l'avant-lancement y est déjà)
    else if (stage === 'launch' && playing) hubDirector.show(game)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, stage])

  useLayoutEffect(() => {
    if (style) hubDirector.moveFocus(focus)
  }, [style, focus])
  useLayoutEffect(() => {
    if (style) hubDirector.setCovered(covered)
  }, [style, covered])
  useLayoutEffect(() => {
    if (!style) return
    if (swapping) hubDirector.nameLeaves()
    else hubDirector.infosReady()
  }, [style, content, swapping])
}

/** « Jouer » : l'animation part tout de suite, sans attendre le processus principal. */
export function filmLaunch(game: Game, direct: boolean): void {
  leaving.started = direct && settled() ? hubDirector.launch(game) : Promise.resolve(false)
}
/** Les infos de ce jeu sont affichées. (Sinon, c'est le logo d'un autre jeu qui partirait.) */
const settled = (): boolean => film.on || hubNow.shown.settled
/** L'animation tient l'image. */
export const filmPlaying = (): boolean => film.on
/** Le lancement est refusé (programme introuvable…). Vrai : l'avant-lancement revient. */
export function filmRefused(): boolean {
  if (!film.on) return false
  void hubDirector.go('cancel')
  return true
}
/** « Reprendre ». `game` : le jeu de la partie, s'il est au milieu du carrousel (null : on est ailleurs dans le hub). */
export function filmLeave(game: Game | null): void {
  leaving.started = settled() ? hubDirector.leave(game) : Promise.resolve(false)
}
