# Lancement d'un jeu

**Mots-clés :** Jouer, lancer, démarrer, écran de chargement, launcher, Steam, Epic, Battle.net, Riot, Valorant,
trouver la fenêtre du jeu, vrai .exe, sauter le launcher, REDlauncher, anti-triche, BattlEye, EasyAntiCheat,
fin de partie, retour au hub, fermeture forcée, bouclier, installateur, .NET, Larian, LariLauncher, deviner le jeu,
annuler un lancement, garde d'après annulation, jeu qui plante au démarrage, jeu qui ne démarre pas, numéro de
programme repris, pid réutilisé, Retour à Gamer Room figé, programme resté en arrière-plan, animation de lancement,
premier lancement, jeu déjà joué sur ce PC, GameConfigStore, Baldur's Gate 3, SDL

**Fichiers :**
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[cancelGuard.ts](../../src/main/cancelGuard.ts) ·
[launch.ts](../../src/shared/launch.ts) ·
[launchLearning.ts](../../src/main/launchLearning.ts) ·
[steamLauncherSkip.ts](../../src/main/steamLauncherSkip.ts) ·
[windowsGames.ts](../../src/main/pcGames/windowsGames.ts) ·
[antiCheatFiles.ts](../../src/main/pcGames/antiCheatFiles.ts) ·
[gameEnvironment.ts](../../src/main/gameEnvironment.ts) ·
[knownLaunchers.ts](../../src/main/knownLaunchers.ts) ·
[battleNetLaunch.ts](../../src/main/pcGames/battleNetLaunch.ts) ·
[riotLaunch.ts](../../src/main/pcGames/riotLaunch.ts) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[windowManager.ts](../../src/main/windowManager.ts)

## En une phrase

Au clic sur « Jouer », le rideau couvre l'écran avec l'écran de chargement, Gamer Room démarre le jeu (directement
ou par son launcher), cherche la fenêtre du **vrai** jeu, la passe en plein écran sans bordure, puis lève le rideau
sur le jeu. Quand le jeu se ferme, il fait le chemin inverse.

## Ce que voit le joueur

