# CLAUDE.md — Gamer Room

Ce fichier est lu par Claude Code au début de chaque session. Il décrit le projet et les règles
à respecter. Il est partagé par les deux développeurs (Luca et son ami), qui codent avec Claude.

## Le projet

**Gamer Room** : hub de bibliothèque de jeux façon console, **Windows 10/11 uniquement**, inspiré de BoxShelf.
Les jeux sont des boîtes en 3D légère (CSS) sur une étagère, avec jaquettes SteamGridDB.
Fonction clé : au lancement d'un jeu, sa fenêtre est forcée en **plein écran fenêtré sans bordure**
(API Win32 via `koffi`). Le hub se cache pendant le jeu et réapparaît à sa fermeture.

Les développeurs sont débutants (l'un n'a presque jamais codé) : **explique simplement, en français**,
et guide pas à pas pour tout ce qui touche à Git/GitHub.

## Stack

- **Electron** + **TypeScript** + **React**, build avec **electron-vite** (Vite)
- **koffi** 3.x (FFI) pour appeler `user32.dll` / `kernel32.dll`. ⚠️ En koffi 3, les pointeurs/HWND sont des `bigint`
  et un pointeur nul vaut `null`. Le code natif est dans le paquet `@koromix/koffi-win32-x64`.
- **electron-builder** (installateur NSIS) + **electron-updater** (mises à jour via GitHub Releases)
- Données : fichiers JSON dans `userData` (`%APPDATA%\Gamer Room\`) — pas de base de données

## Architecture

```
src/main/        Processus principal (Node). Un fichier = une responsabilité.
  index.ts         Démarrage de l'appli, branchement des modules
  hub.ts           Fenêtre du hub (peut être fermée puis recréée : toujours passer par getHub())
  background.ts    Option « compter en dehors de l'appli » : icône près de l'horloge + démarrage avec Windows
  playtimeTracker.ts Compteur de temps de jeu (regarde les programmes ouverts toutes les 10 s)
  steamPlaytime.ts Lit le temps de jeu enregistré par Steam (userdata\<compte>\config\localconfig.vdf)
  steamVdf.ts      Lecteur du format VDF binaire de Valve (appinfo.vdf, fichiers de succès)
  steamAppInfo.ts  Lit le cache de Steam (appinfo.vdf binaire + librarycache) : toute la bibliothèque, même non installée
  steamInstalls.ts Bouton « Installer » (Steam, Epic, Battle.net, Riot) + suivi installé / non installé / téléchargement Steam
  steamDownloadEstimate.ts % EN DIRECT d'un téléchargement Steam (fichier .acf rarement réécrit + octets écrits par steam.exe)
  steamAchievements.ts Succès Steam lus sur le PC (appcache\stats\UserGameStats*.bin), sans Internet
  gameInfo.ts      Fiche du panneau de détails : page Steam → page Steam trouvée par le nom → Wikipédia
  steamStore.ts    Page Steam d'un jeu (appdetails), rareté des succès, recherche Steam par nom
  wikiInfo.ts      Fiche Wikipédia + Wikidata (jeux absents de Steam)
  httpJson.ts      Téléchargement JSON (User-Agent) + cache des fiches (userData\game-info, 7 jours)
  gameSizes.ts     Taille du dossier des jeux non-Steam (en arrière-plan, une fois par jour)
  knownLaunchers.ts Liste des .exe de launchers connus (jamais « le jeu ») : détection, lancement, temps de jeu
  pcGames/         « + Jeux de ce PC » : jeux hors Steam (la fenêtre PcImport.tsx affiche aussi Steam, en premier)
    pcGames.ts       Rassemble les sources, évite les doublons, ajoute les jeux choisis
    epicGames.ts     Jeux Epic installés (.item) et non installés (cache catcache.bin), lien du launcher Epic
    epicInstalls.ts  Suivi installé / non installé des jeux Epic (toutes les 10 s)
    battleNetLaunch.ts Ouvre Battle.net et attend qu'il soit prêt avant de lancer un jeu
    battleNetGames.ts Jeux Battle.net (product.db, protobuf) + gratuits / déjà installés un jour (CATALOG), lancés par Battle.net.exe --exec
    battleNetInstalls.ts Suivi installé / non installé des jeux Battle.net
    riotGames.ts     Jeux Riot (ProgramData\Riot Games\Metadata + registre), installés ou non
    riotLaunch.ts    Lance le jeu via l'interface locale du Riot Client (lockfile), voir « Points fragiles »
    riotInstalls.ts  Suivi installé / non installé des jeux Riot
    gogGames.ts      Jeux GOG (registre), lancés directement
    registry.ts      Lecture du registre Windows (reg query), utilisé par GOG et Riot
    pcGameDetect.ts  Détection générale des .exe : suspects → exclusions → note « est-ce un jeu ? » → nom
    mainExe.ts       Trouve le .exe principal d'un dossier de jeu
  flawless.ts      Flawless Widescreen : trouve FWS, lit ses correctifs, coche « Fix Enabled » avant le jeu
  adminTasks.ts    Tâches planifiées Windows pour lancer un programme en admin (autorisation donnée une fois)
  windowManager.ts TOUT le code Win32 (processus, fenêtres, borderless). N'importe pas Electron.
  gameLauncher.ts  Lancement, recherche de fenêtre (30 s), suivi du processus, kill
  curtain.ts       Le RIDEAU des transitions hub ↔ jeu (fenêtre « #curtain », CurtainApp.tsx), voir « Points fragiles »
  paintAck.ts      « C'est dessiné » : une interface confirme qu'un nouvel état est à l'écran (usePaintAck.ts)
  rendererWatch.ts Interface d'une fenêtre arrêtée (plantage) : notée dans les logs et rechargée
  launcherEmbed.ts Panneau « fenêtre dans Gamer Room » : TOUTE fenêtre d'un autre programme montrée au joueur (installation, téléchargements Steam, « Afficher le launcher », question pendant un lancement)
  splashGuard.ts   Écran d'accueil « toujours au-dessus » d'un launcher (Riot) : remis derrière le rideau dès qu'il apparaît
  taskbar.ts       Barre des tâches cachée pendant qu'on utilise Gamer Room (touche Windows pour la revoir), remontrée en partant
  launchDialogs.ts Boîtes de dialogue d'un lancement (question, erreur) : passent devant l'écran de chargement
  launchActivity.ts Filet de sécurité : « plus aucun signe de vie depuis 6 s » = une fenêtre attend le joueur
  library.ts       CRUD des jeux (library.json), résolution des .lnk
  settings.ts      Paramètres (settings.json) — contient la clé API SteamGridDB
  steamgriddb.ts   API SteamGridDB v2
  covers.ts        Cache des jaquettes (userData/covers) + protocole cover://
  updater.ts       electron-updater
  shortcuts.ts     Raccourci global de fermeture forcée
  guideButton.ts   Bouton Xbox / PS de la manette (appui court / long), lu même hub caché
  gamepads.ts      Manettes lues par le main (Xbox XInput + PlayStation HID), fusionnées en un seul état
  panelGamepad.ts  La manette dans les fenêtres du panneau (Steam, Epic, questions) : stick = curseur, croix, A/B/X, molette
  cursorWorker.ts  Fil à part qui bouge le curseur au stick (≈ 250 fois/s) ; cursorMover.ts le pilote, cursorShared.ts = mémoire commune
  padCursor.ts     Curseur de Windows remplacé (invisible) pendant la manette ; remis au démarrage, à la fermeture, à la vraie souris
  highlight.ts     Cadre lumineux (fenêtre transparente) autour de l'élément visé, ou petit point entre deux éléments
  snapTargets.ts   Repère les éléments cliquables sur une PHOTO de la fenêtre (Steam ne laisse pas lire ses boutons)
  windowButtons.ts Boutons lisibles d'une fenêtre : boîtes Windows (Win32, BM_CLICK) ou UI Automation (PowerShell caché)
  gameOverlay.ts   Menu en jeu : fenêtre transparente sur le côté, par-dessus le jeu (#overlay)
  controllerPriority.ts Priorité du bouton Xbox / PS : coupe ce bouton chez la Game Bar (registre) et Steam (localconfig.vdf)
  ipc.ts           Tous les ipcMain.handle
src/preload/     contextBridge → window.api (fonctions IPC explicites uniquement)
src/renderer/    Interface React (App.tsx, components/, input/ clavier+manette)
  components/SplashScreen.tsx Écran de chargement de Gamer Room (démarrage, retour d'une partie)
  components/CurtainApp.tsx Interface du rideau des transitions (#curtain) : écran de chargement, « Retour à Gamer Room… »
  usePaintAck.ts   Confirme au processus principal qu'un état est dessiné (voir main/paintAck.ts)
  components/GameDetails.tsx Panneau de détails (clic sur la boîte du centre, touche I, bouton View) : jeu à gauche, fiche + succès à droite
  components/LibraryManager.tsx « Gérer » : suppression en masse (groupes, cases à cocher, Maj+clic) ; mode sélection sur l'étagère dans App.tsx
  components/Shelf.tsx  L'étagère : molette, glisser, clics, et la scène 3D dans un <canvas>
  components/FpsCounter.tsx Compteur d'images par seconde de l'interface (touche F3)
  components/GridLetters.tsx Vue d'ensemble (LT dézoome, RT rezoome, touche Z, Ctrl+molette) : colonne des lettres A → Z. Le mur de
                   jaquettes lui-même est dans ShelfScene.ts (setGridMode : les mêmes boîtes se rangent en grille)
  shelf3d/         Étagère en WebGL (three.js) : ShelfScene.ts (scène, animations, souris), textures.ts
                   (jaquette + badges, tranches, ombres, dessinées dans des <canvas>), tween.ts (courbes façon CSS)
src/shared/      types.ts (types communs) et ipc.ts (noms des canaux IPC)
  launch.ts        Règles de lancement communes (launchedByStore, storeName…)
  duplicates.ts    Doublons (même nom = même jeu : une seule boîte affichée, rien supprimé) + origine du jeu
  libraryGroups.ts Groupes de la suppression en masse (non installés, ajoutés récemment, sans jaquette, doublons, origine)
  libraries.ts     Bibliothèques = onglets au-dessus de l'étagère (Joués récemment, Steam…), cochées dans Paramètres
                   (LibrarySettings.tsx), LB / RB ou Tab pour changer. Le bouton View ouvre le panneau de détails.
docs/            Documentation pour les humains (Markdown, site VitePress), voir « Documentation » plus bas
  fonctionnalites/ Une page par fonctionnalité ; decisions/ les fiches « pourquoi » (ADR) ; glossaire.md
build/           Icône de l'appli
scripts/docs-check.mjs  Pages de docs/ à relire pour une liste de fichiers modifiés (utilisé par docs-check.yml)
.github/workflows/release.yml  Construit et publie l'installateur quand on pousse un tag v*
.github/workflows/docs-check.yml  Sur chaque PR : commentaire « pages de la doc à vérifier » (ne bloque jamais)
.github/pull_request_template.md  Modèle de description des PR
.github/ISSUE_TEMPLATE/bug.md  Modèle d'un ticket de bug sur le site GitHub (voir « Tickets de bugs »)
.claude/skills/  Commandes du projet : /doc (ouvrir la doc), /explique (visite guidée du code), /verifie-docs
```

Pour ajouter une fonction appelable depuis l'interface : canal dans `shared/ipc.ts` → handler dans
`main/ipc.ts` → exposition dans `preload/index.ts` → utilisation via `window.api.xxx()`.

## Conventions

- **Commentaires et textes de l'interface en français.** Noms de variables/fonctions en anglais.
- **Petits fichiers**, une responsabilité chacun, bien commentés (un débutant doit pouvoir lire le code).
- Sécurité Electron : `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Ne jamais exposer
  `ipcRenderer` ou Node directement à l'interface.
- Tout nouveau code Win32 va dans `windowManager.ts`.
- Le hub couvre TOUT l'écran, tout le temps : avec une barre des tâches en masquage automatique, Chromium le
  raccourcit d'1 pixel en bas dès qu'une autre fenêtre a la main (petite bande) ; `keepHubFullSize` (`hub.ts`) le remet.
- **Fenêtres des autres programmes** (launcher, page Steam, question qui bloque un lancement…) : jamais ouvertes
  « à l'ancienne » par-dessus Gamer Room. Elles passent TOUJOURS par le panneau de `launcherEmbed.ts` (même rendu
  partout : cadre au milieu du hub ou de l'écran de chargement, rideau pendant la mise en place, barre des tâches
  cachée). Jamais de `SetParent` sur la fenêtre d'un autre programme (Steam fermait alors Gamer Room).
  Installer : Steam ouvre une petite fenêtre à part ; Epic, Battle.net, Riot montrent leur GRANDE fenêtre (déjà ouverte
  ou pas). Panneau fermé (Échap) = fenêtre fermée : le launcher reste près de l'horloge, le téléchargement continue.
  Epic ignore la fermeture tant que sa boîte « Installer » est ouverte : réduite après 1,5 s. Les écrans d'accueil
  (« toujours au-dessus », sans barre de titre, ex. Riot) ne sont jamais montrés ni devant le rideau (`splashGuard.ts`).
  Une fenêtre trop grande ou agrandie est rétrécie pour tenir dans le panneau.
  Pendant le panneau, le hub est lui aussi « toujours au-dessus » (sous la fenêtre montrée) : fermer Steam par SA croix
  donnait la main à sa grande fenêtre, qui flashait devant. Croix cliquée (coin en haut à droite) = fermeture comme Échap.
- **Manette dans le panneau** (`panelGamepad.ts`) : la fenêtre « Installer » de Steam ignore le clavier (Tab, flèches,
  Échap) et ne laisse pas lire ses boutons (accessibilité coupée) : seule la souris marche. D'où le curseur au stick et
  la croix qui « s'accroche » aux éléments repérés sur une photo (`snapTargets.ts`). Les boîtes Windows et les fenêtres
  lisibles (UI Automation) ont leurs boutons recopiés en gros sous la fenêtre. Le curseur de Windows est remplacé
  (`SetSystemCursor`, global) : toujours le remettre (`restoreSystemCursors`). Un curseur tout transparent doit avoir un
  masque à 1 (sinon carré noir). Le cadre (`highlight.ts`) est exclu des photos (`setContentProtection`).
  Mise à jour avant un lancement : Epic / Battle.net (`Agent.exe`) / Riot ne disent pas où ils en sont ; leur programme
  de téléchargement qui écrit beaucoup sur le disque = « met le jeu à jour » (`StoreDownloadWatch`, `launchActivity.ts`).
- **Toujours une solution générale** : l'appli tourne sur d'autres PC (dossiers différents). Ne jamais coder un chemin
  en dur : lire où sont les choses dans les fichiers / le registre du launcher, comme les modules de `pcGames/`.

### Documentation (`docs/`)
- **À la fin d'une tâche, avant le commit** (une seule fois, pas après chaque petite modification) : mettre à jour
  les pages de `docs/` dont la liste **Fichiers** contient un fichier modifié (`node scripts/docs-check.mjs <fichiers>`
  les donne). Rien à faire pour une correction qui ne change pas le fonctionnement.
- Un vrai choix fait (une option écartée pour une raison) → nouvelle fiche dans `docs/decisions/` (copier `modele.md`).
- Nouveau fichier dans `src/` → l'ajouter à la liste **Fichiers** d'une page. Nouvelle fonctionnalité → nouvelle page
  (même plan que les autres, ligne **Mots-clés** comprise), ajoutée au menu (`docs/.vitepress/config.mts`) et au sommaire
  (`docs/README.md`). Nouveau mot technique → `docs/glossaire.md`.
- Écrire pour un débutant, en français, avec le **pourquoi**. Vérifier avec `npm run docs:build` (liens cassés).

### Tickets de bugs (GitHub Issues)
Chaque bug trouvé en testant devient un ticket (issue) sur GitHub, pour le corriger plus tard. Page de la doc :
`docs/tickets-de-bugs.md`. Modèle sur le site : `.github/ISSUE_TEMPLATE/bug.md`.
- **Créer** (« crée un ticket : … ») : `gh issue create` avec les étiquettes `bug` + UNE gravité (`bloquant` = plante,
  jeu qui ne se lance pas, données perdues ; `gênant` = marche mais mal, contournable ; `mineur` = détail) + UNE
  machine (`chez-luca`, `chez-isaac`, `chez-les-deux` ; la machine = le compte `gh` qui crée le ticket : `lucamt08`
  → Luca, sinon Isaac, sauf si le joueur dit « chez les deux »). Si la gravité n'est pas dite, la proposer.
  Corps en français, mots du joueur (pas ceux du code) : **Ce que j'ai fait** (étapes numérotées), **Ce qui s'est
  passé**, **Ce qui était attendu**, **Fréquence** (à chaque fois / parfois / une seule fois), **Remarque**
  facultative. Titre = le problème en une phrase. Montrer le ticket avant de l'envoyer, puis donner son lien.
  Ne pas chercher la cause ni corriger pendant une session « chasse aux bugs » : juste noter.
- **Lister** (« quels tickets ? ») : ceux de la machine du joueur + `chez-les-deux`, les plus graves d'abord
  (`gh issue list --label …`). Tableau : numéro, gravité, titre.
- **Corriger** (« corrige le ticket #12 ») : `gh issue view 12`, branche `corrige-<sujet>`, refaire le bug si
  possible, expliquer la cause AVANT de corriger. Dans la PR : `Corrige #12` (le ticket se ferme au merge). Bug
  pas reproductible ou pas sur cette machine → le dire, commenter le ticket (`gh issue comment`) sans le fermer.

### Ajouter un launcher (modèle : Riot, Battle.net)
- Ses programmes (fenêtres, téléchargement) dans `STORE_PROGRAMS` (`knownLaunchers.ts`), même nom que `storeName()`.
- `pcGames/<launcher>Games.ts` renvoie des `DetectedGame` (installés, et `installed: false` pour les non installés) ;
  `<launcher>Installs.ts` suit installé / non installé toutes les 10 s (démarré dans `index.ts`).
- Branchement : `GameSource` (`shared/types.ts`), `findAll()` / `isAlreadyAdded()` / `addPcGames()` dans `pcGames.ts`,
  section `SECTIONS` de `PcImport.tsx`, `storeName()` (`shared/launch.ts`), `originLabel()` (`shared/duplicates.ts`),
  `installGame()` (`steamInstalls.ts`).
- Jeu lancé par son launcher : `launchKind: 'store'`, `exePath`/`args` = commande du launcher, `gameFolder` = dossier
  du jeu (le jeu est reconnu à son dossier). Ajouter le .exe du launcher dans `knownLaunchers.ts`.
- Ouvrir un lien de programme (`xxx://`) avec `rundll32.exe url.dll,FileProtocolHandler` ou `shell.openExternal`,
  jamais avec explorer.exe (il ouvre Documents).

## Commandes

| Commande | Usage |
| --- | --- |
| `npm install` | Installe les dépendances (le `postinstall` télécharge Electron) |
| `npm run dev` | Lance l'appli en développement |
| `npm run typecheck` | Vérification TypeScript — à lancer avant chaque commit |
| `npm run build` | Compile dans `out/` |
| `npm run dist` | Crée l'installateur local dans `release/` (sans publier) |
| `npm run docs` | Ouvre le site de la documentation (`docs/`, VitePress) sur http://localhost:5199 ; `/doc` dans Claude Code |
| `npm run docs:build` | Construit le site de la doc et signale les liens cassés |

La publication est faite par `.github/workflows/release.yml` : `npm run dist`, puis `gh release create`
avec l'installateur, le `.blockmap` et `latest.yml`. Ne pas utiliser `electron-builder --publish always`
(course entre les envois qui perd l'installateur quand la Release n'existe pas encore).

Publier une version (`main` est protégée, PR obligatoire, voir README) : sur une branche,
`npm version X.Y.Z --no-git-tag-version` → commit → PR → merge ; puis sur `main` à jour,
`git tag vX.Y.Z` et `git push origin vX.Y.Z`. La GitHub Action
vérifie que le tag = la version de package.json, construit l'installateur et publie la Release ;
les applis installées proposent la mise à jour.

## Règles (IMPORTANT)

1. **Ne JAMAIS commiter de clé API, mot de passe, token ou fichier `settings.json`.** La clé SteamGridDB vit
   uniquement dans `userData` sur le PC de chacun. Vérifier `git status` / `git diff --staged` avant chaque commit.
2. **Ne jamais travailler directement sur `main`** (elle est protégée : un push direct est refusé). Créer une branche (`git checkout -b nom-de-la-tache`),
   commiter dessus, pousser, puis ouvrir une Pull Request (`gh pr create`).
3. **Tester avant de commiter** : `npm run typecheck` + vérifier dans `npm run dev` que la fonctionnalité marche.
4. Demander confirmation avant toute action irréversible ou visible par l'autre (push, merge, tag, release, suppression).
5. Messages de commit en français, courts et clairs (« Ajoute… », « Corrige… »).

## Points fragiles à connaître

- Le plein écran forcé dépend des jeux : jeux en plein écran exclusif, anti-cheat, launchers (Steam/Epic/Ubisoft)
  qui lancent le jeu via un autre processus, jeux qui se redimensionnent eux-mêmes. Une option par jeu permet
  de désactiver le plein écran forcé.
- **Rideau des transitions** (`curtain.ts`) : TOUTE transition hub ↔ jeu passe par lui. Fenêtre plein écran, au-dessus
  de tout, qui couvre l'écran en fondu (`coverScreen`) ; derrière, il peut se passer n'importe quoi (launchers, jeu qui
  recrée sa fenêtre, prend la main en douce comme ARK…). Il ne se lève (`liftCurtain`, fondu) qu'une fois la suite prête
  et DESSINÉE (`paintAck.ts`). Pendant la partie il reste en fond, figé, juste derrière le jeu : jamais le bureau. Le hub
  est caché pendant la partie. Ne jamais faire apparaître / disparaître le hub ou le jeu d'un coup à l'écran : Windows
  remontre la DERNIÈRE image d'une fenêtre qui réapparaît (flash de l'étagère ou du bureau). Chromium arrête de dessiner
  une fenêtre cachée par une autre : coupé (`CalculateNativeWinOcclusion`, `index.ts`) pour que le hub se redessine
  sous le rideau.
- Pendant un lancement, le rideau est « toujours au-dessus » (`setShield`, via `wm.setTopmost` : PAS `setAlwaysOnTop`
  d'Electron, qui faisait apparaître toutes les fenêtres une seconde) : les launchers s'ouvrent derrière l'écran de
  chargement. Bouton « Afficher le launcher » pour y cliquer sur « Jouer » / se connecter. Sans bouclier, un launcher
  qui passe devant est remis derrière une fois par fenêtre (`keepHubInFront`). Les fenêtres de Steam appartiennent à
  `steamwebhelper.exe` (Epic : `EpicWebHelper.exe`), d'où leur place dans `knownLaunchers.ts`.
  Le salon de League of Legends est un launcher (pas de plein écran forcé).
- **Fenêtres qui attendent le joueur** pendant un lancement (connexion, mise à jour, question) : cachées par le
  bouclier, le jeu ne démarrerait jamais. Trois parades (`watchForBlockers`, `gameLauncher.ts`) : les boîtes de
  dialogue (classe `#32770`, ou fenêtre avec propriétaire ET barre de titre) d'un programme du lancement passent
  devant (`launchDialogs.ts`), seulement si elles posent une question : ouvertes depuis 1 s, avec un bouton / une
  zone de texte / une liste et sans barre d'avancement (`wm.getDialogKind`). Sinon elles restent derrière
  (ex. « Compilation des shaders » de The Witcher 3, qui passait devant une fraction de seconde) ; Steam ouvert sans compte connecté (`ActiveUser` = 0) → Steam affiché ; mise à jour
  Steam → % sur l'écran de chargement ; sinon, 6 s sans signe de vie → « Afficher le launcher » mis en avant (bouton A).
  Gamer Room ne sait pas lire le contenu des fenêtres (langue, pages web de Steam / Epic) : seulement ces signes.
- **Jeux Steam avec le launcher de leur éditeur** (The Witcher 3 → REDlauncher, installé hors du dossier du jeu) :
  au 1er lancement, Gamer Room voit le launcher (`isPublisherLauncherExe`) et note `skipLauncher: true` ; ensuite il
  lance directement le vrai .exe (`realExePath`), seulement si Steam est déjà ouvert. Retour à Steam si le jeu refuse.
- **Anti-triche** (BattlEye `<jeu>_BE.exe`, EasyAntiCheat `EACLauncher.exe` / `start_protected_game.exe`…) :
  petit programme qui démarre la protection puis le vrai jeu. `isAntiCheatExe` (`knownLaunchers.ts`) : jamais « le jeu »
  (pas de plein écran, jamais appris comme `realExePath`), sa fenêtre reste derrière l'écran de chargement, et on ne le
  saute JAMAIS (jeu en ligne refusé sans lui). Ex. ARK prenait la fenêtre « BattlEye Launcher » pour le jeu.
- **Overlay Steam** : un jeu lancé par Steam avec Steam Input (manette PS) ouvre l'overlay Steam au bouton PS, même avec
  `SteamController_Enable_Chord` à 0 ; aucun réglage connu ne l'empêche (seulement couper Steam Input ou l'overlay du jeu).
- **Riot** a désactivé le lancement automatique (`--launch-product` ouvre seulement la page du jeu). `riotLaunch.ts`
  envoie `POST /product-launcher/v1/products/<produit>/patchlines/<version>` à l'interface locale du Riot Client
  (port + mot de passe temporaire dans `%LOCALAPPDATA%\Riot Games\Riot Client\Config\lockfile`). Ne jamais utiliser
  autre chose de cette interface (rien qui touche au compte).
- **Epic** ne garde pas le temps de jeu sur le PC (seulement sur ses serveurs, avec le compte connecté) : mis de côté.
  Battle.net ne garde pas non plus la liste des jeux achetés (d'où la liste `CATALOG`).
- **Fiches de jeux** : la recherche Steam (`storesearch`) ne répond qu'avec un pays (`cc`) ; on n'accepte qu'un nom
  identique (`gameKey`). Wikidata range beaucoup de noms en langue `mul` ; son numéro Steam (P1733) est parfois faux,
  ne pas s'y fier. Wikipédia limite à 10 demandes/min sans contact dans le User-Agent (200 avec) : garder l'adresse
  du projet dans `httpJson.ts`.
- **Bouton Xbox / PS** : appui court en jeu = hub avec « Reprendre le jeu », appui long = menu sur le côté.
  Appui court : le rideau couvre le jeu, le hub apparaît dessous (`openHubDuringGame`), le rideau se lève ; « Reprendre »
  fait l'inverse (`resumeGame`). « Quitter le jeu » (`quitGameFromMenu`) : rideau « Retour à Gamer Room… » d'abord, puis
  WM_CLOSE au jeu derrière ; la fin de partie (`returnToHub`) ramène le hub sous le rideau. Le « Retour à Gamer Room… »
  du hub (App.tsx) est identique à celui du rideau : le fondu ne se voit pas. Pour redonner la main au hub par-dessus
  un jeu, il faut le cacher puis le réafficher (`showHubFullscreen`) : Windows refuse sinon (barre des tâches,
  manette inactive) ; sous le rideau, rien ne se voit.
  Le plein écran forcé (`makeBorderlessFullscreen`) se fait dans un autre fil (`.async` de koffi) : un jeu qui charge
  (Resident Evil Requiem, 3-4 s) ne répond pas à Windows, et Gamer Room restait figé en attendant.
  Windows, Steam et la Game Bar réagissent tous à ce bouton : `controllerPriority.ts` coupe leurs réglages.
  Game Bar = `UseNexusForGameBarEnabled` (relu seulement à l'ouverture de session). Steam = `Controller_CheckGuideButton`
  (hors jeu) et `SteamController_Enable_Chord` (overlay en jeu), écrits seulement quand Steam est fermé (il réécrit le fichier).
  Avec Steam Input, Gamer Room ne voit souvent pas la manette PS directement (HID), seulement la manette Xbox virtuelle de Steam.
  Dans l'interface, une manette peut apparaître deux fois (lue directement en disposition non standard + manette virtuelle
  de Steam) : `useGamepad.ts` n'écoute que les manettes « standard » s'il y en a. Menu en jeu ouvert = jeu figé
  (`setGamePaused`, jamais pour Riot), fond = capture de l'écran prise juste avant ; « Quitter » envoie WM_CLOSE.
- Les raccourcis `.lnk` vers des URL (`steam://…`) ne sont pas supportés pour l'instant.
- L'appli n'est pas signée → avertissement SmartScreen à l'installation.
- **Performances de l'étagère** : ne JAMAIS refaire les boîtes en 3D CSS (`preserve-3d`, `box-reflect`…). Chromium
  recalcule tout avec le processeur à chaque image (1,75 cœur sur un écran 174 Hz, l'appli ramait). L'étagère est
  en WebGL (`shelf3d/`), comme BoxShelf. Les jaquettes y sont des textures : le protocole `cover://` envoie
  `Access-Control-Allow-Origin` pour ça (`covers.ts`). `force_high_performance_gpu` (`index.ts`) choisit la carte
  graphique la plus puissante sur les PC qui en ont deux.
- **Processus principal = souris et clavier** : tant qu'il est occupé, l'interface ne reçoit plus rien (« ça coupe
  puis ça reprend »). Dans tout ce qui tourne en boucle (suivis toutes les 5-10 s), jamais de commande bloquante
  (`execFileSync`, `reg query … /s` sur un gros arbre) : utiliser les versions `…Async` de `pcGames/registry.ts`.
  Exemple corrigé : le suivi Riot figeait l'appli 2 s toutes les 10 s en relisant toute la liste des programmes.
