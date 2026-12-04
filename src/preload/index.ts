// Le "preload" est le pont entre l'interface et le main.
// On expose à l'interface UNIQUEMENT les fonctions listées ici, sous `window.api`.
// L'interface n'a pas accès à Node.js ni au disque directement : c'est voulu (sécurité).

import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC } from '@shared/ipc'
import type {
  AudioDevice,
  AudioVolume,
  AutoCoverResult,
  CurtainContent,
  LavaState,
  FwsGameInfo,
  FwsStatus,
  Game,
  GameExtras,
  GamePatch,
  OverlayAction,
  OverlayInfo,
  RunningState,
  SgdbGrid,
  SgdbSearchResult,
  Settings,
  SteamGameEntry,
  GameInfo,
  InstallProgress,
  LauncherPanelState,
  PanelMaskState,
  PanelPadState,
  PanelSlot,
  DetectedGame,
  NewsFeed,
  NewsReaderState,
  UpdateStatus
} from '@shared/types'

/** S'abonne à un message envoyé par le main. Renvoie une fonction pour se désabonner. */
function listen<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api = {
  // --- Bibliothèque ---
  getGames: (): Promise<Game[]> => ipcRenderer.invoke(IPC.getGames),
  pickExecutable: (): Promise<string | null> => ipcRenderer.invoke(IPC.pickExecutable),
  addGame: (path: string): Promise<Game> => ipcRenderer.invoke(IPC.addGame, path),
  updateGame: (id: string, patch: GamePatch): Promise<Game> => ipcRenderer.invoke(IPC.updateGame, id, patch),
  removeGame: (id: string): Promise<void> => ipcRenderer.invoke(IPC.removeGame, id),
  /** Supprime plusieurs jeux d'un coup. Renvoie le nombre de jeux supprimés. */
  removeGames: (ids: string[]): Promise<number> => ipcRenderer.invoke(IPC.removeGames, ids),
  /** Un jeu a été corrigé en arrière-plan (vrai nom, jaquette…). */
  onGameUpdated: (cb: (game: Game) => void) => listen(IPC.gameUpdated, cb),
  /** Jeux de la bibliothèque Steam (installés ou non). */
  steamListGames: (): Promise<SteamGameEntry[]> => ipcRenderer.invoke(IPC.steamListGames),
  /** Ajoute les jeux Steam choisis (par leur numéro Steam). */
  steamAddGames: (appIds: number[]): Promise<Game[]> => ipcRenderer.invoke(IPC.steamAddGames, appIds),
  /** Jeux du PC hors Steam (Epic, Battle.net, GOG, jeux sans launcher) pas encore dans Gamer Room. */
  pcListGames: (): Promise<{ games: DetectedGame[]; alreadyAdded: number }> => ipcRenderer.invoke(IPC.pcListGames),
  /** Ajoute les jeux du PC choisis (par leur clé). */
  pcAddGames: (keys: string[]): Promise<Game[]> => ipcRenderer.invoke(IPC.pcAddGames, keys),
  /** Choisir un dossier de jeux en plus, puis relancer la recherche. */
  pcAddFolder: (): Promise<{ games: DetectedGame[]; alreadyAdded: number }> => ipcRenderer.invoke(IPC.pcAddFolder),
  /** Ouvre la fenêtre d'installation du magasin (Steam ou Epic) pour un jeu pas installé. */
  installGame: (id: string): Promise<void> => ipcRenderer.invoke(IPC.installGame, id),
  /** Téléchargement en cours : ouvre la page des téléchargements de Steam. */
  openDownloads: (): Promise<void> => ipcRenderer.invoke(IPC.openDownloads),
  /** Panneau où s'affiche la vraie fenêtre du launcher (connexion, installation). */
  onLauncherPanel: (cb: (state: LauncherPanelState) => void) => listen(IPC.launcherPanelState, cb),
  /** Emplacement réservé à la fenêtre du launcher dans la page (pixels CSS). */
  setLauncherPanelSlot: (slot: PanelSlot): Promise<void> => ipcRenderer.invoke(IPC.launcherPanelSlot, slot),
  /** Ferme le panneau : la fenêtre du launcher est rangée derrière, ou ouverte à part (`detach`). */
  closeLauncherPanel: (detach = false): Promise<void> => ipcRenderer.invoke(IPC.launcherPanelClose, detach),
  /** La manette dans le panneau : aide affichée en bas, boutons lus dans la fenêtre (voir main/panelGamepad.ts). */
  onLauncherPanelPad: (cb: (state: PanelPadState | null) => void) => listen(IPC.launcherPanelPad, cb),
  /** Appuie sur un bouton de la fenêtre du panneau (son numéro dans PanelPadState.buttons). */
  pressLauncherPanelButton: (index: number): Promise<void> => ipcRenderer.invoke(IPC.launcherPanelPress, index),
  /** Le masque posé sur la fenêtre du panneau (sa bande du haut cache la barre de titre, voir main/panelMask.ts). */
  onPanelMask: (cb: (state: PanelMaskState) => void) => listen(IPC.panelMaskState, cb),
  /** Panneau de détails : fiche du jeu (page Steam ou Wikipédia) et succès Steam. */
  gameInfo: (id: string): Promise<GameInfo> => ipcRenderer.invoke(IPC.gameInfo, id),
  /** Panneau de détails : avis, joueurs en ligne, âge (PEGI…) et actualités Steam (demandés après la fiche). */
  gameExtras: (id: string): Promise<GameExtras> => ipcRenderer.invoke(IPC.gameExtras, id),
  /** Avancement des téléchargements Steam en cours (id du jeu → pourcentage). */
  onInstallProgress: (cb: (progress: InstallProgress) => void) => listen(IPC.steamInstallProgress, cb),
  /** Avancement actuel (à demander à l'ouverture : les messages envoyés avant ont été manqués). */
  getInstallProgress: (): Promise<InstallProgress> => ipcRenderer.invoke(IPC.getInstallProgress),
  /** Chemin complet d'un fichier glissé-déposé dans la fenêtre. */
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),

  // --- Lancement ---
  launchGame: (id: string): Promise<void> => ipcRenderer.invoke(IPC.launchGame, id),
  killGame: (): Promise<void> => ipcRenderer.invoke(IPC.killGame),
  /** Jeu en cours : cache Gamer Room et remet le jeu au premier plan. */
  resumeGame: (): Promise<void> => ipcRenderer.invoke(IPC.resumeGame),
  /** Écran de chargement : montre le launcher caché derrière Gamer Room (pour y cliquer sur « Jouer », se connecter…). */
  showLauncher: (): Promise<void> => ipcRenderer.invoke(IPC.showLauncher),
  /** Rideau des transitions : ce qu'il doit afficher (voir main/curtain.ts). */
  onCurtainContent: (cb: (content: CurtainContent) => void) => listen(IPC.curtainContent, cb),
  /** Lave partagée (main/lavaSync.ts) : le main demande l'état de la lave de cette fenêtre… */
  onLavaRequest: (cb: (request: { id: number; withCard: boolean }) => void) => listen(IPC.lavaRequest, cb),
  sendLavaState: (id: number, state: LavaState | null): void => ipcRenderer.send(IPC.lavaState, { id, state }),
  /** …ou lui donne l'état de la lave de l'autre fenêtre. */
  onLavaApply: (cb: (state: LavaState) => void) => listen(IPC.lavaApply, cb),
  /** L'état numéro `id` est dessiné à l'écran (voir main/paintAck.ts). */
  painted: (id: number): Promise<void> => ipcRenderer.invoke(IPC.painted, id),
  /** Mode manette (souris cachée) : partagé entre le hub et le rideau (voir main/padMode.ts). */
  setPadMode: (on: boolean): void => ipcRenderer.send(IPC.padMode, on),
  getPadMode: (): Promise<boolean> => ipcRenderer.invoke(IPC.getPadMode),
  onPadMode: (cb: (on: boolean) => void) => listen(IPC.padMode, cb),
  onRunningState: (cb: (state: RunningState) => void) => listen(IPC.runningState, cb),

  // --- SteamGridDB ---
  /** Recherche un jeu ; si le nom ne donne rien, essaie des orthographes corrigées. */
  sgdbSearch: (term: string): Promise<SgdbSearchResult> => ipcRenderer.invoke(IPC.sgdbSearch, term),
  sgdbGrids: (sgdbId: number): Promise<SgdbGrid[]> => ipcRenderer.invoke(IPC.sgdbGrids, sgdbId),
  sgdbSetCover: (gameId: string, url: string, sgdbId: number): Promise<Game> =>
    ipcRenderer.invoke(IPC.sgdbSetCover, gameId, url, sgdbId),
  sgdbAutoCover: (gameId: string): Promise<AutoCoverResult> => ipcRenderer.invoke(IPC.sgdbAutoCover, gameId),

  // --- Paramètres ---
  getSettings: (): Promise<Settings> => ipcRenderer.invoke(IPC.getSettings),
  saveSettings: (patch: Partial<Settings>): Promise<Settings> => ipcRenderer.invoke(IPC.saveSettings, patch),

  // --- Fenêtre ---
  toggleFullscreen: (): Promise<boolean> => ipcRenderer.invoke(IPC.toggleFullscreen),
  setFullscreen: (value: boolean): Promise<void> => ipcRenderer.invoke(IPC.setFullscreen, value),

  // --- Mise à jour ---
  onUpdateStatus: (cb: (status: UpdateStatus) => void) => listen(IPC.updateStatus, cb),
  checkUpdate: (): Promise<void> => ipcRenderer.invoke(IPC.checkUpdate),
  downloadUpdate: (): Promise<void> => ipcRenderer.invoke(IPC.downloadUpdate),
  installUpdate: (): Promise<void> => ipcRenderer.invoke(IPC.installUpdate),

  // --- Flawless Widescreen ---
  /** Correctifs installés + celui reconnu pour ce jeu (écran "Modifier"). */
  fwsGameInfo: (gameId: string): Promise<FwsGameInfo> => ipcRenderer.invoke(IPC.fwsGameInfo, gameId),
  fwsStatus: (): Promise<FwsStatus> => ipcRenderer.invoke(IPC.fwsStatus),
  /** Demande l'autorisation administrateur (une seule fois) pour lancer Flawless Widescreen. */
  fwsAuthorize: (): Promise<FwsStatus> => ipcRenderer.invoke(IPC.fwsAuthorize),
  fwsPickFolder: (): Promise<FwsStatus> => ipcRenderer.invoke(IPC.fwsPickFolder),

  // --- Menu en jeu (bouton Guide / PS maintenu) ---
  /** Le menu vient de s'ouvrir par-dessus le jeu. */
  onOverlayOpened: (cb: (info: OverlayInfo) => void) => listen(IPC.overlayOpened, cb),
  overlayAction: (action: OverlayAction): Promise<void> => ipcRenderer.invoke(IPC.overlayAction, action),

  // --- Menu « Nouveautés » ---
  /** Promos, jeux gratuits, sorties et actus (gardés 15 min ; `refresh` : retélécharger). */
  getNews: (refresh = false): Promise<NewsFeed> => ipcRenderer.invoke(IPC.newsGet, refresh),
  /** Ouvre la page d'un jeu Steam dans Steam (panneau). Renvoie 'web' si c'est impossible (Steam pas installé). */
  openNewsGame: (steamAppId: number | undefined, name: string): Promise<'steam' | 'web'> =>
    ipcRenderer.invoke(IPC.newsOpenGame, steamAppId, name),
  /** Lecteur d'articles : ouvre une page web dans le hub. */
  openNewsReader: (url: string): Promise<void> => ipcRenderer.invoke(IPC.newsReaderOpen, url),
  setNewsReaderSlot: (slot: PanelSlot): Promise<void> => ipcRenderer.invoke(IPC.newsReaderSlot, slot),
  /** Fait défiler la page du lecteur (pixels, positif = vers le bas). */
  scrollNewsReader: (delta: number): Promise<void> => ipcRenderer.invoke(IPC.newsReaderScroll, delta),
  newsReaderBack: (): Promise<void> => ipcRenderer.invoke(IPC.newsReaderBack),
  closeNewsReader: (): Promise<void> => ipcRenderer.invoke(IPC.newsReaderClose),
  onNewsReader: (cb: (state: NewsReaderState) => void) => listen(IPC.newsReaderState, cb),
  // --- Sortie du son (casque, enceintes…) ---
  /** Les sorties du son branchées, avec celle utilisée en ce moment. */
  audioOutputs: (): Promise<AudioDevice[]> => ipcRenderer.invoke(IPC.audioOutputs),
  /** Fait sortir le son par ce périphérique (son `id`). */
  setAudioOutput: (id: string): Promise<void> => ipcRenderer.invoke(IPC.setAudioOutput, id),
  /** Volume de la sortie actuelle (0 à 100, son coupé ?). null s'il n'y a aucune sortie. */
  audioVolume: (): Promise<AudioVolume | null> => ipcRenderer.invoke(IPC.audioVolume),
  /** Règle le volume (0 à 100) ; renvoie le nouvel état. */
  setAudioVolume: (level: number): Promise<AudioVolume | null> => ipcRenderer.invoke(IPC.setAudioVolume, level),
  /** Coupe ou remet le son ; renvoie le nouvel état. */
  setAudioMuted: (muted: boolean): Promise<AudioVolume | null> => ipcRenderer.invoke(IPC.setAudioMuted, muted),

  getVersion: (): Promise<string> => ipcRenderer.invoke(IPC.getVersion)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
