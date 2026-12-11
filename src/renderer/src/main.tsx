// Point d'entrée de l'interface React.
// La même interface sert à deux fenêtres :
//  - le hub (adresse normale) ;
//  - le menu en jeu (adresse qui finit par « #overlay », voir main/gameOverlay.ts) ;
//  - le rideau des transitions (« #curtain », voir main/curtain.ts) ;
//  - le masque posé sur la fenêtre du panneau des fenêtres (« #panel-mask », voir main/panelMask.ts) ;
//  - la fenêtre cachée de la partie vocale (« #voice », voir main/social/voiceWindow.ts) : aucun affichage, juste le son ;
//  - la notification de la partie vocale par-dessus le jeu (« #toast », voir main/social/partyToast.ts).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import GameOverlay from './components/GameOverlay'
import CurtainApp from './components/CurtainApp'
import PanelMask from './components/PanelMask'
import PartyToast from './components/PartyToast'
import '@fontsource-variable/outfit' // police de l'interface, rangée dans l'appli (marche sans Internet)
import './theme/theme' // pose tout de suite les couleurs de la dernière palette choisie
import { watchMorphTriggers } from './components/morph'
import { initPointerVisibility } from './input/pointerVisibility'
import './styles.css'
import { introStarted } from './intro/introBoot'
import { startVoiceEngine } from './voice/voiceEngine'

watchMorphTriggers()
// Souris cachée à la manette, dans toutes les fenêtres à la fois (voir input/pointerVisibility.ts)
initPointerVisibility()

const isOverlay = window.location.hash === '#overlay'
// Le menu en jeu a un fond transparent : on voit le jeu derrière
if (isOverlay) document.documentElement.classList.add('overlay-window')

const isCurtain = window.location.hash === '#curtain'
// Le masque aussi a un fond transparent : on voit la fenêtre du launcher dans son « trou »
const isPanelMask = window.location.hash === '#panel-mask'
// La notification aussi : seule sa petite carte se voit
const isToast = window.location.hash === '#toast'
if (isPanelMask || isToast) document.documentElement.classList.add('overlay-window')

// Fenêtre de la voix : rien à afficher, seulement le moteur du son
const isVoice = window.location.hash === '#voice'
if (isVoice) startVoiceEngine()

// Le hub attend que l'écran de lancement soit parti (voir introStarted dans intro/introBoot.ts)
void introStarted.then(() =>
  isVoice ? undefined : createRoot(document.getElementById('root')!).render(
    <StrictMode>{isOverlay ? <GameOverlay /> : isCurtain ? <CurtainApp /> : isPanelMask ? <PanelMask /> : isToast ? <PartyToast /> : <App />}</StrictMode>
  )
)
