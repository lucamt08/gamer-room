// Noms des "canaux" de communication entre l'interface (renderer) et le
// processus principal (main). On les met ici pour éviter les fautes de frappe :
// main/ipc.ts et preload/index.ts utilisent les mêmes constantes.

export const IPC = {
  // Langue (main/appLanguage.ts)
  getLanguage: 'language:get', // la langue et ses textes, demandés par chaque fenêtre avant de s'afficher
  languageChanged: 'language:changed', // main → toutes les fenêtres : nouvelle langue et ses textes
  getSystemLanguage: 'language:system', // la langue de Windows (« Automatique » dans les Paramètres)

  // Bibliothèque
  getGames: 'library:get',
  pickExecutable: 'library:pick',
  addGame: 'library:add',
  updateGame: 'library:update',
  removeGame: 'library:remove',
  removeGames: 'library:remove-many', // suppression en masse (fenêtre « Gérer la bibliothèque »)
  gameUpdated: 'library:game-updated', // main → renderer (un jeu a changé : corrigé en arrière-plan, ou réglé dans une autre fenêtre)
  gameRemoved: 'library:game-removed', // main → renderer (un jeu retiré depuis ses réglages, dans une autre fenêtre)

  // Jeux de la bibliothèque Steam (installés ou non)
  steamListGames: 'steam:list',
  steamAddGames: 'steam:add',
  installGame: 'game:install', // Steam ou Epic : ouvre l'installation dans le magasin
  openDownloads: 'game:open-downloads', // Téléchargement en cours : ouvre la page des téléchargements de Steam
  // Panneau « launcher dans Gamer Room » (la vraie fenêtre du launcher affichée dans le hub)
  launcherPanelState: 'launcher-panel:state', // main → renderer
  launcherPanelSlot: 'launcher-panel:slot', // emplacement réservé à la fenêtre
  launcherPanelClose: 'launcher-panel:close', // fermer le panneau (fenêtre rangée derrière ou ouverte à part)
  launcherPanelPad: 'launcher-panel:pad', // main → renderer : la manette dans le panneau (aide, boutons de la fenêtre)
  launcherPanelPress: 'launcher-panel:press', // appuyer sur un bouton de la fenêtre (son numéro dans la liste)
  launcherPanelMail: 'launcher-panel:mail', // « Mes mails » : ouvrir la boîte mail du joueur dans le panneau
  // La carte « Installer » de Gamer Room, à la place de la fenêtre du magasin (main/installCard/)
  installChoose: 'install:choose', // un disque, un dossier ou une case : fait tout de suite dans la boîte du magasin
  installOrder: 'install:order', // « Installer »
  installShowStore: 'install:show-store', // « Voir la fenêtre de Steam » : la vraie fenêtre, à la place de la carte
  listFolders: 'install:folders', // choisir un autre dossier : les disques, puis leurs dossiers
  // Le programme du panneau demande un dossier : il se choisit dans Gamer Room (main/folderWindow.ts)
  folderAnswer: 'launcher-panel:folder', // le dossier choisi, ou null (annulé)
  folderShowReal: 'launcher-panel:folder-window', // « Voir la fenêtre de Windows »
  // Il pose une petite question : elle est posée par Gamer Room (main/questionCard/)
  questionAnswer: 'launcher-panel:question', // la réponse du joueur
  questionShowReal: 'launcher-panel:question-window', // « Voir la fenêtre de Steam »
  panelMaskState: 'panel-mask:state', // main → masque posé sur la fenêtre du panneau (titre, tailles)
  panelKeyboard: 'panel-keyboard:state', // main → clavier virtuel du panneau (main/panelKeyboard.ts) : ce qu'il montre
  panelKeyboardReady: 'panel-keyboard:ready', // la page du clavier est prête à dessiner
  panelKeyboardPress: 'panel-keyboard:press', // clic de souris sur une touche (rangée, colonne)

  // Jeux du PC hors Steam (Epic, Battle.net, GOG, jeux sans launcher)
  pcListGames: 'pc:list',
  pcAddGames: 'pc:add',
  pcAddFolder: 'pc:add-folder',

  steamInstallProgress: 'steam:install-progress', // main → renderer (téléchargements en cours)
  getInstallProgress: 'steam:get-install-progress', // renderer → main : où en sont les téléchargements (à l'ouverture)
  downloads: 'downloads:changed', // main → renderer : les téléchargements en cours, tous magasins (shared/downloads.ts)
  getDownloads: 'downloads:get', // renderer → main : les mêmes, demandés à l'ouverture
  controlDownload: 'downloads:control', // renderer → main : le mettre en route, ou en pause
  gameReady: 'downloads:ready', // main → renderer : ce jeu vient de finir de s'installer, ou de se mettre à jour (petite notification)
  gameInfo: 'game:info', // fiche du jeu (Steam ou Wikipédia) + succès Steam (panneau de détails)
  gameArt: 'game:art', // grande image de fond + logo du jeu (accueil, voir gameArt.ts)
  animatedHero: 'game:animated-hero', // images animées possibles du jeu (fond du hub, SteamGridDB, voir animatedHero.ts)
  animatedHeroChecked: 'game:animated-hero-checked', // l'interface a regardé une image animée : vraie, ou extrait de vidéo
  squareCover: 'game:square-cover', // jaquette carrée du jeu (tuiles de la DA Pop, voir squareCover.ts)
  gameExtras: 'game:extras', // avis, joueurs en ligne, âge, actualités Steam (panneau de détails, après la fiche)

  // Lancement
  launchGame: 'game:launch',
  killGame: 'game:kill',
  resumeGame: 'game:resume', // « Reprendre le jeu » : cache le hub et remet le jeu devant
  showLauncher: 'game:show-launcher', // « Afficher le launcher » de l'écran de chargement
  curtainContent: 'curtain:content', // main → rideau : ce qu'il doit afficher (voir main/curtain.ts)
  filmCue: 'film:cue', // main → hub, rideau : un ordre de l'animation de lancement (voir main/film/)
  filmReply: 'film:reply', // hub, rideau → main : la réponse à un ordre
  filmKit: 'film:kit', // hub → main → rideau : de quoi dessiner la même image que le hub (voir film/hub/kit.ts)
  lavaRequest: 'lava:request', // main → fenêtre : « donne l'état de ta lave » (voir main/lavaSync.ts)
  lavaState: 'lava:state', // fenêtre → main : la réponse (temps et énergie de la lave)
  lavaApply: 'lava:apply', // main → fenêtre : « prends cet état » (le hub et le rideau n'ont qu'une seule lave)
  painted: 'window:painted', // interface → main : l'état numéro X est dessiné à l'écran (voir main/paintAck.ts)
  hubZoom: 'hub-zoom:message', // main → voile : le hub passe en plein écran ou en fenêtre (voir main/hubZoom.ts)
  hubSize: 'hub-zoom:size', // main → hub : « préviens-moi quand tu es redessiné à cette taille »
  hubRedrawn: 'hub-zoom:redrawn', // hub → main : « c'est fait », et où sont la carte et les infos du jeu
  padMode: 'input:pad-mode', // interface ↔ main : on joue à la manette (souris cachée partout, voir main/padMode.ts)
  getPadMode: 'input:get-pad-mode',
  sonyPads: 'input:sony-pads', // main → fenêtres : les manettes PlayStation lues par le main (voir main/padRelay.ts)
  padMotion: 'input:pad-motion', // main → fenêtre : de combien la manette a tourné (gyroscope, voir main/padMotion.ts)
  padMotionWanted: 'input:pad-motion-wanted', // fenêtre → main : « envoie-moi le gyroscope » (clavier virtuel ouvert)
  listControllers: 'input:list-controllers', // les manettes branchées et leur vrai modèle (menu « Mes manettes »)
  padRemapChanged: 'input:pad-remap-changed', // main → fenêtres : les touches des manettes ont été changées
  runningState: 'game:state', // main → renderer

  // SteamGridDB
  sgdbSearch: 'sgdb:search',
  sgdbGrids: 'sgdb:grids',
  sgdbSetCover: 'sgdb:set-cover',
  sgdbAutoCover: 'sgdb:auto-cover',

  // Paramètres
  getSettings: 'settings:get',
  saveSettings: 'settings:save',
  settingsChanged: 'settings:changed', // main → les autres fenêtres (le menu sur le côté change un réglage : le hub le montre)

  // Fenêtre du hub
  toggleFullscreen: 'window:toggle-fullscreen',
  hubFullscreen: 'window:hub-fullscreen',
  setFullscreen: 'window:set-fullscreen',

  // Mise à jour
  updateStatus: 'update:status', // main → renderer
  checkUpdate: 'update:check',
  downloadUpdate: 'update:download',
  installUpdate: 'update:install',

  // Flawless Widescreen
  fwsGameInfo: 'fws:game-info',
  fwsStatus: 'fws:status',
  fwsAuthorize: 'fws:authorize',
  fwsPickFolder: 'fws:pick-folder',

  // Menu en jeu (appui long sur le bouton Guide / PS)
  overlayOpened: 'overlay:opened', // main → menu (le menu vient de s'ouvrir, avec les infos du jeu)
  overlayEnter: 'overlay:enter', // main → menu (il ne montrait que la photo du jeu, voir OverlayInfo.waits : il peut entrer)
  overlayClosing: 'overlay:closing', // main → menu (il se ferme : 'panel' = le panneau sort, 'photo' = la photo du jeu s'efface, 'hidden' = plus rien à l'écran)
  overlayAction: 'overlay:action',
  overlayOpen: 'overlay:open', // hub → main : ouvrir (ou fermer) ce menu par-dessus le hub, sur une page ou sur sa liste
  overlayAskHub: 'overlay:ask-hub', // menu → main : le menu se ferme, et le hub fait ça (shared/pages.ts, HubOrder)
  hubOrder: 'overlay:hub-order', // main → hub : la demande du menu
  hubOrderWaiting: 'overlay:hub-order-waiting', // hub → main : ce que le menu avait demandé quand le hub était fermé (il vient de s'ouvrir)
  overlayOverHub: 'overlay:over-hub', // main → hub : le menu est posé sur lui (il continue de bouger derrière)
  overlayGlass: 'overlay:glass', // menu → main : une nouvelle photo du hub, pour son verre (une couleur vient de changer)

  // Menu « Nouveautés » (promos, jeux gratuits, sorties, actus ; voir main/news/)
  newsGet: 'news:get',
  newsOpenGame: 'news:open-game', // un jeu : sa page dans Steam (panneau) si possible, sinon dans le lecteur
  newsReaderOpen: 'news-reader:open', // lecteur d'articles (page web dans le hub, voir main/news/newsReader.ts)
  newsReaderSlot: 'news-reader:slot',
  newsReaderScroll: 'news-reader:scroll',
  newsReaderBack: 'news-reader:back',
  newsReaderClose: 'news-reader:close',
  newsReaderState: 'news-reader:state', // main → interface
  // Magasin : acheter des jeux (voir main/shop/)
  shopHome: 'shop:home',
  shopMore: 'shop:more', // la suite d'une rangée (« Tout voir »)
  shopPictures: 'shop:pictures', // la grande image (Steam) des jeux d'un autre magasin
  shopSearch: 'shop:search',
  shopPage: 'shop:page', // la fiche d'un jeu et où l'acheter
  shopBuy: 'shop:buy', // ouvre une offre dans le panneau (Steam, ou le navigateur du joueur)
  // Sortie du son (casque, enceintes…) : hub et menu en jeu
  audioOutputs: 'audio:outputs',
  setAudioOutput: 'audio:set-output',
  audioVolume: 'audio:volume',
  setAudioVolume: 'audio:set-volume',
  setAudioMuted: 'audio:set-muted',
  // Menu « Musique et vocal » (main/mediaApps.ts, nowPlaying.ts)
  mediaApps: 'media:apps',
  mediaOpen: 'media:open',
  mediaKey: 'media:key',
  mediaOpenWeb: 'media:open-web', // Spotify / Apple Music sur le web, dans le panneau (main/webPlayers.ts)
  // Apple Music sur le web, piloté dans la page (main/appleMusicWeb.ts)
  appleWebGetStatus: 'apple-web:get-status',
  appleWebStart: 'apple-web:start', // Apple Music démarré en arrière-plan depuis le Lecteur (main/appleMusicWeb.ts)
  appleWebStatus: 'apple-web:status', // main → interface : connecté ou pas
  appleWebWatch: 'apple-web:watch',
  appleWebPlayback: 'apple-web:playback', // main → interface : ce qui joue (chaque seconde, tant qu'on regarde)
  appleWebPlaylists: 'apple-web:playlists',
  appleWebControl: 'apple-web:control',
  appleWebPlay: 'apple-web:play',
  appleWebSearch: 'apple-web:search', // recherche de musique du Lecteur (titres, albums, playlists)
  appleWebPlayItem: 'apple-web:play-item', // lance un résultat de la recherche
  // Le lecteur du menu en jeu (main/appleMusicLists.ts)
  appleWebShelves: 'apple-web:shelves', // les familles de playlists : les siennes, et celles qu'Apple propose
  appleWebTracks: 'apple-web:tracks', // tous les morceaux d'une playlist, par centaines
  appleWebPlayFrom: 'apple-web:play-from', // jouer une playlist à partir d'un morceau
  appleWebHop: 'apple-web:hop', // aller droit à un morceau d'« Ensuite »
  appleWebSeek: 'apple-web:seek',
  appleWebLike: 'apple-web:like',
  mediaWatch: 'media:watch',
  mediaNowPlaying: 'media:now-playing', // main → interface
  // Spotify connecté par son API (main/spotify/)
  spotifyGetStatus: 'spotify:get-status',
  spotifyStatus: 'spotify:status', // main → interface

  // Compte Gamer Room (main/account/)
  accountGetStatus: 'account:get-status',
  accountAction: 'account:action', // un pas (créer, se connecter, mot de passe oublié…) : AccountAction → AccountReply
  accountStatus: 'account:status', // main → interface
  // --- Premier démarrage (renderer firstRun/) ---
  pcHardware: 'first-run:hardware',
  launchersOnPc: 'first-run:launchers',
  openLauncherPanel: 'first-run:open-launcher',
  spotifyLogin: 'spotify:login',
  spotifyLogout: 'spotify:logout',
  spotifyPlaylists: 'spotify:playlists',
  spotifyWatch: 'spotify:watch',
  spotifyPlayback: 'spotify:playback', // main → interface
  spotifyControl: 'spotify:control',
  spotifyPlay: 'spotify:play',
  radioSearch: 'radio:search',
  radioPlay: 'radio:play',
  radioStop: 'radio:stop',
  radioGetState: 'radio:get-state',
  radioState: 'radio:state', // main → interface
  ytMusicOpen: 'yt-music:open',
  ytMusicSlot: 'yt-music:slot',
  ytMusicHide: 'yt-music:hide',
  ytMusicClosed: 'yt-music:closed', // main → interface (Échap dans la page)
  ytMusicSignInBlocked: 'yt-music:sign-in-blocked', // main → interface (connexion Google refusée)
  musicVolumeGet: 'music-volume:get',
  musicVolumeSet: 'music-volume:set',
  musicTrailerAudible: 'music:trailer-audible',
  // Amis et partie vocale (main/social/)
  socialGetState: 'social:get-state',
  socialState: 'social:state', // main → interface (amis, demandes, partie vocale, invitation, code d'invitation)
  socialNotice: 'social:notice', // main → interface : petit message (« Luca a rejoint la partie vocale »…)
  socialSetName: 'social:set-name',
  socialAnswerRequest: 'social:answer-request',
  socialRemoveFriend: 'social:remove-friend',
  socialAddMember: 'social:add-member', // demander en ami quelqu'un de la partie vocale (l'ami d'un ami)
  socialCreateCode: 'social:create-code', // code d'invitation à 6 chiffres (main/social/inviteCode.ts)
  socialCancelCode: 'social:cancel-code',
  socialRedeemCode: 'social:redeem-code', // taper le code d'un ami
  socialCopy: 'social:copy', // copier notre code (court ou permanent) dans le presse-papiers
  socialAddFromClipboard: 'social:add-from-clipboard', // ajouter l'ami dont le code permanent a été copié
  voiceInvite: 'voice:invite', // inviter un ami dans notre partie vocale (créée si besoin)
  voiceJoin: 'voice:join', // rejoindre la partie vocale d'un ami, sans invitation
  voiceAnswer: 'voice:answer', // accepter / refuser une invitation reçue
  voiceHangUp: 'voice:hang-up', // quitter la partie vocale
  voiceMute: 'voice:mute',
  voiceVolume: 'voice:volume', // volume d'un membre de la partie, chez nous
  voiceCommand: 'voice:command', // main → fenêtre cachée de la voix
  voiceEvent: 'voice:event', // fenêtre cachée de la voix → main
  toast: 'toast:content', // main → notification par-dessus le jeu (main/toastWindow.ts)
  toastReady: 'toast:ready', // la page de la notification écoute : on peut lui envoyer sa carte
  toastClick: 'toast:click', // clic sur la notification : ouvre la partie vocale, ou le hub sur le jeu installé
  goToGame: 'hub:go-to-game', // main → hub : montre ce jeu sur l'étagère
  // Carnet de jeux : notes, avis, journal, et le carnet des amis (main/carnet/)
  carnetGetState: 'carnet:get-state',
  carnetState: 'carnet:state', // main → interface (notre carnet a changé, ou celui d'un ami est arrivé)
  carnetSave: 'carnet:save', // enregistrer la fiche d'un jeu (note, coup de cœur, avis…)
  carnetRemove: 'carnet:remove', // retirer un jeu du carnet
  carnetFavorite: 'carnet:favorite', // mettre un jeu dans nos 4 jeux de chevet, ou l'en retirer
  carnetCheer: 'carnet:cheer', // « J'aime » l'avis d'un ami
  carnetShare: 'carnet:share', // partager (ou non) notre carnet avec nos amis
  carnetFeedSeen: 'carnet:feed-seen', // on vient de regarder le fil des amis
  carnetPublishClip: 'carnet:publish-clip', // publier un clip dans notre carnet (avec quelques mots)
  carnetCaption: 'carnet:caption', // changer les quelques mots d'une publication
  carnetUnpublish: 'carnet:unpublish', // retirer une publication (le clip reste sur le PC)
  carnetReact: 'carnet:react', // réaction rapide (« GG ») sur l'avis ou le clip d'un ami
  carnetReco: 'carnet:reco', // conseiller un jeu à des amis
  carnetThanks: 'carnet:thanks', // « Merci ! » pour un conseil reçu
  carnetActivitySeen: 'carnet:activity-seen', // on vient de regarder notre Activité
  carnetPublic: 'carnet:public', // carnet public (tout le monde le voit, sur les relais Nostr) ou non
  carnetDiscover: 'carnet:discover', // « Tout le monde » : les derniers avis publics
  carnetPublicGame: 'carnet:public-game', // les avis publics sur un jeu
  carnetPublicPerson: 'carnet:public-person', // le carnet public de quelqu'un
  carnetMute: 'carnet:mute', // masquer (ou réafficher) quelqu'un du carnet public
  carnetAddFriend: 'carnet:add-friend', // demander en ami quelqu'un vu dans le carnet public
  // Clips : les 30 dernières secondes d'une partie (main/clips/)
  clipCommand: 'clip:command', // main → fenêtre cachée qui filme
  clipEvent: 'clip:event', // fenêtre cachée qui filme → main
  clipStatus: 'clip:status', // menu en jeu : où en est l'enregistrement ?
  clipEnable: 'clip:enable', // allumer / couper les clips
  clipSave: 'clip:save', // menu en jeu : enregistrer les 30 dernières secondes
  clipRemove: 'clip:remove', // effacer un clip (et sa publication)

  // Sauvegardes : les copies des sauvegardes de chaque jeu (main/saves/)
  savesAll: 'saves:all', // « Copier tous les jeux maintenant » (Paramètres › Jeux)
  savesOne: 'saves:one', // une copie des sauvegardes d'un seul jeu (menu en jeu)
  savesInfo: 'saves:info', // le dossier des copies, les jeux copiés, la liste de Ludusavi (Paramètres › Jeux)
  savesOfGame: 'saves:game', // les copies d'un jeu (menu sous le hub, qui en fait aussi une par savesOne)

  diskSpaces: 'disk:spaces', // la place libre sur les disques où il y a des jeux (menu sous le hub, « Ce PC »)

  getVersion: 'app:version'
} as const
