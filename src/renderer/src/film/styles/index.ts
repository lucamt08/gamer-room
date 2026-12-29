// Les trois animations de lancement (Paramètres → Apparence → « Animation de lancement »), et comment en jouer une scène.
import type { FilmScene as SceneName } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import { pre, preOut } from '../passage'
import type { State } from '../places'
import type { Score } from '../score'
import { drape } from './drape'
import { line } from './line'
import { title } from './title'
import type { StyleScenes } from './types'

const STYLES: Record<StageStyle, StyleScenes> = { line, drape, title }

export type { FilmScene as SceneName } from '@shared/film'

/** Écrit une scène, et rend sa durée. */
export const write = (scene: SceneName, style: StageStyle, s: Score): number =>
  scene === 'pre' ? pre(s) : scene === 'preOut' ? preOut(s) : STYLES[style][scene](s)

/** L'état posé sur lequel chaque scène finit. */
export const AFTER: Record<SceneName, State> = {
  pre: 'stage', preOut: 'hub',
  launch: 'load', open: 'game', cancel: 'stage',
  cover: 'still', arrive: 'back',
  leave: 'still', reopen: 'game',
  close: 'load', home: 'hub', wake: 'hub'
}
