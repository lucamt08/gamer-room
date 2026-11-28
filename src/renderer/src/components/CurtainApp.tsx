// Interface du RIDEAU des transitions (fenêtre « #curtain », voir main/curtain.ts).
// Il couvre l'écran pendant qu'on passe du hub au jeu (écran de chargement) et du jeu au hub
// (« Retour à Gamer Room… »). Pendant la partie, il reste figé derrière le jeu.
//
// Pendant le chargement, c'est lui qui a la main : A (ou Entrée) = « Afficher le launcher », comme avant
// sur l'écran de chargement du hub. Pas d'« Annuler » à la manette : un appui par erreur sur B fermerait
// le jeu en plein démarrage (le bouton reste cliquable à la souris).
import { useEffect, useState } from 'react'
import type { CurtainContent, InstallProgress, RunningState } from '@shared/types'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import type { NavAction } from '../input/actions'
import { useGamepad } from '../input/useGamepad'
import { useKeyboard } from '../input/useKeyboard'
import { usePaintAck } from '../usePaintAck'
import LoadingScreen from './LoadingScreen'

export default function CurtainApp() {
  const [content, setContent] = useState<CurtainContent | null>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  const [installProgress, setInstallProgress] = useState<InstallProgress>({})

  useEffect(() => {
    const stopContent = window.api.onCurtainContent(setContent)
    const stopRunning = window.api.onRunningState(setRunning)
    const stopProgress = window.api.onInstallProgress(setInstallProgress)
    return () => {
      stopContent()
      stopRunning()
      stopProgress()
    }
  }, [])

  // Le processus principal attend que ce contenu soit à l'écran avant de faire le fondu
  usePaintAck(content?.paintId)

  // Écran de chargement « en direct » : il suit les étapes du lancement
  const live = content?.mode === 'launch' && running.running
  const phase = live ? running.phase : 'closing'
  // Jeu à jour pendant le lancement (vrai nom, jaquette trouvés en route)
  const game = (live && running.game?.id === content?.game?.id ? running.game : null) ?? content?.game ?? undefined

  const onAction = (action: NavAction): void => {
    if (action === 'confirm' && phase !== 'closing' && phase !== 'flawless') window.api.showLauncher()
  }
  useKeyboard(onAction, live)
  useGamepad(onAction, live, {
    speed: DEFAULT_SCROLL_SETTINGS.gamepadSpeed,
    acceleration: DEFAULT_SCROLL_SETTINGS.gamepadAcceleration
  })

  if (!content) return null
  return (
    <LoadingScreen
      game={game}
      phase={phase}
      waiting={live ? running.waiting : undefined}
      downloadPercent={live && game ? installProgress[game.id] : undefined}
      text={content.mode === 'resume' ? `Reprise de ${game?.name ?? 'ton jeu'}…` : undefined}
      still={content.still}
      onTop
      onCancel={() => window.api.killGame()}
    />
  )
}
