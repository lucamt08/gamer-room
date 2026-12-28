// Essais seulement (branché par testBridge.ts, jamais chez un joueur) : le menu en jeu et les passages entre le jeu et le hub sont-ils
// fluides ?
//
// Un écran montre 60, 144 ou 174 images par seconde. Si une animation en saute une, on voit un à-coup. On note donc l'heure de chacune
// de ses images, et on écrit dans le journal, une fois qu'elle est finie, celles qui sont arrivées en retard.

import { BrowserWindow } from 'electron'
import { watchFilmOrders } from './film/askFilm'
import { onOverlayShown } from './gameOverlay'

/** Dans la page du menu : l'heure de ses images pendant sa première seconde, puis pendant sa sortie. */
const WATCH = `new Promise((done) => {
  const entry = [], exit = []
  const look = (now) => {
    const menu = document.querySelector('.gm')
    if (menu?.classList.contains('is-open')) {
      if (!entry.length || now - entry[0] < 1200) entry.push(now)
    } else if (entry.length) {
      if (!menu) return done({ entry, exit })
      exit.push(now)
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})`

function describe(times: number[]): string {
  const gaps = times.slice(1).map((time, i) => time - times[i])
  if (gaps.length === 0) return 'rien' // pas-a-traduire
  const usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]
  const late = gaps.filter((gap) => gap > usual * 1.7)
  return `${gaps.length} images, une toutes les ${usual.toFixed(1)} ms, ${late.length} en retard${late.length ? ` (${late.map((gap) => Math.round(gap)).join(', ')} ms)` : ''}` // pas-a-traduire
}

/** Les scènes des animations de lancement (la plus longue : 1,3 s). (Le hub : son départ, il commence à « handover ».) */
const SCENE_MAX = 1_500
const watchScene = (ms: number): string => `new Promise((done) => {
  const times = []
  const look = (now) => {
    times.push(now)
    if (now - times[0] < ${ms}) requestAnimationFrame(look)
    else done(times)
  }
  requestAnimationFrame(look)
})`

/** Compte aussi les images de chaque scène jouée par le hub et par le rideau. */
function watchScenes(): void {
  watchFilmOrders((window, order) => {
    const name = order.do === 'play' ? order.scene : order.do === 'handover' || order.do === 'reveal' ? order.do : null
    if (!name) return
    const who = window.webContents.getURL().endsWith('#curtain') ? 'rideau' : 'hub' // pas-a-traduire
    window.webContents
      .executeJavaScript(watchScene(name === 'reveal' ? 250 : name === 'handover' ? 350 : SCENE_MAX - 700))
      .then((times: number[]) => console.log(`[test] Fluidité, « ${name} » (${who}) : ${describe(times)}`))
      .catch(() => {})
  })
}

/** À chaque ouverture du menu, compte ses images. */
export function watchMenuSmoothness(): void {
  watchScenes()
  onOverlayShown(() => {
    const menu = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().endsWith('#overlay'))
    menu?.webContents
      .executeJavaScript(WATCH)
      .then(({ entry, exit }: { entry: number[]; exit: number[] }) => {
        console.log(`[test] Fluidité du menu. Entrée : ${describe(entry)}. Sortie : ${describe(exit)}`)
      })
      .catch(() => {})
  })
}
