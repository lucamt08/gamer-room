// Mesures de l'étagère à l'écran, pour la PHOTO de la carte du centre qui vole vers la fiche du jeu
// (components/coverHandoff.ts). La photo doit être identique à ce qu'on voit : le canvas est coupé par la zone de
// l'étagère (clip-path de .shelf-scroll, ouvert pendant l'avant-lancement), estompé sur ses bords (mask-image de
// .cf-canvas), et le hub peut être rétréci, assombri ou pâli (fenêtre ouverte, étages : styles.css, floors.css).

import type { HandoffShelf, ScreenShot } from '../components/coverHandoff'
import type { PlainRect, ShelfScene, ShelfShot } from './ShelfScene'

/** Ce qui change l'allure du canvas à l'écran, mesuré au moment de la photo. */
interface ShelfView {
  /** Découpe de l'étagère, en pixels CSS du canvas (sans les transformations CSS du hub). */
  clip: PlainRect | null
  /** Largeur du fondu des bords gauche et droit, en pixels CSS du canvas. */
  edge: number
  /** Coin du canvas à l'écran, et pixels d'écran par pixel CSS du canvas (hub rétréci quand une fenêtre est ouverte). */
  left: number
  top: number
  scale: number
  opacity: number
  filter: string
}

/** Une longueur d'`inset()` en pixels (`size` : la taille de la boîte, pour les %). */
function toPx(token: string, size: number): number {
  const value = parseFloat(token)
  if (!Number.isFinite(value)) return 0
  if (token.endsWith('vh')) return (value * window.innerHeight) / 100
  if (token.endsWith('vw')) return (value * window.innerWidth) / 100
  if (token.endsWith('%')) return (value * size) / 100
  return value
}

/** La découpe `inset(haut droite bas gauche)` d'un élément, dans ses pixels à lui (null = pas de découpe). */
function insetOf(el: HTMLElement): { top: number; right: number; bottom: number; left: number } | null {
  const match = /inset\(([^)]*)\)/.exec(getComputedStyle(el).clipPath)
  if (!match) return null
  const parts = match[1].split(/\s+round\s+/)[0].trim().split(/\s+/)
  const [t, r = t, b = t, l = r] = parts
  return {
    top: toPx(t, el.offsetHeight),
    right: toPx(r, el.offsetWidth),
    bottom: toPx(b, el.offsetHeight),
    left: toPx(l, el.offsetWidth)
  }
}

function measure(canvas: HTMLCanvasElement): ShelfView {
  const rect = canvas.getBoundingClientRect()
  const scale = canvas.clientWidth > 0 ? rect.width / canvas.clientWidth : 1
  let clip: PlainRect | null = null
  const scroll = canvas.closest<HTMLElement>('.shelf-scroll')
  const inset = scroll ? insetOf(scroll) : null
  if (scroll && inset) {
    const box = scroll.getBoundingClientRect()
    // (place du canvas dans l'étagère, en pixels de l'étagère : les deux sont rétrécis de la même façon)
    const dx = (rect.left - box.left) / scale
    const dy = (rect.top - box.top) / scale
    clip = {
      x: inset.left - dx,
      y: inset.top - dy,
      width: scroll.offsetWidth - inset.left - inset.right,
      height: scroll.offsetHeight - inset.top - inset.bottom
    }
  }
  const edge = toPx(getComputedStyle(canvas).getPropertyValue('--edge').trim() || '10%', canvas.clientWidth)
  // Opacité et filtres de l'étagère et de tout ce qui la contient
  let opacity = 1
  const filters: string[] = []
  for (let el: HTMLElement | null = canvas; el && el !== document.body; el = el.parentElement) {
    const style = getComputedStyle(el)
    opacity *= Number(style.opacity)
    if (style.filter && style.filter !== 'none') filters.push(style.filter)
  }
  return { clip, edge, left: rect.left, top: rect.top, scale, opacity, filter: filters.join(' ') || 'none' }
}

/** La photo, placée à l'écran. */
function onScreen(shot: ShelfShot, view: ShelfView): ScreenShot {
  const place = (r: PlainRect): PlainRect => ({
    x: view.left + r.x * view.scale,
    y: view.top + r.y * view.scale,
    width: r.width * view.scale,
    height: r.height * view.scale
  })
  const quad = shot.quad.map(([x, y]) => [view.left + x * view.scale, view.top + y * view.scale]) as ScreenShot['quad']
  return { image: shot.canvas, imageRect: place(shot.crop), quad, opacity: view.opacity, filter: view.filter }
}

/** Ce que l'étagère prête au passage de la jaquette (coverHandoff.ts). */
export function handoffShelf(scene: ShelfScene, canvas: HTMLCanvasElement): HandoffShelf {
  return {
    canHandOff: (gameId) => scene.handoffReady(gameId) && measure(canvas).opacity > 0.05,
    shoot: (sheen) => {
      const view = measure(canvas)
      const shot = scene.snapshotSelected(sheen, view.clip, view.edge)
      return shot ? onScreen(shot, view) : null
    },
    live: (sink, returning) => {
      if (!sink) return scene.setLiveSnapshot(null)
      // (mesuré à chaque photo : le hub revient de son retrait, la découpe de l'étagère change…)
      let view = measure(canvas)
      scene.setLiveSnapshot({
        sheen: !returning,
        halo: returning,
        measure: () => {
          view = measure(canvas)
          return { clip: view.clip, edge: view.edge }
        },
        sink: (shot) => sink(onScreen(shot, view))
      })
    },
    setHidden: (hidden) => scene.setHandoffHidden(hidden)
  }
}
