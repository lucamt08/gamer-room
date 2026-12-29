# Installer un jeu et suivre les téléchargements

**Mots-clés :** installer, carte Installer, miroir, choisir le disque, disque C, disque D, changer de dossier, Autre dossier…,
raccourci sur le bureau, non installé, téléchargement, download, pourcentage, barre de progression, Installation… %,
temps qui reste, en pause, en attente, Préparation…, Finalisation…, notification, Installé prêt à jouer, désinstallé, mise à
jour, Mise à jour à faire, Mettre à jour et jouer, Jouer sans mettre à jour, Mettre en pause, Reprendre, À jour prêt à jouer,
steam://install, appmanifest, queue.json, product.db, Riot, Battle.net, Epic, taille du jeu, Go

**Fichiers :**
[install.ts](../../src/shared/install.ts) ·
[storeCard.ts](../../src/main/installCard/storeCard.ts) ·
[storeRules.ts](../../src/main/installCard/storeRules.ts) ·
[storeBoxes.ts](../../src/main/installCard/storeBoxes.ts) ·
[riotBox.ts](../../src/main/installCard/riotBox.ts) ·
[battleNetBox.ts](../../src/main/installCard/battleNetBox.ts) ·
[storeDoor.ts](../../src/main/installCard/storeDoor.ts) ·
[storeWords.ts](../../src/main/installCard/storeWords.ts) ·
[boxGame.ts](../../src/main/installCard/boxGame.ts) ·
[answerBox.ts](../../src/main/installCard/answerBox.ts) ·
[places.ts](../../src/main/installCard/places.ts) ·
[chosenDrive.ts](../../src/main/installCard/chosenDrive.ts) ·
[folders.ts](../../src/main/installCard/folders.ts) ·
[createdFolders.ts](../../src/main/installCard/createdFolders.ts) ·
[InstallCard.tsx](../../src/renderer/src/components/InstallCard.tsx) ·
[FolderPicker.tsx](../../src/renderer/src/components/FolderPicker.tsx) ·
[installCard.css](../../src/renderer/src/components/installCard.css) ·
[useInstall.ts](../../src/renderer/src/components/useInstall.ts) ·
[storeStatus.ts](../../src/renderer/src/components/storeStatus.ts) ·
[steamInstalls.ts](../../src/main/steamInstalls.ts) ·
[steamLibrary.ts](../../src/main/steamLibrary.ts) ·
[epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts) ·
[battleNetInstalls.ts](../../src/main/pcGames/battleNetInstalls.ts) ·
[riotInstalls.ts](../../src/main/pcGames/riotInstalls.ts) ·
[downloads.ts (types)](../../src/shared/downloads.ts) ·
[downloads.ts](../../src/main/downloads/downloads.ts) ·
[storeDownload.ts](../../src/main/downloads/storeDownload.ts) ·
[steamDownloads.ts](../../src/main/downloads/steamDownloads.ts) ·
[steamDownloadEstimate.ts](../../src/main/steamDownloadEstimate.ts) ·
[steamDownloadLog.ts](../../src/main/steamDownloadLog.ts) ·
[epicDownloads.ts](../../src/main/downloads/epicDownloads.ts) ·
[battleNetDownloads.ts](../../src/main/downloads/battleNetDownloads.ts) ·
[riotDownloads.ts](../../src/main/downloads/riotDownloads.ts) ·
[diskWrites.ts](../../src/main/downloads/diskWrites.ts) ·
[logTail.ts](../../src/main/downloads/logTail.ts) ·
[storeProcess.ts](../../src/main/downloads/storeProcess.ts) ·
[downloadMeter.ts](../../src/main/downloads/downloadMeter.ts) ·
[openStoreDownloads.ts](../../src/main/downloads/openStoreDownloads.ts) ·
[steamButton.ts](../../src/main/downloads/steamButton.ts) ·
[installedNotice.ts](../../src/main/downloads/installedNotice.ts) ·
[UpdateCard.tsx](../../src/renderer/src/downloads/UpdateCard.tsx) ·
[updateCard.css](../../src/renderer/src/downloads/updateCard.css) ·
[useUpdateCard.ts](../../src/renderer/src/downloads/useUpdateCard.ts) ·
[useDownloads.ts](../../src/renderer/src/downloads/useDownloads.ts) ·
[downloadTexts.ts](../../src/renderer/src/downloads/downloadTexts.ts) ·
[downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts) (le pourcentage, dans le bandeau) ·
[DownloadsPage.tsx](../../src/renderer/src/fullpage/DownloadsPage.tsx) (la page « Téléchargements ») ·
[HubNotices.tsx](../../src/renderer/src/downloads/HubNotices.tsx) ·
[InstalledToast.tsx](../../src/renderer/src/downloads/InstalledToast.tsx) ·
[installedToast.css](../../src/renderer/src/downloads/installedToast.css) ·
[gameSizes.ts](../../src/main/gameSizes.ts) ·
[folderSize.ts](../../src/main/folderSize.ts) ·
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

