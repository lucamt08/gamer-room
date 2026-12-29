// Point d'entrée du processus principal (main) : c'est le premier code exécuté.
// Il crée la fenêtre du hub et branche tous les modules.

import './testProfile' // (en tout premier : choisit le dossier des données pendant les tests du robot)
import { app, globalShortcut } from 'electron'
import { IPC } from '@shared/ipc'
import { registerCoverSchemeAsPrivileged, handleCoverProtocol } from './covers'
import { registerIpcHandlers } from './ipc'

import { getSettings } from './settings'
import { registerKillShortcut } from './shortcuts'
import { initUpdater } from './updater'
import { fixLauncherNamesAtStartup } from './launchLearning'
import { fillMissingCovers } from './coverCatchUp'
import type { Game } from '@shared/types'
import { createHub, onHubClosed, sendToHub, showHub } from './hub'
import { sendToHubAndMenu } from './toWindows'
import { openHubFullscreen, startHubZoom } from './hubZoom'
import { createCurtain, sendToCurtain } from './curtain'
import { applyBackgroundMode, isBackgroundMode, refreshTray, startedHidden } from './background'
import { applyLanguage, onLanguageChange, registerLanguageIpc } from './appLanguage'
import { savePlaytimeNow, startPlaytimeTracker } from './playtimeTracker'
import { startSaves } from './saves/saves'
import { startSteamInstallWatcher } from './steamInstalls'
import { startEpicInstallWatcher } from './pcGames/epicInstalls'
import { startRiotInstallWatcher } from './pcGames/riotInstalls'
import { startBattleNetInstallWatcher } from './pcGames/battleNetInstalls'
import { startGameSizes } from './gameSizes'
import { startGuideButton } from './guideButton'
import { startPadRelay } from './padRelay'
import { startPanelGamepad } from './panelGamepad'
import { restoreCursorsAtStartup } from './padCursor'
import { applyControllerPriority } from './controllerPriority'
import { startTaskbarControl } from './taskbar'
import { startSplashGuard } from './splashGuard'
import { noteDownloads } from './launcherEmbed'
import { noteGameUpdated, startDownloads, watchLaunch } from './downloads/downloads'
import { announceReady } from './downloads/installedNotice'
import {
  closeOverlayOnStateChange,
  hideOverlay,
  isOverlayOpen,
  menuTakesHand,
  prepareOverlay,
  registerOverlayIpc,
  toggleOverlay
} from './gameOverlay'
import { initClips, onGameRunning } from './clips/clips'
import { getPlayingGame, initGameLauncher, isGameRunning, onceGameIsBack, openHubDuringGame, setGamePaused } from './gameLauncher'
import { stopNowPlaying } from './nowPlaying'
import { closeWebPlayers } from './webPlayers'
import { closeRadioPlayer, setOnRadioStart, stopRadio } from './radio'
import { pauseAppleWeb } from './appleMusicWeb'
import { startMusicVolume, stopMusicVolume } from './musicVolume'
import { listMediaApps } from './mediaApps'
import { pauseYtMusic, setOnYtMusicStart } from './ytMusic'
import { hasPendingInvite, noteGameChanged, startSocial, stopSocial } from './social/friends'
import { startTestBridge } from './testBridge'
import { startAccountSync } from './account/accountSync'

// Une seule instance du hub à la fois : si on le relance, on remet l'existant au premier plan.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

// Doit être fait AVANT que l'appli soit prête
registerCoverSchemeAsPrivileged()

// PC avec deux cartes graphiques (celle du processeur + une carte de jeu) : Windows donne souvent
// la plus faible aux applis normales, et l'étagère 3D rame. On demande la carte la plus puissante.
app.commandLine.appendSwitch('force_high_performance_gpu')

// Chromium arrête de dessiner une fenêtre qu'il croit cachée par une autre (« occlusion »). Or le hub doit se
// redessiner SOUS le rideau des transitions avant que celui-ci se lève (voir curtain.ts) : sinon on verrait
// son ancienne image. On coupe donc ce calcul. (Rien sur la carte graphique pour autant : le hub est caché
// pendant la partie, et l'étagère 3D s'arrête quand il n'a pas la main.)
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')

// Chromium fait apparaître toute fenêtre transparente en fondu, un quart de seconde (menu en jeu, rideau…), même quand les animations
// de Windows sont coupées. Nos fenêtres ont déjà leur propre entrée : le menu glissait, à moitié effacé, pendant ce fondu-là. Et le jeu
// figé se voyait au travers (curtainBacking.ts : il ralentit alors tout l'écran). Elles sont donc là d'un coup, entières.
app.commandLine.appendSwitch('wm-window-animations-disabled')

// Gamer Room relancée (raccourci, menu Démarrer…) alors qu'elle tourne déjà : on ouvre le hub
app.on('second-instance', () => showHub())

