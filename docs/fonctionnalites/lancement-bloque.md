# Quand le lancement attend le joueur

**Mots-clés :** bloqué sur l'écran de chargement, rien ne se passe, connexion, se connecter, mise à jour avant
de jouer, question, boîte de dialogue, DirectX 11 ou 12, Afficher le launcher, Steam pas connecté, signe de vie,
6 secondes, pourcentage de mise à jour, fenêtre immobile, launcher montré tout seul, annuler avec B

**Fichiers :**
[gameLauncher.ts](../../src/main/gameLauncher.ts) (`watchForBlockers`) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
[launchActivity.ts](../../src/main/launchActivity.ts) ·
[steamPlaytime.ts](../../src/main/steamPlaytime.ts) ·
[steamInstalls.ts](../../src/main/steamInstalls.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx)

## En une phrase

Pendant un lancement, tout ce qui s'ouvre est caché derrière l'écran de chargement. Mais si une fenêtre **attend
une réponse** du joueur (connexion, question, mise à jour), le jeu ne démarrera jamais : Gamer Room a trois
parades pour la montrer.

## Le problème

L'écran de chargement est « toujours au-dessus » (le **bouclier**) : c'est voulu, pour que les launchers ne
clignotent pas devant. Mais Gamer Room **ne sait pas lire** le contenu des fenêtres des autres programmes (la langue
change, Steam et Epic sont des pages web). Impossible de reconnaître « ceci est une fenêtre de connexion ».
On regarde donc seulement des **signes**.

## Les quatre parades

### 1. Une boîte de dialogue qui pose une question passe devant ([launchDialogs.ts](../../src/main/launchDialogs.ts))

Exemples : « Choisir DirectX 11 / 12 », « Une mise à jour est disponible », « Erreur : fichier manquant ».

Elle est montrée dans le [panneau des fenêtres](./panneau-des-fenetres.md), au milieu de l'écran de chargement,
**seulement si** :

- c'est une boîte de dialogue (classe Windows `#32770`, ou une fenêtre avec un propriétaire **et** une barre de
  titre) d'un programme du lancement ;
- elle est ouverte depuis au moins **1 seconde** ;
- elle contient de quoi répondre (bouton, zone de texte, liste…) et **pas** de barre d'avancement
  (`wm.getDialogKind`).

::: tip Pourquoi ces conditions ?
« Compilation des shaders… » de The Witcher 3 n'attend rien : elle passait devant une fraction de seconde et
cassait l'écran de chargement. Maintenant elle reste derrière.
:::

### 2. Les cas que l'on sait reconnaître

- **Steam ouvert, mais personne n'est connecté** (le registre dit `ActiveUser = 0`) : le jeu ne démarrera pas.
  Gamer Room affiche Steam tout de suite.
- **Steam met le jeu à jour** avant de le lancer : l'écran de chargement montre le **pourcentage**.
- **Epic, Battle.net ou Riot met le jeu à jour** : ils ne disent pas où ils en sont. Mais leur programme de
  téléchargement qui **écrit beaucoup sur le disque** (plus de 1 Mo/s pendant 6 s) veut dire « met le jeu à jour »
  (`StoreDownloadWatch`, [launchActivity.ts](../../src/main/launchActivity.ts)).

### 3. Une fenêtre du lancement, immobile, alors que le jeu n'arrive pas (`showWaitingWindowSoon`)

La **règle générale**, sans rien de propre à un jeu : une fenêtre d'un programme du lancement, apparue depuis le
lancement, qui reste **affichée et immobile pendant 2 s** alors que le jeu n'est pas là, attend sûrement le joueur.
Elle est montrée **toute seule** dans le panneau, une fois par lancement.

Ça couvre le launcher d'un éditeur où cliquer sur « Jouer » (Larian, CD Projekt…), un installateur que Steam lance au
premier démarrage (.NET, Visual C++), une fenêtre de connexion ou de configuration.

C'est **cette fenêtre-là** qui est montrée, pas une autre du même lancement. Au premier lancement de Divinity 2 avec
Steam fermé, deux fenêtres étaient ouvertes : la grande fenêtre de Steam (qui venait de démarrer) et le launcher de
Larian. Le panneau choisissait la plus grande… donc Steam, avec le launcher posé dessus. `pickWindow`
([launcherEmbed.ts](../../src/main/launcherEmbed.ts)) commence maintenant par la fenêtre **demandée**, tant qu'aucune
autre n'a encore été montrée.

