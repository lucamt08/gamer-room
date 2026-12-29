# Vue d'ensemble

**Mots-clés :** architecture, comment marche l'appli, Electron, processus principal, main, interface, renderer,
preload, IPC, window.api, dossiers du projet, où est quoi, données, userData, %APPDATA%, Microsoft Store, MSIX,
copie cachée, jaquettes disparues

**Fichiers :** [src/main/index.ts](../src/main/index.ts) · [src/main/ipc.ts](../src/main/ipc.ts) ·
[src/preload/index.ts](../src/preload/index.ts) · [src/preload/index.d.ts](../src/preload/index.d.ts) ·
[src/shared/ipc.ts](../src/shared/ipc.ts) · [src/shared/types.ts](../src/shared/types.ts) ·
[src/renderer/index.html](../src/renderer/index.html) · [src/renderer/src/main.tsx](../src/renderer/src/main.tsx) ·
[src/renderer/src/App.tsx](../src/renderer/src/App.tsx) · [src/renderer/src/components/Modal.tsx](../src/renderer/src/components/Modal.tsx) ·
[src/renderer/src/utils.ts](../src/renderer/src/utils.ts) · [src/renderer/src/styles.css](../src/renderer/src/styles.css) ·
[src/renderer/src/env.d.ts](../src/renderer/src/env.d.ts)

## En une phrase