app.whenReady().then(async () => {
  // La langue avant tout le reste : la moindre fenêtre (ou le menu près de l'horloge) est déjà dans la bonne
  registerLanguageIpc()
  await applyLanguage()
  onLanguageChange(refreshTray)

  handleCoverProtocol()

  registerIpcHandlers()
  registerOverlayIpc()
  // Une seule musique à la fois : une radio met les autres en pause, YouTube Music aussi (et Apple Music : playAlone, ipc.ts)
  setOnRadioStart(() => {
    pauseYtMusic()
    void pauseAppleWeb()
  })
  setOnYtMusicStart(() => {
    void stopRadio()
    void pauseAppleWeb()
  })
  // Volume de la musique : curseur Musique + baisse douce dans le hub et pendant les bandes-annonces
  startMusicVolume()
  // Liste des applis de musique préparée tout de suite : la fenêtre Musique s'ouvrira sans attendre
  void listMediaApps()
  // Rideau des transitions (hub ↔ jeu) : créé tout de suite, caché, pour être prêt au premier lancement
  createCurtain()
  // Passage du hub en plein écran, et retour, en douceur (F11)
  startHubZoom()
  initClips()
  initGameLauncher((state) => {
    sendToHub(IPC.runningState, state)
    sendToCurtain(IPC.runningState, state)
    closeOverlayOnStateChange(state.running) // jeu fermé (ou lancé, si le menu était ouvert hors jeu) : on ferme le menu
    if (state.running && state.phase === 'playing') prepareOverlay() // (sa fenêtre, d'avance : il s'ouvrira tout de suite)
    onGameRunning(state.running) // clips : on filme la partie si le réglage est allumé (clips/clips.ts)
    watchLaunch(state.running && state.phase !== 'playing' && state.phase !== 'closing' ? state.gameId : null) // (% de sa mise à jour)
    noteGameChanged() // les amis voient à quoi on joue (social/friends.ts)
  }, menuTakesHand)
  initUpdater((status) => sendToHubAndMenu(IPC.updateStatus, status)) // (la ligne « Mises à jour » des Paramètres est aussi dans le menu sur le côté)
  // Amis et partie vocale : identité, présence auprès des amis, invitations (social/friends.ts)
  startSocial()
  // Compte Gamer Room (facultatif) : son coffre suit les amis et le pseudo (account/accountSync.ts)
  startAccountSync()

  // Jeux qui portent encore le nom de leur launcher : on cherche leur vrai nom une fois l'interface prête.
  // Ensuite (pas en même temps : même recherche), les jaquettes encore manquantes (coverCatchUp.ts).
  const fixNames = (): void => {
    const onUpdated = (game: Game): void => sendToHubAndMenu(IPC.gameUpdated, game)
    fixLauncherNamesAtStartup(onUpdated).finally(() => fillMissingCovers(onUpdated))
  }
  // Lancée par Windows au démarrage du PC : on reste discrète, près de l'horloge, sans ouvrir le hub
  if (startedHidden()) {
    fixNames()
  } else {
    createHub().webContents.once('did-finish-load', fixNames)
  }

  // Compteur de temps de jeu + icône près de l'horloge / démarrage avec Windows (si l'option est activée)
  startPlaytimeTracker((game) => sendToHubAndMenu(IPC.gameUpdated, game))
  // Sauvegardes : la liste de Ludusavi, et une copie à la fin de chaque partie (saves/saves.ts)
  startSaves()
  // Installé ou non, et la taille : un suivi par magasin
  const onInstallChanged = (game: Game): void => {
    sendToHubAndMenu(IPC.gameUpdated, game)
    noteGameUpdated(game) // (on l'a vu se télécharger, et il est prêt : sa petite notification)
  }
  startSteamInstallWatcher(onInstallChanged)
  startEpicInstallWatcher(onInstallChanged)
  startRiotInstallWatcher(onInstallChanged)
  startBattleNetInstallWatcher(onInstallChanged)
  startGameSizes((game) => sendToHubAndMenu(IPC.gameUpdated, game))
  // Et les téléchargements en cours, tous magasins confondus
  startDownloads({
    onDownloads: (downloads) => {
      sendToHub(IPC.downloads, downloads)
      noteDownloads(downloads) // (téléchargement lancé : le panneau du magasin se ferme, voir launcherEmbed.ts)
    },
    onProgress: (progress) => {
      sendToHubAndMenu(IPC.steamInstallProgress, progress) // (menu en jeu ; mises à jour en attente, ligne « Ce PC » du hub)
      sendToCurtain(IPC.steamInstallProgress, progress) // (% de la mise à jour sur l'écran de chargement)
    },
    onReady: announceReady
  })
  applyBackgroundMode()
  // Barre des tâches cachée pendant qu'on utilise Gamer Room (touche Windows pour la revoir)
  startTaskbarControl()
  startSplashGuard()

  // Bouton Guide (Xbox) / PS (PlayStation) de la manette. Priorité à Gamer Room : la Game Bar et Steam
  // ne réagissent plus à ce bouton tant que l'appli tourne (voir controllerPriority.ts)
  applyControllerPriority()
  // La manette dans les fenêtres des autres programmes montrées dans le panneau (souris, croix, boutons)
  restoreCursorsAtStartup() // (curseur façon console laissé par une session qui aurait planté)
  startPanelGamepad()
  // Les manettes PlayStation, lues ici, envoyées à l'interface (+ leur gyroscope pour le clavier virtuel)
  startPadRelay()
  const guideHandlers = {
    // Appui court : menu en jeu ouvert, on le ferme ; sinon on ouvre Gamer Room en plein écran.
    // En pleine partie, le hub affiche alors « Reprendre le jeu » à la place de « Jouer » (voir App.tsx).
    // (Pendant l'écran de chargement, on ne fait rien : le hub est déjà affiché.)
    onShortPress: () => {
      if (!getSettings().guideButton) return
      console.log(`[manette] Appui court (jeu en cours : ${getPlayingGame() ? 'oui' : 'non'})`)
      if (isOverlayOpen()) {
        hideOverlay()
      } else if (getPlayingGame()) {
        // Le rideau couvre le jeu, le hub apparaît derrière, le rideau se lève (le jeu est figé, voir
        // openHubDuringGame). Il repart avec « Reprendre le jeu » (voir resumeGame).
        onceGameIsBack(openHubDuringGame)
      } else if (!isGameRunning()) {
        openHubFullscreen()
      }
    },
    // Appui long : ouvre (ou ferme) le menu sur le côté. Hors jeu, il propose la partie vocale et le son.
    // Une invitation en partie vocale attend : il s'ouvre directement dessus, pour répondre.
    // (Pendant l'écran de chargement, on ne fait rien.)
    onLongPress: () => {
      if (!getSettings().guideButton) return
      if (getPlayingGame() || !isGameRunning()) onceGameIsBack(() => toggleOverlay(hasPendingInvite() ? { id: 'friends', detail: { voice: true } } : undefined))
    }
  }
  startGuideButton(guideHandlers)
  // Robot testeur : il « appuie » sur ce bouton par la prise de test (ne fait rien hors des tests, voir testBridge.ts)
  startTestBridge(guideHandlers)

  if (!registerKillShortcut(getSettings().killShortcut)) {
    console.warn(`[main] Raccourci "${getSettings().killShortcut}" indisponible`)
  }
})

