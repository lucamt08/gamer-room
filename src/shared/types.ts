// Types partagés entre le processus principal (main) et l'interface (renderer).
// Si tu ajoutes un champ à un jeu ou aux paramètres, c'est ici qu'il faut le déclarer.

import type { LanguageChoice } from './i18n/languages'
import type { ClassicBackground } from './backgrounds'
import type { CarouselPlace, CarouselStyle, HubBackdrop } from './carousel'
import type { InstallCard } from './install'
import type { QuestionCard } from './question'
import type { LaunchAnimation } from './launchAnimations'

/** Un jeu (ou programme) de la bibliothèque. */
export interface Game {
  /** Identifiant unique, généré à l'ajout. */
  id: string
  /** Nom affiché sous la boîte (modifiable). */
  name: string
  /** Chemin complet vers le .exe à lancer. */
  exePath: string
  /** Arguments de lancement, ex. "-windowed -novid". */
  args: string
  /** Dossier dans lequel lancer le jeu (par défaut : le dossier du .exe). */
  workingDir: string
  /** Nom du fichier de jaquette dans le cache (dossier userData/covers), ou null. */
  coverFile: string | null
  /** Identifiant du jeu chez SteamGridDB, si on l'a trouvé. */
  steamGridDbId: number | null
  /** Forcer le plein écran fenêtré sans bordure au lancement ? */
  forceFullscreen: boolean
  /** Date d'ajout (format ISO). */
  addedAt: string
  /** Dernière fois que le jeu a été lancé (format ISO), ou null. */
  lastPlayedAt: string | null
  /**
   * Éditeur lu dans le .exe (ex. "Sony Interactive Entertainment"), ou null si inconnu.
   * Absent pour les jeux ajoutés avant cette version (rempli à la prochaine recherche de jaquette).
   */
  publisher?: string | null
  /**
   * Ce que lance vraiment `exePath` (détecté à l'ajout, voir launcherDetect.ts) :
   *  - 'game'     : le jeu lui-même ;
   *  - 'launcher' : un launcher avec une fenêtre (REDlauncher de Cyberpunk, Longshot…) ;
   *  - 'relay'    : un petit .exe sans fenêtre qui démarre aussitôt le vrai jeu (b1.exe de Wukong) ;
   *  - 'steam'    : un jeu Steam, lancé par Steam ;
   *  - 'store'    : un jeu lancé par son magasin (Epic Games, Battle.net), comme pour Steam : on reconnaît
   *                 le jeu à son dossier (`gameFolder`), pas au processus qu'on a lancé.
   * Absent pour les jeux ajoutés avant cette version (détecté au prochain lancement).
   */
  launchKind?: LaunchKind
  /** Chemin du vrai .exe du jeu quand on passe par un launcher (connu à l'ajout ou appris au premier lancement). */
  realExePath?: string | null
  /** Dossier d'installation du jeu : toute fenêtre d'un programme de ce dossier est "la fenêtre du jeu". */
  gameFolder?: string | null
  /** Numéro du jeu chez Steam (jeux Steam uniquement). */
  steamAppId?: number | null
  /**
   * Launcher : lancer directement le vrai .exe du jeu, sans ouvrir le launcher ?
   * Absent = choix automatique (voir shouldSkipLauncher dans shared/launch.ts).
   */
  skipLauncher?: boolean
  /**
   * Temps de jeu compté par Gamer Room, en secondes (voir playtimeTracker.ts).
   * Comprend la valeur de départ choisie dans l'écran "Modifier". Absent = 0.
   */
  playtimeSeconds?: number
  /**
   * Jeux Steam : temps de jeu lu dans les fichiers de Steam, en minutes (voir steamPlaytime.ts).
   * Absent ou null = pas encore lu (on affiche alors le temps compté par Gamer Room).
   */
  steamPlaytimeMinutes?: number | null
  /**
   * Correctif Flawless Widescreen à activer au lancement (voir flawless.ts) :
   *  - absent ou 'auto' : celui reconnu automatiquement (sauf jeux avec anti-cheat) ;
   *  - 'off'            : jamais de correctif pour ce jeu ;
   *  - sinon            : la clé d'un correctif choisi à la main, ex. "FWS_Plugins/Persona5Royal".
   */
  fwsModule?: string
  /**
   * Le jeu est-il installé ? Absent = oui (jeux ajoutés à la main, anciens jeux).
   * false = jeu de la bibliothèque Steam pas (ou plus) installé : bouton « Installer » au lieu de « Jouer ».
   */
  installed?: boolean
  /** Taille du jeu en octets : place sur le disque, ou taille estimée à installer. Absent/null = inconnue. */
  sizeBytes?: number | null
  /** La taille est-elle une estimation (jeu Steam pas encore installé) ? */
  sizeIsEstimate?: boolean
  /** Dernier calcul de la taille du dossier (jeux non-Steam, format ISO). */
  sizeCheckedAt?: string
  /** D'où vient le jeu quand il a été trouvé par « + Jeux de ce PC » (voir pcGames.ts). Absent = ajouté à la main ou Steam. */
  source?: GameSource
  /**
   * Identifiant du jeu chez son magasin (Epic : AppName, Battle.net : uid, GOG : gameID,
   * Riot : "<produit>.<version>" ex. "valorant.live"), pour éviter les doublons.
   */
  storeId?: string
}

export type LaunchKind = 'game' | 'launcher' | 'relay' | 'steam' | 'store'

/** Où un jeu du PC a été trouvé. 'pc' = détection générale (jeu sans launcher). */
export type GameSource = 'epic' | 'battlenet' | 'gog' | 'riot' | 'pc'

/** Un jeu trouvé sur le PC par « + Jeux de ce PC » (pas encore forcément dans Gamer Room). */
export interface DetectedGame {
  /** Identifiant unique de la proposition, ex. "epic:Sugar" ou "pc:d:\games\rimworld\rimworldwin64.exe". */
  key: string
  source: GameSource
  name: string
  /** Dossier du jeu. */
  folder: string
  /** Le .exe du jeu lui-même. */
  exePath: string
  /** Taille du dossier si on la connaît déjà (magasins), sinon null. */
  sizeBytes: number | null
  /** false = jeu de la bibliothèque du magasin pas installé (Epic, Riot). Absent = installé. */
  installed?: boolean
  /**
   * Détection générale seulement : 'high' = c'est sûrement un jeu (proposé coché),
   * 'medium' = peut-être (proposé décoché, à vérifier).
   */
  confidence: 'high' | 'medium'
  /** Pourquoi on pense que c'est un jeu, ex. ["moteur Unity", "reconnu par Windows"]. */
  reasons: string[]
}

/** Un jeu Steam installé sur le PC (pour l'import). */
export interface SteamGameEntry {
  appId: number
  name: string
  /** Dossier d'installation, ex. D:\SteamLibrary\steamapps\common\Cyberpunk 2077 (null si pas installé). */
  installDir: string | null
  /** Le jeu est-il installé sur ce PC ? */
  installed: boolean
  /** Taille en octets : place sur le disque si installé, sinon estimation (0 = inconnue). */
  sizeBytes: number
  /** Temps de jeu enregistré par Steam, en minutes. */
  playtimeMinutes: number
  /** Déjà présent dans la bibliothèque ? */
  alreadyAdded: boolean
}

/** Avancement des téléchargements Steam en cours : id du jeu (Gamer Room) → pourcentage (0 à 100). */
export type InstallProgress = Record<string, number>

/**
 * Panneau « fenêtre dans Gamer Room » : la vraie fenêtre d'un autre programme (launcher, question pendant un
 * lancement…) est montrée au milieu d'un panneau du hub ou de l'écran de chargement (voir main/launcherEmbed.ts).
 */
