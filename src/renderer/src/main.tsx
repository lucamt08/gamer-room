// Point d'entrée de l'interface React.
// La même interface sert à deux fenêtres :
//  - le hub (adresse normale) ;
//  - le menu en jeu (adresse qui finit par « #overlay », voir main/gameOverlay.ts) ;
//  - le rideau des transitions (« #curtain », voir main/curtain.ts) ;
//  - le masque posé sur la fenêtre du panneau des fenêtres (« #panel-mask », voir main/panelMask.ts) ;
//  - la fenêtre cachée de la partie vocale (« #voice », voir main/social/voiceWindow.ts) : aucun affichage, juste le son ;
//  - la notification par-dessus le jeu : partie vocale, jeu installé (« #toast », voir main/toastWindow.ts) ;
//  - le clavier virtuel de la manette pour la fenêtre du panneau (« #panel-keyboard », voir main/panelKeyboard.ts).
import { useLanguage } from './i18n/language' // (en premier : la langue et ses textes, avant tout affichage)
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AppConsole from './AppConsole'
import type { HubVariant } from './home/homeProps'
import GameOverlay from './components/GameOverlay'
import CurtainApp from './components/CurtainApp'
import PanelMask from './components/PanelMask'
import ToastWindow from './components/ToastWindow'
import PanelKeyboard from './components/PanelKeyboard'
import '@fontsource-variable/outfit' // police de l'interface, rangée dans l'appli (marche sans Internet)
import './theme/theme' // pose tout de suite les couleurs de la dernière palette choisie
import { applyLook, lookOf } from './theme/look' // …et la DA choisie, avec son fond (classes sur <html>)
import { watchMorphTriggers } from './components/morph'
import { watchGlass } from './theme/glassGuard'
import { initPointerVisibility } from './input/pointerVisibility'
import './styles.css'
// Les DA de test : leurs fonds, leurs fenêtres, leur rideau et leurs transitions (APRÈS styles.css : à force
// égale, ce sont eux qui gagnent)
import './theme/da-backgrounds.css'
import './theme/da-windows.css'
import './theme/da-surfaces.css' // (menu en jeu, menu rapide, vitrine des fenêtres des autres programmes, clavier…)
import './theme/da-curtain.css'
import './theme/da-transitions.css'
// La DA principale, telle que choisie dans la maquette (titres, boutons, fenêtres en volet… : en dernier)
import './theme/da-classic.css'
import './theme/fonts-by-language.css' // (après da-classic.css : il change sa police des titres)
import './theme/action-row.css'
import './theme/action-words.css'
// L'élément choisi DANS un panneau (tiroir, liste, onglets) : la même règle dans les quatre DA (après elles toutes)
import './theme/in-panel.css'
// Quelle couleur va où : une couleur par rôle de bouton (après tous les autres : il change la valeur de --accent)
import './theme/roles.css'
import { introStarted } from './intro/introBoot'
import { startVoiceEngine } from './voice/voiceEngine'
import { startClipRecorder } from './clips/clipRecorder'
import { answerHubSizeRequests } from './hubZoom/hubResized'

watchMorphTriggers()
// En développement : signale dans la console tout verre qui ne peut pas flouter (voir theme/glassGuard.ts)
watchGlass()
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
// Le clavier du panneau aussi : seul le clavier se voit, posé par-dessus la fenêtre de l'autre programme
const isPanelKeyboard = window.location.hash === '#panel-keyboard'
if (isPanelMask || isToast || isPanelKeyboard) document.documentElement.classList.add('overlay-window')

// Fenêtre de la voix : rien à afficher, seulement le moteur du son
const isVoice = window.location.hash === '#voice'
if (isVoice) startVoiceEngine()
// Fenêtre des clips : rien à afficher non plus, elle filme l'écran du jeu (main/clips/clipWindow.ts)
const isClips = window.location.hash === '#clips'
if (isClips) startClipRecorder()

const isHub = !isOverlay && !isCurtain && !isPanelMask && !isToast && !isVoice && !isClips && !isPanelKeyboard
// Le hub passe en plein écran (F11) : il prévient quand il est redessiné en grand (main/hubZoom.ts)
if (isHub) answerHubSizeRequests()

/** Les styles du hub affichés par AppConsole.tsx (les autres valeurs, ou une valeur inconnue : App.tsx). */
const CONSOLE_STYLES: readonly HubVariant[] = ['console', 'cinema', 'pop']

/**
 * Le hub existe en plusieurs styles (Paramètres › Allure › « Les trois autres styles ») : App.tsx = la DA d'origine (étagère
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
  if (isVoice || isClips) return
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Root style={style} />
    </StrictMode>
  )
})

/** Ce que montre cette fenêtre. Tout est redessiné quand la langue change (i18n/language.ts). */
function Root({ style }: { style: 'classic' | HubVariant }) {
  useLanguage()
  if (isOverlay) return <GameOverlay />
  if (isCurtain) return <CurtainApp />
  if (isPanelMask) return <PanelMask />
  if (isToast) return <ToastWindow />
  if (isPanelKeyboard) return <PanelKeyboard />
  return style === 'classic' ? <App /> : <AppConsole variant={style} />
}