// Croix du hub : on quitte, sauf en mode arrière-plan (Gamer Room continue de compter le temps de jeu).
// (Pas « window-all-closed » : le rideau et le menu en jeu restent ouverts, cachés, il n'arriverait jamais.)
onHubClosed(() => {
  console.log(`[main] Fenêtre du hub fermée${isBackgroundMode() ? ' (Gamer Room reste près de l\'horloge)' : ' : Gamer Room se ferme'}`)
  if (!isBackgroundMode()) app.quit()
})

// Journal : pourquoi Gamer Room s'arrête (fermeture demandée, morceau de Chromium arrêté, erreur…)
app.on('before-quit', () => console.log('[main] Fermeture de Gamer Room demandée'))
app.on('render-process-gone', (_event, _contents, details) =>
  console.error(`[main] Interface arrêtée : ${details.reason} (code ${details.exitCode})`)
)
app.on('child-process-gone', (_event, details) =>
  console.error(`[main] Processus ${details.type} arrêté : ${details.reason} (code ${details.exitCode})`)
)
process.on('exit', (code) => console.log(`[main] Gamer Room s'arrête (code ${code})`))
app.on('window-all-closed', () => {
  // (rien : géré par onHubClosed ; sans cet écouteur, Electron quitterait tout seul)
})

// Avant de quitter : on enregistre le temps de jeu compté depuis la dernière minute
app.on('before-quit', () => savePlaytimeNow())
// Un jeu figé par le menu en jeu ne doit jamais le rester : on le relance si Gamer Room se ferme
// (même sur une erreur : l'événement « exit » de Node arrive en dernier)
app.on('will-quit', () => setGamePaused(false))
process.on('exit', () => setGamePaused(false))
app.on('will-quit', () => globalShortcut.unregisterAll())
// Le petit PowerShell de « ce qui joue en ce moment » (menu Musique et vocal) s'arrête avec Gamer Room
app.on('will-quit', () => stopNowPlaying())
app.on('before-quit', () => closeWebPlayers())
app.on('will-quit', () => closeRadioPlayer())
app.on('will-quit', () => stopMusicVolume())
// On raccroche et on prévient les amis qu'on part
app.on('before-quit', () => stopSocial())