export interface LauncherPanelState {
  open: boolean
  /** Numéro de cette ouverture : un autre numéro = un autre panneau (l'ancien s'efface d'abord) */
  id: number
  /** Titre du panneau, ex. « Steam · Shadow of War », « Steam · Téléchargements » */
  title: string
  /** Nom du programme (Steam, Epic Games…), pour « C'est la vraie fenêtre de … » et « … redémarre » */
  store: string
  /** Bouton « Fermer » (Échap / B) proposé ? */
  canClose: boolean
  /** Le jeu ne peut pas démarrer sans cette fenêtre (une question, ses réglages) : la fermer annule le lancement */
  quits: boolean
  /** Bouton « Ouvrir à part » proposé ? */
  canDetach: boolean
  /** 'waiting' : on attend que la fenêtre du launcher s'ouvre ; 'embedded' : elle est dans le panneau */
  phase: 'waiting' | 'embedded'
  /** Taille d'origine de la fenêtre du launcher, en pixels réels (0 tant qu'on attend) */
  width: number
  height: number
  /** Le cadre autour de la fenêtre : exactement celui que le masque dessine par-dessus (null tant qu'on attend) */
  frame: PanelFrame | null
  /**
   * Ce que le masque laisse voir de la fenêtre (pixels réels, depuis son coin en haut à gauche) : tout, sauf sa barre de
   * titre, ou seulement la boîte « Installer » d'Epic. null tant qu'on attend.
   */
  hole: { x: number; y: number; width: number; height: number } | null
  /** Icône du programme (image en data:…), ou null : la même que sur le masque */
  icon: string | null
  /** Une manette est branchée : sa légende est là dès le départ (sinon elle remplaçait un autre texte juste après) */
  padConnected: boolean
  /**
   * La fenêtre est-elle montrée ? Elle se prépare d'abord CACHÉE derrière le hub (ou l'écran de chargement), puis le
   * panneau apparaît avec sa photo, et elle se pose dessus (main/launcherEmbed.ts, revealWindow).
   */
  shown: boolean
  /**
   * Le panneau se voit-il (fond flouté) ? Avant que la première fenêtre soit prête, rien ne se voit : dans le hub, le
   * bouton cliqué montre qu'on attend.
   */
  ready: boolean
  /**
   * Le CADRE se voit-il ? Non tant que sa fenêtre se prépare : il attend à sa place, invisible (le main y pose la
   * fenêtre), et n'apparaît que complet, à sa taille finale.
   */
  framed: boolean
  /**
   * Numéro du cadre. Il change quand un cadre a fini de servir (fenêtre fermée, remplacée par une autre) : l'ancien
   * s'efface tel quel, à sa place et à sa taille, et un nouveau est préparé pour la fenêtre suivante.
   */
  view: number
  /**
   * Une PHOTO de la fenêtre (son contenu, sous la barre de titre), dessinée dans le cadre, SOUS la vraie fenêtre : le
   * panneau apparaît et disparaît avec elle. La vraie fenêtre se pose pile dessus : on ne voit pas le
   * passage. null : pas de photo (le cadre est vide sous la fenêtre).
   */
  snapshot: PanelSnapshot | null
  /**
   * Le cadre dessine-t-il l'ombre que Windows met sous la vraie fenêtre ? Oui tant qu'elle n'est pas devant (avec sa
   * photo) : cette ombre arrive et repart en douceur avec lui, au lieu d'arriver et de repartir d'un coup avec la fenêtre.
   */
  shadow: boolean
  /** À confirmer au main une fois ce cadre VRAIMENT à l'écran : photo dessinée, mise au point finie (main/paintAck.ts) */
  paintId?: number
  /**
   * La fenêtre montrée est celle d'un AUTRE programme, que le launcher a appelée (page de connexion dans le
   * navigateur…) : Gamer Room l'a empruntée et la rendra (main/summonedWindows.ts). B / Échap ramènent au launcher.
   */
  summoned: boolean
  /** Le launcher redémarre (il se met à jour) : le panneau attend sa nouvelle fenêtre */
  restarting: boolean
  /** Le magasin était fermé au clic sur « Installer » : il démarre, sa bonne fenêtre n'est pas encore venue (main/storeStart.ts) */
  starting: boolean
  /** … parce qu'il était figé : Gamer Room vient de le redémarrer (main/frozenStore.ts) */
  wasFrozen: boolean
  /** Le joueur attend la vraie fenêtre du magasin (« Voir la fenêtre de… »), et elle n'est pas encore venue */
  awaited: boolean
  /** Le jeu qu'on installe (en attendant, son bouton dit « Ouverture de Steam… »), ou null */
  game: { id: string; name: string } | null
  /**
   * La carte « Installer » de Gamer Room, à la place de la fenêtre du magasin : le joueur choisit chez nous, et
   * Gamer Room répond dans la boîte du magasin, cachée derrière le hub (main/installCard/). null : la vraie fenêtre, comme d'habitude.
   */
  card: InstallCard | null
  /**
   * Une petite question du programme (« Ta manette n'est pas compatible… OK »), posée par Gamer Room à la place de sa fenêtre
   * (components/QuestionCard.tsx, main/questionCard/). null : rien à demander, ou c'est la vraie fenêtre.
   */
  question: QuestionCard | null
  /**
   * Le programme montré demande un dossier (changer l'emplacement d'un jeu…) : la fenêtre de Windows reste cachée, et le
   * joueur le choisit dans Gamer Room (components/FolderCard.tsx, main/folderWindow.ts).
   */
  folder: boolean
}

/**
 * Photo de la fenêtre du panneau : où la poser dans le cadre (pixels réels, depuis le coin en haut à gauche de la
 * fenêtre). Les pixels sont envoyés TELS QUELS, sans en faire une image JPEG ou PNG : les couleurs et le texte sont
 * exactement ceux de la vraie fenêtre, et ça ne prend presque pas de temps.
 */
export interface PanelSnapshot {
  /** Numéro de la photo (une nouvelle photo = un nouveau numéro) */
  id: number
  /** 4 octets par pixel (bleu, vert, rouge, rien), lignes de haut en bas, comme Windows les donne */
  pixels: Uint8Array
  x: number
  y: number
  width: number
  height: number
}

/**
 * Le cadre autour de la fenêtre du panneau (pixels réels) : de combien il la dépasse de chaque côté, et la hauteur de sa
 * bande du haut (elle cache la barre de titre de la fenêtre). Calculé une seule fois, dans main/panelMask.ts : le
 * masque et le panneau dessous dessinent le même cadre, au même endroit.
 */
export interface PanelFrame {
  left: number
  top: number
  right: number
  bottom: number
  header: number
}

/**
 * Le masque posé sur la fenêtre du panneau (main/panelMask.ts → components/PanelMask.tsx). Tailles en pixels
 * CSS de la fenêtre du masque. La fenêtre du launcher est dessous : on voit son contenu dans le « trou ».
 */
export interface PanelMaskState {
  /** Affiché ? (false : fondu de sortie) */
  visible: boolean
  /** Le titre du panneau (« Steam · Nom du jeu ») */
  title: string
  /** Icône du programme (image en data:…), ou null */
  icon: string | null
  /** Le bouton « Fermer » est-il proposé ? */
  canClose: boolean
  /** Fermer annule le lancement (LauncherPanelState.quits) : il s'appelle « Annuler » */
  quits: boolean
  /** Hauteur de la bande du haut (elle cache la barre de titre de la fenêtre) */
  header: number
  /** Épaisseur du cadre autour de la fenêtre (il rentre un peu dedans : il cache sa fine bordure) */
  edge: number
  /** Le trou, où l'on voit la fenêtre : sa distance à chaque bord du masque */
  hole: { left: number; top: number; right: number; bottom: number }
  /** Le trou ne montre qu'une partie de la fenêtre (la boîte « Installer » d'Epic) : le reste est caché */
  partial: boolean
  /** Arrondi des coins du trou */
  radius: number
  /** Milieu PLEIN (couleur du cadre vide) : la fenêtre du dessous est cachée, le temps d'un fondu */
  cover: boolean
  /** Numéro à renvoyer une fois le masque VRAIMENT à l'écran, ses fondus finis (main/paintAck.ts) */
  paintId?: number
}

/**
 * Une manette PlayStation lue par le processus principal et envoyée à l'interface (main/padRelay.ts), dans
 * la disposition « standard » de la Gamepad API (mêmes numéros de boutons qu'une manette Xbox dans Chromium :
 * 0 = Croix, 1 = Rond, 2 = Carré, 3 = Triangle, 4 / 5 = L1 / R1, 6 / 7 = L2 / R2, 8 = Create, 9 = Options,
 * 10 / 11 = L3 / R3, 12 à 15 = croix directionnelle, 16 = PS, 17 = pavé tactile).
 */
export interface RelayedPad {
  /** Nom de la manette (ex. « DualSense (Bluetooth) ») */
  id: string
  /** Valeur de chaque bouton, de 0 (relâché) à 1 (enfoncé) : seules les gâchettes ont des valeurs entre les deux */
  buttons: number[]
  /** Sticks : gauche x, gauche y, droit x, droit y, de -1 à 1 (y : vers le BAS positif, comme Chromium) */
  axes: number[]
  /** La manette envoie-t-elle son gyroscope en ce moment ? */
  gyro: boolean
}

/** Une manette branchée, telle que Windows la connaît (main : wm.listGameControllers, menu « Mes manettes »). */
export interface ControllerDevice {
  /** Nom du modèle (« GameSir-G7 Pro », « DualSense Wireless Controller »…), '' si Windows ne le sait pas */
  name: string
  vendorId: number
  productId: number
  /** Vue par XInput (comme une manette Xbox) ? */
  xinput: boolean
  bluetooth: boolean
}

/**
 * Touches changées par le joueur (menu « Mes manettes ») : pour chaque famille de manette (« dualsense »,
 * « xbox »…), le numéro du bouton (disposition standard) → l'action choisie (« confirm », « back »… ou
 * « none » = rien). Seuls les boutons changés y sont ; les autres gardent leur rôle d'origine (input/padRemap.ts).
 */
export type PadRemap = Record<string, Record<string, string>>

/** Gyroscope : de combien la manette a tourné depuis le message précédent, en degrés (voir main/padMotion.ts). */
export interface PadMotion {
  /** Vers la droite (tourner ou incliner la manette à droite) */
  right: number
  /** Vers le haut (lever le haut de la manette vers le plafond) */
  up: number
}

