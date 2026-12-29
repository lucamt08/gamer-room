# CLAUDE.md — Gamer Room

Ce fichier est lu par Claude Code au début de chaque session. Il décrit le projet et les règles
à respecter. Il est partagé par les deux développeurs (Luca et Isaac), qui codent avec Claude.
Ici : les règles, en court. Le **pourquoi** et les histoires des bugs sont dans `docs/` (liens ci-dessous).

## Le projet

**Gamer Room** : hub de bibliothèque de jeux façon console, **Windows 10/11 uniquement**, inspiré de BoxShelf.
Les jeux sont des boîtes en 3D (WebGL) sur une étagère, avec jaquettes SteamGridDB.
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

Quel fichier fait quoi : chaque fichier commence par un commentaire qui le dit, et chaque page de `docs/` liste ses
fichiers (ligne **Fichiers**). Les principaux :

```
src/main/          Processus principal (Node). Un fichier = une responsabilité.
  index.ts           Démarrage de l'appli, branchement des modules
  ipc.ts             Tous les ipcMain.handle
  hub.ts             Fenêtre du hub (peut être fermée puis recréée : toujours passer par getHub())
  windowManager.ts   TOUT le code Win32 (processus, fenêtres, borderless). N'importe pas Electron.
  gameLauncher.ts    Lancement d'un jeu, recherche de sa fenêtre (30 s), suivi du processus, fin de partie
                     (gameEnvironment.ts : ce qu'on demande au jeu en le démarrant)
  gameScreen.ts      Les jeux qui tiennent l'écran à eux tout seuls : le leur faire rendre, puis reprendre (gamePhoto.ts : la
                     photo du jeu figé)
  curtain.ts         Rideau des transitions hub ↔ jeu (paintAck.ts : « c'est dessiné »)
  film/              Animations de lancement au choix : passe l'image du hub au rideau, au jeu, et retour (filmCurtain.ts)
  hubZoom.ts         Passage du hub fenêtre ↔ plein écran (F11) : voile animé (dessin : renderer/src/hubZoom/)
  launcherEmbed.ts   Panneau qui montre la fenêtre d'un autre programme (panelGamepad.ts : la manette dedans ;
                     panelMask.ts : le masque arrondi posé dessus ; panelPopups.ts : ses listes ouvertes ; storeStart.ts :
                     magasin fermé, demande refaite ; frozenStore.ts : Battle.net figé ; folderWindow.ts : le dossier choisi
                     dans Gamer Room)
  installCard/       Carte « Installer » : miroir de la boîte du magasin, cachée derrière (storeCard.ts ; ce qui change
                     d'un magasin à l'autre : storeRules.ts)
  questionCard/      Petites questions des magasins, posées par Gamer Room (pendant un lancement : launchQuestions.ts)
  windowReader/      Petit programme à part qui lit une boîte et appuie sur ses boutons (UI Automation de Windows)
  downloads/         Où en sont les téléchargements, un fichier par magasin ; jeu prêt : installedNotice.ts ; mettre à jour, en
                     pause : steamButton.ts (textes, case du bandeau, carte « Mise à jour » : renderer/src/downloads/)
  toastWindow.ts     La fenêtre des notifications par-dessus un jeu (partie vocale, jeu installé)
  gameOverlay.ts     Menu sur le côté, en jeu (appui long) et par-dessus le hub (☰, touche M) : sa fenêtre, la photo du jeu ou
                     du hub, la fermeture, ce qu'il demande au hub (dessin : renderer/src/gamemenu/ ; toWindows.ts : les
                     nouvelles envoyées au hub ET à ce menu)
  gamepads.ts        Manettes lues par le main : Xbox, PlayStation en HID (padRelay.ts : les PS envoyées à
                     l'interface ; padMotion.ts : leur gyroscope)
  audioDevices.ts    Son de Windows (COM via koffi) : volume, sorties (hub + menu en jeu)
  webPlayers.ts      Spotify / Apple Music sur le web : navigateur à part de Gamer Room (cdpPipe.ts : sa télécommande ;
                     appleMusicWeb.ts : MusicKit dans la page ; appleMusicLists.ts, appleMusicPage.ts : playlists et
                     morceaux du lecteur en jeu ; spotify/ : l'API Spotify, inactive pour l'instant)
  cancelGuard.ts     Après « Annuler » : ferme le jeu si un magasin le démarre quand même (60 s, ou la fin de sa mise à jour)
  knownLaunchers.ts  Les .exe des launchers et des anti-triche (jamais « le jeu »)
  testProfile.ts, testBridge.ts  Robot testeur : profil à part et prise de test (seulement par lancer-appli.cmd)
  library.ts, settings.ts  library.json et settings.json (clé API SteamGridDB)
  steam*.ts          Steam : bibliothèque, temps de jeu, succès, installations, fiches
  news/              Menu « Nouveautés » : promos Steam, jeux gratuits Epic, sorties, actus (+ lecteur d'articles)
  shop/              Menu « Magasin » : jeux à acheter, fiche d'un jeu et ses prix (Steam, GOG, DLCompare, Instant
                     Gaming, CheapShark) ; gameFilter.ts : les jeux qu'on ne propose pas (Magasin et Nouveautés) ;
                     shopMore.ts : la suite des listes ; steamLists.ts : les listes de Steam et les genres
  pcGames/           « + Jeux de ce PC » : un fichier par launcher (Epic, Battle.net, Riot, GOG) + détection générale
  social/            « Partie vocale » : identité, amis (code à 6 chiffres : inviteCode.ts), messages par Nostr, parties à
                     plusieurs (party.ts), fenêtre cachée de la voix (WebRTC), notification en jeu (partyToast.ts)
  carnet/            « Carnet de jeux » (façon Letterboxd) : notes, avis, journal, clips publiés (carnetStore.ts) ; copie
                     du carnet de chaque ami, reçue en morceaux par les messages des amis (friendCarnets.ts)
  saves/             « Sauvegardes » (façon Ludusavi) : où sont les parties (manifest.ts, savePaths.ts), leurs copies
                     (savePoints.ts), la copie à la fin de chaque partie ou demandée à la main (saves.ts)
  account/           Compte Gamer Room (facultatif) : coffre de la clé des amis fermé sur le PC (accountCrypto.ts),
                     connexion de ce PC (accountStore.ts), coffre tenu à jour (accountSync.ts)
  pcHardware.ts      Le matériel du PC (écran, carte graphique, processeur, mémoire) pour le premier démarrage
  diskSpace.ts       La place libre des disques où un jeu est installé (menu sous le carrousel)
  clips/             Clips des 30 dernières secondes d'une partie : fenêtre cachée qui filme (clipWindow.ts), chef
                     d'orchestre (clips.ts), fichiers rangés sur le PC (clipStore.ts)
src/preload/       contextBridge → window.api (fonctions IPC explicites uniquement)
src/renderer/      Interface React : App.tsx, components/, input/ (clavier + manette), shelf3d/ (étagère three.js), floors/ (le hub en croix : menu sous le hub, un fichier par ligne, et bandeau en haut), pages/ (Carnet ← Jeux → Magasin : pages côte à côte, aux gâchettes), fullpage/ (Musique, Amis, Son, Paramètres, réglages d'un jeu : pages en plein écran), panels/ (leur contenu, commun avec le menu sur le côté), gamemenu/ (ce menu, et le lecteur de musique), firstRun/ (premier démarrage), carnet/ (le carnet, son fil, les clips), clips/ (l'enregistreur de la fenêtre cachée), lava/ (fond animé au choix : lampe à lave, bulles, ondes, encre, aurore, cosmos, lucioles, pénombre), film/ (animations de lancement au choix : styles/, hub/, curtain/), theme/ (couleurs, DA)
src/shared/        Types et règles communs au main et à l'interface (types.ts, ipc.ts, launch.ts, libraries.ts… ; i18n/ : langues)
server/jaquettes/  Serveur des jaquettes (Worker Cloudflare, PAS dans l'installateur : mis en ligne à part,
                   docs/fonctionnalites/serveur-des-jaquettes.md) ; son adresse : shared/artServer.ts
server/comptes/    Serveur des comptes (Worker + base D1, PAS dans l'installateur) ; son adresse : shared/accountServer.ts
docs/              Doc pour les humains (VitePress) : fonctionnalites/, decisions/ (le « pourquoi »), glossaire.md
scripts/docs-check.mjs  Pages de docs/ à relire pour des fichiers modifiés
scripts/robot/     Robot testeur : faux jeux, espion d'écran, scénarios rejoués tout seuls (docs/robot-testeur.md)
.github/           workflows/ (release.yml : publication ; docs-check.yml : rappel doc sur les PR), modèles de PR et de ticket
.claude/skills/    Commandes du projet : /doc, /explique, /verifie-docs, /tickets
```

Ajouter une fonction appelable depuis l'interface : canal dans `shared/ipc.ts` → handler dans `main/ipc.ts` →
exposition dans `preload/index.ts` → utilisation via `window.api.xxx()`.

## Conventions

- **Commentaires et textes de l'interface en français.** Noms de variables/fonctions en anglais.
- **Tout texte affiché passe par `t('…')`** (`shared/i18n`, `docs/fonctionnalites/langues.md`, `docs/decisions/0062-…`), dans
  l'interface ET le main : le français du code est la clé, les 11 autres langues sont dans `shared/i18n/locales/`.
  Nouveau texte ou texte changé = ses 11 traductions, puis `npm run langues` (0 oubli). Phrase entière avec ses
  `{valeurs}`, jamais de morceaux collés ; constante en haut d'un fichier → `get` ; `useLanguage()` dans la liste d'un
  `useMemo` / `useEffect` qui prépare des textes ; jamais un texte traduit comme clé React ni dans une comparaison.
  « Language » + globe toujours visibles et jamais traduits. Dossiers des sauvegardes et journal : en français.
