// Point d'entrée de l'interface React.
// La même interface sert à deux fenêtres :
//  - le hub (adresse normale) ;
//  - le menu en jeu (adresse qui finit par « #overlay », voir main/gameOverlay.ts) ;
//  - le rideau des transitions (« #curtain », voir main/curtain.ts) ;
//  - le masque posé sur la fenêtre du panneau des fenêtres (« #panel-mask », voir main/panelMask.ts).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AppConsole from './AppConsole'
import type { HubVariant } from './home/homeProps'
import GameOverlay from './components/GameOverlay'
import CurtainApp from './components/CurtainApp'
import PanelMask from './components/PanelMask'
import '@fontsource-variable/outfit' // police de l'interface, rangée dans l'appli (marche sans Internet)
import './theme/theme' // pose tout de suite les couleurs de la dernière palette choisie
import { applyLook, lookOf } from './theme/look' // …et la DA choisie, avec son fond (classes sur <html>)
import { watchMorphTriggers } from './components/morph'
import { initPointerVisibility } from './input/pointerVisibility'
import './styles.css'
// Les DA de test : leurs fonds, leurs fenêtres, leur rideau et leurs transitions (APRÈS styles.css : à force
// égale, ce sont eux qui gagnent)
import './theme/da-backgrounds.css'
import './theme/da-windows.css'
import './theme/da-curtain.css'
import './theme/da-transitions.css'
import { introStarted } from './intro/introBoot'

watchMorphTriggers()
// Souris cachée à la manette, dans toutes les fenêtres à la fois (voir input/pointerVisibility.ts)
initPointerVisibility()

const isOverlay = window.location.hash === '#overlay'
// Le menu en jeu a un fond transparent : on voit le jeu derrière
if (isOverlay) document.documentElement.classList.add('overlay-window')

const isCurtain = window.location.hash === '#curtain'
// Le masque aussi a un fond transparent : on voit la fenêtre du launcher dans son « trou »
const isPanelMask = window.location.hash === '#panel-mask'
if (isPanelMask) document.documentElement.classList.add('overlay-window')

const isHub = !isOverlay && !isCurtain && !isPanelMask

/** Les styles du hub affichés par AppConsole.tsx (les autres valeurs, ou une valeur inconnue : App.tsx). */
const CONSOLE_STYLES: readonly HubVariant[] = ['console', 'cinema', 'pop']

/**
 * Le hub existe en plusieurs styles (Paramètres → Apparence → Style du hub) : App.tsx = la DA d'origine (étagère
 * 3D) ; AppConsole.tsx = les DA de test : la « Nouvelle DA » (accueil en sections), « Cinéma » et « Pop ».
 * Le choix est lu avant d'afficher quoi que ce soit.
 */
async function hubStyle(): Promise<'classic' | HubVariant> {
  if (!isHub) return 'classic'
  try {
    const settings = await window.api.getSettings()
    // (retenu aussi pour le rideau, qui est une autre fenêtre : voir theme/look.ts)
    applyLook(lookOf(settings))
    return CONSOLE_STYLES.find((s) => s === settings.homeStyle) ?? 'classic'
  } catch {
    return 'classic'
  }
}

// Le hub attend que l'écran de lancement soit parti (voir introStarted dans intro/introBoot.ts)
void Promise.all([introStarted, hubStyle()]).then(([, style]) => {
  // Pour les styles propres à ces DA (home/home.css, cinema/cinema.css, pop/pop.css)
  if (style !== 'classic') document.documentElement.classList.add('hub-console')
  const hub = style === 'classic' ? <App /> : <AppConsole variant={style} />
  createRoot(document.getElementById('root')!).render(
    <StrictMode>{isOverlay ? <GameOverlay /> : isCurtain ? <CurtainApp /> : isPanelMask ? <PanelMask /> : hub}</StrictMode>
  )
})