/**
 * La manette dans le panneau (voir main/panelGamepad.ts) : ce que le bas du panneau affiche.
 *  - `mode` : 'mouse' (le curseur, A clique) ou 'buttons' (la croix choisit un des gros boutons sous la
 *    fenêtre, A appuie dessus) : le dernier utilisé ;
 *  - `buttons` : les boutons lus dans la fenêtre (« Oui », « Installer »…), `selected` celui choisi.
 */
export interface PanelPadState {
  /** Une manette est branchée (sinon l'aide n'est pas affichée) */
  connected: boolean
  mode: 'mouse' | 'buttons'
  /** Le joueur vise avec le stick (curseur affiché) : A clique. Sinon A ne clique pas (voir panelGamepad.ts) */
  aimed: boolean
  buttons: string[]
  selected: number
  /** B ferme le panneau (sinon B = Échap dans la fenêtre) */
  canClose: boolean
  /** Une liste est ouverte dans la fenêtre (« Langue ▾ ») : la croix y choisit, A valide, B la referme (main/panelPopups.ts) */
  list: boolean
  /** Le clavier virtuel est ouvert (main/panelKeyboard.ts) : la manette écrit, elle ne vise plus */
  keyboard: boolean
  /**
   * Gamer Room pose une question au joueur (« Où sont tes mails ? », main/panelMail.ts) : son titre. `buttons`
   * contient alors les réponses possibles, à la place des boutons de la fenêtre. null = pas de question.
   */
  choice: string | null
}

/** Emplacement de la fenêtre du launcher dans l'interface (pixels CSS, depuis le coin haut gauche de la page). */
export interface PanelSlot {
  x: number
  y: number
  width: number
  height: number
}

/** Les champs qu'on peut modifier depuis l'écran "Modifier". */
export type GamePatch = Partial<Pick<Game, 'name' | 'args' | 'forceFullscreen' | 'skipLauncher' | 'playtimeSeconds' | 'fwsModule'>>

/** Paramètres de l'application (stockés localement, jamais dans le dépôt Git). */
export interface Settings {
  /** La langue de Gamer Room : 'auto' (celle de Windows, au départ) ou une langue de shared/i18n/languages.ts. */
  language: LanguageChoice
  /** Clé API SteamGridDB personnelle (vide = pas de jaquettes automatiques). */
  steamGridDbApiKey: string
  /**
   * Adresse de la boîte mail du joueur (« https://mail.google.com/ »…), pour le bouton « Mes mails » du panneau
   * des fenêtres (code reçu par mail pendant une connexion). '' = pas encore choisie. Voir shared/mailProviders.ts.
   */
  mailUrl: string
  /** Raccourci global pour forcer la fermeture du jeu en cours (format Electron). */
  killShortcut: string
  /** Démarrer le hub en plein écran (façon Big Picture) ? */
  startFullscreen: boolean
  /**
   * Compter le temps de jeu même quand le jeu n'est pas lancé depuis Gamer Room ?
   * Si oui : Gamer Room démarre avec Windows, et la croix du hub la cache près de l'horloge
   * au lieu de la quitter (voir background.ts).
   */
  trackOutsideApp: boolean
  /** Dossier de Flawless Widescreen choisi à la main ('' = recherche automatique). */
  fwsPath: string

  // --- Sauvegardes (main/saves/, Paramètres › Jeux) ---
  /** Une copie des sauvegardes du jeu toute seule à la fin de chaque partie (seulement si elles ont changé). */
  savesAuto: boolean
  /** Copies gardées par jeu (5, 10, 20 ou 50 ; les épinglées des copies d'avant en plus). */
  savesKept: number
  /** Dossiers où chercher des jeux (en plus des dossiers habituels comme D:\Games), voir pcGameDetect.ts. */
  gameFolders: string[]

  // --- Clavier / souris ---
  /** Molette : niveau de vitesse, de 1 (très lent) à 5 (très rapide) ; 3 = moyen (vitesse d'origine). */
  wheelLevel: number
  /** Molette : accélérer quand on tourne vite ? */
  wheelAcceleration: boolean
  /** Souris : glisser horizontalement (clic maintenu) fait défiler les jaquettes ? */
  dragScroll: boolean
  /** Souris : sensibilité du glisser (1 = lent, 5 = rapide). */
  dragSensitivity: number

  // --- Son ---
  /** Jouer un petit "clic" à chaque jaquette quand on fait défiler ? */
  scrollSound: boolean
  /** Volume de ce clic, de 1 (très doux) à 10 (fort). */
  scrollSoundVolume: number
  /** Jouer les sons de l'interface (valider, retour, refus, lancement d'un jeu, notification) ? */
  uiSound: boolean
  /** Volume de ces sons, de 1 (très doux) à 10 (fort). */
  uiSoundVolume: number
  /** Volume des bandes-annonces dans la fiche d'un jeu, de 0 (coupé) à 100. Réglé avec la barre de la fiche. */
  trailerVolume: number
  /** Bande-annonce en fond dans la fiche d'un jeu ? (décochée : l'image du jeu, sans vidéo ni son) */
  showTrailers: boolean

  // --- Manette ---
  /** Manette : vitesse quand on maintient une direction, de 1 (lent) à 9 (rapide) ; 5 = moyen (vitesse d'origine). */
  gamepadSpeed: number
  /** Manette : accélérer quand on maintient la direction longtemps ? */
  gamepadAcceleration: boolean
  /**
   * Bouton Guide (Xbox) / PS (PlayStation) : un appui ouvre Gamer Room en plein écran,
   * un appui long en jeu ouvre le menu sur le côté (voir guideButton.ts et gameOverlay.ts).
   */
  guideButton: boolean
  /**
   * Priorité à Gamer Room sur ce bouton : tant que Gamer Room tourne, la Xbox Game Bar et Steam ne réagissent
   * plus au bouton (leurs réglages sont remis à la fermeture). Voir controllerPriority.ts.
   */
  guideButtonPriority: boolean
  /** Clavier virtuel : viser les touches en bougeant une manette PlayStation (gyroscope, voir useGyroPointer.ts). */
  gyroKeyboard: boolean
  /** Sensibilité de ce gyroscope, de 1 (il faut beaucoup tourner) à 9 (très sensible) ; 5 = moyen. */
  gyroSensitivity: number
  /** Touches des manettes changées dans le menu « Mes manettes » (dans Gamer Room seulement, pas dans les jeux). */
  padRemap: PadRemap

  // --- Bibliothèques ---
  /**
   * Bibliothèques affichées en onglets au-dessus de l'étagère (« Tous les jeux », « Joués récemment », « Steam »…),
   * dans l'ordre choisi. Ce sont des identifiants de shared/libraries.ts.
   */
  libraries: string[]

