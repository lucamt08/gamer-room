// LA VALISE. Pour continuer l'animation du hub sans qu'on voie le passage, le rideau (une autre fenêtre) doit dessiner la même
// image au pixel près. Le hub lui prépare donc tout ce qu'il faut : ses mesures, le logo du jeu et son style, ses couleurs, et
// des PHOTOS de la boîte 3D dans les quelques poses où le rideau la montre. (Une photo, et pas une 2e étagère : le rideau n'a
// alors presque rien à calculer pendant que le jeu démarre.) Tout est prêt avant que le joueur choisisse « Jouer ».
import type { FilmKit, FilmShot } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import type { Game } from '@shared/types'
import { filmShelf } from '../box'
import type { FilmColors } from '../colors'
import { P } from '../engine'
import { idle } from '../idle'
import { hub, size, type State } from '../places'
import { rest } from '../rest'
import { lookOf, type HubParts } from './measure'

/** Les poses de la boîte que le rideau montre, et l'image où elle a cette pose. */
const SHOTS: Record<StageStyle, Array<[FilmShot['pose'], State]>> = {
  line: [['slot', 'load']],
  drape: [['poster', 'load'], ['stage', 'still']],
  title: []
}

const LOGO_CSS = ['filter', 'object-fit', 'object-position']
const NAME_CSS = ['font-family', 'font-size', 'font-weight', 'font-variation-settings', 'font-feature-settings', 'letter-spacing', 'line-height', 'color', 'text-shadow', 'text-align']

/** Une photo de la boîte dans cette pose. La vraie boîte ne bouge pas : la pose ne dure que le temps de la photo. */
async function shoot(pose: FilmShot['pose'], state: State, style: StageStyle): Promise<FilmShot | null> {
  await idle()
  const shelf = filmShelf()
  if (!shelf?.ready()) return null
  const kept = { ...P }
  const pose3d = rest(state, style)
  Object.assign(P, pose3d)
  // (hub dans une petite fenêtre : le rideau, lui, couvre l'écran ; la photo est prise à la finesse qu'il lui faut)
  const finer = Math.max(1, Math.min(2.4, window.screen.height / window.innerHeight))
  const photo = shelf.photo(finer < 1.02 ? 1 : finer)
  Object.assign(P, kept)
  shelf.repaint()
  if (!photo) return null
  const blob = await new Promise<Blob | null>((done) => photo.canvas.toBlob(done, 'image/png'))
  const at = { x: pose3d.bx, y: pose3d.by, h: pose3d.bh }
  return blob && { pose, at, png: await blob.arrayBuffer(), x: photo.x, y: photo.y, w: photo.w, h: photo.h }
}

/** Le logo du jeu (ou son nom écrit), avec le style qu'il a dans le hub. */
export function logoOf(parts: HubParts, name: string): FilmKit['logo'] {
  const { node } = parts.logo
  const style = getComputedStyle(node)
  const url = node instanceof HTMLImageElement ? node.src : null
  const css = Object.fromEntries((url ? LOGO_CSS : NAME_CSS).map((key) => [key, style.getPropertyValue(key)]))
  return { url, css, look: url ? null : lookOf(node), text: name }
}

export async function packKit(style: StageStyle, game: Game, parts: HubParts, colors: FilmColors, art: FilmKit['art']): Promise<FilmKit | null> {
  const logo = logoOf(parts, game.name)
  const kit: FilmKit = {
    style,
    gameId: game.id,
    screen: [window.innerWidth, window.innerHeight, window.devicePixelRatio],
    size: { ...size },
    hub: structuredClone(hub),
    colors,
    logo,
    art,
    shots: []
  }
  for (const [pose, state] of SHOTS[style]) {
    const shot = await shoot(pose, state, style)
    if (!shot) return null
    kit.shots.push(shot)
  }
  return kit
}