« Installer » ouvre une **carte de Gamer Room** où l'on choisit le disque et les raccourcis ; chaque choix est fait tout de
suite dans la **vraie** boîte du magasin, cachée derrière. Le magasin télécharge, et Gamer Room **suit** l'avancement
jusqu'à « Installé, prêt à jouer ». Il ne télécharge **rien lui-même**.

## Ce que voit le joueur

**Avant.** Une boîte grisée avec le badge « NON INSTALLÉ », et le bouton « Installer ».

**La carte.** Dès le clic, le hub devient flou et la carte apparaît, avec la jaquette et le nom du jeu :

- d'abord « Steam prépare l'installation… » (ou « Steam démarre… » s'il était fermé), sans rien à choisir encore ;
- puis la taille (« 34,1 Go à télécharger · 78,2 Go sur le disque »), les **disques** avec leur place libre, le
  **dossier** (Epic, Riot, Battle.net), les **cases** (raccourci sur le bureau…) et ce que le magasin tient à dire (Riot
  installe aussi son anti-triche) ;
- trois boutons : « Installer », « Annuler », et « Voir la fenêtre de Steam » pour retrouver la vraie.

Pas assez de place sur un disque : « Il manque 12 Go ». Un choix que le magasin n'accepte pas : « Refusé par Steam », et la
carte montre ce qui est **vraiment** choisi. « Autre dossier… » ouvre les dossiers du PC dans Gamer Room, à la manette
comme à la souris.

**Pendant.** L'avancement se voit partout où est le jeu :

| Où | Quoi |
| --- | --- |
| Le bouton du jeu | « Ouverture de Steam… », « Préparation… », « En attente », « En pause à 42 % », « Installation 42 % », « Finalisation… » |
| Sous le jeu | « 33,6 Go sur 78,2 Go » et « Encore 12 min » |
| La boîte sur l'étagère | Ses couleurs **montent** avec le téléchargement, avec le pourcentage ([L'étagère](./etagere-3d.md)) |
| Le [bandeau](./etages-du-hub.md) du haut | « 42 % », avec une flèche dans un anneau qui se remplit ; là seulement quand un jeu arrive. Un clic ouvre la page **« Téléchargements »** : chaque jeu, sa jauge, le temps qui reste |
| Le [volet](./menu-en-jeu.md), à gauche | « Téléchargements ». Dans le hub, là tout seul dès qu'un jeu arrive ; en jeu, à ajouter avec « Personnaliser » |

Un clic sur « Installation 42 % », ou sur un jeu de la page « Téléchargements » : pour un jeu **Steam**, une petite carte de
Gamer Room, avec « Mettre en pause » (ou « Reprendre »). Pour les autres magasins, leur fenêtre s'ouvre dans le [panneau](./panneau-des-fenetres.md) : Gamer Room ne sait
pas les commander.

**À la fin.** Une petite notification, « Installé, prêt à jouer », glisse en haut à droite. Dans le hub, ou par-dessus le
jeu si on joue à autre chose. Un clic mène au jeu.

Un jeu désinstallé dans son launcher repasse en « Non installé », et **ses heures de jeu restent affichées**.