Gamer Room est une appli **Electron** : une fenêtre qui affiche une page web (l'interface en React), reliée à un
programme Node.js qui, lui, a le droit de toucher au PC (fichiers, registre, fenêtres des autres programmes).

## Electron en 30 secondes

Une appli Electron, c'est **deux programmes qui tournent en même temps et se parlent** :

| Partie | Dossier | Ce qu'elle fait | A-t-elle accès au PC ? |
| --- | --- | --- | --- |
| **Processus principal** (*main*) | `src/main/` | Le « cerveau » : lit les jeux, lance les jeux, gère les fenêtres Windows | ✅ Oui, à tout |
| **Interface** (*renderer*) | `src/renderer/` | Ce que le joueur voit : l'étagère, les menus (en React) | ❌ Non, comme une page web |
| **Pont** (*preload*) | `src/preload/` | La liste précise de ce que l'interface a le droit de demander au cerveau | — |

Pourquoi séparer ? Pour la **sécurité** : si l'interface avait accès à tout le PC, une faille dans une page
(une jaquette piégée, par exemple) pourrait faire n'importe quoi. Là, l'interface ne peut que **demander**, et le
cerveau vérifie.

```mermaid
flowchart LR
    subgraph Interface["Interface (renderer, React)"]
        UI["Étagère, menus,<br/>fenêtres de Gamer Room"]
    end
    subgraph Pont["Pont (preload)"]
        API["window.api<br/>(liste des demandes permises)"]
    end
    subgraph Cerveau["Processus principal (main, Node.js)"]
        IPC["ipc.ts<br/>(reçoit les demandes)"]
        MOD["Modules : library, gameLauncher,<br/>windowManager, pcGames…"]
    end
    PC[("Le PC : fichiers,<br/>registre, fenêtres")]
    UI -- "demande" --> API -- "IPC" --> IPC --> MOD --> PC
    MOD -- "réponse" --> UI
```

## Comment l'interface demande quelque chose au cerveau (l'IPC)

**IPC** veut dire « communication entre processus ». Chaque demande possible a un **nom de canal**, et passe par
4 fichiers. Exemple avec la liste des jeux du PC :

1. [src/shared/ipc.ts](../src/shared/ipc.ts) : le nom du canal (`pcListGames`), partagé par les deux côtés.
2. [src/main/ipc.ts](../src/main/ipc.ts) : le cerveau dit « quand on me demande `pcListGames`, j'appelle
   `listPcGames()` ».
3. [src/preload/index.ts](../src/preload/index.ts) : le pont expose `window.api.pcListGames()` à l'interface.
4. L'interface ([PcImport.tsx](../src/renderer/src/components/PcImport.tsx)) appelle `window.api.pcListGames()` et
   reçoit la réponse.

Pour ajouter une nouvelle demande, on suit toujours ces 4 étapes dans cet ordre.

::: tip Bon à savoir
L'interface n'envoie jamais de chemins de fichiers au cerveau, seulement des identifiants (un numéro de jeu,
une clé). Le cerveau retrouve lui-même les chemins. Encore une question de sécurité.
:::

## Les fenêtres de Gamer Room

Le même code React affiche plusieurs fenêtres différentes :

| Fenêtre | Rôle | Code |
| --- | --- | --- |
| **Hub** | L'étagère de jeux, plein écran | [hub.ts](../src/main/hub.ts), [App.tsx](../src/renderer/src/App.tsx) |
| **Rideau** | Écran qui couvre tout pendant les passages hub ↔ jeu | [curtain.ts](../src/main/curtain.ts), [CurtainApp.tsx](../src/renderer/src/components/CurtainApp.tsx) |
| **Voile du plein écran** | Fenêtre transparente (page à part, sans React) : le hub qui grandit ou rétrécit (F11) | [hubZoom.ts](../src/main/hubZoom.ts), [zoom.ts](../src/renderer/src/hubZoom/zoom.ts) |
| **Menu sur le côté** | Le [menu en jeu](./fonctionnalites/menu-en-jeu.md), par-dessus un jeu (appui long sur le bouton Xbox / PS) ; dans le hub aussi (☰, touche `M`) | [gameOverlay.ts](../src/main/gameOverlay.ts), [GameOverlay.tsx](../src/renderer/src/components/GameOverlay.tsx) |
| **Notification** | La petite carte en haut à droite, par-dessus un jeu : un ami appelle, un jeu est installé | [toastWindow.ts](../src/main/toastWindow.ts), [ToastWindow.tsx](../src/renderer/src/components/ToastWindow.tsx) |

## Où est quoi dans le code

| Dossier / fichier | Contenu |
| --- | --- |
| `src/main/` | Le processus principal. **Un fichier = une responsabilité** (chaque fichier commence par un commentaire qui dit son rôle) |
| `src/main/social/` | Amis et partie vocale : identité, liste d'amis, messages par Nostr, fenêtre cachée de la voix |
| `src/main/account/` | Le [compte Gamer Room](./fonctionnalites/compte-gamer-room.md) (facultatif) : le coffre de la clé des amis, fermé sur le PC, et la connexion de ce PC |
| `src/main/carnet/` | Le [carnet de jeux](./fonctionnalites/carnet.md) : nos notes et nos avis, la copie du carnet de chaque ami |
| `src/main/clips/` | Les [clips](./fonctionnalites/clips.md) : la fenêtre cachée qui filme la partie (`#clips`), et les clips rangés sur le PC |
| `src/main/film/` | Les [animations de lancement](./fonctionnalites/animations-de-lancement.md) au choix : le passage de l'image entre le hub, le rideau et le jeu |
| `src/main/pcGames/` | Les launchers autres que Steam : trouver leurs jeux, les lancer, suivre leurs installations |
| `src/main/installCard/` | La [carte « Installer »](./fonctionnalites/installations.md) : le miroir de la boîte du magasin, cachée derrière |
| `src/main/questionCard/` | Les petites questions des magasins, [posées par Gamer Room](./fonctionnalites/panneau-des-fenetres.md#les-petites-questions-des-magasins) |
| `src/main/windowReader/` | Le petit programme à part qui [lit une fenêtre](./fonctionnalites/panneau-des-fenetres.md#lire-une-petite-fenetre) d'un magasin et appuie sur ses boutons |
| `src/main/downloads/` | Où en sont les téléchargements de tous les magasins (un fichier par magasin), le bouton de Steam (mettre à jour, mettre en pause), et la notification à la fin |
| `src/main/shop/` | Le Magasin : listes de jeux à acheter, fiche d'un jeu et ses prix (Steam, GOG, DLCompare, Instant Gaming, CheapShark) |
| `src/main/windowManager.ts` | **Tout** le code qui parle à Windows (fenêtres, processus, manettes, barre des tâches) |
| `src/preload/` | Le pont : `index.ts` (les fonctions de `window.api`) et `index.d.ts` (leurs types, pour l'interface) |
| `src/renderer/index.html` | La page HTML de départ de l'interface |
| `src/renderer/src/main.tsx` | Le point d'entrée React : affiche le hub, le rideau (`#curtain`), le menu sur le côté (`#overlay`), l'enregistreur des clips (`#clips`)… selon l'adresse |
| `src/renderer/src/App.tsx` | Le hub : l'étagère, la barre du haut, les pages, les fenêtres (Rechercher, Ajouter un jeu…). Celui des trois [DA de test](./fonctionnalites/da-cinema-et-pop.md) est dans `AppConsole.tsx` |
| `src/renderer/src/components/` | Les morceaux d'interface. `Modal.tsx` = le cadre commun de toutes les fenêtres |
| `src/renderer/src/floors/` | Le [menu sous le hub et le bandeau](./fonctionnalites/etages-du-hub.md) : un fichier par ligne du menu |
| `src/renderer/src/pages/` | Le Carnet et le Magasin, [à côté des jeux](./fonctionnalites/pages-du-hub.md) (LT / RT) |
| `src/renderer/src/fullpage/` | Les [pages en plein écran](./fonctionnalites/pages-en-plein-ecran.md) : Musique, Amis, Son, Paramètres, les réglages d'un jeu… |
| `src/renderer/src/panels/` | Ce qu'il y a **dans** ces pages. Le menu sur le côté montre les mêmes, en plus étroit : rien n'est écrit deux fois |
| `src/renderer/src/input/` | Clavier, manette, molette, glisser |
| `src/renderer/src/shelf3d/` | L'étagère 3D (WebGL) |
| `src/renderer/src/downloads/` | Les téléchargements à l'écran : leurs textes, la case du bandeau, la carte « Mise à jour », la notification « Installé » |
| `src/renderer/src/film/` | Les mêmes [animations](./fonctionnalites/animations-de-lancement.md), dessinées : `styles/` (une par fichier), `hub/` et `curtain/` (chaque fenêtre) |
| `src/renderer/src/gamemenu/` | Le [menu sur le côté](./fonctionnalites/menu-en-jeu.md) de la DA principale, en jeu et dans le hub : « Le volet », « Un seul trait », « Personnaliser », et le [lecteur de musique](./fonctionnalites/lecteur-en-jeu.md) (`player/`) |
| `src/renderer/src/firstRun/` | Le [premier démarrage](./fonctionnalites/premier-demarrage.md) : les écrans juste après l'installation |
| `src/renderer/src/styles.css` | Tout le style de l'interface (couleurs, tailles, animations) |
| `src/renderer/src/utils.ts` | Petites fonctions de l'interface (ex. raccourcir un message d'erreur, faire plusieurs tâches à la fois) |
| `src/shared/` | Ce qui sert aux deux côtés : les types (`types.ts`), les noms des canaux IPC (`ipc.ts`), des règles communes |
| `src/shared/i18n/` | Les [langues](./fonctionnalites/langues.md) : la fonction `t('…')` et un fichier de traductions par langue |
| `server/` | Nos deux petits serveurs chez Cloudflare, mis en ligne à part : les [jaquettes](./fonctionnalites/serveur-des-jaquettes.md) et les [comptes](./fonctionnalites/compte-gamer-room.md) |
| `docs/` | Cette documentation |
| `build/`, `scripts/` | L'icône de l'appli, de petits scripts (icône, rappel de documentation, vérification des traductions) |

## Où sont rangées les données

Pas de base de données : de simples fichiers dans le dossier de l'appli sur chaque PC,
`%APPDATA%\Gamer Room\` :

| Fichier / dossier | Contenu |
| --- | --- |
| `library.json` | La liste des jeux ajoutés (nom, .exe, jaquette, temps de jeu…) |
| `settings.json` | Les paramètres, dont la **clé SteamGridDB** (⚠️ jamais dans Git) |
| `account.json` | La connexion de ce PC au [compte Gamer Room](./fonctionnalites/compte-gamer-room.md) : jeton et clé du coffre chiffrés par Windows (⚠️ jamais dans Git) |
| `covers/` | Les jaquettes téléchargées (et les jaquettes carrées de la DA Pop) |
| `square-covers.json` | Quelle jaquette carrée va avec quel jeu (DA Pop, `squareCover.ts`) |
| `carnet.json` | Le [carnet de jeux](./fonctionnalites/carnet.md) : notes, avis, journal, jeux de chevet |
| `carnet-amis.json` | La copie du carnet de chaque ami (reçue par les messages chiffrés des amis) |
| `carnet-public.json` | Ce que notre carnet public a déjà envoyé aux relais (pour ne renvoyer que ce qui change) |
| `carnet-public-cache.json` | Les carnets publics lus sur les relais (amis publics, « Tout le monde », réactions) |
| `clips/` | Les [clips](./fonctionnalites/clips.md) : une vidéo `.webm` et une image `.jpg` par clip |
| `clips.json` | La liste des clips (quel jeu, quand, quel passage de la vidéo jouer) |
| `game-info/` | Les fiches de jeux gardées 7 jours (Steam, Wikipédia) |
| `lecteur-web/` | Le profil du navigateur à part de Spotify et Apple Music sur le web (leur connexion, [Musique et vocal](./fonctionnalites/musique-et-vocal.md)) : ⚠️ jamais dans Git |
| `spotify-auth.json` | Connexion à l'API Spotify, chiffrée par Windows (seulement si l'appli Gamer Room est inscrite chez Spotify) |
| `ludusavi/` | La liste de Ludusavi (où chaque jeu range ses parties) et les jeux de la bibliothèque qui y sont ([Sauvegardes](./fonctionnalites/sauvegardes.md)) |
| `sauvegardes-dossiers.json` | Le dossier des copies de chaque jeu (les anciens `sauvegardes-joueurs.json`, `-en-place.json`, `-retours.json` ne sont plus lus) |

Les **copies de sauvegarde** elles-mêmes ne sont pas là : elles sont dans `Documents\Gamer Room\Sauvegardes\` (on les
retrouve, et elles restent si on désinstalle Gamer Room).

::: danger Piège : Claude installé depuis le Microsoft Store
Pour les applis du Store, Windows **redirige en cachette** ce que leurs programmes écrivent dans `%APPDATA%` vers
une copie : `%LOCALAPPDATA%\Packages\Claude_…\LocalCache\Roaming\Gamer Room\`. Si Claude lance Gamer Room avec ses
outils internes (pour un test), l'appli lit et écrit dans **cette copie**, pas dans ton vrai dossier. Résultat le
29/11 chez Luca (ticket #36) : deux bibliothèques différentes, et les jaquettes téléchargées pendant les sessions de
Claude « disparues » quand on lançait l'appli soi-même (elles étaient dans la copie).

La règle (dans `CLAUDE.md`) : Gamer Room se lance **toujours** depuis un terminal (`npm.cmd run dev`), le sien ou
l'onglet **Terminal** de Claude Code (qui tourne hors de cette redirection), jamais par les commandes internes de
Claude. Piège en plus : les outils de Claude voient la copie à la place du vrai fichier, même pour lire. Pour savoir
ce que contient vraiment `%APPDATA%\Gamer Room`, il faut lancer la lecture depuis l'onglet Terminal.
:::

## La vie d'un jeu dans Gamer Room

```mermaid
flowchart TD
    A["1. Ajout<br/>(« Ajouter un jeu », ou à la main)"] --> B["2. Jaquette<br/>(SteamGridDB)"]
    B --> C["3. Sur l'étagère"]
    C --> D["4. Lancement<br/>rideau → launcher → jeu trouvé"]
    D --> E["5. Plein écran sans bordure<br/>(windowManager.ts)"]
    E --> F["6. Partie<br/>temps de jeu compté, hub caché"]
    F --> G["7. Fin du jeu<br/>rideau → retour au hub"]
    G --> C
```

1. **Ajout** : voir [Détection des jeux du PC](./fonctionnalites/detection-des-jeux-du-pc.md).
2. **Jaquette** : cherchée chez SteamGridDB ([steamgriddb.ts](../src/main/steamgriddb.ts)), gardée dans `covers/`.
3. **Étagère** : dessinée en 3D avec WebGL ([shelf3d/](../src/renderer/src/shelf3d/ShelfScene.ts)).
4. **Lancement** : [gameLauncher.ts](../src/main/gameLauncher.ts) démarre le jeu (directement ou par son launcher),
   puis cherche sa fenêtre pendant 30 s maximum.
5. **Plein écran** : [windowManager.ts](../src/main/windowManager.ts) parle à Windows pour enlever les bordures
   de la fenêtre du jeu.
6. **Partie** : [playtimeTracker.ts](../src/main/playtimeTracker.ts) compte le temps de jeu.
7. **Retour** : quand le jeu se ferme, le rideau revient, puis le hub réapparaît dessous.

## Ce qui tourne tout le temps en arrière-plan

Au démarrage, [index.ts](../src/main/index.ts) lance plusieurs **suivis** qui regardent le PC à intervalle
régulier :

- installé / pas installé, pour Steam, Epic, Battle.net et Riot (toutes les 5 à 10 s) ;
- où en sont leurs téléchargements (chaque seconde quand il se passe quelque chose, toutes les 5 s sinon) ;
- le temps de jeu (toutes les 10 s) ;
- le bouton Xbox / PS de la manette, même quand le hub est caché.

::: warning Règle importante
Le cerveau gère aussi la souris et le clavier de l'interface. S'il est occupé, l'appli se fige. Dans ces suivis,
on n'utilise donc **jamais** de commande qui bloque (voir `CLAUDE.md`, « Processus principal = souris et clavier »).
:::

## Comment l'appli arrive chez les joueurs

1. On pousse un **tag** de version (ex. `v0.2.0`) sur GitHub.
2. Une **GitHub Action** ([release.yml](../.github/workflows/release.yml)) fabrique l'installateur et le publie
   dans une *Release*.
3. Les Gamer Room déjà installés voient la nouvelle version ([updater.ts](../src/main/updater.ts)) et proposent
   la mise à jour.

## Pour aller plus loin

- [Glossaire](./glossaire.md) pour les mots techniques.
- [CLAUDE.md](../CLAUDE.md) : les règles du projet et les « points fragiles », en court (écrit pour Claude ; le pourquoi est dans ces pages).
