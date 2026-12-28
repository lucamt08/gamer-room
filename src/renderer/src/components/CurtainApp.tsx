// Interface du RIDEAU des transitions (fenêtre « #curtain », voir main/curtain.ts).
// Il couvre l'écran pendant qu'on passe du hub au jeu (écran de chargement) et du jeu au hub
// (« Retour à Gamer Room… »). Pendant la partie, il reste figé derrière le jeu.
//
// Pendant le chargement, c'est lui qui a la main : A (ou Entrée) = « Afficher le launcher », comme avant
// sur l'écran de chargement du hub. B (ou Échap) = « Annuler », SEULEMENT tant que le jeu n'a pas démarré :
// un launcher attend le joueur (phase 'launcher', ou « le launcher attend sûrement quelque chose »). Il n'y a
// alors rien à perdre. Une fois le jeu en train de charger, B ne fait rien : un appui par erreur fermerait le
// jeu en plein démarrage (le bouton « Annuler » reste cliquable à la souris).
// Le magasin met le jeu à jour avant de le lancer : B = « Retour au hub », la mise à jour continue sans nous.
//
// Une fenêtre d'un autre programme à montrer pendant le lancement (le launcher, une question qui bloque le
// lancement) s'affiche dans le même panneau que dans le hub (LauncherPanel.tsx, voir main/launcherEmbed.ts).
// B / Échap le referme ; si le jeu ne peut pas démarrer sans elle (une question, ses réglages), le lancement est annulé. Une petite
// question est posée par Gamer Room lui-même (QuestionCard.tsx) : elle prend alors les touches, et B annule aussi le lancement.
//
// Le rideau suit la DA choisie (theme/look.ts) : DA d'origine = la lampe à lave et LoadingScreen.tsx ; DA de test
// (« Nouvelle DA », « Cinéma », « Pop ») = leur propre fond, sans lave, et DaLoadingScreen.tsx.
//
// Une autre animation de lancement est choisie dans les Paramètres (« Le trait », « Le titre »…) : c'est elle qui tient
// le rideau, avec sa propre page (film/curtain/). Tout ce qui est ci-dessous reste la page d'origine, et sert aussi quand
// l'animation ne peut pas se jouer.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { CurtainContent, Game, InstallProgress, RunningState } from '@shared/types'
import { t } from '@shared/i18n'
import { storeName } from '@shared/launch'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import type { NavAction } from '../input/actions'
import { useGamepad } from '../input/useGamepad'
import { useKeyboard } from '../input/useKeyboard'
import { usePaintAck } from '../usePaintAck'
import LoadingScreen, { phaseText } from './LoadingScreen'
import LavaBackground from '../lava/LavaBackground'
import { useBlurredCover } from './LaunchBackdrop'
import LaunchSlit, { LaunchIris } from './LaunchSlit'
import DaLoadingScreen from './DaLoadingScreen'
import { useLook } from '../theme/look'
import { prepareBlurredCover } from '../blurredCover'
import LauncherPanel from './LauncherPanel'
import type { PanelActionRef } from './InstallCard'
import { useLauncherPanel } from './useLauncherPanel'
import { useFilmStyle } from '../film/choice'
import CurtainFilm from '../film/curtain/CurtainFilm'
import { curtainDirector, listenToCues, NOTHING, type CurtainShow } from '../film/curtain/director'

/** Durée du fondu de sortie du noir (comme FADE_MS de main/curtain.ts et .curtain-dark-out). */
const DARK_FADE_MS = 220

/** Texte à la place des étapes du lancement (reprise du jeu, ouverture du launcher pour une installation). */
function curtainText(content: CurtainContent, game: Game | undefined): string | undefined {
  if (content.text) return content.text
  if (content.mode === 'resume') return game ? t('Reprise de {jeu}…', { jeu: game.name }) : t('Reprise de ton jeu…')
  if (content.mode === 'launcher') return game ? t('Ouverture de {magasin}…', { magasin: storeName(game) }) : t('Ouverture du launcher…')
  return undefined
}

