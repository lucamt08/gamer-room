// Interface du RIDEAU des transitions (fenêtre « #curtain », voir main/curtain.ts).
// Il couvre l'écran pendant qu'on passe du hub au jeu (écran de chargement) et du jeu au hub
// (« Retour à Gamer Room… »). Pendant la partie, il reste figé derrière le jeu.
//
// Pendant le chargement, c'est lui qui a la main : A (ou Entrée) = « Afficher le launcher », comme avant
// sur l'écran de chargement du hub. Pas d'« Annuler » à la manette : un appui par erreur sur B fermerait
// le jeu en plein démarrage (le bouton reste cliquable à la souris).
//
// Une fenêtre d'un autre programme à montrer pendant le lancement (le launcher, une question qui bloque le
// lancement) s'affiche dans le même panneau que dans le hub (LauncherPanel.tsx, voir main/launcherEmbed.ts).
// B / Échap le referme (s'il peut l'être : une question, il faut y répondre).
import { useEffect, useState } from 'react'
import type { CurtainContent, Game, InstallProgress, RunningState } from '@shared/types'
import { storeName } from '@shared/launch'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import type { NavAction } from '../input/actions'
import { useGamepad } from '../input/useGamepad'
import { useKeyboard } from '../input/useKeyboard'
import { usePaintAck } from '../usePaintAck'
import LoadingScreen from './LoadingScreen'
import LauncherPanel, { useLauncherPanel } from './LauncherPanel'

/** Texte à la place des étapes du lancement (reprise du jeu, ouverture du launcher pour une installation). */
function curtainText(content: CurtainContent, game: Game | undefined): string | undefined {
  if (content.text) return content.text
  if (content.mode === 'resume') return `Reprise de ${game?.name ?? 'ton jeu'}…`
  if (content.mode === 'launcher') return `Ouverture de ${game ? storeName(game) : 'du launcher'}…`
  return undefined
}

export default function CurtainApp() {
  const [content, setContent] = useState<CurtainContent | null>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  const [installProgress, setInstallProgress] = useState<InstallProgress>({})
  const shownPanel = useLauncherPanel()
  const panel = shownPanel && !shownPanel.closing ? shownPanel.state : null

  useEffect(() => {
    const stopContent = window.api.onCurtainContent(setContent)
    const stopRunning = window.api.onRunningState(setRunning)
    const stopProgress = window.api.onInstallProgress(setInstallProgress)
    window.api.getInstallProgress().then(setInstallProgress) // (déjà en cours à l'ouverture)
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
    // Panneau ouvert : seul « retour » compte (s'il peut être fermé)
    if (panel) {
      if (action === 'back' && panel.canClose) window.api.closeLauncherPanel()
      return
    }
    if (action === 'confirm' && phase !== 'closing' && phase !== 'flawless') window.api.showLauncher()
  }
  useKeyboard(onAction, live)
  useGamepad(onAction, live, {
    speed: DEFAULT_SCROLL_SETTINGS.gamepadSpeed,
    acceleration: DEFAULT_SCROLL_SETTINGS.gamepadAcceleration
  })

  if (!content) return null
  return (
    <>
      <LoadingScreen
        game={game}
        phase={phase}
        waiting={live ? running.waiting : undefined}
        downloadPercent={live && game ? installProgress[game.id] : undefined}
        storeUpdating={live && !!running.storeUpdating}
        text={curtainText(content, game)}
        still={content.still}
        onTop
        onCancel={() => (content.mode === 'launcher' ? window.api.closeLauncherPanel() : window.api.killGame())}
      />
      {shownPanel && <LauncherPanel state={shownPanel.state} closing={shownPanel.closing} />}
      {/* Noir avant que le jeu passe devant (voir CurtainContent.dark) */}
      {content.dark && <div className="curtain-dark" />}
    </>
  )
}
