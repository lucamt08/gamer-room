// Point d'entrée de l'interface React.
// La même interface sert à deux fenêtres :
//  - le hub (adresse normale) ;
//  - le menu en jeu (adresse qui finit par « #overlay », voir main/gameOverlay.ts) ;
//  - le rideau des transitions (« #curtain », voir main/curtain.ts).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import GameOverlay from './components/GameOverlay'
import CurtainApp from './components/CurtainApp'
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

// Le hub attend que l'écran de lancement soit parti (voir introStarted dans intro/introBoot.ts)
void introStarted.then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>{isOverlay ? <GameOverlay /> : isCurtain ? <CurtainApp /> : <App />}</StrictMode>
  )
)