  // --- Apparence ---
  /** Couleur des boutons : 'normal' (une couleur par rôle) ou une teinte de shared/palettes.ts (ex. 'braise' = Orange). */
  buttonColor: string
  /** Couleur du fond animé : 'jeu' (celles de la jaquette choisie) ou un fond de shared/palettes.ts (ex. 'nuit'). */
  backgroundColor: string
  /**
   * L'ANCIEN réglage (une seule palette pour les boutons et le fond). Plus utilisé : main/settings.ts en a tiré la
   * couleur des boutons. Il reste dans le fichier tel quel.
   */
  palette?: string
  /** Fond lampe à lave : animé normalement, ralenti, ou fixe (pour les PC moins puissants). */
  backgroundMotion: 'normal' | 'slow' | 'still'
  /**
   * Clips : pendant une partie, Gamer Room filme l'écran du jeu et garde la dernière minute en mémoire, pour
   * pouvoir enregistrer « les 30 dernières secondes » depuis le menu en jeu (main/clips/). Coupé par défaut :
   * filmer demande un peu de travail à la carte graphique.
   */
  clips: boolean
  /**
   * Style du hub : 'classic' = la DA d'origine de Gamer Room (étagère 3D, lampe à lave, menu sous le hub) ;
   * 'console' = la nouvelle DA de test (accueil en sections, jaquettes plates : home/) ;
   * 'cinema' = la DA « Cinéma » (le jeu en plein écran, bandeau de vignettes : cinema/) ;
   * 'pop' = la DA « Pop » (fond uni, grandes tuiles, barre d'icônes rondes : pop/). Changer recharge le hub.
   */
  homeStyle: 'classic' | 'console' | 'cinema' | 'pop'
  /** DA « Cinéma » : jouer une nappe d'ambiance très douce sur l'accueil ? (renderer cinema/ambience.ts) */
  homeAmbience: boolean
  /**
   * Le fond de chaque DA de test, au choix (Paramètres → Apparence, sous « Style du hub » ; renderer theme/look.ts).
   *  - « Nouvelle DA » : 'gradient' = dégradé de la couleur des boutons ; 'dark' = presque noir, sans couleur.
   *  - « Cinéma » : 'poster' = la grande image du jeu, nette ; 'blurred' = la même, floutée (plus calme) ;
   *    'dark' = pas d'image, seulement le faisceau de lumière et les poussières.
   *  - « Pop » : 'dark' = uni sombre ; 'light' = blanc (textes foncés) ; 'color' = uni, de la couleur des boutons ;
   *    'gradient' = la même, en dégradé.
   */
  consoleBackground: 'gradient' | 'dark'
  /**
   * DA principale (d'origine) : le fond animé derrière l'étagère (liste dans shared/backgrounds.ts, noms et dessins
   * dans renderer lava/backgroundStyles.ts). 'lava' = la lampe à lave d'origine ; 'bubbles' = la même cire, sans les
   * amas en haut et en bas ; 'waves' = des rubans de fils de lumière ; 'ink' = des volutes d'encre dans l'eau ;
   * 'aurora' = une aurore boréale ; 'cosmos' = une nébuleuse et des étoiles ; 'fireflies' = des points de lumière
   * flous ; 'shade' = presque noir, sans motif, de légères nuances de couleur. Tous réagissent pareil au jeu
   * choisi et au lancement.
   */
  classicBackground: ClassicBackground
  /**
   * DA principale : le carrousel en 3D ('3d', cartes tournées et en profondeur, comme au début) ou à plat ('flat').
   * Voir shared/carousel.ts.
   */
  carouselStyle: CarouselStyle
  /** DA principale : la place du carrousel ('center' = au milieu, en grand, comme au début). Voir shared/carousel.ts. */
  carouselPlace: CarouselPlace
  /**
   * DA principale : le fond derrière le carrousel. 'motion' = le fond animé ci-dessus ; les autres montrent le jeu
   * choisi ('animated' image animée SteamGridDB, 'trailer' bande-annonce Steam, 'image' sa grande image, 'blurred' sa
   * jaquette floutée). Voir shared/carousel.ts et renderer components/HubBackdrop.tsx.
   */
  hubBackdrop: HubBackdrop
  /**
   * DA principale : le menu en jeu (appui long sur le bouton Xbox / PS), au choix. 'volet' = un panneau à gauche, de
   * vrais boutons ; 'trait' = des mots et un seul trait, plus minimaliste. Voir shared/gameMenu.ts.
   */
  gameMenu: import('./gameMenu').GameMenuKind
  /** Ce que le joueur a mis dans chacun des deux, dans l'ordre (« Personnaliser » du menu en jeu). */
  gameMenuLayout: import('./gameMenu').GameMenuLayout
  /** DA principale : les lignes du menu sous le hub, dans l'ordre (son « Personnaliser »). Voir shared/hubMenu.ts. */
  hubMenu: import('./hubMenu').HubLineId[]
  /**
   * DA principale : l'animation de lancement (et de retour, de reprise, de fermeture…), au choix : 'line' = « Le trait »,
   * 'drape' = « Lever de rideau », 'title' = « Le titre », 'classic' = celle d'origine.
   * Voir shared/launchAnimations.ts et renderer/src/film/.
   */
  launchAnimation: LaunchAnimation
  cinemaBackground: 'poster' | 'blurred' | 'dark'
  popBackground: 'dark' | 'light' | 'color' | 'gradient'

  // --- Premier démarrage (renderer firstRun/) ---
  /** Le premier démarrage a été fait (ou passé) : il ne s'ouvre plus tout seul. */
  firstRunDone: boolean
  /** L'étape où il en était (Gamer Room peut redémarrer au milieu, après une connexion au compte). '' = le début. */
  firstRunStep: string
}

/** Ce que le menu en jeu affiche (envoyé par le main à chaque ouverture du menu). */
export interface OverlayInfo {
  /**
   * Le jeu en cours. Absent hors jeu. Le hub est devant le jeu (appui court) : la DA principale le montre « en pause »
   * (`overHub`), les DA de test ne le reçoivent pas (leur menu n'a alors que la partie vocale et le son).
   */
  game?: Game
  /** Le menu est posé sur le hub, pas sur un jeu (qui attend peut-être derrière, voir `game`). */
  overHub?: boolean
  /** Moment où le jeu a été lancé (millisecondes, comme Date.now()). Absent hors jeu. */
  startedAt?: number
  /** Ce qu'il y a derrière le menu (le jeu, ou le hub), en tout petit (« data: ») : son verre. Absent : capture ratée. */
  small?: string
  /** La photo du jeu figé (main/gamePhoto.ts), à poser derrière le menu AVANT de le montrer. Absente si la capture a échoué. */
  background?: string
  /** Numéro à renvoyer une fois le menu dessiné, photo comprise (voir main/paintAck.ts) : il n'est montré qu'ensuite. */
  paintId?: number
  /** Le menu ne montre d'abord que la photo du jeu, le temps que tout soit prêt dessous. Il n'entre qu'à `onOverlayEnter`. */
  waits?: boolean
  /** Page à montrer tout de suite à la place du menu (absent : le menu). */
  view?: OverlayView
  /** Où en est l'enregistrement des clips (seulement en jeu, voir shared/clips.ts). */
  clips?: import('./clips').ClipStatus
  /** DA principale : le menu choisi, et ce que le joueur a mis dedans (shared/gameMenu.ts). */
  menu: { kind: import('./gameMenu').GameMenuKind; layout: import('./gameMenu').GameMenuLayout }
}

/** La page du menu à ouvrir directement (shared/pages.ts). */
export type OverlayView = import('./pages').PageRequest

/** Un disque où il y a des jeux (main/diskSpace.ts). */
export interface DiskSpace {
  /** « C:\ » */
  root: string
  freeBytes: number
  totalBytes: number
}

/** Une sortie du son de Windows (casque, enceintes, écran…), voir main/audioDevices.ts. */
export interface AudioDevice {
  /** Identifiant donné par Windows (à renvoyer pour choisir cette sortie). */
  id: string
  /** Nom affiché par Windows, ex. « Casque (Razer Nari Ultimate - Game) ». */
  name: string
  /** C'est par elle que le son sort en ce moment ? */
  isDefault: boolean
}

/** Volume de la sortie du son utilisée en ce moment (voir main/audioDevices.ts). */
export interface AudioVolume {
  /** De 0 à 100 (comme le curseur de Windows). */
  level: number
  /** Son coupé ? */
  muted: boolean
}

/**
 * Les choix du menu en jeu ('hub' : revenir au hub, le jeu attend derrière, comme un appui court). Par-dessus le hub :
 * 'resume' ferme le menu, 'quit-app' ferme Gamer Room, et le reste se demande au hub (shared/pages.ts, HubOrder).
 */
export type OverlayAction = 'resume' | 'fullscreen' | 'hub' | 'quit' | 'quit-app'

/** La fermeture du menu en jeu, étape par étape : il sort, la photo du jeu s'efface, sa fenêtre est cachée. */
export type OverlayClosingStep = 'panel' | 'photo' | 'hidden'

/** Un résultat de recherche SteamGridDB (un jeu). */
export interface SgdbGame {
  id: number
  name: string
  /** Année de sortie si connue. */
  year: number | null
}

/** Résultat d'une recherche SteamGridDB, avec correction automatique du nom si besoin. */
export interface SgdbSearchResult {
  /** Jeux trouvés (du plus ressemblant au moins ressemblant quand le nom a été corrigé). */
  results: SgdbGame[]
  /**
   * Orthographe qui a permis de trouver des résultats quand le nom tapé ne donnait rien
   * (ex. "Horizon Forbidden West" pour "HorizonForbiddenWest_x64"), sinon null.
   */
  correctedTerm: string | null
}

/** Une jaquette (grid) SteamGridDB. */
export interface SgdbGrid {
  id: number
  url: string
  thumb: string
  width: number
  height: number
}

/** Résultat de la recherche automatique de jaquette après l'ajout d'un jeu. */
export type AutoCoverResult =
  | { status: 'applied'; game: Game }
  | { status: 'multiple'; results: SgdbGame[] }
  | { status: 'none' }
  | { status: 'no-key' }
  | { status: 'error'; message: string }

/**
 * Ce qu'affiche le rideau des transitions (voir main/curtain.ts et renderer CurtainApp.tsx) :
 *  - 'launch' : l'écran de chargement du jeu, en direct (étapes, « Afficher le launcher », % de mise à jour) ;
 *  - 'return' : « Retour à Gamer Room… » (on quitte le jeu, ou on rouvre le hub pendant la partie) ;
 *  - 'resume' : « Reprise du jeu… » (on retourne au jeu depuis le hub) ;
 *  - 'launcher' : « Ouverture de Steam… » (bouton Installer : le launcher ouvre ses fenêtres derrière, voir
 *    main/launcherEmbed.ts).
 */
export interface CurtainContent {
  mode: 'launch' | 'return' | 'resume' | 'launcher'
  game: Game | null
  /** Rideau en fond derrière le jeu : tout est figé, rien ne se dessine (rien sur la carte graphique). */
  still?: boolean
  /**
   * Écran noir par-dessus (apparition en fondu). Le jeu passe devant le rideau sur ce noir : une fenêtre de jeu
   * qui n'a pas encore dessiné sa 1re image laisse voir ce qu'il y a derrière, ce sera du noir (voir main/curtain.ts).
   */
  dark?: boolean
  /** Numéro à renvoyer une fois dessiné (voir main/paintAck.ts). */
  paintId?: number
  /** Texte à afficher à la place du texte habituel (ex. « Ouverture de Steam… » sans jeu précis) */
  text?: string
}

