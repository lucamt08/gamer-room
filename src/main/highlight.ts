// Cadre lumineux façon console : quand on se déplace à la croix dans une fenêtre d'un autre programme
// (panelGamepad.ts), l'élément choisi est entouré d'un cadre aux couleurs de Gamer Room, au lieu de montrer
// le curseur (il devient invisible, mais reste sur l'élément : A clique au bon endroit).
//
// Le cadre est une fenêtre de Gamer Room transparente, posée juste au-dessus de la fenêtre du panneau :
//  - les clics la traversent (setIgnoreMouseEvents), elle ne prend jamais la main ;
//  - elle n'apparaît pas sur les photos de l'écran (setContentProtection) : sinon la croix (snapTargets.ts)
//    verrait le cadre autour de l'élément et ne le reconnaîtrait plus ;
//  - elle couvre toute la fenêtre du panneau, et le cadre GLISSE d'un élément à l'autre (transition CSS).
// Son allure suit la DA et les couleurs choisies (réglages homeStyle et buttonColor), comme tout le reste : la couleur
// de ce qui est choisi (rôle « se repérer ») arrive dans la variable --a, la DA en classe sur <html>.
//  - DA d'origine et « Nouvelle DA » : cadre lumineux de cette couleur, avec un halo qui « respire » ;
//  - Cinéma : fin cadre clair et net, sans halo (comme le bouton choisi de cette DA) ;
//  - Pop : gros cadre de couleur, tout rond, détaché de l'élément.

import { BrowserWindow, screen } from 'electron'
import * as wm from './windowManager'
import { getSettings } from './settings'
import { hexToRgb, paletteOf } from '@shared/palettes'

/** Marge autour de la fenêtre du panneau (pixels « 100 % »), pour que le cadre d'un élément au bord se voie */
const MARGIN = 16
/** Espace entre l'élément et le cadre (pixels « 100 % ») */
const GAP = 4

