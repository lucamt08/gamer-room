# Sauvegardes : des points pour revenir en arrière, et chaque joueur ses parties

**Mots-clés :** sauvegarde, sauvegardes, point de sauvegarde, point, reprendre, revenir en arrière, retour,
restaurer, Ludusavi, manifeste, PCGamingWiki, Avant le retour, épingler, nommer, Cloud, Steam Cloud, Epic, GOG,
ce PC, joueur, joueurs, comptes, Qui joue ?, profil, partie en place, ranger, nouvelle partie, Documents, OneDrive,
point automatique, fin de partie, faire un point de tous les jeux

**Fichiers :**
[saves.ts (shared)](../../src/shared/saves.ts) (types et règles communes) ·
[saves.ts](../../src/main/saves/saves.ts) (la liste des points, faire / nommer / épingler / effacer) ·
[saveReturn.ts](../../src/main/saves/saveReturn.ts) (revenir à un point, changer de joueur, vérification au lancement) ·
[saveCommon.ts](../../src/main/saves/saveCommon.ts) (file d'attente par jeu, ranger la partie en place) ·
[savePoints.ts](../../src/main/saves/savePoints.ts) (les copies sur le disque) ·
[saveRestore.ts](../../src/main/saves/saveRestore.ts) (remettre les fichiers, les vérifier) ·
[savePaths.ts](../../src/main/saves/savePaths.ts) (où sont les fichiers d'un jeu sur ce PC) ·
[manifest.ts](../../src/main/saves/manifest.ts) · [manifestEntry.ts](../../src/main/saves/manifestEntry.ts) ·
[manifestWorker.ts](../../src/main/saves/manifestWorker.ts) (la liste de Ludusavi) ·
[players.ts](../../src/main/saves/players.ts) (les joueurs) · [inPlace.ts](../../src/main/saves/inPlace.ts) (quelle partie
est dans le jeu) · [renameRetry.ts](../../src/main/saves/renameRetry.ts) ·
[playtimeTracker.ts](../../src/main/playtimeTracker.ts) (fin de partie, jeu ouvert ?) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) (la partie du joueur mise en place avant le lancement, le Cloud) ·
[ipc.ts](../../src/main/ipc.ts) · [preload/index.ts](../../src/preload/index.ts) · [ipc.ts (shared)](../../src/shared/ipc.ts) ·
[StagePoints.tsx](../../src/renderer/src/components/saves/StagePoints.tsx) (la liste sous les boutons) ·
[useStageSaves.ts](../../src/renderer/src/components/saves/useStageSaves.ts) ·
[SaveDialogs.tsx](../../src/renderer/src/components/saves/SaveDialogs.tsx) ·
[SavesHelp.tsx](../../src/renderer/src/components/saves/SavesHelp.tsx) (« Comment ça marche ? ») ·
[SavesSettings.tsx](../../src/renderer/src/components/saves/SavesSettings.tsx) (Paramètres › Sauvegardes) ·
[WhoPlays.tsx](../../src/renderer/src/components/saves/WhoPlays.tsx) (« Qui joue ? ») ·
[usePlayers.ts](../../src/renderer/src/components/saves/usePlayers.ts) ·
[pointText.ts](../../src/renderer/src/components/saves/pointText.ts) ·
[saveIcons.tsx](../../src/renderer/src/components/saves/saveIcons.tsx) ·
[savePoints.css](../../src/renderer/src/components/saves/savePoints.css) ·
[whoPlays.css](../../src/renderer/src/components/saves/whoPlays.css) ·
[savesSettings.css](../../src/renderer/src/components/saves/savesSettings.css) ·
[LaunchStage.tsx](../../src/renderer/src/components/LaunchStage.tsx) · [App.tsx](../../src/renderer/src/App.tsx) ·
[bandList.ts](../../src/renderer/src/floors/bandList.ts) (la case du joueur dans le bandeau) ·
[SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) · [settings.ts](../../src/main/settings.ts) ·
[testProfile.ts](../../src/main/testProfile.ts) (les points d'une copie de test restent dans son profil)

## En une phrase

Comme [Ludusavi](https://github.com/mtkennerly/ludusavi), Gamer Room sait où chaque jeu range ses parties : il en
garde des **points** (une copie de toute la partie à un moment), pour **revenir en arrière sans risque**, et chaque
**joueur** du PC a ses propres parties, comme sur une console.

## Ce que voit le joueur

### Les points, sous les boutons de l'avant-lancement

A sur un jeu ouvre l'[avant-lancement](./avant-lancement.md). Sous **Jouer / Infos / Retour**, une ligne :
« Reprendre depuis un point de sauvegarde » (choix d'Isaac dans la maquette `maquettes/sauvegardes`, le 20/12/2026,
inspiré d'un menu de console). **Bas** y descend : la liste se déroule.

- La première carte est **« Ta partie actuelle »** : le point identique à ce qui est dans le jeu en ce moment.
- **« Faire un point maintenant »** n'apparaît que si la partie a changé depuis le dernier point.
- **A** sur un point : « Revenir à hier, 23 h 47 ? », avec **Revenir et jouer**, **Revenir sans jouer**, **Annuler**.
- **X** (touche **C**, ou clic droit) : « Ce point » : **Nommer**, **Épingler** (jamais effacé), **Effacer**.
- **Y** (touche **E**, ou le petit « ? ») : **Comment ça marche ?**, en 4 onglets (les points, revenir en arrière, le
  Cloud, les joueurs).
- **B** remonte aux boutons, puis referme l'avant-lancement.

La ligne sous le titre dit où on en est : « Un point est fait tout seul à la fin de chaque partie », « Aussi dans le
Cloud Steam · Gamer Room n'y touche jamais », « Gamer Room ne sait pas où ce jeu range ses sauvegardes »…

### Les joueurs

- La **case du joueur**, tout à droite du [bandeau du hub](./etages-du-hub.md) (stick vers le haut) : son tiroir
  liste les joueurs (une coche sur celui qui joue), **Ajouter un joueur** et **Sauvegardes**.
- **« Qui joue ? »** : des ronds avec la première lettre de chaque joueur. Au démarrage seulement si c'est activé
  (Paramètres › Sauvegardes) et qu'il y a au moins deux joueurs.
- Dans l'avant-lancement, si c'est la partie d'un autre qui est dans le jeu : « La partie de Inès est dans le jeu :
  Jouer mettra la tienne en place », ou « Pas encore de partie : Jouer en commencera une nouvelle ».

### Paramètres › Sauvegardes

Point automatique (oui / non), points gardés par jeu (5, 10, 20 ou 50), les joueurs (renommer, ajouter), « Qui
joue ? » au démarrage, **Faire un point de tous les jeux**, où sont rangés les points, la liste de Ludusavi (combien
de jeux de la bibliothèque y sont), et « Comment ça marche ? » en entier.

## Comment ça marche

### 1. Où sont les sauvegardes d'un jeu ? La liste de Ludusavi

Chaque jeu range ses parties ailleurs (`%APPDATA%\…`, `Documents\My Games\…`, le dossier de Steam…). Le projet
**Ludusavi** tient une liste de dizaines de milliers de jeux, tirée de **PCGamingWiki** (licence MIT). Gamer Room la
télécharge (au plus une fois par jour, et seulement si elle a changé : « ETag »), la lit dans un **fil à part**
(`manifestWorker.ts`, sinon la manette se figeait) et n'en garde que les jeux de la bibliothèque
(`userData\ludusavi\jeux.json`). `savePaths.ts` remplace ensuite les mots comme `<winAppData>` ou `<base>` (le dossier
du jeu) par les vrais dossiers de CE PC, puis cherche les fichiers.

Prudence, car une erreur dans la liste ne doit jamais faire copier, ni effacer, un dossier entier :

- un chemin qui retombe sur un grand dossier (Documents, AppData, le disque…) ou sur le dossier du jeu entier est
  **ignoré** ;
- seuls les fichiers de **partie** sont gardés, jamais ceux de **réglages** (« config » : image, touches) : revenir en
  arrière ne change pas les réglages. Quand un fichier est marqué des deux, c'est le chemin le plus précis qui
  gagne (Elden Ring rangeait ses réglages avec ses parties) ;
- au plus 5 000 fichiers et 2 Go par jeu ; le registre n'est pas (encore) gardé.

### 2. Un point

Un point = une copie de **tous** les fichiers de partie du jeu, rangée dans
`Documents\Gamer Room\Sauvegardes\<jeu>\<joueur>\<date>\` (avec un `point.json` : la date, le nom, l'empreinte de
chaque fichier). Dans les Documents et pas dans `%APPDATA%` : on les retrouve, ils survivent à la désinstallation, et
OneDrive les copie aussi en ligne s'il garde les Documents.

Le point se fait d'abord dans un dossier `.en-cours-…`, chaque copie est **relue et comparée** (SHA-256), puis le
dossier est renommé à sa place : un point à moitié fait n'existe jamais. Un point n'est fait que si la partie a
**changé** depuis le dernier (pas de doublons). Tout seul : 5 s après la fin de chaque partie
(`onGameClosed`, `playtimeTracker.ts`), le temps que le jeu finisse d'écrire.

Les plus vieux s'effacent (10 gardés au départ) ; les **épinglés** restent toujours, et « Avant le retour » au moins
30 jours.

### 3. Revenir à un point, sans risque

Dans cet ordre (`saveReturn.ts`), une seule chose à la fois par jeu (file d'attente) :

1. **Refusé si le jeu est ouvert** (il réécrirait ses fichiers par-dessus, ou planterait).
2. Les copies du point sont relues : un point abîmé n'est jamais remis.
3. La partie actuelle est **gardée d'abord** : le point « **Avant le retour** » (ou le point qui lui est identique),
   gardé 30 jours. Si ça rate : on s'arrête, rien n'a été changé.
4. Chaque fichier est écrit à côté (`.gamerroom`) puis renommé à sa place ; les fichiers en trop sont enlevés.
5. Tout est relu. Au moindre écart, la partie d'avant est remise.

Exemple : sur Elden Ring, on choisit sa partie dans le jeu ; un point remet **tout le dossier** comme il était (toutes
les parties), c'est utile pour annuler une mauvaise décision ou un objet perdu.

### 4. Le Cloud (Steam, Epic, GOG)

Gamer Room **ne touche jamais au Cloud**. Mais après un retour, Steam peut remettre SA copie avant de lancer le jeu.
Alors, au lancement suivant, dès que la fenêtre du jeu apparaît (`checkRestoredFiles`, appelé par
`gameLauncher.ts`), Gamer Room regarde si les fichiers sont toujours ceux qu'il a mis
(`userData\sauvegardes-retours.json`). Sinon, il **arrête le jeu** encore sous l'écran de chargement (il n'a rien pu
écrire) et le dit : « Steam a remis la partie de son Cloud : ton point n'est pas chargé. Rien n'est perdu. » Vérifié
une seule fois : relancé, le jeu démarre avec la copie du Cloud. Si Steam demande quelle version garder, il faut
choisir « ce PC ».

### 5. Les joueurs

Un jeu ne lit qu'**une** partie à la fois : celle qui est dans ses dossiers (« en place », `inPlace.ts`,
`userData\sauvegardes-en-place.json`). Les joueurs sont dans `userData\sauvegardes-joueurs.json` ; le premier
(`compte-1`) prend le nom de la session Windows, et ce sont les parties déjà sur le PC.

Juste avant de lancer un jeu (`readyForPlayer`, dans `launchGame`) : si la partie en place est celle d'un autre
joueur, Gamer Room la **range** (un point à lui, qui devient sa partie actuelle), puis met en place la **partie
actuelle** du joueur choisi, ou **rien du tout** s'il n'en a pas (une nouvelle partie). Même prudence qu'un retour :
tout est vérifié, et si ça rate, la partie d'avant est remise et le jeu ne démarre pas (il lirait la partie de
quelqu'un d'autre). Revenir à un de ses points quand la partie d'un autre est en place fait la même chose.

Ce qui reste commun : les réglages du jeu, et ce qui dépend du compte du magasin (le Cloud, les succès Steam suivent
le dernier qui a joué). Un jeu lancé sans Gamer Room prend la partie du dernier joueur.

## Pièges et choses à savoir

- **Jamais pendant que le jeu tourne** : `isGameOpenNow` regarde les processus à l'instant même (pas la dernière
  vérification du temps de jeu).
- **Renommer refusé par Windows** (`EPERM`) : un antivirus ou l'indexation lit le dossier qu'on vient d'écrire. D'où
  `renameRetry.ts` (12 essais). Le 20/12, le point de fin de partie ratait une fois sur deux sans lui.
- **Effacer** : seulement à l'intérieur du dossier des points (`insideRoot`), et d'abord renommé en `.efface-…` (un
  dossier à moitié effacé n'est jamais pris pour un point).
- **Copie de test** (`lancer-sauvegardes.cmd`, profil `.robot`) : les Documents sont ceux du profil
  (`testProfile.ts`) : les essais ne touchent jamais aux vrais points.
- La vérification du Cloud n'a plus lieu au-delà de 7 jours : un jeu joué hors de Gamer Room sans que le suivi le
  voie aurait été pris pour la copie du Cloud.
- Pas encore testé avec un vrai Steam Cloud (il faut un vrai lancement de jeu). Les DA de test (Cinéma, Pop,
  Nouvelle DA) n'ont pas encore les points : seulement la DA principale (choix d'Isaac, 20/12/2026).

## Pour aller plus loin

- [Avant-lancement](./avant-lancement.md) · [Étages du hub](./etages-du-hub.md) (le bandeau) ·
  [Paramètres](./parametres.md) · [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Temps de jeu](./temps-de-jeu.md)
- Décision : [0044 · Les sauvegardes façon Ludusavi](../decisions/0044-sauvegardes-facon-ludusavi.md)