/** État du jeu en cours, envoyé à l'interface. */
/** État de la lampe à lave, passé d'une fenêtre à l'autre (hub ↔ rideau) pour qu'il n'y ait qu'une seule lave. */
export interface LavaState {
  /** Temps de la lave (voir LavaRenderer.time) */
  time: number
  /** 0 = lave calme, 1 = lave « embrasée » (lancement) */
  energy: number
  /**
   * La carte du jeu telle que le hub la dessine (image PNG en base64) : le rideau l'affiche à l'identique, sans
   * « fausse jaquette » entre les deux (voir LoadingScreen.tsx). Seulement quand le hub la donne (lancement, reprise).
   */
  card?: { gameId: string; image: string }
  /** Couleur de la jaquette dont la lave est teintée (0-255), pour que le rideau l'ait avant même d'avoir son contenu. */
  color?: [number, number, number]
  /**
   * Où la carte du jeu est RÉELLEMENT à l'écran du hub (pixels) au moment du changement de fenêtre. Le rideau y
   * place sa jaquette tout de suite, puis la glisse doucement à sa place : aucun saut, même si les deux mises en
   * page ne tombent pas pile au même endroit.
   */
  cardRect?: { left: number; top: number; width: number; height: number }
}

export interface RunningState {
  running: boolean
  gameId: string | null
  /**
   * Étape du lancement (pour l'écran de chargement) :
   *  - 'starting' : le jeu (ou son launcher) démarre, on attend sa fenêtre ;
   *  - 'launcher' : la fenêtre d'un launcher est ouverte, il faut y cliquer sur "Jouer" ;
   *  - 'playing'  : la fenêtre du jeu est là, le hub est caché ;
   *  - 'flawless' : avant le jeu, Gamer Room démarre Flawless Widescreen avec le correctif activé ;
   *  - 'battlenet' : avant un jeu Battle.net, Gamer Room ouvre Battle.net et attend qu'il soit prêt.
   *  - 'closing'  : « Quitter le jeu » du menu en jeu : écran « Retour à Gamer Room… » pendant que le jeu se ferme.
   */
  phase?: 'flawless' | 'battlenet' | 'starting' | 'launcher' | 'playing' | 'closing'
  /**
   * Le lancement semble attendre le joueur (voir launchActivity.ts) :
   *  - 'launcher'    : plus rien ne bouge depuis quelques secondes, une fenêtre attend sûrement une réponse
   *                    (connexion, mise à jour, question…) : « Afficher le launcher » est mis en avant ;
   *  - 'login'       : le magasin est ouvert mais personne n'y est connecté : sa fenêtre est affichée ;
   *  - 'slow'        : la recherche de la fenêtre du jeu a dépassé son délai, ses programmes tournent mais rien
   *                    n'est à montrer : l'écran de chargement reste (jamais le bureau), B peut annuler.
   */
  waiting?: 'launcher' | 'login' | 'slow'
  /**
   * Jeu Epic / Battle.net / Riot : le magasin télécharge en ce moment, sûrement une mise à jour du jeu
   * (Steam, lui, donne un pourcentage : voir InstallProgress). Voir StoreDownloadWatch (main/launchActivity.ts).
   */
  storeUpdating?: boolean
  /** Le jeu est lancé tel quel, par son vrai .exe : la mise à jour que Steam garde pour lui ne le retient pas. */
  asIs?: boolean
  /** Numéro à renvoyer une fois cet état dessiné à l'écran (voir main/paintAck.ts). */
  paintId?: number
  /**
   * Retour au hub (bouton Xbox / PS, fin de partie) : true = le hub est à l'écran mais encore CACHÉ sous le rideau,
   * false = le rideau vient de se lever. Les cartes du hub, parties pendant la partie, ne reviennent qu'à `false`
   * (pas dès que le hub a la main : il l'a parfois AVANT de savoir qu'il est sous le rideau). Sinon elles bougeaient
   * dessous, et pendant le fondu on voyait la jaquette du rideau ET celle du hub, puis un saut.
   */
  covered?: boolean
  /** Message court pour l'utilisateur (ex. "Plein écran appliqué"). */
  message?: string
  /** Le jeu à jour, quand le lancement a appris quelque chose (vrai .exe, nouveau nom, jaquette…). */
  game?: Game
}

/** État de la mise à jour automatique, envoyé à l'interface. */
export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'not-available' }
  | { state: 'downloading'; percent: number }
  | { state: 'downloaded'; version: string }
  | { state: 'error'; message: string }

/** Un correctif installé dans Flawless Widescreen (un "module", ex. Persona 5 Royal). */
export interface FwsModule {
  /** Identifiant unique : "<plugin>/<module>", ex. "FWS_Plugins/Persona5Royal". */
  key: string
  /** Nom du plugin, ex. "FWS_Plugins". */
  plugin: string
  /** Nom du module, ex. "Persona5Royal". */
  module: string
  /** Nom lisible, ex. "Persona 5 Royal". */
  name: string
  /** Noms des .exe du jeu (en minuscules), lus dans le script du correctif. Vide = n'importe quel .exe. */
  exeNames: string[]
  /** Le correctif prévient d'un anti-cheat (risque de bannissement) : jamais activé automatiquement. */
  anticheat: boolean
}

/** État de Flawless Widescreen sur ce PC (pour les paramètres). */
export interface FwsStatus {
  /** Dossier d'installation trouvé, ou null. */
  folder: string | null
  /** L'autorisation administrateur "une seule fois" a-t-elle été donnée ? */
  authorized: boolean
  /** Nombre de correctifs installés. */
  moduleCount: number
}

/** Ce que l'écran "Modifier" doit savoir sur Flawless Widescreen pour un jeu. */
export interface FwsGameInfo {
  /** Flawless Widescreen est-il installé ? (sinon on n'affiche rien) */
  installed: boolean
  /** Tous les correctifs installés, triés par nom. */
  modules: FwsModule[]
  /** Clé du correctif reconnu automatiquement pour ce jeu, ou null. */
  detectedKey: string | null
}

/** Un succès (trophée) Steam d'un jeu. */
export interface SteamAchievement {
  /** Identifiant chez Steam, ex. "CHARMED". */
  id: string
  /** Nom affiché (en français si le jeu le traduit). */
  name: string
  description: string
  /** Succès caché tant qu'il n'est pas débloqué (sa description n'est pas montrée). */
  hidden: boolean
  /** Date de déblocage (format ISO), ou null si pas encore débloqué. */
  unlockedAt: string | null
  /** Adresse de l'icône (couleur si débloqué, grisée sinon). */
  iconUrl: string
  /** Pourcentage des joueurs qui l'ont débloqué (ex. 76.7), ou null si inconnu (hors ligne). */
  globalPercent: number | null
}

/**
 * La fiche d'un jeu affichée dans le panneau de détails, au MÊME format quelle que soit sa source :
 *  - 'steam'     : la page Steam du jeu (jeu Steam, ou jeu d'ailleurs trouvé sur Steam par son nom) ;
 *  - 'wikipedia' : résumé Wikipédia + infos Wikidata (jeux absents de Steam : VALORANT, Fortnite…).
 * Un champ vide (liste vide, null) n'est simplement pas affiché. Voir gameInfo.ts.
 */
export interface GameSheet {
  source: 'steam' | 'wikipedia' | 'gog'
  /** Lien vers la page d'origine (page Steam ou article Wikipédia). */
  sourceUrl: string | null
  shortDescription: string
  developers: string[]
  publishers: string[]
  /** Date de sortie, ex. "24 févr. 2017". */
  releaseDate: string
  genres: string[]
  /** Modes de jeu, ex. ["Solo", "Multijoueur"]. */
  modes: string[]
  /** Plateformes (Wikidata seulement), ex. ["Windows", "PlayStation 5"]. */
  platforms: string[]
  /** Série de jeux (Wikidata seulement), ex. "Alan Wake". */
  series: string | null
  /** Note Metacritic (sur 100), ou null. */
  metacritic: number | null
  /** Manette (Steam seulement) : "full" (complète), "partial" (partielle), ou null (pas indiqué). */
  controllerSupport: 'full' | 'partial' | null
  /** Nombre d'évaluations de joueurs sur Steam, ou null. */
  recommendations: number | null
  /** Captures d'écran (petites images, Steam seulement). */
  screenshots: string[]
  /** Grande image de fond (page Steam), ou null. */
  background: string | null
  /** Bandes-annonces (Steam seulement), la principale d'abord. Dans la langue de l'appli quand l'éditeur l'a faite. */
  trailers: GameTrailer[]
}

/** Une bande-annonce Steam. */
export interface GameTrailer {
  /** Titre, ex. « Bande-annonce de lancement officielle ». */
  name: string
  /** Adresse de la vidéo au format HLS (.m3u8, en petits morceaux : lue par hls.js, voir TrailerBackground.tsx). */
  hlsUrl: string
  /** Petite image de la vidéo (affichée en attendant qu'elle démarre). */
  thumbnail: string | null
}

