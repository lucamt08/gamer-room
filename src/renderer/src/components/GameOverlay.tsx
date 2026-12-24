// Le menu en jeu (appui long sur le bouton Xbox / PS) : il s'affiche dans sa propre fenêtre transparente, par-dessus le jeu
// ou par-dessus le hub (main/gameOverlay.ts). Ce fichier choisit lequel montrer, selon la DA :
//  - DA principale : « Le volet » ou « Un seul trait », au choix dans les Paramètres (gamemenu/GameMenu.tsx) ;
//  - les trois autres DA : le panneau de verre à droite (OverlayPanel.tsx).
import type { ReactElement } from 'react'
import GameMenu from '../gamemenu/GameMenu'
import { useLook } from '../theme/look'
import OverlayPanel from './OverlayPanel'

export default function GameOverlay(): ReactElement {
  return useLook().style === 'classic' ? <GameMenu /> : <OverlayPanel />
}
