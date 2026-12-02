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
import { initPointerVisibility } from './input/pointerVisibility'
import './styles.css'

// Souris cachée à la manette, dans toutes les fenêtres à la fois (voir input/pointerVisibility.ts)
initPointerVisibility()

const isOverlay = window.location.hash === '#overlay'
// Le menu en jeu a un fond transparent : on voit le jeu derrière
if (isOverlay) document.documentElement.classList.add('overlay-window')

const isCurtain = window.location.hash === '#curtain'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isOverlay ? <GameOverlay /> : isCurtain ? <CurtainApp /> : <App />}</StrictMode>
)