/**
 * Ce qui change souvent (avis, joueurs en ligne, actualités) ou qui dépend du pays (classification d'âge).
 * Demandé APRÈS la fiche, pour que la fiche s'affiche tout de suite. Jeux trouvés sur Steam seulement
 * (y compris un jeu Epic qui existe sur Steam). Voir main/steamExtras.ts.
 */
export interface GameExtras {
  /** Avis des joueurs Steam, ou null. */
  reviews: SteamReviews | null
  /** Joueurs sur Steam en ce moment, ou null (inconnu, ou pas d'Internet). */
  playersNow: number | null
  /** Classification d'âge du pays du joueur (PEGI, ESRB…), ou null. */
  ageRating: AgeRating | null
  /** Dernières actualités du jeu (notes de mise à jour…), les plus récentes d'abord. */
  news: GameNews[]
  /** true si le jeu n'a pas été ajouté depuis Steam (les chiffres sont ceux de sa version Steam). */
  fromSteamCopy: boolean
}

/** Avis des joueurs Steam. */
export interface SteamReviews {
  /** Texte de Steam, déjà traduit, ex. « extrêmement positives ». */
  label: string
  /** Note de 1 (très négatif) à 9 (extrêmement positif). */
  score: number
  /** Pourcentage d'avis positifs (ex. 96). */
  percentPositive: number
  /** Nombre d'avis. */
  count: number
}

/** Classification d'âge d'un jeu (celle du pays du joueur). */
export interface AgeRating {
  /** Nom du système, ex. « PEGI », « ESRB », « USK ». */
  agency: string
  /** La note, ex. « 18 » (PEGI) ou « m » (ESRB). */
  rating: string
  /** Logo officiel (image sur le site de Steam), ou null. */
  imageUrl: string | null
  /** Pourquoi (ex. « Violence »), en anglais chez Steam : traduits dans l'interface quand on les connaît. */
  descriptors: string[]
}

/** Une actualité Steam d'un jeu. */
export interface GameNews {
  title: string
  /** Début du texte (sans mise en forme). */
  excerpt: string
  /** Lien vers l'actualité complète (ouvert dans le navigateur). */
  url: string
  /** Date de publication (format ISO). */
  date: string
}

/**
 * Les grandes images d'un jeu pour l'accueil (voir main/gameArt.ts) : l'image de fond en largeur et le logo
 * (titre du jeu dessiné, fond transparent). null = pas trouvé (l'accueil affiche alors le nom en texte).
 */
export interface GameArt {
  hero: string | null
  logo: string | null
}

/**
 * Une image animée SteamGridDB possible pour le fond du hub (main/animatedHero.ts). `calm` : déjà regardée par
 * l'interface (true = une vraie image animée ; les extraits de vidéo ne sont jamais proposés) ; absent = pas encore
 * regardée (components/animationCheck.ts le fait, puis le dit au main).
 */
export interface AnimatedHeroCandidate {
  url: string
  calm?: boolean
}

/** Ce que le panneau de détails affiche en plus des infos du PC. */
export interface GameInfo {
  /** La fiche du jeu, ou null (jeu introuvable, ou pas d'Internet la première fois). */
  sheet: GameSheet | null
  /** Succès (jeux Steam seulement), ou null. */
  achievements: SteamAchievement[] | null
}

// --- Menu « Nouveautés » (promos, jeux gratuits, sorties, actus ; voir main/news/) ---

/** Un jeu du menu Nouveautés (promo Steam, jeu gratuit Epic, sortie à venir). */
export interface NewsGame {
  /** Identifiant unique dans la liste (ex. « steam-1091500 », « epic-ghostrunner-2 ») */
  id: string
  name: string
  /** Image en largeur (bannière du magasin), ou null */
  image: string | null
  /** Très grande image du jeu, sans son titre dessus (Steam : « library_hero »), si on la connaît : la page Magasin */
  hero?: string | null
  /** Page du jeu sur le magasin (https://…) */
  url: string
  /** Numéro Steam : la page s'ouvre alors dans Steam (panneau des fenêtres) si Steam est installé */
  steamAppId?: number
  /** Réduction en % (0 si aucune) */
  discountPercent: number
  /** Prix affichés, déjà écrits par le magasin (ex. « 17,99€ ») ; null si inconnu ou pas encore en vente */
  price: string | null
  originalPrice: string | null
  /** Date (ms) : fin de la promo / du jeu gratuit, ou null */
  endsAt: number | null
  /** Date (ms) : début du jeu gratuit (Epic, « la semaine prochaine ») ou sortie du jeu (Steam), ou null */
  startsAt: number | null
  /** Sortie : texte à afficher tel quel quand la date n'est pas précise (« 2027 », « T1 2027 »), sinon null */
  releaseText: string | null
}

/** Un article d'actu (flux RSS d'un site de jeux vidéo). */
export interface NewsArticle {
  id: string
  title: string
  summary: string
  image: string | null
  url: string
  /** Nom du site (« Gamekult »…) */
  source: string
  /** Date de publication (ms) */
  publishedAt: number
}

/** Tout le menu Nouveautés. Une liste vide = rien trouvé ou pas d'Internet pour cette partie. */
export interface NewsFeed {
  steamDeals: NewsGame[]
  epicFree: NewsGame[]
  /** Jeux attendus sur Steam (pas encore sortis), les plus suivis d'abord */
  comingSoon: NewsGame[]
  /** Sorties récentes populaires sur Steam */
  newReleases: NewsGame[]
  articles: NewsArticle[]
  /** Quand ces infos ont été téléchargées (ms) */
  fetchedAt: number
}

/** Le lecteur d'articles du menu Nouveautés (main → interface). */
export interface NewsReaderState {
  open: boolean
  /** Titre de la page affichée (il suit si on clique sur un lien) */
  title: string
  loading: boolean
  canGoBack: boolean
}

// --- Magasin : acheter des jeux (voir main/shop/ ; interface : components/ShopPanel.tsx) ---

/** Une carte du magasin : un jeu, avec son meilleur prix connu (celui de la liste où il est). */
export interface ShopGame extends NewsGame {
  /** Où est le prix affiché (« Steam », « GOG », « Instant Gaming »…), ou null s'il n'y en a pas. */
  store: string | null
  /** Prix converti depuis une autre monnaie (prix américain de CheapShark) : approché, l'interface écrit « ≈ ». */
  approximate?: boolean
  /** Numéro du jeu sur GOG (jeu trouvé sur GOG), pour sa fiche s'il n'est pas sur Steam. */
  gogId?: string
}

/** Une rangée du magasin (« Meilleurs prix du moment », « Promos Steam »…). */
export interface ShopSection {
  id: string
  label: string
  /** Une phrase sous le titre (d'où viennent les prix…). */
  hint?: string
  games: ShopGame[]
  /** Cette liste a une suite (« Tout voir ») : `games` n'en est que le début (main/shop/shopMore.ts). */
  more?: boolean
}

/** La suite d'une rangée du magasin, morceau par morceau. */
export interface ShopMore {
  games: ShopGame[]
  /** D'où repartir pour le morceau suivant ; null : c'est le bout de la liste. */
  next: number | null
}

/** Les onglets du magasin, déjà remplis. */
export interface ShopHome {
  /** Les onglets, dans l'ordre ; chacun a une ou plusieurs rangées. */
  tabs: { id: string; label: string; sections: ShopSection[] }[]
  /** Quand ces infos ont été téléchargées (ms) */
  fetchedAt: number
}

/** Un endroit où acheter un jeu : le magasin d'un launcher (Steam, GOG, Epic…) ou un site de clés. */
export interface ShopOffer {
  /** Identifiant donné par le main : l'interface le renvoie pour acheter (jamais une adresse). */
  id: string
  /** Nom du magasin, ex. « Steam », « Instant Gaming », « Green Man Gaming ». */
  store: string
  /** `launcher` : le magasin du launcher lui-même ; `keys` : un site qui vend une clé (un code à activer). */
  kind: 'launcher' | 'keys'
  /** Le launcher où le jeu s'installe (« Steam », « Ubisoft Connect »…), quand on le sait. */
  activatesOn: string | null
  /** Prix dans la monnaie du joueur (pour trier), ou null (pas encore en vente). */
  price: number | null
  /** Prix écrit (« 32,99 € », « Gratuit », « Bientôt »). */
  priceText: string
  originalPriceText: string | null
  discountPercent: number
  /** Prix converti depuis le dollar : approché (le vrai prix est sur le site). */
  approximate: boolean
  /** Fin de la promo (ms), ou null. */
  endsAt: number | null
  /** Code promo à taper sur le site pour avoir ce prix (sites de clés, d'après DLCompare), ou null. */
  promoCode?: string | null
  /** Le prix compte les frais de paiement du site (le moins cher des moyens de paiement). */
  feesIncluded?: boolean
  /** Place de marché (G2A, Kinguin, Eneba…) : ce sont des vendeurs particuliers, pas le site lui-même. */
  marketplace?: boolean
}

