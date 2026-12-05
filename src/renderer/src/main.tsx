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
import GameOverlay from './components/GameOverlay'
import CurtainApp from './components/CurtainApp'
import PanelMask from './components/PanelMask'
import '@fontsource-variable/outfit' // police de l'interface, rangée dans l'appli (marche sans Internet)
import './theme/theme' // pose tout de suite les couleurs de la dernière palette choisie
import { watchMorphTriggers } from './components/morph'
import { initPointerVisibility } from './input/pointerVisibility'
import './styles.css'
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

/**
 * Le hub existe en deux styles (Paramètres → Apparence → Style du hub) : App.tsx = la DA d'origine (étagère 3D),
 * AppConsole.tsx = la nouvelle DA de test (accueil en sections). Le choix est lu avant d'afficher quoi que ce soit.
 */
async function hubStyle(): Promise<'classic' | 'console'> {
  if (!isHub) return 'classic'
  try {
    return (await window.api.getSettings()).homeStyle === 'console' ? 'console' : 'classic'
  } catch {
    return 'classic'
  }
}

// Le hub attend que l'écran de lancement soit parti (voir introStarted dans intro/introBoot.ts)
void Promise.all([introStarted, hubStyle()]).then(([, style]) => {
  // Pour les styles propres à la nouvelle DA (home/home.css)
  if (style === 'console') document.documentElement.classList.add('hub-console')
  const hub = style === 'console' ? <AppConsole /> : <App />
  createRoot(document.getElementById('root')!).render(
    <StrictMode>{isOverlay ? <GameOverlay /> : isCurtain ? <CurtainApp /> : isPanelMask ? <PanelMask /> : hub}</StrictMode>
  )
})