1. « Jouer » → la lave s'embrase, la jaquette frémit puis s'envole, la lave se disperse jusqu'au noir ; une fente
   s'ouvre alors sur l'écran de chargement, avec la jaquette du jeu floutée en fond (détails :
   [Le rideau](./rideau.md#l-animation-de-lancement-du-hub-au-rideau-sur-du-noir)). C'est « L'originale » : trois autres
   sont au choix dans les Paramètres (voir [Les animations de lancement](./animations-de-lancement.md)).
2. Le jeu apparaît en fondu, en plein écran. Jamais le bureau, jamais un launcher qui clignote.
3. S'il faut cliquer dans un launcher (se connecter, « Jouer »…) : le bouton **« Afficher le launcher »**
   (bouton A, ou Entrée).
4. À la fermeture du jeu : « Retour à Gamer Room… », puis l'étagère.

## Comment ça marche

### Le déroulé complet

```mermaid
sequenceDiagram
    actor J as Joueur
    participant H as Hub
    participant R as Rideau
    participant L as gameLauncher.ts
    participant W as Windows

    J->>H: « Jouer »
    H->>L: launchGame()
    L->>R: couvre l'écran (fondu)
    L->>H: se cache derrière
    L->>R: bouclier : « toujours au-dessus »
    Note over L: Préparation éventuelle :<br/>Flawless Widescreen, ouvrir Battle.net
    L->>W: démarre le .exe (jeu, launcher ou Steam)
    loop toutes les 0,5 s
        L->>W: quelles fenêtres sont ouvertes ?
    end
    Note over L: Fenêtre du vrai jeu trouvée
    L->>W: plein écran sans bordure
    L->>R: se lève sur le jeu (fondu)
    loop toutes les secondes
        L->>W: le jeu tourne-t-il encore ?
    end
    Note over L: Jeu fermé
    L->>R: « Retour à Gamer Room… »
    L->>H: réapparaît derrière le rideau
    L->>R: se lève sur l'étagère
```

### Les façons de lancer un jeu (`launchKind`)

| Type | Exemple | Ce que lance Gamer Room | Comment il reconnaît le jeu |
| --- | --- | --- | --- |
| `game` | Un jeu sans launcher | Le `.exe` du jeu | La fenêtre du programme lancé (ou de ses enfants) |
| `relay` | Black Myth Wukong (`b1.exe`) | Le petit `.exe` relais | Une fenêtre d'un de ses programmes enfants |
| `launcher` | Cyberpunk sur GOG (REDprelauncher) | Le vrai jeu directement si on le connaît, sinon le launcher | Le vrai `.exe` (`realExePath`) |
| `steam` | Tout jeu Steam | `steam.exe -applaunch <numéro>` | Un programme du **dossier** du jeu |
| `store` | Epic, Battle.net, Riot | La commande du launcher | Un programme du **dossier** du jeu |

### Reconnaître la fenêtre du vrai jeu

Du plus sûr au moins sûr ([`findWindows`](../../src/main/gameLauncher.ts)) :

1. elle appartient au **vrai `.exe`** du jeu (`realExePath`), connu à l'ajout ou appris au premier lancement ;
2. jeu de magasin : elle appartient à un programme **du dossier du jeu**, qui n'est pas un launcher ;
3. sinon : la plus grande fenêtre du programme lancé ou de ses enfants ;
4. dernier recours : une **nouvelle** fenêtre au premier plan. Jamais si celle du jeu est seulement **réduite** : le joueur est
   allé dans un autre programme, et Gamer Room prenait la fenêtre de **ce** programme pour le jeu (il l'étirait sur tout
   l'écran).

Ensuite, on attend que la même fenêtre reste en plein écran 5 s : certains jeux affichent d'abord un petit
écran d'accueil, ou remettent leur bordure juste après le démarrage.

On cherche la fenêtre pendant **30 s** pour un jeu normal, et **5 min** quand il passe par Steam ou un launcher
(le temps de cliquer sur « Jouer », d'une mise à jour…). L'écran de chargement reste au moins 1,5 s, pour éviter
un clignotement.

### Sauter le launcher

Certains jeux ouvrent le launcher de leur éditeur avant de démarrer (The Witcher 3 et Cyberpunk → REDlauncher).
Gamer Room peut lancer **directement** le vrai jeu :

- jeu ajouté par son launcher, dont on connaît le vrai `.exe` ;
- jeu Steam : Steam note dans son cache le programme qu'il lance. Si c'est un launcher, on cherche le vrai jeu dans
  son dossier ([steamLauncherSkip.ts](../../src/main/steamLauncherSkip.ts)). **Seulement si Steam est déjà ouvert**
  (sinon : pas de temps de jeu, pas de succès, et beaucoup de jeux Steam refusent de démarrer).

Comment trouver le vrai jeu ? Dans l'ordre :

1. **Windows l'a déjà vu tourner** ([windowsGames.ts](../../src/main/pcGames/windowsGames.ts)). Pour sa Game Bar, Windows garde
   le `.exe` de chaque jeu joué sur ce PC, et l'heure de sa dernière partie. Un jeu déjà joué, même jamais depuis Gamer Room,
   part donc directement **dès la première fois**. Plusieurs `.exe` (Baldur's Gate 3 en a deux, au choix dans son launcher) ? Le
   plus récent, celui dont le joueur se sert ([décision 0072](../decisions/0072-vrai-jeu-deja-vu-par-windows.md)) ;
2. **on en est sûr** (`findSureMainExe`, [mainExe.ts](../../src/main/pcGames/mainExe.ts)) : un seul `.exe` possible, aucun autre
   du même nom dans le dossier ;
3. sinon, premier lancement **par le launcher** (montré dans le [panneau](./panneau-des-fenetres.md)), et Gamer Room
   **apprend** le vrai jeu en voyant sa fenêtre : les fois suivantes, il le lance directement.

**Jamais dès la première fois si le jeu a un anti-triche** : c'est parfois le launcher qui démarre la protection. Gamer Room la
cherche dans le dossier du jeu ([antiCheatFiles.ts](../../src/main/pcGames/antiCheatFiles.ts)), à ce qu'elle est
(« EasyAntiCheat », « BattlEye », un pilote de Windows…), jamais avec une liste de jeux. Dans le doute, il passe par le launcher.

::: tip Pourquoi ne pas deviner ?
Divinity: Original Sin 2 range dans son dossier l'installateur de .NET (`DotNetCore\…runtime….exe`) **et** deux
éditions du jeu (`Classic\EoCApp.exe`, `DefEd\bin\EoCApp.exe`). La devinette lançait l'installateur de .NET à la place
du jeu. Passer une fois par le launcher ne peut pas se tromper. Voir [la décision](../decisions/0010-apprendre-le-vrai-jeu-plutot-que-deviner.md).
:::

Si le jeu refuse de démarrer sans son launcher, Gamer Room repasse par le launcher et s'en souvient. Le joueur peut
aussi choisir lui-même : « Passer le launcher », dans les [réglages du jeu](./gerer-la-bibliotheque.md).

Un launcher est reconnu à son nom (liste de [knownLaunchers.ts](../../src/main/knownLaunchers.ts), ou « launch » dans
le nom du `.exe`), ou au **titre de sa fenêtre** (« LariLauncher », dessinée par `SupportTool.exe` chez Larian).

### Ce que Gamer Room dit au jeu en le démarrant

Quand il démarre lui-même le `.exe`, Gamer Room lui passe trois petits réglages
([gameEnvironment.ts](../../src/main/gameEnvironment.ts)) : « ne réduis pas ta fenêtre quand tu perds la main, et ne te mets pas
au-dessus de tout ». Ce sont des réglages officiels de **SDL**, la bibliothèque qui tient la fenêtre de beaucoup de jeux. Un jeu
qui ne s'en sert pas ne les regarde même pas. À quoi ça sert :
[Les jeux qui tiennent l'écran](./bouton-xbox-ps-et-menu-en-jeu.md#les-jeux-qui-tiennent-l-ecran-a-eux-tout-seuls-gamescreen-ts).

### Les launchers qui ne lancent pas le jeu tout seuls

- **Battle.net** ([battleNetLaunch.ts](../../src/main/pcGames/battleNetLaunch.ts)) : la commande de lancement ne
  marche que si Battle.net est déjà ouvert et connecté. Sinon, Gamer Room l'ouvre d'abord, attend sa fenêtre et
  6 s de connexion, envoie la commande, et la renvoie une fois si le jeu n'a pas démarré après 20 s. Il demande le mot de
  passe ? Sa fenêtre est montrée, et la commande renvoyée une fois le joueur connecté. Il est **figé** ? Il est arrêté
  puis rouvert ([pourquoi](./panneau-des-fenetres.md#un-magasin-qui-ne-repond-plus)).
- **Riot** ([riotLaunch.ts](../../src/main/pcGames/riotLaunch.ts)) : Riot a désactivé le lancement automatique.
  Gamer Room demande au Riot Client de lancer le jeu par sa « porte » locale, celle qu'utilise son propre bouton
  « Jouer » (voir [la décision](../decisions/0005-riot-par-le-lockfile.md)).

### Fermer le jeu

- **Normalement** : le joueur quitte le jeu ; Gamer Room voit qu'il ne tourne plus et revient au hub.
- **Comment Gamer Room sait que le jeu est fermé** (`startProcessWatch`, une fois par seconde) : il suit les
  **numéros** (pid) des programmes du jeu, et la partie est finie quand plus aucun ne tourne. Deux pièges :
  - **Windows redonne les numéros des programmes fermés.** Le 19/12/2026, après « Quitter » sur Zelda, un Chrome du
    PC avait reçu le numéro d'un ancien programme du jeu (le journal le comptait parmi les « programmes du jeu
    encore ouverts ») : Gamer Room croyait que le jeu tournait encore, et « Retour à Gamer Room… » restait affiché
    sans fin (il a fallu fermer l'appli). Depuis, l'**heure de
    démarrage** de chaque programme suivi est notée (`dropReusedPids`) : même numéro mais autre heure = un autre
    programme, on l'oublie. Et un programme suivi qui se ferme est oublié tout de suite (`dropClosedPids`), avant
    que son numéro puisse resservir.
  - **Un programme du jeu peut rester ouvert sans rien montrer** (envoi d'un rapport d'erreur, service en
    arrière-plan). Une fois la fenêtre du jeu fermée, on ne l'attend pas indéfiniment : **3 s** après « Quitter le
    jeu » (`LEFTOVER_WAIT_AFTER_QUIT`), **15 s** si le jeu a fermé sa fenêtre tout seul (`LEFTOVER_WAIT` : il en
    rouvre parfois une autre, changement de mode d'affichage ou redémarrage), **30 s** si c'était dans ses toutes
    premières secondes (`LEFTOVER_WAIT_EARLY`). Si un de ses programmes montre une fenêtre (une question, une
    nouvelle fenêtre du jeu), le compte repart de zéro. Ces programmes ne sont **pas fermés de force** : Gamer Room
    arrête seulement de les attendre, et le journal dit lesquels.
- **Depuis le menu en jeu** : voir [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- **De force** : le raccourci `Ctrl+Alt+F4` (voir [Paramètres](./parametres.md)). Si le jeu est à l'écran, le
  rideau couvre **d'abord** l'écran, **puis** le jeu est fermé derrière lui (comme « Quitter le jeu »). Avant, le jeu
  était fermé tout de suite : le rideau, rangé derrière lui, repartait de transparent pour son fondu, et on voyait
  le bureau un quart de seconde. « Fermer le jeu », sur la ligne « Ta partie » du [menu sous le hub](./etages-du-hub.md),
  ferme de force aussi : ce qui n'est pas sauvegardé est perdu.

### Annuler un lancement : annulé veut dire annulé ([cancelGuard.ts](../../src/main/cancelGuard.ts))

Le joueur annule (bouton « Annuler » de l'écran de chargement, B, ou `Ctrl+Alt+F4`) : le hub revient, et **le jeu ne
doit plus jamais apparaître**. Ça paraît évident, mais trois situations le faisaient revenir « tout seul » :

| Situation | Ce qui se passait |
| --- | --- |
| Annuler **pendant l'animation** du hub, avant l'écran de chargement | L'annulation était oubliée : le jeu démarrait quand même, quelques instants plus tard. |
| Annuler **à l'instant** où le `.exe` démarre | Ni « préparation », ni « partie en cours » pendant quelques millisecondes : l'annulation tombait dans le vide. |
| Jeu démarré **par quelqu'un d'autre** (Steam, Epic, un launcher, un relais) | Gamer Room fermait ce qu'il connaissait, mais le magasin démarrait le jeu 5 ou 10 secondes **après**. Le jeu surgissait par-dessus le hub. |

Deux parades :

1. `launchGame` regarde `cancelled` **après chaque attente** (animation, rideau, préparation, démarrage du `.exe`) :
   une annulation ne se perd plus, quel que soit le moment.
2. La **garde d'après annulation** : pendant 60 secondes après « Annuler », Gamer Room continue de surveiller. Tout
   programme **du jeu** qui démarre quand même (son vrai `.exe`, un programme de son dossier, un enfant du programme
   lancé) est fermé aussitôt, avant d'avoir pu ouvrir sa fenêtre. Si le magasin est en train de **mettre le jeu à
   jour**, la garde attend la fin, **même des heures** : c'est après la mise à jour qu'il démarrerait le jeu. (Elle s'arrêtait
   au bout de 30 minutes, et une longue mise à jour finissait par lancer le jeu toute seule.) Passée la première minute, elle
   ne regarde plus que deux fois par seconde, et ne tient plus le hub devant.

La garde ne ferme **jamais** Steam, Epic, un autre magasin, ni un programme qui tournait avant le lancement. Il y en a **une par
jeu**. Le joueur relance ce jeu ? Elle s'arrête (sinon elle fermerait celui qu'il vient de demander). Il en lance un **autre** ?
Celle d'un jeu qui se met encore à jour reste, « de côté » : elle ne surveille plus que les programmes du premier
(`makeWayForLaunch`).

« Annuler » dans une [question du magasin](./lancement-bloque.md) annule aussi le lancement, et une question restée ouverte
est refermée avec lui.

Quatre détails, trouvés en annulant de **vrais** jeux (Elden Ring, Divinity: Original Sin 2, Hearthstone) :

- **Fermer tout de suite.** Le programme est fermé par Windows directement (`wm.terminateProcess`), et ses fenêtres
  sont cachées juste avant. La commande `taskkill` met 0,3 s à démarrer : la fenêtre de l'anti-triche d'Elden Ring
  restait une demi-seconde par-dessus le hub. `taskkill` ne sert plus que de secours.
- **Rendre la main au hub.** Le programme fermé avait pris la main : Windows ne la rend à personne, le clavier et la
  manette partaient dans le vide (`hubTakesBackFocus`).
- **Le magasin s'ouvre quand même.** Steam était fermé, le joueur lance un jeu puis annule : Steam finit de démarrer
  et ouvre sa grande fenêtre (puis « Offres spéciales ») **par-dessus le hub**, qui ne revenait jamais. Pendant la
  garde, le hub est donc « toujours au-dessus » tant qu'il est seul à l'écran, et reprend la main si une fenêtre
  **du lancement** la lui prend (`keepHubInFront`). Si le joueur va lui-même dans un autre programme, la garde
  lâche le hub : on ne le retient jamais contre son gré. Si le panneau des fenêtres s'ouvre, c'est lui qui gère.
- **Annuler avant même que le jeu démarre.** Battle.net est ouvert d'abord, le jeu ensuite. Annuler entre les deux ne
  mettait aucune garde : Battle.net finissait de s'ouvrir par-dessus le hub et gardait la main (Hearthstone).

### Un jeu qui ne démarre pas

- **Il plante avant d'ouvrir sa fenêtre** (jeu lancé directement ou par un relais) : plus aucun de ses programmes
  depuis 10 secondes et plus aucun signe de vie → retour au hub avec le message « Le jeu s'est fermé sans ouvrir de
  fenêtre ». Avant, l'écran de chargement restait figé 30 secondes.
- **La recherche de la fenêtre dépasse son délai** (30 s, 5 min pour un jeu de magasin) : le rideau ne se lève
  **jamais sur rien**. Une fenêtre ouverte par ce lancement mais pas reconnue (`unrecognizedWindow`) est prise pour
  le jeu ; sinon l'écran de chargement reste, dit « Le jeu met longtemps à démarrer… », la recherche continue et
  **B annule**. Avant, le rideau se levait dans tous les cas : hub caché, pas de jeu, on voyait le **bureau** plus
  d'une seconde.

## Pièges et choses à savoir

::: warning Anti-triche
BattlEye (`<jeu>_BE.exe`), EasyAntiCheat (`EACLauncher.exe`, `start_protected_game.exe`)… démarrent la protection
puis le vrai jeu. Ils ne sont **jamais** pris pour le jeu (pas de plein écran, jamais retenus comme vrai `.exe`), leur
fenêtre reste derrière l'écran de chargement, et on ne les saute **jamais** : sans eux, le jeu en ligne est refusé.
Exemple : ARK prenait la fenêtre « BattlEye Launcher » pour le jeu.
:::

::: warning Installateurs
Beaucoup de jeux rangent des installateurs dans leur dossier (.NET, Visual C++, DirectX…). Ils ne sont **jamais** le
jeu (`isInstallerExe`, [knownLaunchers.ts](../../src/main/knownLaunchers.ts)) : ni devinés, ni appris comme vrai
`.exe`, ni pris pour sa fenêtre. Un installateur retenu par erreur par une ancienne version est oublié tout seul.
:::

::: danger Ne jamais attendre la fenêtre d'un autre programme
Déplacer, cacher ou ranger une fenêtre (`SetWindowPos`, `ShowWindow`, `BringWindowToTop`), c'est demander à **son**
programme de le faire, et Windows fait **attendre** Gamer Room jusqu'à ce que ce soit fait, sans limite. Le 22/12/2026,
l'anti-triche d'Inazuma Eleven ne répondait plus : Gamer Room a voulu cacher sa fenêtre après « Annuler », s'est figé
avec elle (« Electron ne répond pas »), et le jeu a démarré quand même, en double.

Maintenant, `windowManager.ts` demande d'abord à la fenêtre si elle répond (50 ms au plus, `isSlowToAnswer`). Sinon,
la demande est seulement **déposée** : elle sera faite quand le programme se réveillera, et Gamer Room continue. Les
versions `…Native` de ces fonctions ne s'appellent jamais directement (sauf dans un autre fil). Rejoué par le scénario
`annuler-anti-triche-fige` du [robot testeur](../robot-testeur.md).
:::

- **Le salon de League of Legends** est un launcher, pas le jeu : pas de plein écran forcé dessus.
- **Certains launchers lisent la manette eux-mêmes** (ex. le launcher Larian) : Windows donne la manette à tous les
  programmes en même temps, Gamer Room ne peut pas l'empêcher. A y agit aussi (chez Larian : ouvre le site du jeu).
  Ça n'arrive qu'au premier lancement, ensuite le launcher est sauté.
- **Une fenêtre toute blanche** au démarrage (Elden Ring : 3 à 4 s) : le jeu a ouvert sa fenêtre mais n'a encore
  rien dessiné. L'écran de chargement reste devant tant qu'elle est blanche (`gameWindowStillBlank`), 8 s au plus ;
  le détail est dans [Le rideau](./rideau.md).
- **Annuler** un lancement ferme aussi les fenêtres ouvertes pendant ce lancement (le launcher d'un éditeur, lancé
  par Steam : pas un « enfant » de Gamer Room). Jamais Steam, Epic… ni ce qui tournait avant.
- **Une fenêtre bloquée par sa propre question** (« Voulez-vous vraiment quitter ? ») : Windows la désactive tant
  que la boîte est ouverte. Quand Gamer Room remet le jeu devant, c'est donc la **boîte** qui prend la main
  (`bringToFront` vise `GetLastActivePopup`), sinon ni le clavier ni la manette ne pouvaient y répondre.
- Tout ça est rejoué par le [robot testeur](../robot-testeur.md) : un bug de lancement se reproduit d'abord avec un
  faux jeu, puis se corrige.
- Les fenêtres de **Steam** appartiennent à `steamwebhelper.exe`, celles d'**Epic** à `EpicWebHelper.exe` : c'est
  pour ça qu'ils sont dans la liste des launchers connus ([knownLaunchers.ts](../../src/main/knownLaunchers.ts)).
- Pendant le lancement, un launcher qui passe devant est remis derrière **une fois par fenêtre** : si le joueur va
  lui-même dessus, on le laisse faire.
- L'option Windows **« Exécuter en tant qu'administrateur »** est retirée juste avant un lancement direct : sinon
  Windows refuse.

## Pour aller plus loin

- [Quand le lancement attend le joueur](./lancement-bloque.md) : connexion, mise à jour, question.
- [Plein écran sans bordure](./plein-ecran-sans-bordure.md) · [Le rideau](./rideau.md)