- **Petits fichiers**, une responsabilité chacun, bien commentés (un débutant doit pouvoir lire le code).
- Sécurité Electron : `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Ne jamais exposer
  `ipcRenderer` ou Node directement à l'interface.
- Tout nouveau code Win32 va dans `windowManager.ts`.
- **Légendes des contrôles** : seulement à la manette (`ControlHints` : `pad`, icône `PadGlyph` ; `keys` note la touche
  sans l'afficher). À la souris et au clavier, AUCUNE touche écrite, sauf là où on resterait bloqué (`ControlKey` :
  Échap dans le panneau d'un launcher, Entrée pour « Afficher le launcher ») et dans les Paramètres
  (`docs/decisions/0058-…`). Jamais de « A », « B », « Croix » écrits en texte. À la manette, le hub est une croix
  (`floors/`) : bandeau en haut (stick vers le haut), menu sous le hub (« les étages ») en bas (stick vers le bas),
  `docs/decisions/0032-…`, `0035-…` et `0068-…` ; plus trois pages côte à côte (`pages/` : Carnet ← Jeux → Magasin, gâchettes
  LT / RT, `docs/decisions/0043-…`). Bouton Menu ☰ et touche M : TOUJOURS le menu sur le côté.
- **Un volet et des pages** (`docs/decisions/0075-…`, DA principale) : le menu sur le côté = ce qui se fait À LA VOLÉE, le même en
  jeu et dans le hub ; chaque mot du bandeau = SA page en plein écran (`fullpage/`). Ce qui est dans le volet y reste.
  Une chose n'est jamais accessible que par un sous-menu d'une autre, et deux lignes ne mènent jamais au même endroit.
- **Couleurs** : jamais en dur. Deux réglages séparés (`shared/palettes.ts`, `docs/decisions/0060-…`) : boutons
  (`buttonColor` : « Normal » ou une teinte) et fond animé (`backgroundColor` : « Couleurs du jeu » ou un fond fixe) ; ne
  jamais changer un `id`. Dans les styles : `var(--accent)`, `rgba(var(--accent-rgb), …)`, `rgba(var(--glass-rgb), …)`.
  Un bouton a un RÔLE (jouer, prix, note, ami…) : un élément coloré qui ne sert pas à se repérer s'ajoute à la liste de
  son rôle dans `theme/roles.css` (chargé en dernier), sinon il est blanc avec « Normal ». Texte posé SUR une couleur :
  `var(--on-accent)`. Toujours vérifier avec « Normal ». Une fenêtre (`Modal.tsx`, animée par `morph.ts`) : dans la DA
  principale elle prend tout l'écran comme une page, sans verre (`fullpage/windows.css`) ; dans les DA de test, elle est en
  verre (`.glass`) et naît de son bouton (`docs/decisions/0036-…`). Détails : `docs/fonctionnalites/apparence.md`.
- **Tout suit la DA choisie** (`theme/look.ts` : classes `da-…` sur `<html>` de TOUTES les fenêtres de l'appli,
  menu en jeu, masque du panneau et notifications compris). Un nouvel élément d'interface a son allure Cinéma et Pop :
  fenêtres dans `theme/da-windows.css`, le reste dans `theme/da-surfaces.css` ; et celle de la DA principale (choisie
  dans la maquette `maquettes/da-originale/`) dans `theme/da-classic.css` (fenêtres : `fullpage/windows.css` ; menu en jeu :
  `gamemenu/`, à part). Dessiné par le main
  (`highlight.ts`) : lire `homeStyle` et `buttonColor` (par `paletteOf`) dans les réglages. `docs/fonctionnalites/da-cinema-et-pop.md`.
- **Boutons de la DA principale** : un mot sans boîte et UN trait de la palette sous celui qui est choisi (`ActionRow.tsx`,
  `PlayButton.tsx`, `theme/action-row.css` ; pages : `theme/action-words.css`). Sous le jeu : « Jouer » seulement. Jamais
  de ligne grise, sauf la jauge d'un téléchargement. Une LIGNE dans un panneau s'allume sur place, ne grossit JAMAIS
  (`theme/in-panel.css`). `docs/decisions/0055-…`. Une rangée d'onglets : `WordTabs` (`components/wordTabs/`), jamais deux
  mots l'un sur l'autre (un mot n'arrive que quand sa place est libre), `docs/decisions/0058-…`.
- **Toujours une solution générale** : l'appli tourne sur d'autres PC (dossiers différents). Ne jamais coder un chemin
  en dur : lire où sont les choses dans les fichiers / le registre du launcher, comme les modules de `pcGames/`.
- Le hub couvre TOUT l'écran, tout le temps. Son plein écran est « fait maison » (`setHubFullscreen` / `isHubFullscreen`,
  `hub.ts`) : JAMAIS `setFullScreen` d'Electron (Chromium le raccourcit d'1 pixel quand un autre programme prend la
  main, barre des tâches en masquage automatique → flash noir sur tout l'écran, `docs/decisions/0017-…`).
  Changer de mode à la demande du joueur : TOUJOURS `switchHubFullscreen` / `toggleHubFullscreen` (`hubZoom.ts`,
  `docs/decisions/0061-…`), qui cachent le changement de taille sous un voile.
- **Fenêtres des autres programmes** (launcher, page Steam, question qui bloque un lancement…) : TOUJOURS dans le
  panneau de `launcherEmbed.ts`, jamais ouvertes « à l'ancienne » par-dessus Gamer Room. **Jamais de `SetParent`**
  sur la fenêtre d'un autre programme (Steam fermait Gamer Room). Détails : `docs/fonctionnalites/panneau-des-fenetres.md`.
  - Vitrine (`docs/decisions/0016-…`) : un masque (`panelMask.ts`) posé juste au-dessus cache la barre de titre et
    arrondit les coins ; jamais `setOpacity` sur lui (Electron ne le remontrait plus). Dans le hub : pas de rideau,
    la fenêtre se prépare cachée derrière le hub, et une PHOTO d'elle (`snapshotOf`) remplit la vitrine pendant la « mise
    au point » (`docs/decisions/0063-…`) : le hub devient flou, elle devient nette SUR PLACE, en 0,5 s. Seulement pour les
    autres programmes et les cartes qui les remplacent, jamais pour une fenêtre de Gamer Room (`Modal.tsx`). La lave
    continue 3 s après la perte du focus (sinon image figée).
  - Installer (`installCard/`, `docs/decisions/0070-…`) : une CARTE de Gamer Room, MIROIR de la boîte du magasin cachée
    derrière. Jamais de valeur générique : rien n'est proposé avant d'avoir été LU. Chaque clic est fait tout de suite dans
    la boîte, puis relu ; refusé, la carte le dit. « Installer » n'y est appuyé qu'après le clic du joueur, et si elle dit
    encore la même chose. Boîte pas comprise, contrat, clé, connexion → la VRAIE fenêtre, une SEULE à l'écran, la bonne
    (`0054-…` ; celle d'Epic rétrécie est TOUJOURS remise à sa taille, `giveSizeBack`). Magasin fermé au clic : ses
    fenêtres de passage restent cachées (`isAwaited`), jamais une attente fixe pour toutes (4 s de trop, refusé par Isaac) ;
    il n'ouvre rien → redemandé, 3 fois au plus (`storeStart.ts`). La grande fenêtre de Steam doit DORMIR derrière le hub
    (`wakeHidden`) : éveillée, il ouvre « Installer » dedans. Notifications des magasins : rangées derrière (`splashGuard.ts`).
  - Lire une fenêtre (`windowReader/`, `panneau-des-fenetres.md`) : seulement une petite boîte d'un magasin (`isBox`), rien de
    lu dans le journal, et jamais la fenêtre de CONNEXION de Battle.net (`loginTitles.ts`). ⚠️ Lire une fenêtre qui se ferme
    FIGE son programme pour de bon : `whenReaderRests()` avant d'en fermer une, `keepReader()` tant qu'il y en a. Battle.net
    figé : arrêté puis rouvert (`frozenStore.ts`), seule exception à « ne jamais arrêter un launcher ». Se connecter :
    toujours la vraie fenêtre, jamais remplie par Gamer Room. Choisir un dossier : dans Gamer Room (`folderWindow.ts`).
  - Panneau fermé (Échap, ou clic sur la croix de la fenêtre) = fenêtres fermées ; le launcher reste près de
    l'horloge, le téléchargement continue. Epic ignore la fermeture (et Échap) avec sa boîte « Installer » : la carte
    appuie sur son « Annuler » sans la souris ; sans carte, Gamer Room clique dessus, repéré sur une photo
    (`epicCancelButton.ts` ; souris posée PUIS clic), boîtes empilées comprises ; 2 clics sans effet → il n'insiste pas (le
    clavier est à Epic pendant ces clics) ; sinon réduite après 1,5 s. Une fenêtre réduite est rouverte au « Installer »
    suivant (réduite, elle est invisible pour le panneau : chargement infini), APRÈS l'ouverture du panneau (hub
    déjà « toujours au-dessus », sinon elle se voit un instant par-dessus lui).
  - Écrans d'accueil (« toujours au-dessus », sans barre de titre, ex. Riot) : jamais montrés ni devant le rideau
    (`splashGuard.ts` ; aussi celui du JEU lancé, s'il est petit). Fenêtre trop grande ou agrandie : rétrécie pour tenir. Hub « toujours au-dessus » pendant le panneau.
- **Manette dans le panneau** (`panelGamepad.ts`) : une vraie fenêtre de Steam ignore le clavier et montre rarement ses
  boutons (`windowButtons.ts`), d'où le curseur au stick et la croix qui s'accroche (`snapTargets.ts`). Le curseur de Windows
  est remplacé pour tout le PC (`SetSystemCursor`) : **toujours le remettre** (`restoreSystemCursors`). Curseur
  transparent = masque à 1 (sinon carré noir). Le cadre (`highlight.ts`) est exclu des photos (`setContentProtection`).
  A ne clique qu'après avoir visé au stick (jamais de curseur posé tout seul au milieu) ; un bouton déjà enfoncé à
  l'arrivée d'une fenêtre ne compte pas. Sur l'écran de chargement, c'est le RIDEAU qui se range sous la fenêtre
  montrée (`keepCurrentAboveCurtain`), jamais la fenêtre forcée au-dessus (`docs/decisions/0011-…`).
  Liste ouverte (« Langue ▾ ») = pour Windows, une petite fenêtre À PART, à l'allure d'un écran d'accueil : `splashGuard.ts` la
  rangeait à peine ouverte. Laissée devant seulement si c'est un MORCEAU de la fenêtre montrée (`panelPopups.ts`,
  `wm.isPopupOf`), jamais une raison de montrer une fenêtre de plus. B referme la liste d'abord.
  Jamais une fenêtre du JEU dans le panneau d'un lancement (`isGame`, `leaveToGame`) : elle y serait rétrécie.
  Y = clavier virtuel pour écrire dans la fenêtre (`panelKeyboard.ts`, fenêtre à part `focusable: false`) : ce qui
  est tapé n'est JAMAIS gardé, affiché ni écrit dans le journal (ce peut être un mot de passe).
- **Fenêtre appelée par un launcher** (navigateur pour se connecter…, `summonedWindows.ts`, `docs/decisions/0029-…`) :
  empruntée par le panneau, puis remise à sa place, JAMAIS fermée, son titre jamais dans le journal. Reconnue à des
  signes seulement (prend la main sans geste du joueur ; clignote dans la barre des tâches ; pendant un lancement ou
  après « Mes mails », fenêtre d'un navigateur du PC qui apparaît ou change de titre), jamais à un nom de magasin ou
  de navigateur (TOUS les navigateurs que Windows connaît, pas « le navigateur par défaut »). Arrêter son clignotement en l'empruntant (`forgetFlash`), sinon elle revient toute seule.
  Launcher qui se ferme pour se mettre à jour : le panneau attend sa nouvelle fenêtre (`storeIsRestarting`).
  Code reçu par mail : « Mes mails » (Menu ☰, `panelMail.ts`) OUVRE la boîte du joueur dans son navigateur, montrée
  dans le panneau. Gamer Room ne lit JAMAIS les mails et ne se connecte à aucune boîte.

### Documentation (`docs/`)
- **Seulement quand le joueur demande le commit** (« commit », « on garde ça », « on avance avec ») : jamais pendant
  les essais, même à la « fin » d'une tâche. Alors, avant le commit, mettre à jour les pages de `docs/` dont la liste
  **Fichiers** contient un fichier modifié (`node scripts/docs-check.mjs <fichiers>` les donne). Rien à faire pour une
  correction qui ne change pas le fonctionnement.
- Un vrai choix fait (une option écartée pour une raison) → nouvelle fiche dans `docs/decisions/` (copier `modele.md`).
- Nouveau fichier dans `src/` → l'ajouter à la liste **Fichiers** d'une page. Nouvelle fonctionnalité → nouvelle page
  (même plan que les autres, ligne **Mots-clés** comprise), ajoutée au menu (`docs/.vitepress/config.mts`) et au sommaire
  (`docs/README.md`). Nouveau mot technique → `docs/glossaire.md`.
- Un piège découvert : la règle (courte) ici dans « Points fragiles », l'histoire (ce qui s'est passé, pourquoi)
  dans la page de doc.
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
  `installGame()` (`steamInstalls.ts`). Sa carte « Installer » : `RULES` (`installCard/storeRules.ts`) et la lecture de sa boîte ;
  ses téléchargements : `downloads/<launcher>Downloads.ts` (`READERS`, `downloads.ts`).
- Jeu lancé par son launcher : `launchKind: 'store'`, `exePath`/`args` = commande du launcher, `gameFolder` = dossier
  du jeu (le jeu est reconnu à son dossier). Ajouter le .exe du launcher dans `knownLaunchers.ts`.
- Installation qui passe par le launcher de l'éditeur (For Honor sur Epic → Ubisoft Connect) : rien à faire par jeu,
  `installWindowsOf` (`launcherEmbed.ts`) prend les fenêtres des launchers d'éditeurs (même déjà
  ouvertes) et des programmes démarrés par le magasin ; seule celle qui porte le nom du jeu est montrée
  (`isWorthShowing`). Un installateur n'est jamais fermé avec le panneau. Lien Epic toujours unique (`epicInstallUrl`).
- Ouvrir un lien de programme (`xxx://`) avec `rundll32.exe url.dll,FileProtocolHandler` ou `shell.openExternal`,
  jamais avec explorer.exe (il ouvre Documents).