/** Ce que l'interface envoie pour ouvrir la fiche d'un jeu du magasin : la carte choisie (ce qui sert à le trouver). */
export interface ShopPageRequest {
  name: string
  steamAppId?: number
  gogId?: string
  image?: string | null
}

/** La fiche d'un jeu du magasin : ses infos et où l'acheter. */
export interface ShopGamePage {
  name: string
  steamAppId: number | null
  /** Bannière du jeu (460 × 215), ou null. */
  image: string | null
  /** Infos du jeu (page Steam, sinon GOG), ou null. */
  sheet: GameSheet | null
  /** Avis des joueurs Steam (« Très positives », 93 %), ou null. */
  reviews: { label: string; percent: number; count: number } | null
  /** Où l'acheter, le moins cher d'abord. */
  offers: ShopOffer[]
}

// --- Menu « Musique et vocal » (main/mediaApps.ts, nowPlaying.ts ; interface : MediaPanel.tsx) ---

/** Une appli de musique ou de discussion vocale que Gamer Room connaît. */
export interface MediaApp {
  /** Identifiant stable (« spotify », « discord »…) */
  id: string
  /** Nom affiché */
  name: string
  /** Musique (Spotify, Deezer…) ou discussion vocale (Discord) */
  kind: 'music' | 'voice'
  /** Installée sur ce PC (trouvée dans le menu Démarrer) */
  installed: boolean
  /** Ouverte en ce moment (un de ses programmes tourne) */
  running: boolean
}

/** Ce qui joue en ce moment, d'après Windows (la même info que la petite fenêtre du volume de Windows). */
export interface NowPlaying {
  /** Appli qui joue (id de MediaApp), ou null si c'est un autre programme (navigateur…) */
  appId: string | null
  /** Nom du programme d'après Windows (« Spotify.exe », « Chrome »…) */
  source: string
  title: string
  artist: string
  /** En lecture (false = en pause / arrêté) */
  playing: boolean
}

/** Où en est la connexion à Spotify (main/spotify/spotifyAuth.ts). */
export interface SpotifyStatus {
  /** 'missing-id' : pas d'identifiant d'appli ; 'connecting' : la page de connexion est ouverte */
  state: 'missing-id' | 'disconnected' | 'connecting' | 'connected'
  /** Nom du compte (connecté) */
  name?: string
  /** Petite photo du compte (adresse https), si Spotify en donne une */
  image?: string
  /** Dernier problème, en français (« Connexion refusée », « Spotify ne répond pas »…) */
  error?: string
}

/**
 * Apple Music sur le web (main/appleMusicWeb.ts) : fenêtre fermée, ouverte sans compte connecté, ou connectée (ses
 * playlists et ce qui joue sont alors lus dans la page).
 */
export interface AppleWebStatus {
  state: 'closed' | 'signed-out' | 'connected'
}

/** « Apple Music » dans le Lecteur, démarré en arrière-plan (main/appleMusicWeb.ts, startAppleWeb) */
export type AppleWebStart = 'connected' | 'signed-out' | 'loading' | 'shown'

/** Une playlist du joueur : Spotify (main/spotify/spotifyPlayer.ts) ou Apple Music sur le web (main/appleMusicWeb.ts). */
export interface MusicPlaylist {
  /** Ce qu'il faut jouer : adresse Spotify (spotify:playlist:…, 'liked' pour les titres likés), ou numéro Apple (p.…) */
  uri: string
  name: string
  /** Pochette (adresse https), ou null */
  image: string | null
  /** Nombre de titres, si Spotify le donne */
  count: number | null
  /** Une phrase de l'appli sur cette playlist (« Les titres du moment »…), si elle en donne une */
  about?: string | null
}

/** Un morceau dans une liste du lecteur (menu en jeu) : tous ceux d'une playlist, ou ceux d'« Ensuite ». */
export interface MusicTrack {
  /** Son numéro chez Apple Music */
  id: string
  title: string
  artist: string
  /** Petite pochette (adresse https), ou null */
  image: string | null
  durationMs: number
}

/**
 * Les familles de playlists du lecteur (main/appleMusicLists.ts) : ce qu'Apple prépare pour le joueur, les siennes, les
 * plus écoutées, les classements, par ambiance, et celles d'Apple pour jouer.
 */
export type MusicShelfId = 'forYou' | 'mine' | 'now' | 'tops' | 'moods' | 'games'
export interface MusicShelf {
  id: MusicShelfId
  playlists: MusicPlaylist[]
}

/** Une centaine de morceaux d'une playlist. `next` : où commence la suite (null : on a tout). */
export interface MusicTracksPage {
  tracks: MusicTrack[]
  next: number | null
}

/** Répéter : non, toute la liste, ou ce morceau. */
export type MusicRepeat = 'off' | 'all' | 'one'

/** Ce qui joue en ce moment : Spotify (lu par son API) ou Apple Music sur le web (lu dans la page). */
export interface MusicPlayback {
  title: string
  artist: string
  /** Pochette du titre (adresse https), ou null */
  image: string | null
  playing: boolean
  shuffle: boolean
  /** Volume de Spotify (0 à 100), ou null si l'appareil ne le permet pas */
  volume: number | null
  /** Avancement et durée du titre (ms) */
  progressMs: number
  durationMs: number
  /** Nom de l'appareil qui joue (le nom du PC…) */
  device: string
  /** La playlist qui joue (même adresse que MusicPlaylist.uri, 'liked' pour les titres likés), ou null */
  contextUri: string | null
  /** Le numéro du titre qui joue (Apple Music) : reconnaître LE bon résultat de recherche, même si deux ont le même nom */
  itemId?: string | null
  /** Les morceaux d'après, dans l'ordre où ils vont passer (Apple Music) */
  next?: MusicTrack[]
  repeat?: MusicRepeat
  /** Le joueur l'a aimé (null : Apple ne le dit pas, le cœur n'est pas montré ; undefined : pas encore su) */
  liked?: boolean | null
  /**
   * Couleurs tirées de la pochette (« r, g, b ») : `accent` vive, `glass` sombre. La DA principale en teinte le
   * lecteur (maquette : « Couleur de la pochette »). null : pas de pochette.
   */
  tint: { accent: string; glass: string } | null
}

/** Réponse à « joue cette playlist » : `waiting` = l'appli Spotify s'ouvre, la musique part dès qu'elle est prête. */
export type MusicPlayResult = { ok: true; waiting?: boolean } | { ok: false; message: string }

/** Ce qu'on peut chercher et lancer depuis le Lecteur (catalogue d'Apple Music, main/appleMusicWeb.ts) */
export type MusicSearchKind = 'song' | 'album' | 'playlist'

/** Un résultat de la recherche de musique du Lecteur */
export interface MusicSearchItem {
  kind: MusicSearchKind
  /** Son numéro chez Apple Music */
  id: string
  title: string
  /** L'artiste (titre, album) ou qui a fait la playlist */
  subtitle: string
  image: string | null
  /** Durée d'un titre (null : album, playlist) */
  durationMs: number | null
}

/** Les résultats d'une recherche, par sorte (les meilleurs d'abord, comme sur le site) */
export interface MusicSearchResult {
  songs: MusicSearchItem[]
  albums: MusicSearchItem[]
  playlists: MusicSearchItem[]
}

/** Les boutons du lecteur (Spotify : main/spotify/spotifyPlayer.ts ; Apple Music sur le web : main/appleMusicWeb.ts). */
export type MusicControl = 'playPause' | 'next' | 'previous' | 'shuffle' | 'repeat' | 'volume'

/** Une radio en ligne (annuaire Radio Browser, main/radio.ts). */
export interface RadioStation {
  id: string
  name: string
  /** Adresse du flux (MP3, AAC…) */
  url: string
  /** Logo (https seulement), ou null */
  logo: string | null
  country: string
  /** Genres (« pop », « jazz »…), 3 au plus */
  tags: string[]
}

/** La radio en cours (main/radio.ts → interface). */
export interface RadioState {
  station: RadioStation | null
  /** Le son sort vraiment (false pendant le chargement du flux) */
  playing: boolean
  /** Le flux ne se lit pas (radio arrêtée, adresse changée…) */
  error?: boolean
}

// --- Amis et partie vocale (main/social/, voir docs/fonctionnalites/amis-et-partie-vocale.md) ---

/** Un ami de la liste (menu « Partie vocale »). */
export interface Friend {
  /** Son identité (clé publique Nostr, 64 caractères hexadécimaux) : ne change jamais. */
  id: string
  /** Son pseudo (celui qu'il a choisi, reçu avec sa présence). */
  name: string
  /** 'pending' : on l'a ajouté, il n'a pas encore confirmé. 'ok' : ami des deux côtés. */
  status: 'pending' | 'ok'
  /** En ligne (Gamer Room ouverte) en ce moment ? */
  online: boolean
  /** Le jeu auquel il joue en ce moment (null : aucun). */
  playing: string | null
  /** Numéro Steam de ce jeu, s'il en a un (sa jaquette s'affiche même si on n'a pas le jeu). */
  playingSteamAppId: number | null
  /** La partie vocale où il se trouve en ce moment (null : aucune). On peut la rejoindre sans invitation. */
  party: { id: string; count: number } | null
}

