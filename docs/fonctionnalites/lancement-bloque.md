# Quand le lancement attend le joueur

**Mots-clés :** bloqué sur l'écran de chargement, rien ne se passe, connexion, se connecter, mise à jour avant
de jouer, question, boîte de dialogue, DirectX 11 ou 12, Afficher le launcher, Steam pas connecté, signe de vie,
6 secondes, pourcentage de mise à jour, fenêtre immobile, launcher montré tout seul, annuler avec B, petite question de
Steam, manette pas compatible, mode sans échec, contrat, mot de passe, connecte-toi, demande refaite, journal de Steam,
langue et résolution avant de jouer, réglages obligatoires, retour au hub pendant une mise à jour

**Fichiers :**
[gameLauncher.ts](../../src/main/gameLauncher.ts) (`watchForBlockers`) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
[launchQuestions.ts](../../src/main/launchQuestions.ts) ·
[steamLaunchLog.ts](../../src/main/steamLaunchLog.ts) ·
[launchActivity.ts](../../src/main/launchActivity.ts) ·
[steamPlaytime.ts](../../src/main/steamPlaytime.ts) ·
[steamInstalls.ts](../../src/main/steamInstalls.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx)

## En une phrase

Pendant un lancement, tout ce qui s'ouvre est caché derrière l'écran de chargement. Mais si une fenêtre **attend
une réponse** du joueur (connexion, question, mise à jour), le jeu ne démarrera jamais : Gamer Room a cinq
parades pour la montrer.

## Le problème

L'écran de chargement est « toujours au-dessus » (le **bouclier**) : c'est voulu, pour que les launchers ne
clignotent pas devant. Il faut donc deviner quelle fenêtre cachée attend le joueur. Gamer Room ne lit pas tout ce qui
s'ouvre : c'est privé, et lire une fenêtre qui se ferme peut
[figer son programme](./panneau-des-fenetres.md#lire-une-petite-fenetre). Il regarde surtout des **signes**, et ne lit que
les petites fenêtres des magasins.

## Les cinq parades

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

Un simple message de Windows (« Erreur : fichier manquant… OK ») est même posé par Gamer Room lui-même, dans l'allure de ses
cartes.

**Des réglages à choisir avant de jouer** (la démo d'Attack on Titan 2 : langue, résolution, puis « OK ») passent par là aussi.
La vraie fenêtre est montrée, et ses listes s'utilisent à la manette
([comment](./panneau-des-fenetres.md#une-liste-s-ouvre-dans-la-fenetre-panelpopups-ts)). **B** referme d'abord la liste ouverte ;
ensuite, c'est « Annuler » : le jeu ne se lance pas, et on revient au hub (`onQuit`). Avant, B était interdit là, et le joueur
devait accepter des réglages dont il ne voulait pas. Un clic à côté, lui, ne fait rien : ce serait trop facile d'annuler sans
le vouloir.

### 2. Le magasin pose une question, ou demande de se connecter ([launchQuestions.ts](../../src/main/launchQuestions.ts))

« Ta manette n'est pas compatible avec ce jeu… OK », « Lancer le jeu, ou son mode sans échec ? », un contrat, un mot de
passe. Un magasin dessine ses fenêtres comme des pages web : Windows n'y voit pas une boîte de dialogue, et la première
parade les ratait. Elles sont donc **lues** :

| Dans la fenêtre | Sur l'écran de chargement |
| --- | --- |
| Une petite question | Posée par Gamer Room ([comment](./panneau-des-fenetres.md#les-petites-questions-des-magasins)) |
| De quoi se connecter | [La vraie fenêtre](./panneau-des-fenetres.md#se-connecter-a-un-magasin), et « Connecte-toi à Steam : le jeu démarrera ensuite » |
| Un contrat, un formulaire (là depuis 2 s) | La vraie fenêtre |
| Rien de lisible, alors que Steam dit attendre depuis 4 s | La vraie fenêtre |
| Autre chose | Rien : elle reste derrière, les autres parades veillent |

- **Steam** ouvre aussi des fenêtres sans rapport (promotions, amis…). Les siennes ne sont lues que quand son **journal** dit
  qu'il attend une réponse ([steamLaunchLog.ts](../../src/main/steamLaunchLog.ts), lignes `GameAction`).
- **Le joueur s'est connecté** : la demande de lancement, faite avant, s'est souvent perdue. Gamer Room la **refait** tout seul,
  sauf si le jeu démarre déjà.
- **« Annuler »** dans la question annule aussi le lancement. Le magasin a **refusé** (« fichier manquant ») et le joueur l'a
  lu : retour au hub.

### 3. Les cas que l'on sait reconnaître

- **Steam ouvert, mais personne n'est connecté** (le registre dit `ActiveUser = 0`) : le jeu ne démarrera pas.
  Gamer Room affiche Steam tout de suite.
- **Steam met le jeu à jour** avant de le lancer : l'écran de chargement montre le **pourcentage**. **B** (ou « Retour au
  hub ») ramène au hub, et **la mise à jour continue** sans nous ; une notification dit quand le jeu est prêt. D'habitude,
  Gamer Room l'a déjà proposée avant de lancer le jeu ([Les mises à jour](./installations.md#les-mises-a-jour)).
- **Epic, Battle.net ou Riot met le jeu à jour** : leur programme de téléchargement qui **écrit beaucoup sur le
  disque** (plus de 1 Mo/s pendant 6 s) veut dire « met le jeu à jour » (`StoreDownloadWatch`,
  [launchActivity.ts](../../src/main/launchActivity.ts)). Le pourcentage s'affiche aussi quand le magasin le note
  ([Où en est le téléchargement](./installations.md)).

### 4. Une fenêtre du lancement, immobile, alors que le jeu n'arrive pas (`showWaitingWindowSoon`)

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

### 5. Le filet de sécurité : 6 secondes sans signe de vie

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
    B -- non --> Q{"Le magasin pose<br/>une question ?"}
    Q -- oui --> R["Gamer Room la pose,<br/>ou montre sa fenêtre"]
    Q -- non --> D{"Magasin sans compte<br/>connecté ?"}
    D -- oui --> E["Sa fenêtre, puis<br/>la demande est refaite"]
    D -- non --> F{"Mise à jour<br/>en cours ?"}
    F -- oui --> G["On attend (avec le<br/>pourcentage, s'il est connu)"]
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
  rien à perdre), qu'il doit se connecter, pendant une **mise à jour**, ou quand le jeu « met longtemps à démarrer » (délai de
  recherche dépassé sans aucune fenêtre). Une fois le jeu en train de charger, B ne fait rien (un appui par erreur le
  fermerait). Annuler ferme aussi les fenêtres ouvertes pendant ce lancement (le launcher), jamais Steam, Epic…
- **Un magasin qui démarre montre souvent sa fenêtre de connexion, puis se connecte tout seul.** On attend donc un peu avant
  de la montrer (`loginWait`), et trois secondes sans la voir pour dire que le joueur est connecté.
- Les questions des magasins pendant un lancement (parade 2) ont été essayées avec de **faux** magasins seulement.

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Panneau des fenêtres](./panneau-des-fenetres.md)
- Pourquoi les petites questions sont posées par Gamer Room :
  [0070 · La carte « Installer », miroir du magasin](../decisions/0070-carte-installer-miroir-du-magasin.md)