## Commandes

| Commande | Usage |
| --- | --- |
| `npm install` | Installe les dépendances (le `postinstall` télécharge Electron) |
| `npm run dev` | Lance l'appli en développement (`npm.cmd run dev` si PowerShell bloque les scripts) |
| `npm run typecheck` | Vérification TypeScript — à lancer avant chaque commit |
| `npm run langues` | Vérifie que tout est traduit dans les 12 langues — à lancer avant chaque commit |
| `npm run build` | Compile dans `out/` |
| `npm run dist` | Crée l'installateur local dans `release/` (sans publier) |
| `npm run docs` | Ouvre le site de la documentation (`docs/`, VitePress) sur http://localhost:5199 ; `/doc` dans Claude Code |
| `npm run docs:build` | Construit le site de la doc et signale les liens cassés |
| `scripts\premier-demarrage.cmd` | Lance l'appli comme juste après l'installation (profil tout neuf, vraies données pas touchées), dans l'onglet Terminal |
| `node scripts/robot/robot.mjs tester` | Robot testeur : rejoue les scénarios de lancement (~15 min, prend tout l'écran) ; `menus` : les fenêtres du hub. D'abord `preparer`, puis `scripts\robot\lancer-appli.cmd` dans l'onglet Terminal |

Publier une version (`main` est protégée, PR obligatoire) : sur une branche, `npm version X.Y.Z --no-git-tag-version`
→ commit → PR → merge ; puis sur `main` à jour, `git tag vX.Y.Z` et `git push origin vX.Y.Z`. La GitHub Action
(`release.yml`) vérifie que le tag = la version de package.json, construit l'installateur et publie la Release
(`gh release create` avec l'installateur, le `.blockmap` et `latest.yml`) ; les applis installées proposent la mise
à jour. Ne pas utiliser `electron-builder --publish always` (voir `docs/fonctionnalites/mises-a-jour-et-publication.md`).

## Règles (IMPORTANT)

1. **Ne JAMAIS commiter de clé API, mot de passe, token ou fichier `settings.json`.** La clé SteamGridDB d'un joueur
   vit uniquement dans `userData` sur son PC ; celle de Gamer Room uniquement dans le secret Cloudflare du serveur des
   jaquettes (`npx wrangler secret put STEAMGRIDDB_KEY`, collée DANS la question) ; celle de Resend (`RESEND_KEY`)
   uniquement dans celui du serveur des comptes. Vérifier `git status` / `git diff --staged` avant chaque commit.
2. **Ne jamais travailler directement sur `main`** (elle est protégée : un push direct est refusé). Créer une branche (`git checkout -b nom-de-la-tache`),
   commiter dessus, pousser, puis ouvrir une Pull Request (`gh pr create`).
3. **Tester avant de commiter** : `npm run typecheck` + `npm run langues` + vérifier dans `npm run dev` que la fonctionnalité marche.
4. Demander confirmation avant toute action irréversible ou visible par l'autre (push, merge, tag, release, suppression).
5. Messages de commit en français, courts et clairs (« Ajoute… », « Corrige… »).
6. **Robot testeur** (`scripts/robot/`, `docs/robot-testeur.md`) : il prend TOUT l'écran et dure de 1 à 12 min.
   **Toujours demander l'accord du joueur dans le chat avant de le lancer** (dire ce qu'il va tester et combien de
   temps, et que le PC ne doit plus servir), puis ajouter `--accord` à la commande (sans lui, le robot refuse).
   Ne lancer que les scénarios utiles à la modification (`tester <filtre>`), pas toute la série par défaut.
   Jamais le filtre `mes-mails` seul : il attrape aussi `mes-mails-navigateur-reel`, qui ouvre le vrai navigateur.

## Points fragiles à connaître

Les règles seulement. Le pourquoi et les exemples (quel jeu, quel bug) sont dans la page de doc indiquée.

- **Plein écran forcé** : dépend des jeux (plein écran exclusif, anti-triche, launchers qui lancent le jeu via un
  autre processus, jeux qui se redimensionnent). Une option par jeu le désactive. Ne JAMAIS toucher à la fenêtre d'un
  jeu tant qu'elle bouge encore (`WINDOW_SETTLE_MS` : 2,5 s sans changement ; sinon Metro 2033 Redux plante, et s'il
  passe en plein écran tout seul il n'y a rien à lui faire, `docs/fonctionnalites/plein-ecran-sans-bordure.md`). `makeBorderlessFullscreen` tourne
  dans un autre fil (`.async` de koffi) : un jeu qui charge ne répond pas à Windows (`docs/decisions/0007-…`). Un ordre envoyé à
  un jeu qui ne répond pas n'est PAS perdu : il tombe des secondes plus tard (Baldur's Gate 3 et tout Windows en 640 × 480).
  D'abord attendre qu'il réponde (`untilItListens`), puis regarder si c'est encore utile (`fillsItsScreen`). Jamais non plus la
  fenêtre d'un jeu qui n'est pas devant (`isGameAside`).