/** Une demande d'ami reçue (quelqu'un nous a ajoutés avec notre code permanent). */
export interface FriendRequest {
  id: string
  name: string
}

/** Quelqu'un d'autre dans notre partie vocale (un ami, ou l'ami d'un ami). */
export interface PartyMember {
  id: string
  name: string
  /**
   * 'connecting' : nos deux PC se cherchent ; 'connected' : on s'entend ; 'unreachable' : il est dans la partie,
   * mais nos deux PC n'arrivent pas à se joindre (on ne s'entend pas, les autres l'entendent).
   */
  state: 'connecting' | 'connected' | 'unreachable'
  /** Il a coupé son micro. */
  muted: boolean
  /** Il parle en ce moment (voyant). */
  speaking: boolean
  /** Son volume chez nous, de 0 à 100 (réglable pour chaque personne). */
  volume: number
  /** 'ok' : c'est un ami ; 'pending' : demande d'ami envoyée ; 'none' : pas dans nos amis (l'ami d'un ami). */
  friend: 'ok' | 'pending' | 'none'
}

/** La partie vocale où on se trouve (une seule à la fois, 6 personnes au plus), voir main/social/party.ts. */
export interface VoiceParty {
  /** Numéro de la partie (tiré au hasard par celui qui l'a créée). */
  id: string
  /** Les autres (pas nous). */
  members: PartyMember[]
  /** Amis invités qui n'ont pas encore répondu. */
  invited: { id: string; name: string }[]
  /** On vient de demander à entrer : on attend la liste des membres. */
  joining: boolean
  /** Notre micro est coupé. */
  muted: boolean
  /** On parle en ce moment (voyant). */
  meSpeaking: boolean
}

/** Une invitation en partie vocale reçue, pas encore répondue (une seule à la fois). */
export interface PartyInvite {
  partyId: string
  fromId: string
  fromName: string
  /** Nombre de personnes déjà dans la partie (celui qui invite compris). */
  count: number
}

/** Notre code d'invitation du moment : 6 chiffres à donner à un ami, valable quelques minutes (main/social/inviteCode.ts). */
export interface InviteCode {
  code: string
  /** Moment où il s'arrête de marcher (millisecondes, comme Date.now()). */
  expiresAt: number
}

/** Premier démarrage, page « Ton PC » : le matériel de ce PC (main/pcHardware.ts). */
export interface PcHardware {
  /** L'écran où est le hub, en vrais pixels. */
  screen: { label: string; width: number; height: number; hz: number }
  /** La carte graphique utilisée par Gamer Room (la plus puissante), et combien il y en a ; null si inconnue. */
  gpu: { name: string; count: number } | null
  /** Le nom du processeur, ex. « AMD Ryzen 7 5800X 8-Core Processor ». */
  cpu: string
  /** La mémoire vive, en Go. */
  memoryGb: number
  /** Le PC est-il sur batterie en ce moment ? */
  onBattery: boolean
}

/** Un magasin de jeux que la page « Tes magasins » du premier démarrage sait trouver et ouvrir dans le panneau. */
export type LauncherId = 'steam' | 'epic' | 'battlenet' | 'riot'

/** Un magasin de jeux et s'il est sur ce PC (main/pcGames/launchersOnPc.ts). */
export interface LauncherOnPc {
  id: LauncherId
  /** Son nom, le même que storeName() (shared/launch.ts). */
  name: string
  installed: boolean
}

/** Résultat d'un code d'invitation tapé : le pseudo du nouvel ami, ou pourquoi ça n'a pas marché. */
export type RedeemResult = { ok: true; name: string } | { ok: false; error: string }

/** Tout ce que le menu « Partie vocale » affiche (main → interface). */
export interface SocialState {
  /** Notre pseudo. */
  myName: string
  /** Notre code PERMANENT (« npub1… ») : long, mais il marche même si l'ami n'est pas connecté en même temps. */
  myCode: string
  friends: Friend[]
  requests: FriendRequest[]
  party: VoiceParty | null
  invite: PartyInvite | null
  inviteCode: InviteCode | null
  /** Connecté à au moins un relais (sinon : pas d'Internet, personne ne nous voit). */
  connected: boolean
}

/** Ordres du main à la fenêtre cachée de la voix (renderer/src/voice/voiceEngine.ts). `peer` = l'identité d'un membre. */
export type VoiceCommand =
  | { kind: 'start' } // prendre le micro
  | { kind: 'peer'; peer: string; offer: boolean } // se connecter à ce membre (offer : c'est nous qui écrivons l'offre)
  | { kind: 'signal'; peer: string; data: VoiceSignal }
  | { kind: 'drop'; peer: string } // couper la connexion avec ce membre
  | { kind: 'mute'; muted: boolean }
  | { kind: 'volume'; peer: string; level: number } // volume de ce membre chez nous (0 à 1)
  | { kind: 'stop' }

/** Description de connexion WebRTC échangée entre deux PC (offre puis réponse, adresses comprises). */
export interface VoiceSignal {
  type: 'offer' | 'answer'
  sdp: string
}

/** Nouvelles de la fenêtre cachée de la voix → main. */
export type VoiceEvent =
  | { kind: 'signal'; peer: string; data: VoiceSignal }
  | { kind: 'state'; peer: string; state: 'connected' | 'failed' | 'closed' }
  | { kind: 'speaking'; me: boolean; peers: string[] } // qui parle en ce moment (identités)
  | { kind: 'error'; reason: 'microphone' | 'other'; message: string; peer?: string }

/** Une nouvelle de la partie vocale (main/social/partyToast.ts → PartyToast.tsx). */
export interface PartyToastContent {
  /** Numéro de la notification (change à chaque nouvelle : l'animation d'arrivée rejoue). */
  id: number
  text: string
  /** 'invite' : invitation en partie vocale (petit son, « maintenir le bouton pour répondre »). */
  kind: 'info' | 'invite'
  /** Elle s'en va (animation de sortie). */
  leaving?: boolean
}

/** Ce qu'affiche la petite notification par-dessus le jeu (main/toastWindow.ts → components/ToastWindow.tsx). */
export type ToastContent =
  | PartyToastContent
  /** Un jeu vient de finir de s'installer, ou de se mettre à jour (main/downloads/installedNotice.ts → downloads/InstalledToast.tsx) */
  | { id: number; kind: 'ready'; game: Game; update: boolean; leaving?: boolean }

// --- Compte Gamer Room (main/account/, serveur : server/comptes) ---

/** Où en est le compte Gamer Room de ce PC (Paramètres › Compte). */
export type AccountStatus =
  | {
      state: 'signed-out'
      /** Le pseudo de ce PC pour les amis (proposé à la création du compte). */
      localName: string
      /** Combien d'amis ce PC a déjà (ils iront dans le coffre du compte). */
      localFriends: number
      /** Pourquoi on a été déconnecté, s'il faut le dire (mot de passe changé ailleurs…). */
      notice?: string
    }
  | {
      state: 'signed-in'
      email: string
      pseudo: string
      /** Amis gardés dans le coffre du compte. */
      friends: number
      /** Le coffre du serveur a-t-il déjà nos derniers changements (nouvel ami…) ? */
      upToDate: boolean
      notice?: string
    }

/** Ce que l'interface demande au compte (un pas à la fois : le main garde où on en est). */
export type AccountAction =
  | { kind: 'signup'; email: string; password: string; pseudo: string }
  | { kind: 'signup-code'; code: string }
  | { kind: 'resend-code' }
  | { kind: 'login'; email: string; password: string }
  /** Après une connexion : le compte a une autre identité d'amis que ce PC. Remplacer (et redémarrer) ou non. */
  | { kind: 'replace'; accept: boolean }
  | { kind: 'forgot'; email: string }
  | { kind: 'forgot-code'; code: string }
  /** Nouveau mot de passe. `rescueCode` vide = sans code de secours. */
  | { kind: 'forgot-finish'; password: string; rescueCode: string }
  | { kind: 'change-password'; oldPassword: string; newPassword: string }
  | { kind: 'new-rescue-code' }
  | { kind: 'logout' }
  | { kind: 'delete'; password: string }
  /** Abandonner ce qui était en cours (inscription, mot de passe oublié). */
  | { kind: 'cancel' }

/** La réponse à une demande : la suite à montrer, ou ce qui n'a pas marché (phrase pour le joueur). */
export type AccountReply =
  | {
      ok: true
      next: 'code' | 'rescue' | 'replace' | 'restart' | 'new-password' | 'done'
      /** L'adresse où le code est parti. */
      email?: string
      /** Le code de secours, montré UNE fois (le main ne le garde pas). */
      rescueCode?: string
      localFriends?: number
      accountFriends?: number
      /** Mot de passe oublié : ce PC a déjà l'identité d'amis du compte (rien ne sera perdu). */
      sameIdentity?: boolean
    }
  | { ok: false; message: string; code?: string; triesLeft?: number }
