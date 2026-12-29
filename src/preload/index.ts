// Le "preload" est le pont entre l'interface et le main.
// On expose à l'interface UNIQUEMENT les fonctions listées ici, sous `window.api`.
// L'interface n'a pas accès à Node.js ni au disque directement : c'est voulu (sécurité).

import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC } from '@shared/ipc'
import type { LanguageId, LanguagePack } from '@shared/i18n'
import type { PanelKeyboardState } from '@shared/keyboardLayout'
import type { HubMark, HubSizeRequest, ZoomMessage } from '@shared/hubZoom'
import type { CarnetEntryInput, CarnetState } from '@shared/carnet'
import type { GameSaves, SaveOneResult, SavesAllResult, SavesInfo } from '@shared/saves'
import type { ClipCommand, ClipEvent, ClipSaved, ClipStatus } from '@shared/clips'
import type { FolderListing, InstallChoice } from '@shared/install'
import type { QuestionAnswer } from '@shared/question'
import type { DownloadOrder, Downloads, ReadyNotice } from '@shared/downloads'
import type { HubOrder, PageRequest } from '@shared/pages'
import type {
  AppleWebStart,
  AppleWebStatus,
  MusicControl,
  MusicPlayback,
  MusicPlayResult,
  MusicSearchKind,
  MusicSearchResult,
  MusicPlaylist,
  MusicShelf,
  MusicTracksPage,
  SpotifyStatus,
  AccountAction,
  AccountReply,
  AccountStatus,
  LauncherId,
  LauncherOnPc,
  PcHardware,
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
  InviteCode,
  OverlayAction,
  OverlayClosingStep,
  OverlayInfo,
  RunningState,
  SgdbGrid,
  SgdbSearchResult,
  Settings,
  SteamGameEntry,
  GameInfo,
  GameArt,
  AnimatedHeroCandidate,
  InstallProgress,
  LauncherPanelState,
  PanelMaskState,
  PanelPadState,
  PanelSlot,
  DetectedGame,
  NewsFeed,
  NewsReaderState,
  ShopGame,
  ShopGamePage,
  ShopHome,
  ShopMore,
  ShopPageRequest,
  MediaApp,
  NowPlaying,
  RadioState,
  RadioStation,
  ControllerDevice,
  DiskSpace,
  PadMotion,
  PadRemap,
  RelayedPad,
  RedeemResult,
  SocialState,
  ToastContent,
  VoiceCommand,
  VoiceEvent,
  UpdateStatus
} from '@shared/types'
import type { FilmCue, FilmKit, FilmReply } from '@shared/film'

