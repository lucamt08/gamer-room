// Branche chaque fonction appelable depuis l'interface sur le code du main.
// L'interface n'a accès QU'À ces fonctions (voir preload/index.ts).

import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import type { AccountAction, AnimatedHeroCandidate, LauncherId, GameArt, GameExtras, GameInfo, GamePatch, NewsFeed, PanelSlot, RadioStation, Settings } from '@shared/types'
import { t } from '@shared/i18n'
import type { CarnetEntryInput } from '@shared/carnet'
import { isQuestionAnswer } from '@shared/question'
import { getNews } from './news/news'
import { buyShopOffer, getShopHome, getShopPage, searchShop } from './shop/shop'
import { shopMore } from './shop/shopMore'
import { steamPictures } from './shop/steamPictures'
import { closeNewsReader, newsReaderBack, openNewsReader, scrollNewsReader, setNewsReaderSlot } from './news/newsReader'
import {
  answerFolder,
  answerQuestion,
  closeLauncherPanel,
  dismissLauncherPanel,
  chooseInstall,
  giveInstallOrder,
  leaveInstallCard,
  openAppPanel,
  openInstallPanel,
  openStorePagePanel,
  setLauncherPanelSlot,
  showFolderWindow,
  showQuestionWindow
} from './launcherEmbed'
import { isFolderPath, listFolders } from './installCard/folders'
import {
  findMediaApp,
  forgetStartApps,
  isExeOfMediaApp,
  isStoreWindow,
  listMediaApps,
  openStoreSearch,
  startMediaApp
} from './mediaApps'
import { getRadioState, playRadio, searchRadios, stopRadio } from './radio'
import { runAccountAction } from './account/account'
import { getPcHardware } from './pcHardware'
import { listLaunchersOnPc, openLauncherInPanel } from './pcGames/launchersOnPc'
import { getAccountStatus } from './account/accountStatus'
import { refreshAccountSoon } from './account/accountSync'
import { hideYtMusic, openYtMusic, pauseYtMusic, setYtMusicSlot } from './ytMusic'
import { getMusicVolume, setMusicVolume, setTrailerAudible } from './musicVolume'
import { getAppleWebShelves, getAppleWebTracks, hopAppleWeb, likeAppleWeb, playAppleWebFrom, seekAppleWeb } from './appleMusicLists'
import { watchNowPlaying } from './nowPlaying'
import { saveAndTell, sendToHubAndMenu, sharedWatch, tellSettings } from './toWindows'
import { openWebPlayer } from './webPlayers'
import {
  controlAppleWeb,
  getAppleWebPlaylists,
  getAppleWebStatus,
  playAppleWeb,
  playAppleWebItem,
  searchAppleWeb,
  startAppleWeb,
  watchAppleWebPlayback
} from './appleMusicWeb'
import { getSpotifyStatus, loginToSpotify, logoutFromSpotify } from './spotify/spotifyAccount'
import { controlSpotify, getSpotifyPlaylists, playSpotify, watchSpotifyPlayback } from './spotify/spotifyPlayer'
import { listGameControllers, sendMediaKey } from './windowManager'
import { pressPanelButton } from './panelGamepad'
import { getGameExtras, getGameInfo } from './gameInfo'
import { getGameArt } from './gameArt'
import { getAnimatedHero, setAnimatedHeroChecked } from './animatedHero'
import { getSquareCover } from './squareCover'
import { IPC } from '@shared/ipc'
import * as library from './library'
import * as sgdb from './steamgriddb'
import { getPlayingGame, launchGame, killRunningGame, resumeGame, showLauncher } from './gameLauncher'
import { onPainted } from './paintAck'
import { refreshCurtain, sendToCurtain } from './curtain'
import { keepKit } from './film/filmKit'
import type { FilmKit } from '@shared/film'
import { getPadMode, setPadMode } from './padMode'
import { getDownloads, getInstallProgress } from './downloads/downloads'
import { controlDownload, openStoreDownloads } from './downloads/openStoreDownloads'
import { installGame } from './steamInstalls'
import { addPcGames, listPcGames } from './pcGames/pcGames'
import { updateGameSizes } from './gameSizes'
import { getSettings, saveSettings } from './settings'
import { isMailUrl } from '@shared/mailProviders'
import { openPanelMail } from './panelMail'
import { findSteamExe, listSteamGames } from './steamLibrary'
import { registerKillShortcut } from './shortcuts'
import { checkForUpdates, downloadUpdate, installUpdate } from './updater'
import { applyBackgroundMode } from './background'
import { applyLanguage } from './appLanguage'
import { applyControllerPriority } from './controllerPriority'
import * as fws from './flawless'
import { fillMissingCovers } from './coverCatchUp'
import { getHub, isHubFullscreen, sendToHub } from './hub'
import type { HubMark } from '@shared/hubZoom'
import { onHubRedrawn, switchHubFullscreen, toggleHubFullscreen } from './hubZoom'
import { isAlreadyInLibrary } from '@shared/duplicates'
import { getAudioVolume, listAudioOutputs, setAudioMuted, setAudioOutput, setAudioVolume } from './audioDevices'
import * as social from './social/friends'
import * as carnet from './carnet/carnet'
import * as saves from './saves/saves'
import { diskSpaces } from './diskSpace'
import * as clips from './clips/clips'

/** La fenêtre qui a fait la demande (le hub). */
function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window) throw new Error(t('Fenêtre introuvable.'))
  return window
}