export default function CurtainApp() {
  const [content, setContent] = useState<CurtainContent | null>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  const [installProgress, setInstallProgress] = useState<InstallProgress>({})
  // La DA choisie et son fond (le hub les retient, le rideau est prévenu : voir theme/look.ts)
  const look = useLook()
  const styled = look.style !== 'classic'
  const shownPanel = useLauncherPanel(false)
  const panel = shownPanel && !shownPanel.closing ? shownPanel.state : null
  // Dernière fois qu'un panneau était affiché (voir onAction : B juste après sa fermeture)
  const panelSeenAt = useRef(0)
  /** Les touches et la manette, pour la question posée dans le panneau */
  const panelActionRef: PanelActionRef = useRef(null)
  if (shownPanel) panelSeenAt.current = Date.now()

  // L'animation choisie, et si c'est elle qui tient le rideau en ce moment
  const filmStyle = useFilmStyle()
  const [film, setFilm] = useState<CurtainShow>(NOTHING)
  const showFilm = useCallback((show: CurtainShow) => {
    // (tout de suite dans la page : le processus principal attend que ce soit dessiné)
    flushSync(() => {
      setFilm(show)
      if (show.held) setContent(null)
    })
  }, [])
  useEffect(() => listenToCues(), [])

  useEffect(() => {
    const stopContent = window.api.onCurtainContent((next) => {
      curtainDirector.drop()
      setContent(next)
    })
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

  // Le noir vient de s'enlever : on le garde le temps de son fondu de sortie (.curtain-dark-out)
  const dark = !!content?.dark
  const [darkLeaving, setDarkLeaving] = useState(false)
  const wasDark = useRef(false)
  // useLayoutEffect, PAS useEffect : il passe AVANT que l'écran soit redessiné. Avec useEffect, une image partait à
  // l'écran entre « le noir est enlevé » et « le fondu de sortie démarre » : l'écran « Retour à Gamer Room… »
  // apparaissait en pleine lumière pendant 1/60 s, puis redevenait noir pour son fondu (flash vu par le robot testeur).
  useLayoutEffect(() => {
    const leaving = wasDark.current && !dark
    wasDark.current = dark
    setDarkLeaving(leaving)
    if (!leaving) return
    const timer = setTimeout(() => setDarkLeaving(false), DARK_FADE_MS)
    return () => clearTimeout(timer)
  }, [dark])

  // Écran de chargement « en direct » : il suit les étapes du lancement
  const live = (film.held ? film.waiting : content?.mode === 'launch') && running.running
  const phase = live ? running.phase : 'closing'
  // Jeu à jour pendant le lancement (vrai nom, jaquette trouvés en route)
  const game = (live && (film.held || running.game?.id === content?.game?.id) ? running.game : null) ?? content?.game ?? undefined

  const waits = live ? running.waiting : undefined
  // Steam met le jeu à jour (en %)… sauf s'il est lancé tel quel ; ou un autre magasin, qui ne donne pas de pourcentage
  const downloading = live && game && !running.asIs ? installProgress[game.id] : undefined
  const updating = (downloading !== undefined || (live && !!running.storeUpdating)) && phase !== 'playing' && phase !== 'closing'
  const backCancels = live && (phase === 'launcher' || waits !== undefined || updating)
  // (Pendant la mise à jour d'un jeu Steam, aucune fenêtre n'est à montrer : le joueur en suit l'avancement ici)
  const canShowLauncher = phase !== 'flawless' && !(downloading !== undefined && game?.launchKind === 'steam' && !waits)

  const onAction = (action: NavAction): void => {
    // Panneau ouvert : seul « retour » compte (s'il peut être fermé)
    if (panel) {
      if (panel.question) panelActionRef.current?.(action)
      else if (action === 'back' && panel.canClose) window.api.closeLauncherPanel()
      return
    }
    if (action === 'confirm' && phase !== 'closing' && canShowLauncher) window.api.showLauncher()
    // (Voir en haut du fichier : seulement quand le jeu n'a pas démarré)
    // Pas dans la seconde qui suit la fermeture du panneau : le B qui l'a fermé (lu aussi par le processus
    // principal, voir panelGamepad.ts) ne doit pas annuler le lancement en plus
    const justClosedPanel = Date.now() - panelSeenAt.current < 1_000
    if (action === 'back' && !justClosedPanel && backCancels) window.api.killGame()
  }
  useKeyboard(onAction, live)
  useGamepad(onAction, live, {
    speed: DEFAULT_SCROLL_SETTINGS.gamepadSpeed,
    acceleration: DEFAULT_SCROLL_SETTINGS.gamepadAcceleration
  })

  // La lave du rideau est créée UNE fois (au démarrage de l'appli, avec le shader déjà préparé) et ne disparaît plus :
  // l'écran de chargement s'affiche par-dessus. Elle ne se dessine QUE quand le rideau est vraiment visible :
  // pas avant son premier affichage, pas figée derrière le jeu (still), pas sous le noir (dark), pas caché.
  const [visible, setVisible] = useState(document.visibilityState === 'visible')
  useEffect(() => {
    const update = (): void => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  // Lancement : la jaquette floutée recouvre l'écran (LaunchBackdrop.tsx). Elle est préparée dès le clic sur « Jouer »
  // (l'état du lancement arrive ici tout de suite), pendant l'animation du hub : prête quand le rideau apparaît.
  const launchCoverFile = (running.running && running.game?.coverFile) || undefined
  useEffect(() => {
    if (launchCoverFile) void prepareBlurredCover(launchCoverFile)
  }, [launchCoverFile])
  const backdropFile = ((content?.mode === 'launch' || styled) && game?.coverFile) || undefined
  const backdropReady = !!useBlurredCover(backdropFile)
  // (sous la jaquette floutée, la lave ne se voit pas : elle ne se dessine pas, la carte graphique se repose)
  // « Reprendre le jeu » : le rideau est tout noir (voir plus bas), la lave ne se dessine pas non plus
  const resuming = content?.mode === 'resume'
  const lavaDrawing = visible && !!content && !content.still && !content.dark && !backdropReady && !resuming
  // DA de test : pas de lampe à lave du tout, le fond de la DA (immobile, dessiné en CSS : theme/da-curtain.css)
  const lava = styled ? (
    <div className="curtain-da-background" aria-hidden="true" />
  ) : (
    <div className="curtain-lava">
      <LavaBackground active={lavaDrawing} motion="normal" game={game} launching={!!content} instant warm />
    </div>
  )
  // (jeu fini : son nom reste celui du dernier état reçu)
  const lastGame = useRef<Game | undefined>(undefined)
  if (running.game) lastGame.current = running.game
  const name = lastGame.current?.name
  // (jeu trouvé, le rideau va s'ouvrir : le texte ne change pas juste avant de partir)
  const waitingText = useRef('')
  if (phase !== 'playing') waitingText.current = phaseText(game, phase, waits, downloading, live && !!running.storeUpdating)
  // (toujours dans la page, prête à prendre la suite du hub ; elle ne se voit que quand elle tient le rideau)
  const filmPage = filmStyle && (
    <CurtainFilm
      show={film}
      onShow={showFilm}
      text={
        film.text === 'closed' && name ? t("{jeu} s'est fermé", { jeu: name })
        : phase === 'closing' && name ? t('Fermeture de {jeu}…', { jeu: name })
        : waitingText.current
      }
      percent={downloading}
      asks={waits === 'launcher' || waits === 'login'}
      backCancels={backCancels}
      updating={updating}
      canCancel={live && phase !== 'closing'}
      canShowLauncher={canShowLauncher}
      covered={!!shownPanel?.state.ready}
    />
  )
  // La fenêtre d'un autre programme, ou sa question : la même quelle que soit l'animation
  const launcherPanel = shownPanel && (
    <LauncherPanel
      key={shownPanel.state.id}
      panel={shownPanel}
      games={game && [game]}
      actionRef={panelActionRef}
      onCancelLaunch={() => window.api.killGame()}
    />
  )
  if (!content) {
    return (
      <>
        {lava}
        {filmPage}
        {film.held && launcherPanel}
      </>
    )
  }
  // « Reprendre le jeu » : NOIR ABSOLU, comme la fin de l'animation du hub (RESUME_TIMELINE). Le rideau apparaît sur
  // ce noir (passage invisible), puis le jeu passe devant. Pas de lave à recopier : elle « se téléportait »
  // (docs/decisions/0015-…).
  if (resuming) {
    return (
      <>
        {lava}
        {filmPage}
        <div className="curtain-black" />
      </>
    )
  }
  return (
    <>
      {lava}
      {filmPage}
      {styled ? (
        <DaLoadingScreen
          key={`da:${content.mode}:${content.game?.id ?? ''}`}
          look={look}
          opening={content.mode === 'launch'}
          backdrop={backdropReady ? backdropFile : undefined}
          game={game}
          phase={phase}
          waiting={waits}
          downloadPercent={downloading}
          storeUpdating={live && !!running.storeUpdating}
          canShowLauncher={canShowLauncher}
          cancelLabel={updating ? t('Retour au hub') : t('Annuler')}
          backCancels={backCancels}
          text={curtainText(content, game)}
          still={content.still}
          onCancel={() => (content.mode === 'launcher' ? window.api.closeLauncherPanel() : window.api.killGame())}
        />
      ) : (
      <LoadingScreen
        // (nouvel écran à chaque lancement et à chaque retour). ⚠️ Clé DIFFÉRENTE de celle de LaunchSlit ci-dessous :
        // deux éléments voisins avec la même clé, React se trompe et garde l'ancien écran (on voyait « Lancement du
        // jeu… » et « Retour à Gamer Room… » l'un sur l'autre)
        key={`ecran:${content.mode}:${content.game?.id ?? ''}`}
        backdrop={backdropReady ? backdropFile : undefined}
        game={game}
        phase={phase}
        waiting={waits}
        downloadPercent={downloading}
        storeUpdating={live && !!running.storeUpdating}
        canShowLauncher={canShowLauncher}
        cancelLabel={updating ? t('Retour au hub') : t('Annuler')}
        backCancels={backCancels}
        text={curtainText(content, game)}
        still={content.still}
        lava
        contentKey={content}
        onTop
        onCancel={() => (content.mode === 'launcher' ? window.api.closeLauncherPanel() : window.api.killGame())}
      />
      )}
      {/* Lancement : l'écran commence noir, puis une fente s'ouvre au milieu (même clé : rejouée à chaque lancement).
          DA Pop : le noir s'ouvre en rond. */}
      {content.mode === 'launch' &&
        (look.style === 'pop' ? (
          <LaunchIris key={`rond:${content.game?.id ?? ''}`} />
        ) : (
          <LaunchSlit key={`fente:${content.game?.id ?? ''}`} />
        ))}
      {launcherPanel}
      {/* Noir avant que le jeu passe devant (voir CurtainContent.dark) */}
      {content.dark && <div className="curtain-dark" />}
      {/* …et qui s'efface en fondu quand le jeu disparaît (voir syncBackdrop dans main/curtain.ts) */}
      {!content.dark && darkLeaving && <div className="curtain-dark curtain-dark-out" />}
    </>
  )
}