### Les mises à jour

Une mise à jour attend un jeu ? C'est écrit **avant** de le lancer, sous son nom : « Mise à jour à faire (1,2 Go) ». « Jouer »
ouvre alors une carte, qui la **propose** :

| Où elle en est | Les choix |
| --- | --- |
| À faire | « Mettre à jour et jouer » · « Mettre à jour » (en restant dans le hub), ou « Jouer sans mettre à jour » si c'est possible · « Plus tard » |
| En route | « Jouer dès que c'est prêt » · « Jouer sans attendre » si c'est possible · « Mettre en pause » |
| En pause, déjà commencée | « Reprendre et jouer » · « Reprendre », ou « Jouer sans mettre à jour » si c'est possible |
| Finie | « Jouer » |

« Voir la fenêtre de Steam » est toujours là aussi.

- **Pendant qu'elle se fait**, sur l'écran de chargement : « Steam met le jeu à jour… 42 % ». **B** ramène au hub, et **elle
  continue** (« Hades : la mise à jour continue »).
- **À la fin**, la notification « À jour, prêt à jouer ». Seulement si le joueur l'a demandée : Steam en fait beaucoup tout seul,
  ce serait du bruit.

## Comment ça marche

### Ce qu'on demande à chaque magasin

| Magasin | La demande | Sa boîte « Installer » |
| --- | --- | --- |
| **Steam** | Le lien `steam://install/<numéro>` | Une petite fenêtre à part |
| **Epic Games** | Son lien avec `action=install` | Une boîte au milieu de sa grande fenêtre |
| **Battle.net** | `Battle.net.exe --exec="launch <code>"` | S'ouvre sur la page du jeu : il faut appuyer sur son bouton « Installer » |
| **Riot Games** | Le Riot Client sur la page du jeu | Pareil : un bouton de la page l'ouvre |

Chez Battle.net et Riot, [storeDoor.ts](../../src/main/installCard/storeDoor.ts) appuie donc sur le bouton de la page (il
n'installe rien : il ouvre la boîte). Ce **même** bouton dit parfois « Jouer » ou « Mettre à jour » : Gamer Room le lit
d'abord, et n'appuie jamais dans ces cas-là.

### La carte est un miroir ([storeCard.ts](../../src/main/installCard/storeCard.ts))

```mermaid
sequenceDiagram
    actor J as Joueur
    participant C as Carte<br/>de Gamer Room
    participant B as Boîte du magasin<br/>(cachée derrière)

    J->>C: « Installer »
    C->>B: ouvre-toi
    B-->>C: disque C, raccourci coché, 78 Go
    C-->>J: montre la même chose
    J->>C: « Disque D »
    C->>B: choisit D
    B-->>C: c'est D, 78 Go
    C-->>J: D est choisi
    J->>C: « Installer »
    C->>B: relue une dernière fois,<br/>puis « Installer »
```

Quatre règles, toutes nées d'un essai raté (voir la
[décision 0070](../decisions/0070-carte-installer-miroir-du-magasin.md)) :

1. **Rien d'inventé.** Tant que la boîte n'est pas lue, la carte ne propose rien. La place des choix est gardée : ils
   arrivent en fondu, rien ne bouge.
2. **Un choix est fait tout de suite, puis relu.** La ligne « respire » pendant ce temps. La boîte est aussi relue
   toutes les 0,9 s : la carte suit si elle change.
3. **« Installer » seulement si la boîte dit la même chose que la carte.** Sinon le joueur reprend la main. Pas obéi
   après 2,5 s : un deuxième essai, pas plus.
4. **Annuler ferme aussi la boîte du magasin**, même si elle s'ouvre en retard.