// Le contenu de la fenêtre : un cadre qui glisse, avec un halo qui « respire » doucement
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{--a:255,255,255;--l:color-mix(in srgb,rgb(var(--a)) 55%,#fff)}
html,body{margin:0;width:100%;height:100%;background:transparent;overflow:hidden}
#f{position:absolute;box-sizing:border-box;border:3px solid var(--l);border-radius:9px;opacity:0;
box-shadow:0 0 0 1px rgba(var(--a),.6),0 0 18px 4px rgba(var(--a),.55),inset 0 0 12px rgba(var(--a),.35);
transition:left .12s ease-out,top .12s ease-out,width .12s ease-out,height .12s ease-out,opacity .12s;
animation:p 1.6s ease-in-out infinite}
@keyframes p{50%{box-shadow:0 0 0 1px rgba(var(--a),.8),0 0 26px 7px rgba(var(--a),.7),inset 0 0 14px rgba(var(--a),.45)}}
#f.dot{border-radius:50%;border-width:2px;background:rgba(var(--a),.45);
transition:left .06s linear,top .06s linear,width .12s ease-out,height .12s ease-out,opacity .12s,border-radius .12s}
.cinema #f{border:2px solid color-mix(in srgb,rgb(var(--a)) 10%,#fff);border-radius:4px;animation:none;
box-shadow:0 0 0 2px rgba(0,0,0,.55)}
.cinema #f.dot{background:color-mix(in srgb,rgb(var(--a)) 10%,#fff);border-radius:50%}
.pop #f{border:5px solid rgb(var(--a));border-radius:16px;animation:none;box-shadow:0 0 0 3px rgba(0,0,0,.5)}
.pop #f.dot{background:rgb(var(--a));border-radius:50%}
</style></head><body><div id="f"></div><script>
window.place=function(x,y,w,h,show,dot){var f=document.getElementById('f');
if(show&&f.style.opacity!=='1'){f.style.transition='none';}
f.className=dot?'dot':'';
f.style.left=x+'px';f.style.top=y+'px';f.style.width=w+'px';f.style.height=h+'px';f.style.opacity=show?'1':'0';
if(f.style.transition==='none'){f.getBoundingClientRect();f.style.transition='';
f.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});}};
window.look=function(rgb,da){document.documentElement.style.setProperty('--a',rgb);document.documentElement.className=da};
window.fadeOut=function(){document.getElementById('f').style.opacity='0'}
</script></body></html>`

let win: BrowserWindow | null = null
let ready: Promise<void> | null = null
/** Où est la fenêtre du cadre (pixels réels), pour ne la déplacer que si la fenêtre du panneau a bougé */
let area: wm.Rect | null = null
let shown = false

function getWindow(): BrowserWindow {
  if (win && !win.isDestroyed()) return win
  win = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false, // ne prend jamais la main
    skipTaskbar: true,
    hasShadow: false,
    title: 'Gamer Room — sélection', // pas-a-traduire
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  })
  win.setIgnoreMouseEvents(true) // les clics passent à travers, vers la fenêtre du dessous
  win.setContentProtection(true) // pas sur les photos de l'écran (voir en haut)
  ready = win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(PAGE))
  win.on('closed', () => {
    win = null
    ready = null
    area = null
    shown = false
  })
  return win
}

/** Rayon du point lumineux (pixels « 100 % ») : là où vise le stick, entre deux éléments */
const DOT_RADIUS = 7
/** Le cadre est remis au-dessus de la fenêtre du panneau au moins toutes les TOPMOST_EVERY ms */
const TOPMOST_EVERY = 1_000
let topmostAt = 0

/** Une autre fenêtre vient de s'ouvrir par-dessus lui (une liste) : le cadre repasse devant dès qu'il bouge. */
export function raiseHighlight(): void {
  topmostAt = 0
}

/**
 * Le stick vise entre deux éléments : le cadre devient un petit point lumineux, là où est le curseur
 * (invisible). `point` : pixels réels de l'écran.
 */
export function showPointDot(point: { x: number; y: number }, windowRect: wm.Rect): Promise<void> {
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint(point)).scaleFactor || 1
  const r = DOT_RADIUS * scale
  return showHighlight({ left: point.x - r, top: point.y - r, right: point.x + r, bottom: point.y + r }, windowRect, true)
}

/**
 * Entoure `target` (pixels réels de l'écran) d'un cadre lumineux (ou, `dot`, y dessine un point). `windowRect` :
 * la fenêtre du panneau (le cadre reste au-dessus d'elle).
 */
export async function showHighlight(target: wm.Rect, windowRect: wm.Rect, dot = false): Promise<void> {
  try {
    const w = getWindow()
    const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: windowRect.left, y: windowRect.top })).scaleFactor || 1
    const margin = Math.round(MARGIN * scale)
    const wanted = {
      left: windowRect.left - margin,
      top: windowRect.top - margin,
      right: windowRect.right + margin,
      bottom: windowRect.bottom + margin
    }
    if (!area || area.left !== wanted.left || area.top !== wanted.top || area.right !== wanted.right || area.bottom !== wanted.bottom) {
      // (pixels réels → pixels « Electron »)
      w.setBounds(
        screen.screenToDipRect(null, {
          x: wanted.left,
          y: wanted.top,
          width: wanted.right - wanted.left,
          height: wanted.bottom - wanted.top
        })
      )
      area = wanted
    }
    await ready
    if (w.isDestroyed()) return
    // Position du cadre dans la page (pixels CSS = pixels réels / échelle)
    const gap = dot ? 0 : GAP * scale
    const x = (target.left - gap - wanted.left) / scale
    const y = (target.top - gap - wanted.top) / scale
    const width = (target.right - target.left + 2 * gap) / scale
    const height = (target.bottom - target.top + 2 * gap) / scale
    // (la couleur et la DA du moment, puis la place du cadre)
    const settings = getSettings()
    const tint = hexToRgb(paletteOf(settings).accent).join(',')
    const da = settings.homeStyle === 'cinema' || settings.homeStyle === 'pop' ? settings.homeStyle : ''
    await w.webContents.executeJavaScript(`look('${tint}','${da}');place(${x},${y},${width},${height},true,${dot})`)
    const appearing = !w.isVisible()
    if (appearing) w.showInactive()
    // Au-dessus de la fenêtre du panneau (elle-même « toujours au-dessus ») : remis tout en haut
    if (appearing || Date.now() - topmostAt > TOPMOST_EVERY) {
      wm.setTopmost(wm.hwndFromBuffer(w.getNativeWindowHandle()), true)
      topmostAt = Date.now()
    }
    shown = true
  } catch (error) {
    console.warn('[cadre] Impossible d\'afficher le cadre', error)
  }
}

/** Cache le cadre (fondu court). */
export function hideHighlight(): void {
  if (!shown || !win || win.isDestroyed()) return
  shown = false
  const w = win
  void w.webContents
    .executeJavaScript('fadeOut()')
    .catch(() => undefined)
    .then(() => setTimeout(() => !shown && !w.isDestroyed() && w.hide(), 150))
}