- **Ne JAMAIS attendre la fenêtre d'un autre programme** (`windowManager.ts`, `lancement-d-un-jeu.md`) : `SetWindowPos`,
  `ShowWindow`, `BringWindowToTop` attendent sans limite un programme qui ne répond plus (anti-triche d'Inazuma : Gamer
  Room figé pour de bon). Toujours les versions du fichier (`isSlowToAnswer`), jamais les `…Native` hors d'un autre fil.
- **Rideau des transitions** (`curtain.ts`, `docs/fonctionnalites/rideau.md`) : TOUTE transition hub ↔ jeu passe par
  lui. Il couvre l'écran en fondu (`coverScreen`) et ne se lève (`liftCurtain`) qu'une fois la suite prête ET
  DESSINÉE (`paintAck.ts`). Pendant la partie : rideau noir et figé juste derrière le jeu (jamais le bureau), hub caché ;
  jeu disparu → le noir s'efface en fondu tout de suite (`syncBackdrop`), sans attendre la fin de ses programmes.
  Doublure noire derrière lui (`curtainBacking.ts`) : elle cache le bureau quand le jeu disparaît pendant le fondu.
  Le rideau n'y devient JAMAIS transparent : une fenêtre de jeu neuve est souvent vide et laisse voir derrière
  (fondu au noir puis jeu, `docs/decisions/0009-…`).
  Ne jamais faire apparaître / disparaître le hub ou le jeu d'un coup : Windows remontre la DERNIÈRE image d'une
  fenêtre qui réapparaît (flash ; vaut aussi pour le menu en jeu : opacité 0 jusqu'au paintAck). `CalculateNativeWinOcclusion` est coupé (`index.ts`) pour que le hub se redessine
  sous le rideau, et `wm-window-animations-disabled` y est mis : sinon Chromium fait apparaître en fondu toute fenêtre transparente.
  Lancement : le hub passe la main au rideau sur du NOIR absolu (durées : `shared/launchTimeline.ts`),
  jamais en synchronisant deux laves (`docs/decisions/0015-…`). Rideau : `thickFrame: false` (sinon ligne d'1 px en
  haut) ; ne pas le « recaler » en pixels (les 8 px en trop sont des bordures invisibles). Clés React distinctes
  entre éléments voisins de `CurtainApp.tsx` (sinon l'ancien écran reste affiché).
  Retour au hub : les cartes ne reviennent qu'à l'arrivée de `covered: false` (« rideau levé », compté : `lifts`), JAMAIS
  dès que le hub a la main (il l'a parfois avant de savoir qu'il est sous le rideau : deux jaquettes au fondu) ;
  sous le rideau, la lave du hub garde celle du rideau. Pas de flou CSS sur tout l'écran pendant une animation.
- **Animations de lancement au choix** (`film/` et `main/film/`, `docs/fonctionnalites/animations-de-lancement.md`,
  `docs/decisions/0065-…`) : réglage `launchAnimation`, DA principale seulement. L'originale (`classic`, au départ) = tout
  ce qui est décrit au-dessus, et le FILET des autres : chaque fonction de `filmCurtain.ts` rend faux si elle ne peut pas
  jouer, et `gameLauncher.ts` fait alors comme toujours. Un film, deux projecteurs : le hub et le rideau dessinent les
  mêmes nombres (`engine.ts`) à la même heure, et s'échangent sur une image FIXE ; une scène finit donc EXACTEMENT sur
  `rest()` (`checkEnd`, dans la console). Ce sont les VRAIS éléments du hub qui voyagent, jamais des copies, et jamais une
  transition CSS sur eux. La boîte et les infos ne se croisent JAMAIS (ni devant, ni derrière), aux cinq places du carrousel
  et dans les deux sens : celui qui a la voie libre part le premier, calculé avant chaque départ (`passage.ts`,
  `docs/decisions/0074-…`). Leur rideau est transparent : refait caché par `refreshCurtain`, doublure noire toujours dessous.
  Pendant une partie, il se referme sur la PHOTO du jeu figé, et se rouvre dessus au retour. Changer la place du logo, de
  « Jouer » ou de la ligne d'infos, le rideau ou l'avant-lancement : vérifier L'originale ET une des trois autres.
- **Bouclier** : pendant un lancement, le rideau est « toujours au-dessus » via `wm.setTopmost` (`setShield`), JAMAIS
  `setAlwaysOnTop` d'Electron. Les launchers s'ouvrent derrière ; bouton « Afficher le launcher ». Sans bouclier, un
  launcher qui passe devant est remis derrière une fois par fenêtre (`keepHubInFront`). Fenêtres de Steam =
  `steamwebhelper.exe` (Epic : `EpicWebHelper.exe`), d'où leur place dans `knownLaunchers.ts`. Le salon de League of
  Legends est un launcher (pas de plein écran forcé).
- **Fenêtres qui attendent le joueur** pendant un lancement (`watchForBlockers`, `docs/fonctionnalites/lancement-bloque.md`) :
  une boîte de dialogue (classe `#32770`, ou propriétaire ET barre de titre) d'un programme du lancement passe devant
  (`launchDialogs.ts`) seulement si elle pose une question (`wm.getDialogKind` : ouverte depuis 1 s, bouton / zone de
  texte / liste, pas de barre d'avancement). Steam sans compte connecté (`ActiveUser` = 0) → Steam affiché. Fenêtre d'un
  MAGASIN (une page web, rien à y voir pour Windows) : lue (`launchQuestions.ts` ; celles de Steam seulement quand son journal
  dit qu'il attend une réponse) → petite question posée par Gamer Room ; connexion, contrat → la vraie fenêtre ; une fois
  connecté, le lancement est redemandé. Mise à jour → % sur l'écran de chargement (`downloads/`) ; % pas connu : le
  programme de téléchargement du magasin qui écrit beaucoup = « met à jour » (`StoreDownloadWatch`, `launchActivity.ts`).
  Une fenêtre d'un programme du lancement (pas le jeu, ni anti-triche, ni magasin, ni écran d'accueil) immobile 2 s sans
  jeu → montrée toute seule (`showWaitingWindowSoon`, pas pour `launchKind: 'store'`). Sinon, 6 s sans signe de vie →
  « Afficher le launcher » mis en avant. À part les petites fenêtres des magasins, Gamer Room n'en lit aucune : seulement
  ces signes. B annule tant qu'un launcher attend, ou pendant une mise à jour (elle continue sans nous) ; annuler ferme les
  fenêtres ouvertes pendant le lancement (`closeLaunchWindows`), jamais Steam, Epic… Fenêtre OBLIGATOIRE pour que le jeu démarre
  (langue, résolution : démo d'Attack on Titan 2) : proposée, et B y renonce au lancement (`onQuit`). Un cas rare se règle à des
  signes précis : JAMAIS en montrant plus de fenêtres pour les autres jeux.
- **Annulé veut dire annulé** (`docs/fonctionnalites/lancement-d-un-jeu.md`) : `launchGame` regarde `cancelled`
  après CHAQUE attente (une annulation pendant l'animation ou au démarrage du .exe se perdait) ; puis
  `cancelGuard.ts` ferme pendant 60 s tout programme du jeu qu'un magasin / launcher démarre quand même (jusqu'à la fin
  d'une mise à jour, même des heures), jamais Steam, Epic… UNE garde par jeu : relancer ce jeu l'arrête, en lancer un autre
  la met de côté (`makeWayForLaunch`). **Le rideau ne se lève jamais sur rien** : jeu planté sans
  fenêtre → retour au hub avec un message ; délai de recherche dépassé → l'écran de chargement reste, B annule
  (`waiting: 'slow'`). Barre des tâches cachée aussi tant que le rideau est à l'écran (`taskbar.ts`).
  La garde ferme par `wm.terminateProcess` après avoir caché les fenêtres (`taskkill` met 0,3 s : fenêtre de
  l'anti-triche visible), rend la main au hub, et le tient « toujours au-dessus » tant qu'il est seul (Steam qui
  finit de démarrer ouvrait sa fenêtre par-dessus) ; elle le lâche dès que le joueur va dans un autre programme.
- **Fin de partie** (`gameLauncher.ts`, `docs/fonctionnalites/lancement-d-un-jeu.md`, « Fermer le jeu ») : la partie
  finit quand plus aucun programme suivi ne tourne. Windows REDONNE les numéros (pid) des programmes fermés : toujours
  noter l'heure de démarrage (`pidBorn`) et oublier un numéro repris (`dropReusedPids`) ou fermé (`dropClosedPids`),
  sinon « Retour à Gamer Room… » reste affiché sans fin (Zelda). Fenêtre du jeu fermée : ses programmes restés sans
  fenêtre ne sont attendus que 3 s après « Quitter », 15 s sinon, 30 s dans les premières secondes du jeu ; jamais
  fermés de force.
- **Fenêtre du jeu toute blanche** (Elden Ring, 3 à 4 s) : l'écran de chargement reste (`gameWindowStillBlank`,
  8 s au plus). La « photo » (`wm.isWindowBlankWhite`) se prend dans un autre fil, et on attend sa PREMIÈRE
  réponse jusqu'à 4 s (un jeu occupé la retarde ; 0,7 s ne suffisait pas). **Jeu lent à se fermer** après
  « Quitter » : fenêtre qui ne répond plus = on attend (45 s au plus), on ne la remet pas devant (`rideau.md`,
  `bouton-xbox-ps-et-menu-en-jeu.md`). Panneau : la fenêtre DEMANDÉE passe avant « la plus grande » (`pickWindow`).
  « Afficher le launcher » : la petite boîte de message du programme passe avant sa grande fenêtre (`messageBoxOf`,
  Battle.net déconnecté, `lancement-bloque.md`).
- **Robot testeur** (`scripts/robot/`, `docs/robot-testeur.md`) : un bug de lancement se reproduit d'abord avec un
  FAUX jeu (`faux-jeux.mjs` + scénario), puis se corrige ; rejouer la série avant de toucher à `gameLauncher.ts`,
  `curtain.ts`, `taskbar.ts`, `splashGuard.ts`. Fenêtre du hub : sa taille ne change pas après l'ouverture (place
  réservée pour ce qui arrive d'Internet, vérifié par `robot.mjs menus`). Vrais jeux : `lancer-appli.cmd vrais` puis
  `robot.mjs vrais "<jeu>"` (`--oublier` = comme un premier lancement) et `robot.mjs installer "<jeu>"` (ouvre et
  ferme « Installer », ne clique JAMAIS dessus). ⚠️ À mettre à jour : `tournee` pour les jeux pas installés (elle ne
  connaît pas la carte « Installer »). Plusieurs jeux de chaque magasin, magasin fermé :
  `robot.mjs tournee` ; joueur parti pour des heures : `tournee-autonome.cmd` (onglet Terminal ; arrêt d'urgence
  Ctrl + Alt + S). Ne pas modifier `scripts/robot/` pendant une tournée.
- **Launcher de l'éditeur** (jeu Steam, ex. REDlauncher, `SupportTool.exe` « LariLauncher » de Larian) : reconnu à
  son nom ou au titre de sa fenêtre ; vu au 1er lancement → `skipLauncher: true` + vrai .exe appris (`realExePath`) ;
  ensuite lancement direct, seulement si Steam est déjà ouvert. Retour à Steam si le jeu refuse. Dès la 1re fois si WINDOWS a
  déjà vu tourner ce jeu (sa liste pour la Game Bar, `windowsGames.ts`, `docs/decisions/0072-…`), jamais avec un anti-triche
  (`hasAntiCheat`, dans le doute oui). Sinon, le vrai jeu n'est
  DEVINÉ avant que s'il n'y a aucun doute (`findSureMainExe`, `docs/decisions/0010-…`). Fenêtre du jeu seulement réduite : aucune
  autre fenêtre n'est « le jeu » (`onlySmall`). Installateurs (.NET, Visual
  C++… `isInstallerExe`) : jamais le jeu. Certains launchers lisent la manette eux-mêmes (Larian : A ouvre le site du
  jeu) : Windows la donne à tous, impossible à empêcher.
- **Anti-triche** (BattlEye, EasyAntiCheat…, `isAntiCheatExe`, `docs/fonctionnalites/lancement-d-un-jeu.md`) : jamais « le jeu » (pas de plein écran, jamais appris
  comme `realExePath`), sa fenêtre reste derrière l'écran de chargement, et on ne le saute JAMAIS.
- **Jeu figé** (`setGamePaused`, `pauseAtPress`, `docs/decisions/0073-…`) : figé DÈS l'appui, menu ET hub, avant qu'il perde la
  main (sinon il réagit, et on le voit) ; sa photo exacte (`gamePhoto.ts`) prend sa place, et tout se passe derrière elle. Au
  retour, le jeu repart SOUS notre image. JAMAIS le laisser figé devant nos fenêtres (Divinity 2 : PC redémarré) :
  `watchPausedGame` le relance. Fond noir devant un jeu figé (`shadeGame`) : sinon G-Sync ralentit tout l'écran avec lui.
- **Jeu qui tient l'écran à lui tout seul** (`gameScreen.ts` : plein écran exclusif, fenêtre « toujours au-dessus ») : RIEN ne se
  voit par-dessus lui, même si Windows ne le dit pas exclusif. Il doit RENDRE l'écran, réveillé juste pour ça, et n'est figé de
  nouveau (ni la main rendue) que quand il a FINI de se ranger (`watchTidying`) : au milieu, il revient en 640 × 480. Au retour, sa
  fenêtre ordinaire reste cachée sous notre image ; ensuite, plus AUCUNE de nos fenêtres ne bouge (il s'en irait). Essayer avec les
  faux jeux `exclusif-…`, `susceptible-…`, `direct3d-…` du robot.
- **Bouton Xbox / PS** (`docs/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md`) : appui court = hub avec « Reprendre »
  (`openHubDuringGame` / `resumeGame`, toujours sous le rideau) ; appui long = menu sur le côté (jeu figé par
  `setGamePaused`, jamais pour Riot ; sa fenêtre est créée d'avance ; le menu ne prend la main au jeu qu'une fois VISIBLE, et
  rend le jeu sous sa photo avant de l'effacer : sinon « zoom / dézoom » ; panneau qui glisse, jamais de `scale` ; animation de
  fenêtre de Windows coupée, `disableWindowAnimations` ; choix ignoré juste après l'ouverture, `CHOICE_GRACE`). « Quitter »
  (`quitGameFromMenu`) : le menu sort (avec une animation choisie, le rideau se referme par-dessus : `leaveUnderCurtain`), rideau
  « Retour à Gamer Room… », puis WM_CLOSE ; la fin de partie (`returnToHub`) ramène le hub sous le rideau. Ce texte est identique
  dans le hub (App.tsx) et le rideau : le fondu ne se voit pas. Redonner la main au hub par-dessus un jeu = le cacher puis le
  réafficher (`showHubFullscreen`), sinon Windows refuse. Sans la main, `setTopmost` peut dire « oui » et ne RIEN faire :
  `wm.putOnTop` vérifie, et prend la main s'il le faut.
  `controllerPriority.ts` coupe ce bouton chez la Game Bar (`UseNexusForGameBarEnabled`, relu seulement à l'ouverture
  de session) et Steam (`Controller_CheckGuideButton`, `SteamController_Enable_Chord`, écrits seulement Steam fermé).
  Overlay Steam au bouton PS avec Steam Input : aucun réglage connu ne l'empêche.
- **Menu sur le côté de la DA principale** (`gamemenu/`, `docs/fonctionnalites/menu-en-jeu.md`, `docs/decisions/0067-…`) : deux
  menus au choix en jeu (`gameMenu` : « Le volet » au départ, « Un seul trait »), jamais trois ; dans le hub, toujours « Le
  volet » ; mêmes données (`data/`) et mêmes pages (`panels/`) pour tous : une nouvelle chose s'ajoute PARTOUT. C'est une autre
  fenêtre que le hub : ce que lui seul sait faire, il le lui demande (`askHub`, `HubOrder`), jamais une fenêtre du hub ouverte dedans. Les DA de test gardent `OverlayPanel.tsx`. Reprendre et Quitter ne se
  retirent jamais, ni la partie vocale tant qu'on parle ; ce qui n'a rien à montrer est caché. Le menu, ses lignes et
  ses pages bougent par `motion.ts` (ressorts, une seule boucle d'images), jamais par une transition CSS. La sortie est en temps COMPTÉ et finit
  avant `MENU_EXIT_MS` / `MENU_HUB_EXIT_MS` (`gameOverlay.ts`) : changer les deux ensemble, sinon un bout du menu reste au
  bord. Pas de `backdrop-filter` dans le volet : la photo du jeu (ou du hub, `useHubGlass.ts`) est floutée une fois, d'avance
  (`softPhoto.ts`), jamais une couleur unie (« bleu nuit », refusé par Isaac). Une
  nouvelle que ce menu doit connaître : `sendToHubAndMenu` (`toWindows.ts`), jamais `sendToHub` seul.
- **Lecteur de musique** (`gamemenu/player/`, `docs/fonctionnalites/lecteur-en-jeu.md`, `docs/decisions/0069-…`) :
  UN lecteur pour les deux menus ET la page « Musique » du hub (`PlayerBox.tsx`), PETIT d'abord ; le plein écran (`full/`) n'est
  qu'une option, et on y est au même endroit (`where.ts`). L'ancien « Lecteur audio » (`MediaPanel.tsx`) : DA de test seulement.
  Page « Musique » : ce qui joue reste un petit bloc en haut à gauche, jamais à la place des playlists et de leurs morceaux ;
  en arrivant à la manette, on est sur « Pause ». Une chose reste la même chose : jamais deux pochettes ni deux titres, rien n'arrive avant que sa place soit
  libre. `setStyle` et React n'écrivent jamais la même propriété. JAMAIS démarrer Apple Music PENDANT un jeu : se connecter
  depuis une partie ramène d'abord au hub, le jeu en pause. Ce qu'on demande à sa page = un texte de `appleMusicPage.ts`, numéros vérifiés (`APPLE_ID`), jamais
  d'attente sans fin ; une famille refusée n'est pas montrée. Texte d'une ligne trop long : `overflow-x: clip`, jamais
  `overflow: hidden` (accents des « É » rognés).
- **Manettes** : avec Steam Input, Gamer Room ne voit souvent que la manette Xbox virtuelle de Steam. Dans l'interface,
  une manette peut apparaître deux fois : `useGamepad.ts` n'écoute que les manettes « standard » s'il y en a.
  L'interface lit les manettes par `readGamepads()` (`relayedPads.ts`), JAMAIS `navigator.getGamepads()` directement :
  une DualSense / DS4 en Bluetooth « mode complet » (gyroscope, après Steam ou un jeu) est invisible pour Chromium,
  le main la relaie (`padRelay.ts`, `docs/decisions/0030-…`). Rôle d'un bouton : toujours `actionFor(famille, bouton)`
  (`padRemap.ts`, touches changées dans « Mes manettes »), jamais un numéro de bouton en dur ; « Valider » et « Retour »
  restent toujours sur un bouton (`docs/fonctionnalites/mes-manettes.md`). Donner le focus : toujours
  `focusOptions()` (`focusNav.ts` : cadre dessiné à la manette, sinon sélection invisible après un clic de souris).
- **Riot** (`docs/decisions/0005-…`) : lancement seulement par `riotLaunch.ts` (lockfile du Riot Client +
  `POST /product-launcher/v1/products/<produit>/patchlines/<version>`). Ne JAMAIS rien utiliser d'autre de cette
  interface (rien qui touche au compte). **Epic** : pas de temps de jeu sur le PC ; ses jeux installés
  sont lus à TOUS les endroits connus (`pcGames/epicSources.ts` : l'ancien et le nouveau launcher), et un jeu qu'Epic
  ne liste plus mais qui est toujours sur le disque reste « installé » (`stillOnDisk`, `epicInstalls.ts`). **Battle.net** : pas de liste des
  jeux achetés (d'où `CATALOG`).
- **Téléchargements** (`main/downloads/`, `docs/fonctionnalites/installations.md`) : Gamer Room ne télécharge rien, il LIT les
  fichiers et les journaux des magasins. Ces journaux contiennent des identifiants de compte : ne garder que les lignes utiles, ne
  jamais rien en recopier. Epic : « pas fini » dans sa liste ne veut rien dire seul (son journal fait foi), et la DERNIÈRE ligne
  d'un jeu dit vrai. Essayer sans rien installer : `GAMER_ROOM_SANS_INSTALLER=1` (profil de test seulement ; avec
  `lancer-appli.cmd vrais`, « Installer » installe VRAIMENT).
  Mise à jour (`docs/decisions/0071-…`) : dite sous le jeu, PROPOSÉE avant de jouer (`UpdateCard.tsx`), jamais imposée ; celle qui
  attend (`quiet`) n'est pas un téléchargement. Steam n'a pas de lien pour ça : `steamButton.ts` appuie sur le bouton de sa page
  (jamais sans le nom du jeu à côté), vérifie dans son journal, sinon montre la vraie page. Fichier de Steam lu vide = il est en
  train de le réécrire : garder la dernière bonne lecture (`REWRITE_MS`).
- **Serveur des jaquettes** (`server/jaquettes/`, `docs/fonctionnalites/serveur-des-jaquettes.md`, `docs/decisions/0049-…`) :
  sans clé du joueur, l'appli passe par lui (`canFetchArt()`, jamais « a-t-il une clé ? »). Il ne fait que LIRE 5 sortes
  d'adresses, tout le reste est refusé. Jamais garder une réponse vide ou illisible de SteamGridDB (gardée un jour, elle
  privait de jaquettes tous les jeux hors Steam) ; réponses à l'appli en `no-store` ; tout faire oublier = `CACHE_VERSION`.
  Changer `index.js` : `node server/jaquettes/verifier.mjs`, puis `npx wrangler deploy` (compte Cloudflare d'Isaac, depuis
  l'onglet Terminal) : rien ne change pour les joueurs avant. Après un import, 4 jaquettes à la fois
  (`COVER_SEARCHES_AT_ONCE`), pas plus : limite du serveur, 300 demandes par minute et par adresse.
- **Infos des jeux Steam** (`steamAppInfo.ts`, `detection-des-jeux-du-pc.md`) : deux rangements à lire, le dossier
  `appcache\appinfo\` (256 fichiers, depuis décembre 2026) et l'ancien `appinfo.vdf` ; garder les deux. Un fichier
  illisible ne vide jamais la liste (on garde ce qu'on savait). Ces fichiers : lecture seule.
- **Trouver le bon jeu** (`autoCover`, `gameNames.ts`, `docs/fonctionnalites/jaquettes.md`) : un nom DEVINÉ (dossier, .exe)
  n'est accepté que s'il est identique au jeu trouvé (`isIdenticalGame`), jamais « ressemblant » (« Desktop » → « Desktop
  Dungeons ») ; jamais un dossier du joueur ni son nom de session ; nom d'un magasin ou écrit par le joueur : jamais
  remplacé par un autre jeu. Faux jeux du robot : aucune jaquette (`GAMER_ROOM_NO_ART`), une vraie jaquette verte
  trompait l'espion.
- **Fiches de jeux** : recherche Steam (`storesearch`) seulement avec un pays (`cc`), nom identique seulement
  (`gameKey`), ™ ® © retirés AVANT (`withoutMarks` : sinon « ™ » devient « tm »). Wikidata : noms souvent en langue `mul`, numéro Steam (P1733) pas fiable. Garder l'adresse du projet
  dans le User-Agent (`httpJson.ts`) : Wikipédia limite très fort sans.
- **Magasin** (`main/shop/`, `docs/fonctionnalites/magasin.md`, `docs/decisions/0042-…`) : Gamer Room n'achète JAMAIS
  rien (« Acheter ici » = Steam ou le navigateur du joueur, dans le panneau) ; l'interface ne reçoit qu'un numéro
  d'offre, jamais une adresse. Clés de DLCompare : le jeu lui-même seulement (ses DLC sont dans la même liste :
  `objectType`, `extraId`), clé PC, édition normale, valable dans le pays ; jamais de vente de compte ni de cadeau
  Steam. Un site = une ligne (`oneLinePerShop`). Navigation spatiale : toujours les places au repos (`restingRect`) :
  une carte soulevée (`translateY`) envoyait « bas » à gauche. Carte sans numéro Steam (Instant Gaming, GOG) : sa grande
  image est cherchée à l'avance par son nom (`steamPictures.ts`) ; ce numéro ne sert QU'À l'image.
  Jeux sexuels, trolls ou politiques (`gameFilter.ts`, `docs/decisions/0056-…`) : toute NOUVELLE liste de jeux passe par
  lui (`toListedGame` pour une liste, `toNewsGame` pour une recherche, `isUnwantedName` sans mots-clés). Jamais se fier
  à la seule étiquette « pour adultes » de Steam (cochée par le créateur du jeu) ; un jeu gênant de plus = `HIDDEN_NAMES`.
  Page de la DA principale (`docs/decisions/0057-…`) : la molette ne fait que DÉFILER, seul « Tout voir » (Y) transforme la
  page. Tout est placé par `shopStage.ts`, image par image : jamais une carte déplacée en CSS ni recréée par React. Ce qui
  charge a déjà sa place dessinée, UNE lumière la dévoile (`shopLight.ts` : mêmes durées que `shopLoading.css`). Carte gardée
  par React : son image ne se recharge pas, `onload` ne revient jamais (regarder `complete`). Nouvelle liste avec une suite =
  `SOURCES` (`shopMore.ts`). Icône de manette : `useInputMode()`, pas `.pad-mode` (il reste au clavier).
- **Bande-annonce** (`TrailerBackground.tsx`, `panneau-de-details.md`) : `video.volume` TOUJOURS borné entre 0 et 1
  (sinon erreur → toute l'interface effacée, écran noir). L'heure de `requestAnimationFrame` peut précéder `performance.now()`.
- **Changement de taille du hub** (`hub-et-barre-des-taches.md`, `etagere-3d.md`) : JAMAIS redessiner toutes les cartes
  d'un coup (240 jaquettes = hub bloqué 3,7 s) : `refreshFronts`, une par image, celles qu'on voit d'abord. Photo du
  hub seulement quand `isDrawn()` (sinon cartes absentes). Les deux photos se calent sur la carte (`marks.ts`), jamais
  sur le milieu de l'écran.
- **Étagère** (`docs/decisions/0001-…`) : ne JAMAIS refaire les boîtes en 3D CSS (`preserve-3d`, `box-reflect`…) :
  WebGL (`shelf3d/`). `cover://` (`covers.ts`) envoie `Access-Control-Allow-Origin` (textures). `force_high_performance_gpu`
  (`index.ts`) choisit la carte graphique la plus puissante. Ressort du carrousel : raideur plafonnée
  (`MAX_SPRING_SPEED`), et dans le mur il ne défile pas (sinon position `NaN` → plus aucune boîte, `mur-de-jaquettes.md`).
  Lueur, ombre et trait clair (`shelf3d/cardAura.ts`, `docs/decisions/0059-…`) : SEULEMENT la carte choisie, à la couleur
  de SA jaquette, jamais celle du fond derrière elle ni une couleur de la palette ; éteinte pendant un lancement.
  `FOCUS_SCALE` = `--focus-scale`. Étagère et lave ne partagent plus que l'horloge (`lava/lavaLink.ts`). « À plat », la carte
  choisie ne penche pas sous la souris (Isaac). Jeu qui s'installe : une plaque en couleurs devant la carte grise
  (`downloadFill.ts`), jamais la carte redessinée à chaque pourcentage.
  Lumière volontairement DOUCE (plus forte = « discothèque ») ; plus de grain par-dessus l'écran (retiré par Isaac) ;
  pas de lave DEVANT les cartes (essayée, refusée par Isaac).
- **Fenêtres qui naissent de leur bouton ou montent du bas** (`morph.ts`, `apparence.md`) : les fenêtres ouvertes = une LISTE, jamais un
  compteur (en développement, StrictMode ouvre chaque fenêtre deux fois : hub resté assombri après la fermeture). Verre
  (`backdrop-filter`) : JAMAIS `opacity` < 1, `filter`, `mask`, `clip-path`, `will-change` sur un de ses PARENTS, ni de
  long fondu sur lui (fond net visible : « transparent, puis flouté », `apparence.md`). En développement, `theme/glassGuard.ts` écrit « [verre] » dans la
  console quand un verre ne floute plus.
- **Paramètres** (`panels/settings/`, `parametres.md`, `docs/decisions/0038-…`) : pas de bouton « Enregistrer »,
  chaque changement part seul par `changeSettings(morceau)` (`settingsStore.ts`), JAMAIS tout l'objet (le main relancerait
  la priorité du bouton Xbox / PS, le suivi hors appli, les jaquettes) ; l'autre fenêtre le reçoit (`settings:changed`).
  Nouveau réglage = un morceau de plus dans sa rubrique (`groups.tsx`) : il est alors dans la page, dans le volet et dans
  « Chercher un réglage ». La fenêtre des DA de test est un autre fichier (`SettingsPanel.tsx`) : l'y ajouter s'il compte pour elles.
- **Pages en plein écran** (`fullpage/`, `panels/`, `docs/fonctionnalites/pages-en-plein-ecran.md`) : une page n'est écrite qu'UNE
  fois (`panels/`), et tient dans deux largeurs : tout changement se vérifie dans le volet ET en grand, à la souris ET à la
  manette. On l'ouvre par son nom (`openPage`), avec d'où l'on part : « Retour » y ramène, sur la même ligne. Le hub s'efface
  d'abord, puis elle arrive (classes `fp-…`, `pageState.ts`) : jamais l'un sur l'autre. Pas de voile, comme le Carnet. Ouverte
  d'un clic, rien n'est allumé d'avance. Un ancien `.btn` réutilisé dedans : nos règles avec `.gm` deux fois (`panels.css`),
  sinon celle de la DA principale gagne sous la souris (mots noirs sur fond noir). Ouverte EN PLEINE PARTIE, « Reprendre le jeu »
  reste dessous, effacé : il ne doit prendre ni les clics ni la barre du haut (à vérifier avec les 4 animations de lancement). Ce que
  le volet demande au hub se fait APRÈS son retour (`asked`, App.tsx) ; un message du main se compte à son arrivée, jamais par le
  passage d'un état à l'autre (PC chargé : deux états arrivent d'un coup, le premier n'est jamais vu).
- **Fond derrière le carrousel** (`HubBackdrop.tsx`, `carrousel-et-fond.md`, `docs/decisions/0039-…`) : en défilant,
  TOUJOURS le retrait pour une image (elle ne change qu'à l'arrêt, sinon tout clignote), JAMAIS pour le fond animé
  (il reste tel quel, ses couleurs glissent) ; lave en pause seulement après le fondu de l'image, et elle repart dès
  que l'image s'efface. Image fixe = fixe (caméra qui glisse refusée par Isaac). « Image animée » qui est un extrait de
  vidéo (`animationCheck.ts`) : jamais montrée, l'image fixe reste ; la regarder EN ENTIER (un plan lent au début
  trompait), et changer cette façon de regarder = augmenter `CHECKS_VERSION`. Carrousel à une autre place : le
  `transform-origin` de `.shelf-scroll` est posé TOUT le temps (pas seulement dans le menu sous le carrousel, sinon il
  saute en haut à la remontée) ; taille des jaquettes de chaque place : seulement dans `CARD_HEIGHT` (`carouselLayout.ts`,
  choisies par Isaac), la page la reçoit de `Shelf.tsx` (`--free-card-h`, `--logo-room`), jamais écrite dans le CSS.
- **Menu sous le hub, « les étages »** (`floors/`, `docs/fonctionnalites/etages-du-hub.md`, `docs/decisions/0068-…`) : le
  joueur choisit ses lignes et leur ordre (« Personnaliser », réglage `hubMenu`, `shared/hubMenu.ts`) ; au départ Ce jeu,
  Musique, Amis, et rien qui répète ce qu'on voit déjà. Une ligne = un fichier (`GameRow.tsx`, `MusicRow.tsx`…). Chaque élément est DESSINÉ avec
  ce qu'il contient vraiment : jamais un rond ou un carré avec une icône dedans, jamais une donnée inventée ; rien à montrer
  = pas là (`null`). Logo du jeu seulement sur la ligne qui parle de lui. Bas va TOUJOURS à la ligne suivante,
  jamais dans un tiroir (A y entre) ; un tiroir montre son contenu dessous dès qu'on s'y arrête. La souris ne choisit un
  élément que si elle BOUGE (`movementX`) : sinon une souris immobile vole le choix de la manette ; et elle ne fait JAMAIS défiler le
  menu (molette ou clic seulement, Isaac). Tout ce qui bouge = des
  ressorts dans UNE boucle (`motion.ts`), jamais une transition CSS sur une ligne ou un élément ; un texte n'arrive qu'une
  fois l'ancien parti (`Swap.tsx`). Le carrousel se range en pile, toujours au même endroit (`shelf3d/pile.ts`) ; jamais la
  lave. Pas de `backdrop-filter` sur les éléments. Voile : à côté de `.hub-floors` (`.hub-floors-veil`), jamais son
  `::before` (il rétrécit avec le hub : bande claire aux bords). A y agit pour de vrai (pause de la musique du joueur, sortie
  du son du PC ; pareil dans la page « Son ») : jamais dans un test automatique. Jamais deux fichiers au même nom
  à la casse près (Windows les confond).
  Bandeau (`HubBand.tsx`) : plus de tiroirs, un mot = une page ; jamais un mot coupé (il ne garde que son icône).
  Souris (`docs/decisions/0053-…`) : poignée du bas (elle écrit les lignes du menu) à côté de `.hub-floors` (dedans, la marge
  de `.details` la recouvre) ; clic sur le jeu du centre = `Entrée`.
- **Pages du hub** (`pages/`, `docs/fonctionnalites/pages-du-hub.md`, `docs/decisions/0043-…`) : Carnet ← Jeux →
  Magasin, DA principale seulement ; glissement 100 % CSS (`--page-at`, `translate`). Rien ne défile jamais sur le
  côté : `overflow: clip` sur `#root` (pas sur `.app`, des voiles en dépassent exprès). `pages.css` RECOPIE les
  listes de transitions de `.shelf-scroll`, `.library-tabs` et `.details` : changer une durée ailleurs = la changer
  là aussi. Pas de verre dans une page, pas de boîte autour de la page des jeux (le lancement efface chaque enfant
  de `.app`). Magasin et Carnet : un contenu, deux habillages (page ici, fenêtre dans les DA de test) : tout passe
  par `useShop.ts` / `shopSheetNav.ts` et `useCarnetBook.ts` / `CarnetSheets.tsx`, à vérifier dans les deux.
  Carnet et Magasin sont posés sur le fond animé, NET (`docs/decisions/0046-…`) : jamais de voile, de grande surface
  sombre ou teintée, ni d'ombre en dégradé sur toute la largeur dans une page (elle glisse avec la page : bande
  verticale qui traverse l'écran, « flou bizarre » ; fond uni et fixe refusé par Isaac). Un fondu sur un bord = un
  MASQUE (`mask-image`) ; texte lisible par `--page-text-shadow` (`.hub-page`) et par le fond, qui y prend
  les couleurs de « Nuit » (`night`, `LavaBackground.tsx`, `docs/decisions/0064-…`), jamais par un calque ; avec une image
  du jeu, il ne reprend les siennes qu'une fois l'image revenue par-dessus lui (sinon éclat de couleur).
- **Avant-lancement** (`LaunchStage.tsx`, `docs/fonctionnalites/avant-lancement.md`, `docs/decisions/0033-…`) : dans
  l'accueil principal, A / Entrée sur le carrousel l'ouvre, un 2e A lance (pas avant 450 ms ; Entrée répétée ignorée).
  Pendant une partie, le hub revient sur lui À CHAQUE appui court (`openStageInGame`, « Reprendre le jeu »,
  `docs/decisions/0045-…`) : dans l'état `launch` il doit RÉPONDRE dès que le hub est à l'écran (`stageLive`, sinon
  écran sourd : joueur bloqué) ; la boîte y revient d'un seul trajet (`raiseStage`, jamais « carrousel puis
  avant-lancement »). C'est la boîte 3D qui bouge (`ShelfScene.setStaged`) : JAMAIS de
  copie de la jaquette qui vole par-dessus l'étagère (le raccord entre les deux se voit). La zone de l'étagère coupe
  avec un `clip-path` (pas `overflow`), qui s'ouvre en douceur pendant l'avant-lancement. Cartes qui se replient /
  s'écartent : une « vague » qui part de la valeur actuelle de chaque carte, sans rebond (un rebond par carte décalée
  = tremblement). Rien ne démarre à pleine vitesse depuis une place visible (`SETTLE`, `LEAVE_EASE`) : sinon les
  cartes disparaissent d'une image à l'autre. Un élément n'arrive que quand sa place est LIBRE ; un texte ne reste
  jamais affiché sur le hub qui revient (il part d'abord, vite ; le hub attend : `STAGE_OUT_HOLD`, `stage-leaving`).
- **Boîte ↔ jaquette de la fiche** (`coverHandoff.ts`, `docs/decisions/0034-…`) : JAMAIS deux jaquettes à l'écran.
  La boîte est cachée (`setHandoffHidden`, pas `setSelectedHidden`) dans la MÊME tâche que sa photo apparaît
  (`snapshotSelected`, photo du canvas, découpe et fondus de l'étagère compris) ; la copie de la jaquette est déformée
  sur les 4 coins de la boîte (`quadWarp.ts`), jamais un fondu entre une boîte en perspective et une jaquette à plat
  (deux logos). Tout ce qui referme la fiche rend la boîte (`release`). Infos ouvre la fiche PAR-DESSUS
  l'avant-lancement ; B y ramène.
- **Fond animé de la DA principale** (`lava/backgroundStyles.ts`, liste : `shared/backgrounds.ts`,
  `docs/decisions/0031-…`) : un fond = seulement un dessin (shader) ; couleurs (`lavaColors.ts`) et lancement
  (`LavaRenderer.ts`) sont communs à tous. Un nouveau dessin DOIT envahir l'écran quand `E` monte et finir au noir
  absolu quand `D` vaut 1 (`finish()` de `shaderCommon.ts`). Jamais de variable `flat` dans un shader (mot réservé :
  plus rien ne se dessine). Dans le code, « lave » = le fond animé, quel qu'il soit. La DA d'origine est la DA
  principale ; les trois autres sont secondaires, mais tout changement doit continuer d'y marcher.
- **DA de test** (`docs/fonctionnalites/da-cinema-et-pop.md`) : `AppConsole.tsx` sert à trois DA (`variant` :
  « Nouvelle DA », « Cinéma », « Pop ») : tout changement s'y vérifie dans les trois. Les styles d'une DA commencent
  toujours par `.da-<nom>`. Inspirées de menus de consoles, JAMAIS copiées : aucun logo, icône, police ni son
  d'origine, les sons sont calculés (`home/synth.ts`, `docs/decisions/0024-…`). Seule exception : les logos Xbox / PS / Home
  sur les DESSINS des manettes (`controllers/art/`), pour reconnaître le matériel (choix d'Isaac, 16/12/2026). Animation avec délai sur un élément
  qui doit pouvoir s'effacer ensuite : `backwards`, jamais `both`.
  La DA et son fond = deux classes sur `<html>` (`da-…`, `bg-…`, `theme/look.ts`), notées dans `localStorage` pour le
  RIDEAU (autre fenêtre) : jamais de lave dans une DA de test, écran de chargement `DaLoadingScreen.tsx`, à vérifier
  dans les trois DA. Hub → rideau toujours sur le noir absolu ; sorties / retours du hub dans `theme/da-transitions.css`
  (ils prennent les `::before` / `::after` de `.app.home-app`). Fond blanc de Pop : `var(--text)` / `var(--muted)`
  pour tout ce qui est posé sur le fond, jamais un blanc en dur (`docs/decisions/0025-…`). Tout bouton de l'accueil
  doit être atteignable à la manette (`HomeZone`, `topButtons` dans `AppConsole.tsx`).
- **Processus principal = souris et clavier** : tant qu'il est occupé, l'interface ne reçoit plus rien. Dans ce qui
  tourne en boucle, jamais de commande bloquante (`execFileSync`, `reg query … /s`) : versions `…Async` de
  `pcGames/registry.ts`.
- **Lancer l'appli pour un test** : TOUJOURS par l'onglet Terminal (`run_in_terminal`, `npm.cmd run dev`), JAMAIS par
  Bash / PowerShell / preview. Claude du Microsoft Store redirige %APPDATA% de ses outils vers une copie cachée
  (`%LOCALAPPDATA%\Packages\Claude_…\LocalCache\Roaming`) : deux bibliothèques différentes. Ses outils LISENT aussi la
  copie : pour les vraies données, lire depuis l'onglet Terminal (`docs/vue-d-ensemble.md`, « Où sont rangées les données »).
- **Spotify / Apple Music sur le web** (`webPlayers.ts`, `docs/decisions/0037-…`) : TOUJOURS le navigateur à part
  de Gamer Room (profil `userData/lecteur-web`), jamais celui du joueur (curseur Musique = tout son navigateur ;
  panneau qui prenait la fenêtre de Claude : `noSummons`). Piloté par TUYAU seulement (`--remote-debugging-pipe`),
  jamais un port. Il reste éveillé derrière le hub (options `--disable-background…`, sinon la page ne répond plus).
  Jamais les jetons internes du site de Spotify. Le bouton de la barre des tâches est retiré (`removeTaskbarButton`).
  Son volume « d'avant » compte pour 100 % (`isOwn`, `setProgramVolumes`) : Windows retient UN volume pour tous les
  chrome.exe, et les baisses s'empilaient après chaque plantage (musique et Chrome du joueur à 8 %). Musique jamais
  baissée dans le hub (seulement pendant une bande-annonce qui fait du son). Apple Music connecté : démarré CACHÉ
  derrière le hub (`startWebPlayerHidden`, `docs/decisions/0040-…`) ; ses fenêtres envoyées en bas (`sendToBack`) AVANT
  de relâcher le « toujours au-dessus » du hub (sinon elles passent devant). Ce qui est cherché ne va jamais au journal.
- **Amis et partie vocale** (`main/social/`, `docs/decisions/0020-…`) : pas de serveur à nous. Messages chiffrés et
  éphémères par des relais Nostr publics ; voix en direct (WebRTC) dans une fenêtre CACHÉE à part (`#voice`), la seule
  où le micro est autorisé (partition `voice`). La clé secrète (`social-identity.json`) ne quitte JAMAIS le PC en clair (seulement dans le coffre FERMÉ du compte). On
  n'écoute que les amis, sauf : « bonjour » (demande d'ami), code à 6 chiffres, et les messages d'une partie de qui
  en connaît le numéro (ami d'un ami) ; une INVITATION ne vient que d'un ami. Partie = maillage, 6 au plus, la plus
  petite clé publique écrit l'offre (`party.ts`, `docs/decisions/0023-…`). Code à 6 chiffres : ne pas alléger scrypt
  ni retirer la tranche de 10 min (`docs/decisions/0022-…`). Une seule page « Amis » (`panels/friends/`), vocal compris et
  « Ajouter un ami » en tête : dans le menu sur le côté (qui, dans le hub, ne touche jamais à la pause d'un jeu) et en grand. Notification en jeu (`toastWindow.ts`, une
  seule carte à la fois, jeu installé compris) : `focusable: false` + `showInactive()`, jamais la main prise au jeu.
- **Carnet de jeux** (`main/carnet/`, `docs/fonctionnalites/carnet.md`, `docs/decisions/0041-…`) : un jeu = son nom
  normalisé (`carnetKey`), seul repère commun entre deux PC. Messages `carnet-…` acceptés seulement d'un ami ; tout
  ce qui arrive passe par `sanitizeEntry` ; un morceau ≤ 22 000 caractères (un message chiffré ≤ 64 Ko). La fiche
  s'enregistre en la quittant, seulement si on y a touché (`dirty`). Carnet PUBLIC (`publicCarnet.ts`,
  `publicReader.ts`, `docs/decisions/0047-…`) : éteint au départ ; jamais les conseils, « Merci ! » ni clips ; nos
  réactions seulement sur les avis de gens publics. Relais : jamais plus que le budget par relais, et un relais qui
  dit « trop vite » est laissé tranquille 15 min (`nostrLink.ts` ; damus bloque au-delà de ~8 messages / min). Zones
  qui défilent (`.ck-scroll`, `.ck-aside`) : garder `--ck-ring-room`, sinon les cadres de sélection sont coupés. Il s'ouvre sur le Fil (`feed.ts`).
- **Clips** (`main/clips/`, `docs/fonctionnalites/clips.md`, `docs/decisions/0044-…`) : réglage `clips`, éteint au
  départ. Une fenêtre CACHÉE à part (`#clips`, partition `clips`) est la seule à avoir le droit de capturer l'écran ;
  elle garde toujours les 30 dernières secondes (deux enregistreurs décalés). Le menu en jeu GÈLE le film dès qu'il
  s'ouvre (`freezeClips`), sinon le clip finit sur le menu. Publier = envoyer aux amis l'image et la légende
  (`sanitizePost`), JAMAIS la vidéo (un message chiffré ≤ 64 Ko). `video.volume` borné entre 0 et 1, comme la
  bande-annonce.
- **Sauvegardes** (`main/saves/`, `docs/fonctionnalites/sauvegardes.md`, `docs/decisions/0048-…` et `0052-…`) : Gamer
  Room ne fait que COPIER les sauvegardes (dans `Documents\Gamer Room\Sauvegardes`) : il ne fait que LIRE les fichiers
  d'un jeu et n'y écrit, remplace ni efface JAMAIS rien (retour à un point et joueurs retirés : trop risqué, choix
  d'Isaac le 21/12/2026). Chaque copie vérifiée (SHA-256), faite à côté puis renommée ; une à la fois par jeu (`queued`).
  Seulement les fichiers « save » (jamais « config ») et jamais un grand dossier (Documents, AppData, le dossier du jeu
  entier). Effacer : seulement dans le dossier des copies (`insideRoot`), renommé `.efface-…` d'abord ; jamais les
  anciennes copies des autres joueurs (`compte-2`…). Renommer : `renameRetry` (antivirus : EPERM). Le Cloud n'est
  jamais touché. Copie de test : Documents dans le profil.
- **Compte Gamer Room** (`main/account/`, `server/comptes/`, `docs/fonctionnalites/compte-gamer-room.md`,
  `docs/decisions/0050-…`) : facultatif (« Plus tard »). Le mot de passe et le code de secours ne quittent JAMAIS le PC
  et ne sont jamais gardés ; le serveur ne reçoit que la « preuve » et le coffre FERMÉ. Jamais d'e-mail, code, jeton,
  mot de passe ni coffre dans le journal. Le « contrat » (scrypt, HKDF, format du coffre) est le même dans
  `accountCrypto.ts` et `server/comptes/src/index.js` : le changer casse les comptes existants. Changer le serveur :
  `node server/comptes/verifier.mjs`, puis `npx wrangler deploy` (onglet Terminal). Connexion à un compte qui a une
  autre identité d'amis : l'ancienne est gardée (`*.avant-compte.json`), puis Gamer Room redémarre. Champ e-mail en
  `type="text"` (clavier virtuel), jamais de bouton grisé (la manette ne l'atteint pas).
- **Premier démarrage** (`firstRun/`, `docs/fonctionnalites/premier-demarrage.md`, `docs/decisions/0051-…`) : DA
  principale seulement, posé dans le hub caché (seul le fond animé se voit). Un `settings.json` qui existe sans
  `firstRunDone` compte comme vu (sinon une mise à jour le montrerait à tous). Tant qu'il est ouvert, `onAction` lui
  envoie tout. Pas de verre. Le tester : `scripts\premier-demarrage.cmd` (profil neuf), jamais en effaçant les vraies
  données.
- Pas encore supporté : les raccourcis `.lnk` vers des URL (`steam://…`). Appli non signée → avertissement SmartScreen.