**Lire la boîte** : Windows donne aux lecteurs d'écran ce qu'il y a dans une fenêtre
([UI Automation](../glossaire.md#ui-automation)), et Gamer Room s'en sert pour cette boîte-là seulement. Voir
[Le panneau des fenêtres](./panneau-des-fenetres.md#lire-une-petite-fenetre).

**La comprendre** : Steam existe en 30 langues, alors on ne cherche presque pas de mots. On regarde la **forme** : une
ligne avec « (D:) » est un disque, le bouton qui porte le même nom que la fenêtre est « Installer »…

| Magasin | Ce qui lui est particulier |
| --- | --- |
| **Steam** ([storeBoxes.ts](../../src/main/installCard/storeBoxes.ts)) | Il ne dit pas en mots quel disque est choisi : sa ligne est bleu vif. C'est regardé une fois, sur une photo ([chosenDrive.ts](../../src/main/installCard/chosenDrive.ts)) |
| **Epic** ([storeBoxes.ts](../../src/main/installCard/storeBoxes.ts)) | Un dossier, et « Parcourir » pour en changer. Il **empile** ses boîtes : annuler les referme toutes |
| **Riot** ([riotBox.ts](../../src/main/installCard/riotBox.ts)) | Il ajoute lui-même « Riot Games » au dossier choisi |
| **Battle.net** ([battleNetBox.ts](../../src/main/installCard/battleNetBox.ts)) | Ses éléments ont des noms (`buttonConfirm`…). Pas d'« Annuler » : on ferme sa petite fenêtre |

Pour Riot et Battle.net, quelques mots sont nécessaires (« Installer », « Jouez gratuitement »…) : ils sont dans
[storeWords.ts](../../src/main/installCard/storeWords.ts), pour toutes leurs langues. Un mot a changé ? On n'appuie sur
rien, et la vraie fenêtre est montrée.

### Le disque et le dossier

Epic, Riot et Battle.net n'écrivent qu'**un** dossier. Gamer Room propose quand même les autres disques du PC
([places.ts](../../src/main/installCard/places.ts)) : il leur donne le dossier où ils ont déjà des jeux, sinon un dossier à
leur nom (`D:\Epic Games`).

Pour changer, le magasin ouvre « Choisir un dossier » de Windows. Gamer Room la garde **invisible**, y écrit le
dossier choisi, et la valide ([answerBox.ts](../../src/main/installCard/answerBox.ts)). Un dossier créé pour ça est retiré
s'il reste vide ([createdFolders.ts](../../src/main/installCard/createdFolders.ts)).

### Quand la carte s'en va

- **Gamer Room ne comprend pas la boîte** (un bouton inconnu, un magasin qui a changé), ou elle demande autre chose (un
  contrat, une clé, se connecter) : la carte se met de côté et la **vraie fenêtre** la remplace. Le joueur a répondu ? La
  carte revient toute seule.
- **Une petite question** (« Ta manette n'est pas compatible… OK ») est posée par Gamer Room, dans la même allure : voir
  [Le panneau des fenêtres](./panneau-des-fenetres.md#les-petites-questions-des-magasins).
- **« Voir la fenêtre de Steam »** : la vraie, pour de bon.

### Quand l'éditeur a son propre launcher

Certains jeux d'un magasin s'installent par le **launcher de leur éditeur**. Ex. For Honor acheté sur Epic : Epic ouvre
**Ubisoft Connect** (et son installateur s'il n'est pas sur le PC). Pas de carte alors : les vraies fenêtres, dans le
panneau ([launcherEmbed.ts](../../src/main/launcherEmbed.ts), `installWindowsOf`), par une règle générale, sans liste de
jeux : une fenêtre d'un launcher d'éditeur connu (Ubisoft Connect, EA app… voir
[knownLaunchers.ts](../../src/main/knownLaunchers.ts)), même déjà ouverte avant le clic, ou d'un programme **démarré
par le magasin** depuis le clic. (Les fenêtres d'Ubisoft déjà ouvertes étaient d'abord ignorées : elles restaient
par-dessus le panneau.)

Le joueur ne doit voir que **la bonne fenêtre**, pas tout ce qui défile avant :

- la fenêtre d'**Epic** n'est montrée qu'avec sa boîte : sans elle, Epic charge, ou passe la main à l'éditeur ;
- le **launcher de l'éditeur** n'est montré que sur sa fenêtre qui porte le **nom du jeu** (« Installation de For Honor en
  cours »). Avant elle, Ubisoft Connect montre un écran de chargement de la même taille et du même style : seul le
  titre les distingue, et le nom du jeu marche dans toutes les langues ;
- quand un autre programme prend le relais, la première fenêtre s'efface, et la suivante apparaît à sa place ;
- filet de sécurité : au bout de 15 s (30 s pour le launcher d'un éditeur, 40 s pour un magasin qui démarre et se met
  peut-être à jour), ce qui est là est montré quand même.

À la fermeture du panneau, un installateur n'est jamais fermé (ça annulerait son installation) : il continue derrière.

### Installé, pas installé : les suivis

Démarrés au lancement de l'appli ([index.ts](../../src/main/index.ts)) :

| Suivi | Toutes les | Ce qu'il relit |
| --- | --- | --- |
| [steamInstalls.ts](../../src/main/steamInstalls.ts) | 5 s | Les fichiers `appmanifest_<jeu>.acf` de Steam |
| [epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts) | 10 s | `installations.jsonl` (nouveau launcher) et les fichiers `.item` (ancien) |
| [battleNetInstalls.ts](../../src/main/pcGames/battleNetInstalls.ts) | 10 s | `product.db` de Battle.net |
| [riotInstalls.ts](../../src/main/pcGames/riotInstalls.ts) | 10 s | Les fichiers de Riot + le registre |

Dès qu'un téléchargement se termine, le suivi du magasin est refait **tout de suite** : on n'attend pas son tour.

### Où en est le téléchargement ([downloads.ts](../../src/main/downloads/downloads.ts))

Chaque seconde quand il se passe quelque chose, toutes les 5 s sinon. Tout ce que le magasin télécharge est vu, même ce
qui a été commencé **sans** Gamer Room. Chaque magasin le raconte à sa façon :

| Magasin | Quels jeux, et dans quel état | Combien |
| --- | --- | --- |
| **Steam** | `appmanifest`, et son journal (`content_log.txt`) : en route, en attente, en pause | Estimé en direct (voir plus bas) |
| **Epic** | Son journal et sa file d'attente (`queue.json`) | Estimé : ce qui est dans le dossier + ce qu'il écrit sur le disque, comparé à la place du jeu. 99 % au plus |
| **Battle.net** | `product.db` ; en pause aussi si `Agent.exe`, le programme qui télécharge, est fermé | `product.db` dit combien il reste |
| **Riot** | Son journal | Son journal |

Les journaux des launchers contiennent des identifiants : Gamer Room ne lit que les lignes utiles, et n'en recopie rien.

### Le pourcentage Steam en direct ([steamDownloadEstimate.ts](../../src/main/steamDownloadEstimate.ts))

**Le problème** : Steam écrit l'avancement dans son fichier `.acf`… mais seulement de temps en temps (au début, en
pause, à la fin). Gamer Room restait bloqué à « 0 % » alors que Steam téléchargeait à pleine vitesse.

**La solution** : Windows compte tout ce que `steam.exe` **écrit sur le disque** (le compteur du Gestionnaire des
tâches). Pendant un téléchargement, c'est presque uniquement le jeu qui arrive. Donc :

> avancement ≈ dernière valeur écrite par Steam + octets écrits par `steam.exe` depuis

Dès que Steam réécrit son fichier, on repart de sa valeur : l'estimation ne dérive jamais longtemps. Si Gamer Room
démarre en plein téléchargement, le point de départ est lu dans le journal de Steam.

### Le temps qui reste ([downloadMeter.ts](../../src/main/downloads/downloadMeter.ts))

Un temps qui change à chaque seconde (« 12 min », « 14 min », « 11 min ») inquiète pour rien. La vitesse est donc une
moyenne sur 30 s, l'**heure de fin** est lissée, et le temps affiché est arrondi. Rien n'est affiché pendant les 8
premières secondes, ni quand plus rien n'arrive.

### Une mise à jour qui attend n'est pas un téléchargement

Steam garde souvent une dizaine de jeux « à mettre à jour, 0 % » pour plus tard. Montrés avec les téléchargements, ils
rempliraient le hub de jauges vides. Chaque téléchargement porte donc deux indications
([types](../../src/shared/downloads.ts)) :

- `quiet` : elle attend, et le joueur n'a rien demandé. Elle est dite **sous son jeu**, jamais dans les listes de
  téléchargements ni dans le bandeau ;
- `playable` : on peut jouer tout de suite, tel quel. Vrai pour un jeu Steam que Gamer Room lance **directement** par son
  `.exe` ; pour les autres, c'est Steam qui le lance, et il fait toujours la mise à jour d'abord.

### Mettre en route, mettre en pause ([steamButton.ts](../../src/main/downloads/steamButton.ts))

Steam a un lien pour installer un jeu, aucun pour le mettre à jour ou en pause. **Seul le gros bouton de la page du jeu** le fait.
Gamer Room appuie donc dessus à la place du joueur :

1. il ouvre la page du jeu dans Steam, **derrière** Gamer Room ;
2. il y cherche le bouton (« Mettre à jour », « Mettre en pause »…, dans toutes les langues de Steam,
   [storeWords.ts](../../src/main/installCard/storeWords.ts)), et n'appuie que si le **nom du jeu** est écrit sur la même ligne :
   jamais sur la page d'un autre ;
3. il vérifie dans le **journal de Steam** que c'est fait, puis range la fenêtre comme il l'a trouvée.

La carte attend pendant ce temps (« Demandé à Steam… »). Steam ne répond pas en 10 secondes (45 s'il faut d'abord le démarrer) ?
Sa **vraie page** s'ouvre dans le panneau, et c'est le joueur qui appuie.

« Mettre à jour et jouer » ([gameLauncher.ts](../../src/main/gameLauncher.ts), `updateBySteam`) : un jeu lancé par Steam est
simplement lancé, Steam finit la mise à jour d'abord. Un jeu lancé directement par son `.exe` démarrerait tel quel : Gamer Room
attend donc que Steam ait fini. Pourquoi ce choix : [décision 0071](../decisions/0071-mise-a-jour-proposee-avant-de-jouer.md).

### La notification ([installedNotice.ts](../../src/main/downloads/installedNotice.ts))

Elle se montre là où regarde le joueur : dans le hub s'il est devant, sinon par-dessus le jeu, sans jamais lui prendre la
main. Pendant le lancement d'un jeu, elle attend (l'écran de chargement la cacherait). Par-dessus un jeu, elle partage sa
fenêtre avec celle de la [partie vocale](./amis-et-partie-vocale.md), qui passe devant.

### La taille des jeux ([gameSizes.ts](../../src/main/gameSizes.ts))

- Jeux Steam : la taille vient des fichiers de Steam.
- Autres jeux : on additionne la taille des fichiers de leur dossier, **en arrière-plan**, un jeu après l'autre,
  au plus une fois par jour, 20 s après le démarrage.
- Jamais pour un dossier système (ex. `C:\Windows` pour le Bloc-notes) : ce ne serait pas la taille du jeu.

## Pièges et choses à savoir

::: warning Jamais de commande bloquante dans un suivi
Ces suivis tournent en boucle dans le processus principal, qui gère aussi la souris et le clavier. Une commande
bloquante (`execFileSync`, `reg query … /s` sur un gros arbre) fige toute l'appli à chaque tour. Exemple corrigé :
le suivi Riot figeait l'appli 2 s toutes les 10 s. Utiliser les versions `…Async` de
[registry.ts](../../src/main/pcGames/registry.ts). Même la liste des programmes ouverts est trop lente pour être refaite
chaque seconde : [storeProcess.ts](../../src/main/downloads/storeProcess.ts) la garde 5 s.
:::

- **« Pas fini » chez Epic ne veut rien dire tout seul.** World War Z, abandonné trois semaines plus tôt, « se
  téléchargeait » à 2 % dans Gamer Room. Un jeu n'est en route que si le **journal** d'Epic ou sa file d'attente le
  disent, ou si on vient de le demander.
- **Epic ajoute une ligne à chaque étape** dans `installations.jsonl`, sans effacer les anciennes : seule la **dernière**
  ligne d'un jeu dit vrai.
- **Le programme d'un jeu Riot arrive bien avant la fin** : le jeu n'est pas « installé » tant que Riot le télécharge.
- **Steam note « dernière partie : maintenant » en installant un jeu** : il disait « Joué aujourd'hui » à peine
  installé (voir [Temps de jeu](./temps-de-jeu.md)).
- **Steam réécrit ses fichiers sans arrêt pendant un téléchargement.** Lu pile à ce moment-là, un fichier est vide : le jeu
  passait pour « pas installé », ou sa mise à jour pour finie. Sa dernière bonne lecture compte donc encore 1,5 s
  (`REWRITE_MS`, [steamLibrary.ts](../../src/main/steamLibrary.ts)).
- **Riot compte de 0 à 1, ou de 0 à 100 ?** Son journal ne le dit pas. Tant qu'on ne sait pas : pas de pourcentage.
- **Un A pressé trop vite ne valide rien** : 450 ms après l'arrivée de la carte, puis des choix (`GRACE_MS`). Il visait
  autre chose.
- **Un refus ne change jamais la taille de la carte** : les boutons bougeraient sous le doigt du joueur.
- **« The Witcher 3 » et « The Witcher 3: Wild Hunt » sont le même jeu, pas « Hades » et « Hades II »** : c'est
  [boxGame.ts](../../src/main/installCard/boxGame.ts) qui vérifie que la boîte ouverte est bien celle du jeu demandé.
- **`mkdir` de Node répond parfois en `\\?\C:\…`** : le même dossier, écrit autrement. À remettre en forme avant de le
  comparer.
- **Un magasin change sa boîte ?** La carte se retire toute seule (deux fois de suite : plus de carte pour ce magasin
  jusqu'au redémarrage), et le Terminal le dit. Les règles sont à corriger dans `src/main/installCard/`.
- **Retour au hub pendant une mise à jour** : Steam a déjà reçu l'ordre de lancer le jeu, et le ferait tout seul à la fin. La
  [garde d'après annulation](./lancement-d-un-jeu.md#annuler-un-lancement-annule-veut-dire-annule-cancelguard-ts) l'en empêche,
  même des heures plus tard.
- Steam ne télécharge **qu'un jeu à la fois** : seul celui dont il s'occupe profite de l'estimation en direct.

### Ce qui a été essayé en vrai

Isaac a essayé la carte avec les vrais Steam, Epic, Riot et Battle.net (décembre 2026) : la boîte lue, les choix, les
cases, l'annulation, et de vrais téléchargements par Steam et par Epic. **Seulement sur de faux magasins** : un choix
refusé, un contrat ou une clé demandés après « Installer », le pourcentage pendant un téléchargement de Riot ou de
Battle.net, et la carte « Mise à jour » avec le bouton de Steam (mettre à jour, mettre en pause).

Pour essayer sans rien installer : la variable `GAMER_ROOM_SANS_INSTALLER=1`, avec le profil de test. « Installer »
appuie alors sur « Annuler » dans la boîte du magasin ([Le robot testeur](../robot-testeur.md)).

## Pour aller plus loin

- Les décisions : [0071 · Une mise à jour est proposée](../decisions/0071-mise-a-jour-proposee-avant-de-jouer.md) ·
  [0070 · La carte, miroir du magasin](../decisions/0070-carte-installer-miroir-du-magasin.md) ·
  [0054 · Une seule fenêtre, la bonne](../decisions/0054-une-seule-fenetre-pour-installer.md) ·
  [0008 · Lire les fichiers des launchers](../decisions/0008-lire-les-fichiers-des-launchers.md)
- [Détection des jeux du PC](./detection-des-jeux-du-pc.md) : d'où viennent les jeux « non installés ».
- [Panneau des fenêtres](./panneau-des-fenetres.md) : la vraie fenêtre, les questions, un magasin fermé ou figé.