Jamais montrées ainsi : le jeu, un anti-triche (il avance tout seul), un écran d'accueil, les fenêtres des magasins
(Steam, Epic… : ils ont leurs propres règles, plus haut). Et pas pour les jeux lancés par **Epic, Battle.net ou Riot** :
leur launcher est souvent le salon du jeu (League of Legends), où l'on attend une partie.

### 4. Le filet de sécurité : 6 secondes sans signe de vie

[launchActivity.ts](../../src/main/launchActivity.ts) compte les **signes de vie** du lancement : un nouveau
programme, une nouvelle fenêtre, un téléchargement qui avance, le jeu qui charge…

Si **plus rien ne bouge depuis 6 s** alors que le jeu n'est pas là, une fenêtre attend sûrement le joueur :
l'écran de chargement le dit, et met **« Afficher le launcher »** en avant (bouton A).

Une fausse alerte ne coûte presque rien (juste un message, rien ne s'ouvre tout seul) : on peut être rapide.

**Quelle fenêtre « Afficher le launcher » montre-t-il ?** Celle du programme du lancement… mais si ce programme a
aussi ouvert une **petite boîte de message** (barre de titre, taille fixe, plus petite que sa grande fenêtre),
c'est elle qu'on montre : c'est elle qui explique pourquoi rien ne démarre. Vu avec Battle.net déconnecté : le
bouton montrait la grande fenêtre de Battle.net et son bouton « Jouer » (qui ne faisait rien), alors que le
message « Une connexion à votre compte a eu lieu depuis un autre appareil… Se reconnecter » était à côté, jamais
montré la première fois (`messageBoxOf` dans [gameLauncher.ts](../../src/main/gameLauncher.ts),
`isFixedDialog` dans [windowManager.ts](../../src/main/windowManager.ts)).

```mermaid
flowchart TD
    A["Le jeu n'est pas encore là"] --> B{"Boîte de dialogue<br/>qui pose une question ?"}
    B -- oui --> C["Elle passe devant<br/>(dans le panneau)"]
    B -- non --> D{"Steam sans compte ?"}
    D -- oui --> E["Steam affiché"]
    D -- non --> F{"Mise à jour<br/>en cours ?"}
    F -- oui --> G["On attend<br/>(% pour Steam)"]
    F -- non --> W{"Fenêtre du lancement<br/>immobile depuis 2 s ?"}
    W -- oui --> X["Montrée toute seule<br/>(dans le panneau)"]
    W -- non --> H{"6 s sans<br/>signe de vie ?"}
    H -- oui --> I["« Afficher le launcher »<br/>mis en avant"]
    H -- non --> A
```

### Et si le launcher appelle un autre programme ?

Une page de connexion ouverte dans le **navigateur** (Epic déconnecté), l'appli d'un autre magasin… Pendant un
lancement, Gamer Room verrouille la main : cette fenêtre s'ouvrait donc **derrière** l'écran de chargement, et on
attendait sans rien voir. Windows la fait alors **clignoter** dans la barre des tâches : c'est ce signe que Gamer
Room écoute (`showSummonedOnLoadingScreen`, appelé par `watchForBlockers`) pour la montrer dans le panneau de l'écran
de chargement. Échap / B revient à l'écran de chargement ; la fenêtre est remise à sa place, jamais fermée.
Détails : [Panneau des fenêtres](./panneau-des-fenetres.md) (« Une fenêtre appelée par le launcher »).

## Pièges et choses à savoir

- Un jeu lancé **en administrateur** : Windows refuse de mettre sa boîte de dialogue « toujours au-dessus ».
  Gamer Room retire alors le bouclier pour qu'elle soit visible.
- Une fenêtre **dessinée par le jeu lui-même** (rien de reconnaissable pour Windows) reste derrière : c'est le filet
  de sécurité qui la rattrape.
- Steam qui **vient de démarrer** met un moment à se connecter tout seul : on ne vérifie la connexion qu'après 20 s.
- Le programme d'une fenêtre de launcher repérée n'est **pas** « le jeu qui charge », même rangé dans le dossier du
  jeu : sinon il comptait comme signe de vie et le filet de sécurité ne se déclenchait jamais (launcher Larian).
- **B (ou Échap) annule** le lancement, mais seulement tant qu'un launcher attend le joueur (le jeu n'a pas démarré :
  rien à perdre), ou quand le jeu « met longtemps à démarrer » (délai de recherche dépassé sans aucune fenêtre). Une fois le jeu en train de charger, B ne fait rien (un appui par erreur le fermerait). Annuler
  ferme aussi les fenêtres ouvertes pendant ce lancement (le launcher), jamais Steam, Epic…

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Panneau des fenêtres](./panneau-des-fenetres.md)