/** S'abonne à un message envoyé par le main. Renvoie une fonction pour se désabonner. */
function listen<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api = {
  // --- Langue ---
  /**
   * La langue de Gamer Room et tous ses textes. Réponse immédiate (`sendSync`, une seule fois au chargement) : sans
   * elle, chaque fenêtre s'afficherait d'abord en français, puis changerait.
   */
  getLanguage: (): LanguagePack => ipcRenderer.sendSync(IPC.getLanguage) as LanguagePack,
  /** La langue vient de changer (Paramètres › Appli) : voici les nouveaux textes. */
  onLanguageChanged: (cb: (pack: LanguagePack) => void) => listen(IPC.languageChanged, cb),
  /** La langue de Windows, parmi celles de Gamer Room. */
  systemLanguage: (): Promise<LanguageId> => ipcRenderer.invoke(IPC.getSystemLanguage),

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
  /** Un jeu vient d'être retiré de Gamer Room (peut-être depuis l'autre fenêtre) : son numéro. */
  onGameRemoved: (cb: (id: string) => void) => listen(IPC.gameRemoved, cb),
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
  openDownloads: (id: string): Promise<void> => ipcRenderer.invoke(IPC.openDownloads, id),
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
  /** « Mes mails » : la boîte mail du joueur, ouverte dans son navigateur et montrée dans le panneau (main/panelMail.ts). */
  openLauncherPanelMail: (): Promise<void> => ipcRenderer.invoke(IPC.launcherPanelMail),
  /** Carte « Installer » de Gamer Room : un disque, un dossier ou une case, changé tout de suite chez le magasin. */
  chooseInstall: (choice: InstallChoice): Promise<void> => ipcRenderer.invoke(IPC.installChoose, choice),
  /** … et « Installer ». */
  giveInstallOrder: (): Promise<void> => ipcRenderer.invoke(IPC.installOrder),
  /** « Voir la fenêtre de Steam » : la vraie fenêtre du magasin, à la place de la carte. */
  showStoreWindow: (): Promise<void> => ipcRenderer.invoke(IPC.installShowStore),
  /** Choisir un autre dossier : les disques (null), ou les dossiers contenus dans `path`. */
  listFolders: (path: string | null): Promise<FolderListing> => ipcRenderer.invoke(IPC.listFolders, path),
  /** Le programme du panneau demande un dossier : celui que le joueur a choisi, ou null (il annule). */
  answerFolder: (path: string | null): Promise<void> => ipcRenderer.invoke(IPC.folderAnswer, path),
  /** … ou il préfère la vraie fenêtre de Windows (créer un dossier, un endroit du réseau…). */
  showFolderWindow: (): Promise<void> => ipcRenderer.invoke(IPC.folderShowReal),
  /** Une petite question du magasin, posée par Gamer Room : la réponse du joueur, à recopier dans sa fenêtre. */
  answerQuestion: (answer: QuestionAnswer): Promise<void> => ipcRenderer.invoke(IPC.questionAnswer, answer),
  /** … ou il préfère la vraie fenêtre. */
  showQuestionWindow: (): Promise<void> => ipcRenderer.invoke(IPC.questionShowReal),
  /** Le masque posé sur la fenêtre du panneau (sa bande du haut cache la barre de titre, voir main/panelMask.ts). */
  onPanelMask: (cb: (state: PanelMaskState) => void) => listen(IPC.panelMaskState, cb),
  /**
   * Le clavier virtuel de la manette pour la fenêtre du panneau (fenêtre à part, voir main/panelKeyboard.ts) :
   * ce qu'il doit montrer, « je suis prêt », et le clic sur une touche. Aucun texte ne passe par ici.
   */
  onPanelKeyboard: (cb: (state: PanelKeyboardState) => void) => listen(IPC.panelKeyboard, cb),
  panelKeyboardReady: (): void => ipcRenderer.send(IPC.panelKeyboardReady),
  pressPanelKey: (row: number, col: number): void => ipcRenderer.send(IPC.panelKeyboardPress, row, col),
  /** Panneau de détails : fiche du jeu (page Steam ou Wikipédia) et succès Steam. */
  gameInfo: (id: string): Promise<GameInfo> => ipcRenderer.invoke(IPC.gameInfo, id),
  /** Accueil : grande image de fond et logo du jeu choisi (null = pas trouvé). */
  gameArt: (id: string): Promise<GameArt> => ipcRenderer.invoke(IPC.gameArt, id),
  /** Adresse de l'image animée du jeu (SteamGridDB), ou null. */
  /** Images animées possibles du jeu, la meilleure d'abord (sans les extraits de vidéo déjà repérés). */
  animatedHero: (id: string): Promise<AnimatedHeroCandidate[]> => ipcRenderer.invoke(IPC.animatedHero, id),
  /** Une image animée a été regardée : `calm` = vraie image animée, sinon extrait de vidéo (jamais remontré). */
  animatedHeroChecked: (url: string, calm: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.animatedHeroChecked, url, calm),
  /** DA Pop : nom du fichier de la jaquette CARRÉE du jeu (à afficher par cover://img/…), ou null. */
  squareCover: (id: string): Promise<string | null> => ipcRenderer.invoke(IPC.squareCover, id),
  /** Panneau de détails : avis, joueurs en ligne, âge (PEGI…) et actualités Steam (demandés après la fiche). */
  gameExtras: (id: string): Promise<GameExtras> => ipcRenderer.invoke(IPC.gameExtras, id),
  /** Avancement des téléchargements Steam en cours (id du jeu → pourcentage). */
  onInstallProgress: (cb: (progress: InstallProgress) => void) => listen(IPC.steamInstallProgress, cb),
  /** Avancement actuel (à demander à l'ouverture : les messages envoyés avant ont été manqués). */
  getInstallProgress: (): Promise<InstallProgress> => ipcRenderer.invoke(IPC.getInstallProgress),
  onDownloads: (cb: (downloads: Downloads) => void) => listen(IPC.downloads, cb),
  getDownloads: (): Promise<Downloads> => ipcRenderer.invoke(IPC.getDownloads),
  /** Met ce téléchargement en route, ou en pause. Faux : le magasin n'a pas répondu, sa vraie page est montrée. */
  controlDownload: (id: string, order: DownloadOrder): Promise<boolean> => ipcRenderer.invoke(IPC.controlDownload, id, order),
  onGameReady: (cb: (notice: ReadyNotice) => void) => listen(IPC.gameReady, cb),
  /** Chemin complet d'un fichier glissé-déposé dans la fenêtre. */
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),

  // --- Lancement ---
  /** `updateFirst` : le joueur veut d'abord sa mise à jour (carte « Mise à jour »), même si on peut jouer sans elle. */
  launchGame: (id: string, updateFirst = false): Promise<void> => ipcRenderer.invoke(IPC.launchGame, id, updateFirst),
  killGame: (): Promise<void> => ipcRenderer.invoke(IPC.killGame),
  /** Jeu en cours : cache Gamer Room et remet le jeu au premier plan. */
  resumeGame: (): Promise<void> => ipcRenderer.invoke(IPC.resumeGame),
  /** Écran de chargement : montre le launcher caché derrière Gamer Room (pour y cliquer sur « Jouer », se connecter…). */
  showLauncher: (): Promise<void> => ipcRenderer.invoke(IPC.showLauncher),
  /** Rideau des transitions : ce qu'il doit afficher (voir main/curtain.ts). */
  onCurtainContent: (cb: (content: CurtainContent) => void) => listen(IPC.curtainContent, cb),
  /** Animations de lancement (main/film/) : un ordre pour cette fenêtre, sa réponse… */
  onFilmCue: (cb: (cue: FilmCue) => void) => listen(IPC.filmCue, cb),
  filmReply: (reply: FilmReply): void => ipcRenderer.send(IPC.filmReply, reply),
  /** …et de quoi dessiner la même image que le hub : le hub l'envoie, le rideau le reçoit. */
  sendFilmKit: (kit: FilmKit): void => ipcRenderer.send(IPC.filmKit, kit),
  onFilmKit: (cb: (kit: FilmKit) => void) => listen(IPC.filmKit, cb),
  /** Lave partagée (main/lavaSync.ts) : le main demande l'état de la lave de cette fenêtre… */
  onLavaRequest: (cb: (request: { id: number; withCard: boolean }) => void) => listen(IPC.lavaRequest, cb),
  sendLavaState: (id: number, state: LavaState | null): void => ipcRenderer.send(IPC.lavaState, { id, state }),
  /** …ou lui donne l'état de la lave de l'autre fenêtre. */
  onLavaApply: (cb: (state: LavaState) => void) => listen(IPC.lavaApply, cb),
  /** L'état numéro `id` est dessiné à l'écran (voir main/paintAck.ts). */
  painted: (id: number, complete?: boolean): Promise<void> => ipcRenderer.invoke(IPC.painted, id, complete),
  /** Mode manette (souris cachée) : partagé entre le hub et le rideau (voir main/padMode.ts). */
  setPadMode: (on: boolean): void => ipcRenderer.send(IPC.padMode, on),
  getPadMode: (): Promise<boolean> => ipcRenderer.invoke(IPC.getPadMode),
  onPadMode: (cb: (on: boolean) => void) => listen(IPC.padMode, cb),
  onRunningState: (cb: (state: RunningState) => void) => listen(IPC.runningState, cb),
  /** Manettes PlayStation lues par le main (Chromium ne les comprend pas toujours, voir main/padRelay.ts). */
  onSonyPads: (cb: (pads: RelayedPad[]) => void) => listen(IPC.sonyPads, cb),
  /** Gyroscope : de combien la manette a tourné depuis le message précédent (voir main/padMotion.ts). */
  onPadMotion: (cb: (motion: PadMotion) => void) => listen(IPC.padMotion, cb),
  /** Demande (true) ou arrête (false) l'envoi du gyroscope à cette fenêtre. */
  setPadMotionWanted: (on: boolean): void => ipcRenderer.send(IPC.padMotionWanted, on),
  /** Les manettes branchées et leur vrai modèle (menu « Mes manettes »). */
  listControllers: (): Promise<ControllerDevice[]> => ipcRenderer.invoke(IPC.listControllers),
  /** Les touches des manettes ont été changées (dans n'importe quelle fenêtre). */
  onPadRemapChanged: (cb: (remap: PadRemap) => void) => listen(IPC.padRemapChanged, cb),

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
  /** Une AUTRE fenêtre de Gamer Room vient de changer un réglage (le menu sur le côté, pour le hub). */
  onSettingsChanged: (cb: (settings: Settings) => void) => listen(IPC.settingsChanged, cb),

  // --- Fenêtre ---
  toggleFullscreen: (): Promise<void> => ipcRenderer.invoke(IPC.toggleFullscreen),
  /** Le hub est-il en plein écran ? (demandé du hub, ou du menu sur le côté) */
  isHubFullscreen: (): Promise<boolean> => ipcRenderer.invoke(IPC.hubFullscreen),
  setFullscreen: (value: boolean): Promise<void> => ipcRenderer.invoke(IPC.setFullscreen, value),
  /** Le voile du passage en plein écran : ce qu'il doit dessiner (voir main/hubZoom.ts). */
  onHubZoom: (cb: (message: ZoomMessage) => void) => listen(IPC.hubZoom, cb),
  /** Le hub vient de changer de taille : répondre par `hubRedrawn` une fois redessiné. */
  onHubSizeRequest: (cb: (request: HubSizeRequest) => void) => listen(IPC.hubSize, cb),
  hubRedrawn: (id: number, marks: HubMark[]): Promise<void> => ipcRenderer.invoke(IPC.hubRedrawn, id, marks),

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
  /** Il ne montrait que la photo du jeu (OverlayInfo.waits) : tout est prêt dessous, il peut entrer. */
  onOverlayEnter: (cb: () => void) => listen(IPC.overlayEnter, () => cb()),
  /** Il se ferme : le panneau sort, puis la photo du jeu s'efface, puis plus rien n'est à l'écran. */
  onOverlayClosing: (cb: (step: OverlayClosingStep) => void) => listen(IPC.overlayClosing, cb),
  overlayAction: (action: OverlayAction): Promise<void> => ipcRenderer.invoke(IPC.overlayAction, action),
  /** Depuis le hub : ouvre ce menu sur le côté, sur sa liste ou droit sur une page. Déjà ouvert : il se ferme. */
  openSideMenu: (page?: PageRequest): Promise<void> => ipcRenderer.invoke(IPC.overlayOpen, page),
  /** Depuis ce menu : il se ferme, et le hub fait ça (en pleine partie, il revient d'abord ; le jeu attend derrière). */
  askHub: (order: HubOrder): Promise<void> => ipcRenderer.invoke(IPC.overlayAskHub, order),
  onHubOrder: (cb: (order: HubOrder) => void) => listen(IPC.hubOrder, cb),
  /** Ce que ce menu a demandé pendant que le hub était fermé (une seule fois ; null : rien). */
  waitingHubOrder: (): Promise<HubOrder | null> => ipcRenderer.invoke(IPC.hubOrderWaiting),
  /** Le menu est posé sur le hub, ou vient de s'en aller. */
  onMenuOverHub: (cb: (open: boolean) => void) => listen(IPC.overlayOverHub, cb),
  /** Une photo toute petite du hub, sans le menu : son verre, refait quand une couleur change. */
  hubGlass: (): Promise<string | null> => ipcRenderer.invoke(IPC.overlayGlass),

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
  // --- Magasin (acheter des jeux) ---
  /** Les onglets du magasin (gardés 15 min ; `refresh` : retélécharger). */
  shopHome: (refresh = false): Promise<ShopHome> => ipcRenderer.invoke(IPC.shopHome, refresh),
  /** La suite d'une rangée (son `id`), après les `from` premiers jeux déjà reçus. */
  shopMore: (section: string, from: number): Promise<ShopMore> => ipcRenderer.invoke(IPC.shopMore, section, from),
  /** La grande image (Steam) de jeux d'un autre magasin, par leur nom ; null : il n'y en a pas. Absent : à redemander. */
  shopPictures: (names: string[]): Promise<Record<string, string | null>> => ipcRenderer.invoke(IPC.shopPictures, names),
  /** Cherche un jeu à acheter (Steam, puis GOG). */
  shopSearch: (query: string): Promise<ShopGame[]> => ipcRenderer.invoke(IPC.shopSearch, query),
  /** La fiche d'un jeu du magasin et où l'acheter, le moins cher d'abord. */
  shopPage: (request: ShopPageRequest): Promise<ShopGamePage> => ipcRenderer.invoke(IPC.shopPage, request),
  /** Ouvre une offre (son numéro, donné par shopPage) dans le panneau. false : offre inconnue. */
  shopBuy: (offerId: string): Promise<boolean> => ipcRenderer.invoke(IPC.shopBuy, offerId),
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
  // --- Menu « Musique et vocal » ---
  /** Applis de musique et de vocal connues, installées / ouvertes sur ce PC. */
  mediaApps: (): Promise<MediaApp[]> => ipcRenderer.invoke(IPC.mediaApps),
  /** Ouvre l'appli dans le panneau du hub ('app'), ou sa page du Microsoft Store si elle manque ('store'). */
  openMediaApp: (id: string): Promise<'app' | 'store' | false> => ipcRenderer.invoke(IPC.mediaOpen, id),
  /** Le site de Spotify ou d'Apple Music, dans le navigateur du joueur montré dans le panneau (main/webPlayers.ts). */
  openWebPlayer: (id: 'spotify' | 'applemusic'): Promise<void> => ipcRenderer.invoke(IPC.mediaOpenWeb, id),
  /** Apple Music sur le web (main/appleMusicWeb.ts) : connecté ou pas, ce qui joue, playlists, boutons */
  appleWebStatus: (): Promise<AppleWebStatus> => ipcRenderer.invoke(IPC.appleWebGetStatus),
  /** Apple Music démarré en arrière-plan (la page n'est montrée que pour se connecter) */
  appleWebStart: (): Promise<AppleWebStart> => ipcRenderer.invoke(IPC.appleWebStart),
  onAppleWebStatus: (cb: (status: AppleWebStatus) => void) => listen(IPC.appleWebStatus, cb),
  watchAppleWeb: (on: boolean): Promise<void> => ipcRenderer.invoke(IPC.appleWebWatch, on),
  onAppleWebPlayback: (cb: (state: MusicPlayback | null) => void) => listen(IPC.appleWebPlayback, cb),
  appleWebPlaylists: (): Promise<MusicPlaylist[] | { error: string }> => ipcRenderer.invoke(IPC.appleWebPlaylists),
  appleWebControl: (control: Exclude<MusicControl, 'volume'>): Promise<MusicPlayResult> =>
    ipcRenderer.invoke(IPC.appleWebControl, control),
  appleWebPlay: (uri: string): Promise<MusicPlayResult> => ipcRenderer.invoke(IPC.appleWebPlay, uri),
  /** Recherche de musique du Lecteur (catalogue d'Apple Music) */
  appleWebSearch: (term: string): Promise<MusicSearchResult | { error: string }> => ipcRenderer.invoke(IPC.appleWebSearch, term),
  /** Lance un résultat de la recherche (un titre : puis les suivants trouvés, `next`) */
  appleWebPlayItem: (kind: MusicSearchKind, id: string, next?: string[]): Promise<MusicPlayResult> =>
    ipcRenderer.invoke(IPC.appleWebPlayItem, kind, id, next ?? []),
  /** Le lecteur du menu en jeu (main/appleMusicLists.ts) : les familles de playlists, vides si rien n'est connecté */
  appleWebShelves: (): Promise<MusicShelf[]> => ipcRenderer.invoke(IPC.appleWebShelves),
  /** Une centaine de morceaux d'une playlist ou d'un album, à partir de `offset` */
  appleWebTracks: (uri: string, offset: number): Promise<MusicTracksPage | { error: string }> =>
    ipcRenderer.invoke(IPC.appleWebTracks, uri, offset),
  /** Joue une playlist à partir d'un morceau. `mix` : mélangée, dans l'ordre, ou (null) comme c'était réglé */
  appleWebPlayFrom: (uri: string, from: number, mix: boolean | null): Promise<MusicPlayResult> =>
    ipcRenderer.invoke(IPC.appleWebPlayFrom, uri, from, mix),
  /** Va droit à un morceau d'« Ensuite » (1 : le suivant) */
  appleWebHop: (steps: number): Promise<MusicPlayResult> => ipcRenderer.invoke(IPC.appleWebHop, steps),
  /** Avance dans le morceau (ms depuis son début) */
  appleWebSeek: (ms: number): Promise<MusicPlayResult> => ipcRenderer.invoke(IPC.appleWebSeek, ms),
  appleWebLike: (id: string, on: boolean): Promise<MusicPlayResult> => ipcRenderer.invoke(IPC.appleWebLike, id, on),
  /** Radios en ligne : les plus écoutées d'un pays ('top', code pays), d'un genre ('tag') ou par nom. */
  searchRadios: (kind: 'top' | 'tag' | 'name', text: string): Promise<RadioStation[]> =>
    ipcRenderer.invoke(IPC.radioSearch, kind, text),
  playRadio: (station: RadioStation): Promise<void> => ipcRenderer.invoke(IPC.radioPlay, station),
  stopRadio: (): Promise<void> => ipcRenderer.invoke(IPC.radioStop),
  radioState: (): Promise<RadioState> => ipcRenderer.invoke(IPC.radioGetState),
  onRadioState: (cb: (state: RadioState) => void) => listen(IPC.radioState, cb),
  /** YouTube Music dans le hub : l'ouvrir, lui donner sa place, la cacher (elle continue de jouer). */
  openYtMusic: (): Promise<void> => ipcRenderer.invoke(IPC.ytMusicOpen),
  setYtMusicSlot: (slot: PanelSlot): Promise<void> => ipcRenderer.invoke(IPC.ytMusicSlot, slot),
  hideYtMusic: (): Promise<void> => ipcRenderer.invoke(IPC.ytMusicHide),
  /** Échap dans la page de YouTube Music : l'interface ferme sa fenêtre. */
  onYtMusicClosed: (cb: () => void) => listen(IPC.ytMusicClosed, cb),
  /** Le joueur a voulu se connecter à Google : refusé (impossible dans Gamer Room), à expliquer. */
  onYtMusicSignInBlocked: (cb: () => void) => listen(IPC.ytMusicSignInBlocked, cb),
  /** Curseur Musique (0 à 100), à part du volume général. */
  musicVolume: (): Promise<number> => ipcRenderer.invoke(IPC.musicVolumeGet),
  setMusicVolume: (level: number): Promise<number> => ipcRenderer.invoke(IPC.musicVolumeSet, level),
  /** La bande-annonce de la fiche fait du son (la musique s'efface devant elle). */
  setTrailerAudible: (audible: boolean): Promise<void> => ipcRenderer.invoke(IPC.musicTrailerAudible, audible),
  /** Touche multimédia : lecture / pause, morceau suivant, précédent. */
  mediaKey: (key: 'playPause' | 'next' | 'previous'): Promise<void> => ipcRenderer.invoke(IPC.mediaKey, key),
  /** Suit ce qui joue en ce moment (true) ou arrête (false) ; les changements arrivent par onNowPlaying. */
  watchNowPlaying: (on: boolean): Promise<void> => ipcRenderer.invoke(IPC.mediaWatch, on),
  onNowPlaying: (cb: (state: NowPlaying | null) => void) => listen(IPC.mediaNowPlaying, cb),

  // --- Compte Gamer Room (main/account/) ---
  /** Où en est le compte de ce PC ; les changements arrivent par onAccountStatus. */
  accountStatus: (): Promise<AccountStatus> => ipcRenderer.invoke(IPC.accountGetStatus),
  onAccountStatus: (cb: (status: AccountStatus) => void) => listen(IPC.accountStatus, cb),
  /** Un pas (créer le compte, se connecter, mot de passe oublié…) ; la réponse dit la suite à montrer. */
  accountAction: (action: AccountAction): Promise<AccountReply> => ipcRenderer.invoke(IPC.accountAction, action),

  // --- Premier démarrage (renderer firstRun/) ---
  /** Le matériel de ce PC (main/pcHardware.ts). */
  pcHardware: (): Promise<PcHardware> => ipcRenderer.invoke(IPC.pcHardware),
  /** Les magasins de jeux présents sur ce PC (main/pcGames/launchersOnPc.ts). */
  launchersOnPc: (): Promise<LauncherOnPc[]> => ipcRenderer.invoke(IPC.launchersOnPc),
  /** Ouvre la fenêtre d'un magasin dans le panneau du hub (pour s'y connecter). */
  openLauncherPanel: (id: LauncherId): Promise<void> => ipcRenderer.invoke(IPC.openLauncherPanel, id),

  // --- Spotify, piloté par son API (main/spotify/) ---
  /** Où en est la connexion ; les changements arrivent par onSpotifyStatus. */
  spotifyStatus: (): Promise<SpotifyStatus> => ipcRenderer.invoke(IPC.spotifyGetStatus),
  onSpotifyStatus: (cb: (status: SpotifyStatus) => void) => listen(IPC.spotifyStatus, cb),
  /** Ouvre la page de connexion de Spotify (dans le panneau). */
  spotifyLogin: (): Promise<void> => ipcRenderer.invoke(IPC.spotifyLogin),
  spotifyLogout: (): Promise<void> => ipcRenderer.invoke(IPC.spotifyLogout),
  spotifyPlaylists: (): Promise<MusicPlaylist[] | { error: string }> => ipcRenderer.invoke(IPC.spotifyPlaylists),
  /** Un lecteur s'affiche (true) / disparaît (false) ; ce qui joue arrive par onSpotifyPlayback. */
  watchSpotify: (on: boolean): Promise<void> => ipcRenderer.invoke(IPC.spotifyWatch, on),
  onSpotifyPlayback: (cb: (state: MusicPlayback | null) => void) => listen(IPC.spotifyPlayback, cb),
  spotifyControl: (control: MusicControl, value?: number): Promise<MusicPlayResult> =>
    ipcRenderer.invoke(IPC.spotifyControl, control, value),
  spotifyPlay: (uri: string): Promise<MusicPlayResult> => ipcRenderer.invoke(IPC.spotifyPlay, uri),

  // --- Amis et partie vocale (main/social/) ---
  /** Nos amis, les demandes reçues, la partie vocale, l'invitation reçue, notre code d'invitation. */
  socialState: (): Promise<SocialState> => ipcRenderer.invoke(IPC.socialGetState),
  onSocialState: (cb: (state: SocialState) => void) => listen(IPC.socialState, cb),
  /** Petit message à afficher (« Luca a rejoint la partie vocale »…). */
  onSocialNotice: (cb: (text: string) => void) => listen(IPC.socialNotice, cb),
  setMyName: (name: string): Promise<void> => ipcRenderer.invoke(IPC.socialSetName, name),
  answerFriendRequest: (id: string, accept: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.socialAnswerRequest, id, accept),
  removeFriend: (id: string): Promise<void> => ipcRenderer.invoke(IPC.socialRemoveFriend, id),
  /** Demande en ami quelqu'un de notre partie vocale (l'ami d'un ami). */
  addPartyMember: (id: string): Promise<void> => ipcRenderer.invoke(IPC.socialAddMember, id),
  /** Crée notre code d'invitation à 6 chiffres (10 minutes). null si ça a échoué. */
  createInviteCode: (): Promise<InviteCode | null> => ipcRenderer.invoke(IPC.socialCreateCode),
  cancelInviteCode: (): Promise<void> => ipcRenderer.invoke(IPC.socialCancelCode),
  /** Tape le code à 6 chiffres d'un ami : renvoie son pseudo, ou pourquoi ça n'a pas marché. */
  redeemInviteCode: (code: string): Promise<RedeemResult> => ipcRenderer.invoke(IPC.socialRedeemCode, code),
  /** Copie notre code (à 6 chiffres, ou permanent) dans le presse-papiers. false : rien à copier. */
  copyMyCode: (kind: 'invite' | 'permanent'): Promise<boolean> => ipcRenderer.invoke(IPC.socialCopy, kind),
  /** Ajoute l'ami dont le code permanent est dans le presse-papiers. Renvoie un message d'erreur, ou null. */
  addFriendFromClipboard: (): Promise<string | null> => ipcRenderer.invoke(IPC.socialAddFromClipboard),
  /** Invite un ami dans notre partie vocale (créée s'il n'y en a pas). */
  inviteToVoice: (friendId: string): Promise<void> => ipcRenderer.invoke(IPC.voiceInvite, friendId),
  /** Rejoint la partie vocale où se trouve un ami. */
  joinVoiceParty: (friendId: string): Promise<void> => ipcRenderer.invoke(IPC.voiceJoin, friendId),
  /** Accepte (true) ou refuse (false) l'invitation reçue. */
  answerVoiceInvite: (accept: boolean): Promise<void> => ipcRenderer.invoke(IPC.voiceAnswer, accept),
  /** Quitte la partie vocale. */
  hangUpVoice: (): Promise<void> => ipcRenderer.invoke(IPC.voiceHangUp),
  setVoiceMuted: (muted: boolean): Promise<void> => ipcRenderer.invoke(IPC.voiceMute, muted),
  /** Volume d'un membre de la partie chez nous (0 à 100). */
  setVoiceVolume: (id: string, level: number): Promise<void> => ipcRenderer.invoke(IPC.voiceVolume, id, level),
  /** Fenêtre cachée de la voix seulement (voice/voiceEngine.ts) : ordres du main et nouvelles en retour. */
  onVoiceCommand: (cb: (command: VoiceCommand) => void) => listen(IPC.voiceCommand, cb),
  sendVoiceEvent: (event: VoiceEvent): void => ipcRenderer.send(IPC.voiceEvent, event),
  /** Notification par-dessus le jeu seulement (ToastWindow.tsx) : son contenu, « j'écoute », et le clic dessus. */
  onToast: (cb: (content: ToastContent) => void) => listen(IPC.toast, cb),
  toastReady: (): void => ipcRenderer.send(IPC.toastReady),
  toastClick: (): void => ipcRenderer.send(IPC.toastClick),
  onGoToGame: (cb: (gameId: string) => void) => listen(IPC.goToGame, cb),

  // --- Carnet de jeux (main/carnet/) ---
  /** Notre carnet (fiches, journal, jeux de chevet) et celui de nos amis. */
  carnetState: (): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetGetState),
  onCarnetState: (cb: (state: CarnetState) => void) => listen(IPC.carnetState, cb),
  /** Enregistre la fiche d'un jeu (une fiche vide est retirée du carnet). */
  saveCarnetEntry: (input: CarnetEntryInput): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetSave, input),
  removeCarnetEntry: (key: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetRemove, key),
  /** Met un jeu dans nos 4 jeux de chevet, ou l'en retire (ok : false si les 4 places sont prises). */
  toggleCarnetFavorite: (key: string): Promise<{ ok: boolean; state: CarnetState }> => ipcRenderer.invoke(IPC.carnetFavorite, key),
  /** « J'aime » l'avis d'un ami sur un jeu (ou ne l'aime plus). */
  toggleCarnetCheer: (owner: string, key: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetCheer, owner, key),
  setCarnetSharing: (on: boolean): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetShare, on),
  markCarnetFeedSeen: (): Promise<void> => ipcRenderer.invoke(IPC.carnetFeedSeen),
  /** Publie un de nos clips dans notre carnet, avec quelques mots (nos amis en voient l'image). */
  publishClip: (clipId: string, caption: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetPublishClip, clipId, caption),
  /** Change les quelques mots d'une publication. */
  setPostCaption: (postId: string, caption: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetCaption, postId, caption),
  /** Retire une publication du carnet (le clip reste sur le PC). */
  unpublishClip: (postId: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetUnpublish, postId),
  /** Réaction rapide sur l'avis (ou le clip) d'un ami ; la même encore, ou null : retirée. */
  setCarnetReaction: (owner: string, key: string, r: string | null): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetReact, owner, key, r),
  /** Conseille un jeu à des amis, avec un des petits mots tout prêts (ou ''). */
  sendCarnetReco: (to: string[], game: { key: string; name: string; steamAppId: number | null }, word: string): Promise<CarnetState> =>
    ipcRenderer.invoke(IPC.carnetReco, to, game, word),
  /** « Merci ! » pour un conseil reçu. */
  thankCarnetReco: (from: string, id: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetThanks, from, id),
  markCarnetActivitySeen: (): Promise<void> => ipcRenderer.invoke(IPC.carnetActivitySeen),
  /** Carnet public : tout le monde le voit (sur les relais Nostr), ou non (tout y est effacé). */
  setCarnetPublic: (on: boolean): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetPublic, on),
  /**
   * Va lire sur les relais : « Tout le monde » (les derniers avis publics), les avis publics sur un jeu, le carnet public
   * de quelqu'un. Le résultat arrive dans l'état du carnet (publicSeen) ; renvoie false si aucun relais n'a répondu.
   */
  carnetDiscover: (): Promise<boolean> => ipcRenderer.invoke(IPC.carnetDiscover),
  carnetPublicGame: (key: string): Promise<boolean> => ipcRenderer.invoke(IPC.carnetPublicGame, key),
  carnetPublicPerson: (id: string): Promise<boolean> => ipcRenderer.invoke(IPC.carnetPublicPerson, id),
  /** Masque (ou réaffiche) quelqu'un du carnet public. */
  muteCarnetPerson: (id: string, muted: boolean): Promise<CarnetState> => ipcRenderer.invoke(IPC.carnetMute, id, muted),
  /** Demande en ami quelqu'un vu dans le carnet public. Renvoie un message d'erreur, ou null. */
  addCarnetFriend: (id: string): Promise<string | null> => ipcRenderer.invoke(IPC.carnetAddFriend, id),

  // --- Clips : les 30 dernières secondes d'une partie (main/clips/) ---
  /** Où en est l'enregistrement (menu en jeu). */
  clipStatus: (): Promise<ClipStatus> => ipcRenderer.invoke(IPC.clipStatus),
  /** Allume ou coupe les clips. */
  setClipsEnabled: (on: boolean): Promise<ClipStatus> => ipcRenderer.invoke(IPC.clipEnable, on),
  /** Menu en jeu : enregistre les 30 dernières secondes (null : rien à enregistrer). */
  saveClip: (): Promise<ClipSaved | null> => ipcRenderer.invoke(IPC.clipSave),
  /** Efface un clip de ce PC (et sa publication s'il était publié). */
  removeClip: (clipId: string): Promise<CarnetState> => ipcRenderer.invoke(IPC.clipRemove, clipId),
  /** Fenêtre cachée qui filme : les ordres du main, et ses nouvelles. */
  onClipCommand: (cb: (command: ClipCommand) => void) => listen(IPC.clipCommand, cb),
  clipEvent: (event: ClipEvent): void => ipcRenderer.send(IPC.clipEvent, event),

  // --- Sauvegardes : des copies seulement (main/saves/) ---
  /** « Copier tous les jeux maintenant » (seulement ceux dont les sauvegardes ont changé). */
  makeAllSavePoints: (): Promise<SavesAllResult> => ipcRenderer.invoke(IPC.savesAll),
  /** Menu en jeu : une copie des sauvegardes de ce jeu, tout de suite (si elles ont changé). */
  makeSavePoint: (gameId: string): Promise<SaveOneResult> => ipcRenderer.invoke(IPC.savesOne, gameId),
  /** Le dossier des copies, les jeux copiés, la liste de Ludusavi (Paramètres › Jeux). */
  savesInfo: (): Promise<SavesInfo> => ipcRenderer.invoke(IPC.savesInfo),
  /** Menu sous le hub : les copies d'un jeu, et si Gamer Room sait en faire une (par makeSavePoint). */
  gameSaves: (gameId: string): Promise<GameSaves> => ipcRenderer.invoke(IPC.savesOfGame, gameId),

  /** La place libre sur les disques où il y a des jeux (menu sous le hub, « Ce PC »). */
  diskSpaces: (): Promise<DiskSpace[]> => ipcRenderer.invoke(IPC.diskSpaces),

  getVersion: (): Promise<string> => ipcRenderer.invoke(IPC.getVersion)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
