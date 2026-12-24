// LA RÉPÉTITION. La toute première fois qu'une forme est dessinée (un dégradé, une lueur…), la carte graphique doit d'abord
// fabriquer le programme qui la dessine : jusqu'à 80 ms sans une seule image, en plein lancement. (Il est ensuite gardé sur le
// disque : ça n'arrive qu'une fois par PC. Mais c'est justement la fois où l'on découvre l'animation.) On dessine donc
// l'animation choisie une fois à l'avance, quand rien ne bouge, si transparente que personne ne la voit.
import type { StageStyle } from '@shared/launchAnimations'
import { filmNow } from './clock'
import { clearLayer, drawLayer, type LayerParts } from './draw'
import { evaluate } from './engine'
import { idle } from './idle'
import { faintly } from './paint'
import type { State } from './places'
import { play } from './play'
import { pose } from './rest'
import { film } from './run'
import type { SceneName } from './styles'
import { drawn } from './waits'

/** Des scènes qui, à elles toutes, montrent chaque élément du calque ; et l'image d'où elles partent. */
const SCENES: Array<[SceneName, State]> = [['launch', 'stage'], ['open', 'load'], ['cover', 'game'], ['close', 'game'], ['home', 'load']]
/** Quelques instants de chaque scène (0 : son début, 1 : sa fin). */
const MOMENTS = [0.2, 0.45, 0.7, 0.95]
/** Où en est la répétition de chaque animation. */
const done: Partial<Record<StageStyle, number>> = {}

/** Répète l'animation. `stop` : le joueur fait autre chose ; on reprendra au prochain moment calme, là où on en était. */
export async function rehearse(layer: LayerParts, style: StageStyle, stop: () => boolean): Promise<void> {
  const from = done[style] ?? 0
  for (let i = from; i < SCENES.length * MOMENTS.length; i++) {
    await idle()
    if (stop()) break
    const [scene, start] = SCENES[Math.floor(i / MOMENTS.length)]
    const t = filmNow()
    pose(start, style)
    const now = t + play(scene, style, t, true) * MOMENTS[i % MOMENTS.length]
    evaluate(now)
    faintly(() => drawLayer(layer, now, true))
    await drawn()
    done[style] = i + 1
  }
  if (!film.on) clearLayer(layer)
}