export function registerIpcHandlers(): void {
  // --- Bibliothèque ---
  ipcMain.handle(IPC.getGames, () => library.getGames())

  ipcMain.handle(IPC.pickExecutable, async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: t('Choisir un jeu ou un programme'),
      properties: ['openFile'],
      filters: [{ name: t('Programmes et raccourcis'), extensions: ['exe', 'lnk'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.addGame, (event, path: string) => {
    const game = library.addGameFromPath(path)
    // Taille du dossier du nouveau jeu, calculée en arrière-plan
    updateGameSizes((updated) => event.sender.send(IPC.gameUpdated, updated))
    return game
  })
  ipcMain.handle(IPC.updateGame, (_event, id: string, patch: GamePatch) => {
    // On ne laisse passer que les champs modifiables depuis l'interface
    const { name, args, forceFullscreen, skipLauncher, playtimeSeconds, fwsModule } = patch
    const safe: GamePatch = {}
    if (typeof name === 'string' && name.trim()) safe.name = name.trim()
    if (typeof args === 'string') safe.args = args
    if (typeof forceFullscreen === 'boolean') safe.forceFullscreen = forceFullscreen
    if (typeof skipLauncher === 'boolean') safe.skipLauncher = skipLauncher
    // Valeur de départ du compteur de temps de jeu (en secondes, jamais négative)
    if (typeof playtimeSeconds === 'number' && Number.isFinite(playtimeSeconds)) {
      safe.playtimeSeconds = Math.max(0, Math.round(playtimeSeconds))
    }
    // Correctif Flawless Widescreen : 'auto', 'off' ou la clé d'un correctif ("plugin/module")
    if (typeof fwsModule === 'string' && /^(auto|off|[\w.-]+\/[\w.-]+)$/.test(fwsModule)) safe.fwsModule = fwsModule
    const game = library.updateGame(id, safe)
    sendToHubAndMenu(IPC.gameUpdated, game) // (réglé dans le menu sur le côté : le hub suit, et l'inverse)
    return game
  })
  ipcMain.handle(IPC.removeGame, (_event, id: string) => {
    library.removeGame(id)
    sendToHubAndMenu(IPC.gameRemoved, id)
  })
  ipcMain.handle(IPC.removeGames, (_event, ids: unknown) => {
    // On ne garde que des identifiants texte (l'interface n'envoie jamais de chemin)
    if (!Array.isArray(ids)) throw new Error(t('Liste de jeux invalide.'))
    return library.removeGames(ids.filter((id): id is string => typeof id === 'string'))
  })

  // --- Jeux Steam ---
  ipcMain.handle(IPC.steamListGames, () => {
    const games = library.getGames()
    const known = new Set(games.map((g) => g.steamAppId).filter((id): id is number => !!id))
    // Un jeu déjà présent sous le même nom (ex. Rocket League ajouté depuis Epic) compte aussi comme déjà ajouté
    return listSteamGames(known).map((g) =>
      g.alreadyAdded || !isAlreadyInLibrary(g.name, g.installed, games) ? g : { ...g, alreadyAdded: true }
    )
  })
  ipcMain.handle(IPC.steamAddGames, (_event, appIds: number[]) => {
    const steamExe = findSteamExe()
    if (!steamExe) throw new Error(t("Steam n'est pas installé sur ce PC."))
    // On relit la liste nous-mêmes : l'interface n'envoie que des numéros, jamais des chemins
    const wanted = new Set(appIds.filter((id) => Number.isInteger(id)))
    const entries = listSteamGames(new Set()).filter((g) => wanted.has(g.appId))
    return library.addSteamGames(entries, steamExe)
  })

  // --- Jeux du PC (Epic, Battle.net, GOG, Riot, jeux sans launcher) ---
  ipcMain.handle(IPC.pcListGames, () => listPcGames())
  // L'interface n'envoie que des clés : on refait la recherche nous-mêmes (jamais de chemins venant de l'interface)
  ipcMain.handle(IPC.pcAddGames, (event, keys: string[]) => {
    const added = addPcGames(keys.filter((k) => typeof k === 'string'))
    // Taille du dossier des nouveaux jeux, calculée en arrière-plan
    updateGameSizes((updated) => event.sender.send(IPC.gameUpdated, updated))
    return added
  })
  // Ajouter un dossier où chercher des jeux (ex. E:\MesJeux), puis relancer la recherche
  ipcMain.handle(IPC.pcAddFolder, async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: t('Dossier où sont rangés tes jeux'),
      properties: ['openDirectory']
    })
    if (!result.canceled) {
      const folders = getSettings().gameFolders
      const folder = result.filePaths[0]
      if (!folders.some((f) => f.toLowerCase() === folder.toLowerCase())) saveAndTell({ gameFolders: [...folders, folder] })
    }
    return listPcGames()
  })

  // --- Lancement ---
  ipcMain.handle(IPC.launchGame, async (_event, id: string, updateFirst: unknown) => {
    const game = library.getGame(id)
    if (!game) throw new Error(t('Jeu introuvable.'))
    if (game.installed === false) throw new Error(t("Ce jeu n'est pas installé : clique sur « Installer »."))
    await launchGame(game, updateFirst === true)
    library.updateGame(id, { lastPlayedAt: new Date().toISOString() })
  })
  ipcMain.handle(IPC.killGame, () => killRunningGame())
  ipcMain.handle(IPC.resumeGame, () => resumeGame())
  ipcMain.handle(IPC.showLauncher, () => showLauncher())
  ipcMain.handle(IPC.painted, (_event, id: number, complete?: boolean) => onPainted(id, complete))
  // Animations de lancement : le hub prépare de quoi continuer son image dans le rideau (film/filmKit.ts)
  ipcMain.on(IPC.filmKit, (event, kit: FilmKit) => {
    if (event.sender !== getHub()?.webContents) return
    keepKit(kit)
    sendToCurtain(IPC.filmKit, kit)
  })
  ipcMain.handle(IPC.hubRedrawn, (_event, id: number, marks: HubMark[]) => onHubRedrawn(id, marks))
  ipcMain.on(IPC.padMode, (_event, on: boolean) => setPadMode(on === true))
  ipcMain.handle(IPC.getPadMode, () => getPadMode())
  // Menu « Mes manettes » : les manettes branchées et leur vrai modèle (lu auprès de Windows, voir windowManager.ts)
  ipcMain.handle(IPC.listControllers, () => {
    try {
      return listGameControllers()
    } catch (error) {
      console.warn('[manette] Liste des manettes impossible', error)
      return []
    }
  })
  // Jeu pas installé (Steam, Epic, Riot, Battle.net) : la carte « Installer » de Gamer Room s'ouvre, et la fenêtre du
  // magasin se prépare derrière le hub, cachée (voir launcherEmbed.ts et installCard/)
  ipcMain.handle(IPC.installGame, async (_event, id: string) => {
    const game = library.getGame(id)
    try {
      // (Le panneau s'ouvre d'abord : il surveille les fenêtres du launcher. Puis il fait la demande, et peut la refaire)
      if (game) await openInstallPanel(game, () => installGame(id))
      else await installGame(id)
    } catch (error) {
      closeLauncherPanel()
      throw error
    }
  })
  ipcMain.handle(IPC.getInstallProgress, () => getInstallProgress())
  ipcMain.handle(IPC.getDownloads, () => getDownloads())
  // Carte « Mise à jour » : mettre un téléchargement en route ou en pause (downloads/openStoreDownloads.ts)
  ipcMain.handle(IPC.controlDownload, async (_event, id: unknown, order: unknown) => {
    const game = typeof id === 'string' ? library.getGame(id) : undefined
    return !!game && (order === 'go' || order === 'pause') && (await controlDownload(game, order))
  })
  // … ou voir là où le magasin montre ses téléchargements, dans le panneau comme toute fenêtre d'un autre programme
  ipcMain.handle(IPC.openDownloads, (_event, id: unknown) => openStoreDownloads(typeof id === 'string' ? library.getGame(id) : undefined))
  ipcMain.handle(IPC.launcherPanelSlot, (_event, slot: PanelSlot) => {
    const ok = [slot?.x, slot?.y, slot?.width, slot?.height].every((n) => typeof n === 'number' && Number.isFinite(n))
    if (ok && slot.width > 0 && slot.height > 0) setLauncherPanelSlot(slot)
  })
  ipcMain.handle(IPC.launcherPanelClose, (_event, detach: boolean) => (detach === true ? closeLauncherPanel(false) : dismissLauncherPanel()))
  ipcMain.handle(IPC.launcherPanelPress, (_event, index: number) => {
    if (Number.isInteger(index)) void pressPanelButton(index)
  })
  ipcMain.handle(IPC.launcherPanelMail, () => openPanelMail())
  // Carte « Installer » de Gamer Room : chaque choix du joueur (un disque, un dossier, une case), puis « Installer »
  ipcMain.handle(IPC.installChoose, (_event, choice: unknown) => {
    const { drive, folder, option, checked } = (choice ?? {}) as Record<string, unknown>
    if (typeof drive === 'string') chooseInstall({ drive })
    else if (isFolderPath(folder)) chooseInstall({ folder })
    else if (typeof option === 'string' && typeof checked === 'boolean') chooseInstall({ option, checked })
  })
  ipcMain.handle(IPC.installOrder, () => giveInstallOrder())
  ipcMain.handle(IPC.installShowStore, () => leaveInstallCard())
  ipcMain.handle(IPC.listFolders, (_event, path: unknown) => listFolders(isFolderPath(path) ? path : null))
  // Le programme du panneau demande un dossier (changer l'emplacement d'un jeu…), choisi dans Gamer Room
  ipcMain.handle(IPC.folderAnswer, (_event, path: unknown) => {
    if (path === null || isFolderPath(path)) return answerFolder(path)
  })
  ipcMain.handle(IPC.folderShowReal, () => showFolderWindow())
  // Il pose une petite question, et Gamer Room la montre avec ses propres boutons (questionCard/)
  ipcMain.handle(IPC.questionAnswer, (_event, answer: unknown) => {
    if (isQuestionAnswer(answer)) return answerQuestion(answer)
  })
  ipcMain.handle(IPC.questionShowReal, () => showQuestionWindow())

  // Panneau de détails : fiche du jeu (page Steam ou Wikipédia, en cache) + succès Steam (voir gameInfo.ts)
  ipcMain.handle(IPC.gameInfo, async (_event, id: string): Promise<GameInfo> => {
    const game = library.getGame(id)
    return game ? getGameInfo(game) : { sheet: null, achievements: null }
  })
  // Accueil : grande image de fond + logo du jeu choisi (voir gameArt.ts)
  ipcMain.handle(IPC.gameArt, async (_event, id: string): Promise<GameArt> => {
    const game = library.getGame(id)
    return game ? getGameArt(game) : { hero: null, logo: null }
  })
  // Fond du hub « Image animée » : l'image animée SteamGridDB du jeu choisi (voir animatedHero.ts)
  ipcMain.handle(IPC.animatedHero, async (_event, id: string): Promise<AnimatedHeroCandidate[]> => {
    const game = library.getGame(id)
    return game ? getAnimatedHero(game) : []
  })
  ipcMain.handle(IPC.animatedHeroChecked, (_event, url: unknown, calm: unknown): void => {
    if (typeof url === 'string' && typeof calm === 'boolean') setAnimatedHeroChecked(url, calm)
  })
  // DA Pop : jaquette carrée du jeu (voir squareCover.ts)
  ipcMain.handle(IPC.squareCover, async (_event, id: string): Promise<string | null> => {
    const game = library.getGame(id)
    return game ? getSquareCover(game) : null
  })
  // … puis ce qui change souvent : avis, joueurs en ligne, âge, actualités (voir steamExtras.ts)
  ipcMain.handle(IPC.gameExtras, async (_event, id: string): Promise<GameExtras> => {
    const game = library.getGame(id)
    return game ? getGameExtras(game) : { reviews: null, playersNow: null, ageRating: null, news: [], fromSteamCopy: false }
  })

  // --- SteamGridDB ---
  // Recherche avec correction automatique du nom si rien n'est trouvé
  ipcMain.handle(IPC.sgdbSearch, (_event, term: string) => sgdb.smartSearch(term))
  ipcMain.handle(IPC.sgdbGrids, (_event, sgdbId: number) => sgdb.getGrids(sgdbId))
  ipcMain.handle(IPC.sgdbSetCover, (_event, gameId: string, url: string, sgdbId: number) =>
    sgdb.setCover(gameId, url, sgdbId)
  )
  ipcMain.handle(IPC.sgdbAutoCover, (_event, gameId: string) => sgdb.autoCover(gameId))

  // --- Paramètres ---
  ipcMain.handle(IPC.getSettings, () => getSettings())
  ipcMain.handle(IPC.saveSettings, async (event, patch: Partial<Settings>) => {
    if (patch.killShortcut !== undefined && patch.killShortcut !== getSettings().killShortcut) {
      if (!registerKillShortcut(patch.killShortcut)) {
        registerKillShortcut(getSettings().killShortcut) // on remet l'ancien
        throw new Error(t('Raccourci "{killShortcut}" invalide ou déjà utilisé par une autre appli.', { killShortcut: patch.killShortcut }))
      }
    }
    // Messagerie du bouton « Mes mails » : seulement une vraie adresse de site (ou rien)
    if (patch.mailUrl !== undefined) {
      patch.mailUrl = patch.mailUrl.trim()
      if (patch.mailUrl && !isMailUrl(patch.mailUrl)) {
        throw new Error(t("L'adresse de ta messagerie doit être une adresse de site qui commence par https://"))
      }
    }
    const keyChanged =
      patch.steamGridDbApiKey !== undefined && patch.steamGridDbApiKey.trim() !== getSettings().steamGridDbApiKey.trim()
    const saved = saveSettings(patch)
    // Langue changée : toutes les fenêtres reçoivent les nouveaux textes AVANT la réponse (appLanguage.ts)
    if (patch.language !== undefined) await applyLanguage()
    // Nouvelle clé SteamGridDB : on cherche tout de suite les jaquettes des jeux ajoutés sans clé (ticket #52)
    if (keyChanged) fillMissingCovers((game) => sendToHub(IPC.gameUpdated, game))
    // Option « compter en dehors de l'appli » changée : démarrage avec Windows + icône près de l'horloge
    if (patch.trackOutsideApp !== undefined) applyBackgroundMode()
    // Bouton Xbox / PS : on (re)donne la priorité à Gamer Room, ou on remet les réglages de Windows / Steam
    if (patch.guideButton !== undefined || patch.guideButtonPriority !== undefined) applyControllerPriority()
    // Animation de lancement ou DA changée : le rideau n'a pas la même fenêtre pour toutes (curtain.ts)
    if (patch.launchAnimation !== undefined || patch.homeStyle !== undefined) refreshCurtain()
    // Le menu sur le côté et le hub sont deux fenêtres : ce que l'une change, l'autre le montre tout de suite
    tellSettings(saved, event.sender)
    // Touches des manettes changées : toutes les fenêtres (hub, menu en jeu, rideau) les prennent tout de suite
    if (patch.padRemap !== undefined) {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) win.webContents.send(IPC.padRemapChanged, saved.padRemap)
      }
    }
    return saved
  })

  // --- Fenêtre du hub ---
  // (Plein écran « fait maison » du hub, hub.ts : pas celui d'Electron ; son mouvement : hubZoom.ts)
  ipcMain.handle(IPC.toggleFullscreen, () => toggleHubFullscreen())
  ipcMain.handle(IPC.hubFullscreen, () => {
    const hub = getHub()
    return !!hub && isHubFullscreen(hub)
  })
  ipcMain.handle(IPC.setFullscreen, (_event, value: boolean) => switchHubFullscreen(value))

  // --- Mise à jour ---
  ipcMain.handle(IPC.checkUpdate, () => checkForUpdates())
  ipcMain.handle(IPC.downloadUpdate, () => downloadUpdate())
  ipcMain.handle(IPC.installUpdate, () => installUpdate())

  // --- Flawless Widescreen ---
  ipcMain.handle(IPC.fwsGameInfo, (_event, gameId: string) => {
    const game = library.getGame(gameId)
    if (!game) throw new Error(t('Jeu introuvable.'))
    return fws.getGameInfo(game)
  })
  ipcMain.handle(IPC.fwsStatus, () => fws.getStatus())
  // Crée les tâches administrateur : Windows affiche sa fenêtre d'autorisation (une seule fois)
  ipcMain.handle(IPC.fwsAuthorize, async () => {
    await fws.authorize()
    return fws.getStatus()
  })
  // Choisir le dossier de Flawless Widescreen à la main (s'il n'a pas été trouvé tout seul)
  ipcMain.handle(IPC.fwsPickFolder, async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: t('Où est installé Flawless Widescreen ?'),
      properties: ['openDirectory']
    })
    if (result.canceled) return fws.getStatus()
    const folder = fws.isValidFwsChoice(result.filePaths[0])
    if (!folder) throw new Error(t('FlawlessWidescreen.exe est introuvable dans ce dossier.'))
    saveAndTell({ fwsPath: folder })
    fws.forgetFwsFolder()
    return fws.getStatus()
  })

  // --- Menu « Nouveautés » (voir main/news/) ---
  ipcMain.handle(IPC.newsGet, (_event, refresh: boolean): Promise<NewsFeed> => getNews(refresh === true))
  // Un jeu : sa page dans Steam si Steam est installé (dans le panneau des fenêtres), sinon sur le web dans le
  // lecteur. Renvoie ce qui a été fait, pour que l'interface ouvre le lecteur.
  ipcMain.handle(IPC.newsOpenGame, async (_event, steamAppId: unknown, name: unknown): Promise<'steam' | 'web'> => {
    if (typeof steamAppId !== 'number' || !Number.isInteger(steamAppId) || !findSteamExe()) return 'web'
    const title = typeof name === 'string' ? `Steam · ${name}` : 'Steam'
    await openStorePagePanel(title, () => shell.openExternal(`steam://store/${steamAppId}`))
    return 'steam'
  })
  ipcMain.handle(IPC.newsReaderOpen, (_event, url: unknown) => {
    if (typeof url === 'string') openNewsReader(url)
  })
  ipcMain.handle(IPC.newsReaderSlot, (_event, slot: PanelSlot) => {
    const ok = [slot?.x, slot?.y, slot?.width, slot?.height].every((n) => typeof n === 'number' && Number.isFinite(n))
    if (ok && slot.width > 0 && slot.height > 0) setNewsReaderSlot(slot)
  })
  ipcMain.handle(IPC.newsReaderScroll, (_event, delta: unknown) => {
    if (typeof delta === 'number' && Number.isFinite(delta)) scrollNewsReader(delta)
  })
  ipcMain.handle(IPC.newsReaderBack, () => newsReaderBack())
  ipcMain.handle(IPC.newsReaderClose, () => closeNewsReader())
  // --- Magasin (voir main/shop/) ---
  ipcMain.handle(IPC.shopHome, (_event, refresh: unknown) => getShopHome(refresh === true))
  ipcMain.handle(IPC.shopMore, (_event, section: unknown, from: unknown) => {
    if (typeof section !== 'string' || typeof from !== 'number' || !Number.isInteger(from) || from < 0) throw new Error('Liste inconnue')
    return shopMore(section, from)
  })
  ipcMain.handle(IPC.shopPictures, (_event, names: unknown) => {
    if (!Array.isArray(names)) return {}
    return steamPictures(names.filter((name): name is string => typeof name === 'string' && name.length <= 200).slice(0, 20))
  })
  ipcMain.handle(IPC.shopSearch, (_event, query: unknown) => (typeof query === 'string' ? searchShop(query) : []))
  ipcMain.handle(IPC.shopPage, (_event, request: unknown) => {
    const r = request as { name?: unknown; steamAppId?: unknown; gogId?: unknown; image?: unknown } | null
    if (!r || typeof r.name !== 'string' || !r.name.trim()) throw new Error(t('Jeu inconnu'))
    return getShopPage({
      name: r.name.slice(0, 200),
      steamAppId: typeof r.steamAppId === 'number' && Number.isInteger(r.steamAppId) && r.steamAppId > 0 ? r.steamAppId : undefined,
      gogId: typeof r.gogId === 'string' && /^\d+$/.test(r.gogId) ? r.gogId : undefined,
      image: typeof r.image === 'string' && /^https:\/\//.test(r.image) ? r.image : null
    })
  })
  ipcMain.handle(IPC.shopBuy, (_event, offerId: unknown) => (typeof offerId === 'string' ? buyShopOffer(offerId) : false))
  // --- Sortie du son (hub et menu en jeu) ---
  ipcMain.handle(IPC.audioOutputs, () => listAudioOutputs())
  ipcMain.handle(IPC.setAudioOutput, (_event, id: string) => {
    if (typeof id !== 'string' || !id) return
    setAudioOutput(id)
  })
  ipcMain.handle(IPC.audioVolume, () => getAudioVolume())
  ipcMain.handle(IPC.setAudioVolume, (_event, level: number) =>
    typeof level === 'number' && Number.isFinite(level) ? setAudioVolume(level) : getAudioVolume()
  )
  ipcMain.handle(IPC.setAudioMuted, (_event, muted: boolean) => setAudioMuted(muted === true))
  // --- Menu « Musique et vocal » ---
  ipcMain.handle(IPC.mediaApps, async () => {
    // Réponse tout de suite avec la liste connue (la fenêtre s'ouvre complète), puis on relit le menu Démarrer
    // en arrière-plan pour la prochaine ouverture (une appli vient peut-être d'être installée par le Store)
    const apps = await listMediaApps()
    forgetStartApps()
    void listMediaApps()
    return apps
  })
  // Ouvre l'appli dans le panneau ('app'), ou, si elle n'est pas installée, sa page du Microsoft Store ('store').
  ipcMain.handle(IPC.mediaOpen, async (_event, id: string) => {
    const media = typeof id === 'string' ? findMediaApp(id) : null
    if (!media) return false
    const apps = await listMediaApps()
    if (!apps.find((a) => a.id === media.id)?.installed) {
      await openAppPanel(`Microsoft Store · ${media.name}`, isStoreWindow, () => openStoreSearch(media))
      return 'store'
    }
    await openAppPanel(
      media.name,
      (path) => isExeOfMediaApp(media, path),
      async () => {
        await startMediaApp(media)
      }
    )
    return 'app'
  })
  // --- Radios en ligne (radio.ts) ---
  ipcMain.handle(IPC.radioSearch, (_event, kind: string, text: string) => {
    if ((kind !== 'top' && kind !== 'tag' && kind !== 'name') || typeof text !== 'string' || !text.trim()) return []
    return searchRadios(kind, text.trim().slice(0, 80))
  })
  ipcMain.handle(IPC.radioPlay, (_event, station: RadioStation) => {
    if (station && typeof station.url === 'string' && typeof station.name === 'string') return playRadio(station)
  })
  ipcMain.handle(IPC.radioStop, () => stopRadio())
  ipcMain.handle(IPC.radioGetState, () => getRadioState())
  // --- YouTube Music dans le hub (ytMusic.ts) ---
  ipcMain.handle(IPC.ytMusicOpen, () => openYtMusic())
  ipcMain.handle(IPC.ytMusicSlot, (_event, slot: PanelSlot) => setYtMusicSlot(slot))
  ipcMain.handle(IPC.ytMusicHide, () => hideYtMusic())
  // --- Volume de la musique (musicVolume.ts) ---
  ipcMain.handle(IPC.musicVolumeGet, () => getMusicVolume())
  ipcMain.handle(IPC.musicVolumeSet, (_event, level: number) =>
    typeof level === 'number' && Number.isFinite(level) ? setMusicVolume(level) : getMusicVolume()
  )
  ipcMain.handle(IPC.musicTrailerAudible, (_event, audible: boolean) => setTrailerAudible(audible === true))
  ipcMain.handle(IPC.mediaOpenWeb, (_event, id: string) => {
    if (id === 'spotify' || id === 'applemusic') return openWebPlayer(id)
  })
  ipcMain.handle(IPC.appleWebGetStatus, () => getAppleWebStatus())
  ipcMain.handle(IPC.appleWebStart, () => startAppleWeb())
  ipcMain.handle(IPC.appleWebWatch, (_event, on: boolean) => watchAppleWebPlayback(on === true))
  ipcMain.handle(IPC.appleWebPlaylists, () => getAppleWebPlaylists())
  ipcMain.handle(IPC.appleWebControl, (_event, control: string) => {
    const known = ['playPause', 'next', 'previous', 'shuffle', 'repeat'] as const
    const button = known.find((one) => one === control)
    return button ? controlAppleWeb(button) : { ok: false, message: t('Bouton inconnu.') }
  })
  /** Une seule musique à la fois : ce qui démarre arrête la radio et met YouTube Music en pause (l'inverse : index.ts). */
  const playAlone = <T>(play: () => T): T => {
    void stopRadio()
    pauseYtMusic()
    return play()
  }
  ipcMain.handle(IPC.appleWebPlay, (_event, uri: unknown) =>
    typeof uri === 'string' ? playAlone(() => playAppleWeb(uri)) : { ok: false, message: t('Playlist inconnue.') }
  )
  ipcMain.handle(IPC.appleWebSearch, (_event, term: unknown) =>
    typeof term === 'string' ? searchAppleWeb(term) : { error: t('Recherche vide.') }
  )
  ipcMain.handle(IPC.appleWebPlayItem, (_event, kind: unknown, id: unknown, next: unknown) => {
    if ((kind !== 'song' && kind !== 'album' && kind !== 'playlist') || typeof id !== 'string') {
      return { ok: false, message: t('Musique inconnue.') }
    }
    const rest = Array.isArray(next) ? next.filter((n): n is string => typeof n === 'string') : []
    return playAlone(() => playAppleWebItem(kind, id, rest))
  })
  // Le lecteur du menu en jeu (appleMusicLists.ts)
  /** Un rang dans une liste : un nombre entier, jamais négatif (0 sinon). */
  const rank = (value: unknown): number => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? Math.min(value, 100_000) : 0)
  ipcMain.handle(IPC.appleWebShelves, () => getAppleWebShelves())
  ipcMain.handle(IPC.appleWebTracks, (_event, uri: unknown, offset: unknown) => getAppleWebTracks(String(uri), rank(offset)))
  ipcMain.handle(IPC.appleWebPlayFrom, (_event, uri: unknown, from: unknown, mix: unknown) =>
    playAlone(() => playAppleWebFrom(String(uri), rank(from), typeof mix === 'boolean' ? mix : null))
  )
  ipcMain.handle(IPC.appleWebHop, (_event, steps: unknown) => hopAppleWeb(Math.max(1, rank(steps))))
  ipcMain.handle(IPC.appleWebSeek, (_event, ms: unknown) => seekAppleWeb(typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, ms) : 0))
  ipcMain.handle(IPC.appleWebLike, (_event, id: unknown, on: unknown) => likeAppleWeb(String(id), on === true))
  ipcMain.handle(IPC.mediaKey, (_event, key: string) => {
    if (key === 'playPause' || key === 'next' || key === 'previous') sendMediaKey(key)
  })
  // (partagé : le hub et le menu en jeu peuvent en avoir besoin en même temps)
  const watchMedia = sharedWatch(IPC.mediaNowPlaying, watchNowPlaying)
  ipcMain.handle(IPC.mediaWatch, (event, on: boolean) => {
    watchMedia(event.sender, on === true)
  })
  // --- Compte Gamer Room (account/) : mots de passe et codes jamais écrits dans le journal ---
  ipcMain.handle(IPC.accountGetStatus, () => {
    refreshAccountSoon() // (un autre PC a peut-être changé le coffre : ses changements arrivent par onAccountStatus)
    return getAccountStatus()
  })
  ipcMain.handle(IPC.accountAction, (_event, action: AccountAction) => runAccountAction(action))
  // --- Premier démarrage (renderer firstRun/) ---
  ipcMain.handle(IPC.pcHardware, () => getPcHardware())
  ipcMain.handle(IPC.launchersOnPc, () => listLaunchersOnPc())
  ipcMain.handle(IPC.openLauncherPanel, (_event, id: LauncherId) => openLauncherInPanel(id))
  // --- Spotify par son API (spotify/) ---
  ipcMain.handle(IPC.spotifyGetStatus, () => getSpotifyStatus())
  ipcMain.handle(IPC.spotifyLogin, () => loginToSpotify())
  ipcMain.handle(IPC.spotifyLogout, () => logoutFromSpotify())
  ipcMain.handle(IPC.spotifyPlaylists, () => getSpotifyPlaylists())
  ipcMain.handle(IPC.spotifyWatch, (_event, on: boolean) => watchSpotifyPlayback(on === true))
  ipcMain.handle(IPC.spotifyControl, (_event, control: string, value?: number) => {
    if (control !== 'playPause' && control !== 'next' && control !== 'previous' && control !== 'shuffle' && control !== 'volume') {
      return { ok: false, message: t('Bouton inconnu.') }
    }
    return controlSpotify(control, typeof value === 'number' ? value : undefined)
  })
  ipcMain.handle(IPC.spotifyPlay, (_event, uri: string) =>
    typeof uri === 'string' ? playAlone(() => playSpotify(uri)) : { ok: false, message: t('Playlist inconnue.') }
  )

  // --- Amis et partie vocale (social/friends.ts) : demandés par le hub et par le menu sur le côté ---
  ipcMain.handle(IPC.socialGetState, () => social.getSocialState())
  ipcMain.handle(IPC.socialSetName, (_event, name: unknown) => {
    if (typeof name === 'string') social.changeMyName(name)
  })
  ipcMain.handle(IPC.socialAnswerRequest, (_event, id: unknown, accept: unknown) => {
    if (typeof id === 'string') social.answerRequest(id, accept === true)
  })
  ipcMain.handle(IPC.socialRemoveFriend, (_event, id: unknown) => {
    if (typeof id === 'string') social.removeFriendById(id)
  })
  ipcMain.handle(IPC.socialAddMember, (_event, id: unknown) => {
    if (typeof id === 'string') social.addPartyMember(id)
  })
  ipcMain.handle(IPC.socialCreateCode, () => social.createCode())
  ipcMain.handle(IPC.socialCancelCode, () => social.cancelCode())
  ipcMain.handle(IPC.socialRedeemCode, (_event, code: unknown) =>
    typeof code === 'string' ? social.redeemCode(code.slice(0, 40)) : { ok: false, error: t('Le code fait 6 chiffres.') }
  )
  ipcMain.handle(IPC.socialCopy, (_event, kind: unknown) => social.copyMyCode(kind === 'permanent' ? 'permanent' : 'invite'))
  ipcMain.handle(IPC.socialAddFromClipboard, () => social.addFriendFromClipboard())
  ipcMain.handle(IPC.voiceInvite, (_event, id: unknown) => {
    if (typeof id === 'string') social.inviteFriend(id)
  })
  ipcMain.handle(IPC.voiceJoin, (_event, id: unknown) => {
    if (typeof id === 'string') social.joinFriend(id)
  })
  ipcMain.handle(IPC.voiceAnswer, (_event, accept: unknown) => social.answerInvite(accept === true))
  ipcMain.handle(IPC.voiceHangUp, () => social.hangUp())
  ipcMain.handle(IPC.voiceMute, (_event, muted: unknown) => social.setMuted(muted === true))
  ipcMain.handle(IPC.voiceVolume, (_event, id: unknown, level: unknown) => {
    if (typeof id === 'string' && typeof level === 'number') social.setMemberVolume(id, level)
  })

  // --- Carnet de jeux (carnet/carnet.ts) ---
  ipcMain.handle(IPC.carnetGetState, () => carnet.getCarnetState())
  ipcMain.handle(IPC.carnetSave, (_event, input: unknown) =>
    input && typeof input === 'object' ? carnet.saveCarnetEntry(input as CarnetEntryInput) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetRemove, (_event, key: unknown) =>
    typeof key === 'string' ? carnet.removeCarnetEntry(key) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetFavorite, (_event, key: unknown) =>
    typeof key === 'string' ? carnet.toggleCarnetFavorite(key) : { ok: false, state: carnet.getCarnetState() }
  )
  ipcMain.handle(IPC.carnetCheer, (_event, owner: unknown, key: unknown) =>
    typeof owner === 'string' && typeof key === 'string' ? carnet.toggleCarnetCheer(owner, key) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetShare, (_event, on: unknown) => carnet.setCarnetSharing(on === true))
  ipcMain.handle(IPC.carnetFeedSeen, () => carnet.markCarnetFeedSeen())
  ipcMain.handle(IPC.carnetPublishClip, (_event, clipId: unknown, caption: unknown) =>
    typeof clipId === 'string' ? carnet.publishClip(clipId, typeof caption === 'string' ? caption : '') : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetCaption, (_event, postId: unknown, caption: unknown) =>
    typeof postId === 'string' && typeof caption === 'string' ? carnet.setPostCaption(postId, caption) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetUnpublish, (_event, postId: unknown) =>
    typeof postId === 'string' ? carnet.unpublishClip(postId) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetReact, (_event, owner: unknown, key: unknown, r: unknown) =>
    typeof owner === 'string' && typeof key === 'string'
      ? carnet.setCarnetReaction(owner, key, typeof r === 'string' ? r : null)
      : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetReco, (_event, to: unknown, game: unknown, word: unknown) => {
    const g = game as { key?: unknown; name?: unknown; steamAppId?: unknown } | null
    if (!Array.isArray(to) || !g || typeof g.key !== 'string' || typeof g.name !== 'string') return carnet.getCarnetState()
    return carnet.sendCarnetReco(
      to.filter((id): id is string => typeof id === 'string').slice(0, 20),
      { key: g.key, name: g.name, steamAppId: typeof g.steamAppId === 'number' ? g.steamAppId : null },
      typeof word === 'string' ? word : ''
    )
  })
  ipcMain.handle(IPC.carnetThanks, (_event, from: unknown, id: unknown) =>
    typeof from === 'string' && typeof id === 'string' ? carnet.thankCarnetReco(from, id) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetActivitySeen, () => carnet.markCarnetActivitySeen())
  ipcMain.handle(IPC.carnetPublic, (_event, on: unknown) => carnet.setCarnetPublic(on === true))
  ipcMain.handle(IPC.carnetDiscover, () => carnet.carnetDiscover())
  ipcMain.handle(IPC.carnetPublicGame, (_event, key: unknown) =>
    typeof key === 'string' && key ? carnet.carnetPublicGame(key) : true
  )
  ipcMain.handle(IPC.carnetPublicPerson, (_event, id: unknown) =>
    typeof id === 'string' ? carnet.carnetPublicPerson(id) : true
  )
  ipcMain.handle(IPC.carnetMute, (_event, id: unknown, muted: unknown) =>
    typeof id === 'string' ? carnet.muteCarnetPerson(id, muted !== false) : carnet.getCarnetState()
  )
  ipcMain.handle(IPC.carnetAddFriend, (_event, id: unknown) => (typeof id === 'string' ? social.addFriendById(id) : t("Ce n'est pas quelqu'un de Gamer Room.")))

  // --- Clips : les 30 dernières secondes d'une partie (clips/clips.ts) ---
  ipcMain.handle(IPC.clipStatus, () => clips.clipStatus())
  ipcMain.handle(IPC.clipEnable, (_event, on: unknown) => clips.setClipsEnabled(on === true))
  ipcMain.handle(IPC.clipSave, async () => {
    // (seulement pendant une partie : le clip porte le nom du jeu en cours)
    const playing = getPlayingGame()
    if (!playing) return null
    const saved = await clips.saveClip(playing.game)
    if (saved) carnet.clipAdded()
    return saved
  })
  ipcMain.handle(IPC.clipRemove, (_event, clipId: unknown) =>
    typeof clipId === 'string' ? carnet.removeClipEverywhere(clipId) : carnet.getCarnetState()
  )

  // --- Sauvegardes : des copies seulement (saves/saves.ts) ---
  ipcMain.handle(IPC.savesAll, () => saves.makeAllPoints())
  ipcMain.handle(IPC.savesOne, (_event, gameId: unknown) => (typeof gameId === 'string' ? saves.makeOnePoint(gameId) : 'nothing'))
  ipcMain.handle(IPC.savesInfo, () => saves.savesInfo())
  ipcMain.handle(IPC.savesOfGame, (_event, gameId: string) => saves.gameSaves(gameId))
  ipcMain.handle(IPC.diskSpaces, () => diskSpaces())

  ipcMain.handle(IPC.getVersion, () => app.getVersion())
}
