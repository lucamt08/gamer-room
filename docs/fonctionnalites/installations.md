# Installer un jeu et suivre les téléchargements

**Mots-clés :** installer, non installé, téléchargement, download, pourcentage, barre de progression,
Installation… %, désinstallé, mise à jour, steam://install, appmanifest, taille du jeu, Go, suivi toutes les 10 s

**Fichiers :**
[steamInstalls.ts](../../src/main/steamInstalls.ts) ·
[steamDownloadEstimate.ts](../../src/main/steamDownloadEstimate.ts) ·
[steamLibrary.ts](../../src/main/steamLibrary.ts) ·
[epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts) ·
[battleNetInstalls.ts](../../src/main/pcGames/battleNetInstalls.ts) ·
[riotInstalls.ts](../../src/main/pcGames/riotInstalls.ts) ·
[gameSizes.ts](../../src/main/gameSizes.ts) ·
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

Gamer Room ne télécharge **rien lui-même** : le bouton « Installer » ouvre la page d'installation du magasin, puis
Gamer Room **surveille** les fichiers de chaque launcher pour savoir quand un jeu est installé, en téléchargement ou
désinstallé.

## Ce que voit le joueur

- Une boîte grisée avec le badge **« NON INSTALLÉ »** et un bouton **« Installer »**.
- Au clic : la fenêtre d'installation du magasin, dans le [panneau des fenêtres](./panneau-des-fenetres.md).
- Pour Steam : **« Installation… 42 % »**, mis à jour en direct. Un clic ouvre la page des téléchargements de Steam.
- **Pendant une partie** : le [menu en jeu](./menu-en-jeu.md) peut montrer où en est le téléchargement
  (« Téléchargements », à ajouter avec « Personnaliser »).
- Quand c'est fini : le jeu devient jouable tout seul, avec sa taille exacte.
- Un jeu désinstallé dans son launcher repasse en « Non installé », **ses heures de jeu restent affichées**.

## Comment ça marche

### Le bouton « Installer »

| Magasin | Ce qu'ouvre Gamer Room |
| --- | --- |
| Steam | Le lien `steam://install/<numéro>` : Steam ouvre sa petite fenêtre « Installer » (choix du disque…) |
| Epic Games | Le lien du launcher Epic avec `action=install` : seule sa boîte « Installer » est montrée |
| Battle.net | `Battle.net.exe --exec="launch <code>"` : Battle.net s'ouvre sur la page du jeu |
| Riot Games | Le Riot Client s'ouvre sur la page du jeu |

Certains jeux d'un magasin passent par le **launcher de leur éditeur** pour s'installer. Ex. For Honor acheté sur
Epic : Epic ouvre **Ubisoft Connect** (et son installateur s'il n'est pas sur le PC). Ces fenêtres vont aussi dans
le panneau ([launcherEmbed.ts](../../src/main/launcherEmbed.ts), `installWindowsOf`), par une règle générale, sans
liste de jeux : une fenêtre d'un launcher d'éditeur connu (Ubisoft Connect, EA app… voir
[knownLaunchers.ts](../../src/main/knownLaunchers.ts)), même déjà ouverte avant le clic, ou d'un programme **démarré
par le magasin** depuis le clic. (Les fenêtres d'Ubisoft déjà ouvertes étaient d'abord ignorées : elles restaient
par-dessus le panneau.)
À la fermeture du panneau, un installateur n'est jamais fermé (ça annulerait son installation) : il continue derrière.

Le joueur ne doit voir que **la bonne fenêtre**, pas tout ce qui défile avant (page d'Epic, écran de chargement
d'Ubisoft Connect, sa fenêtre principale…). Donc, sous le rideau :
- la fenêtre d'**Epic** n'est montrée qu'avec sa boîte « Installer » (repérée sur une photo, comme pour son
  « Annuler ») : sans elle, Epic est en train de charger, ou de passer la main à l'éditeur ;
- le **launcher de l'éditeur** n'est montré que sur sa fenêtre qui porte le **nom du jeu** (« Installation de
  For Honor en cours »), choisie en priorité même si une autre arrive au même instant. Avant elle, Ubisoft Connect
  montre un écran de chargement puis sa fenêtre principale ; l'écran de chargement a la même taille et le même
  style que la bonne fenêtre, seul le titre les distingue (et le nom du jeu marche dans toutes les langues) ;
- quand un autre programme prend le relais alors que le rideau était levé, il redescend pendant le changement ;
- un magasin **fermé** au moment du clic ouvre des fenêtres de passage en démarrant : elles restent cachées (voir
  [Le panneau des fenêtres](./panneau-des-fenetres.md#le-magasin-etait-ferme-une-seule-fenetre-la-bonne)) ;
- filet de sécurité : le rideau se lève quand même au bout de 15 s (30 s pour le launcher d'un éditeur, qui
  peut mettre une dizaine de secondes à démarrer ; 40 s pour un magasin qui démarre et se met peut-être à jour).

### Les suivis en arrière-plan

Démarrés au lancement de l'appli ([index.ts](../../src/main/index.ts)) :

| Suivi | Toutes les | Ce qu'il relit | Pourcentage ? |
| --- | --- | --- | --- |
| [steamInstalls.ts](../../src/main/steamInstalls.ts) | 5 s | Les fichiers `appmanifest_<jeu>.acf` de Steam | ✅ Oui |
| [epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts) | 10 s | Les fichiers `.item` d'Epic | ❌ Non |
| [battleNetInstalls.ts](../../src/main/pcGames/battleNetInstalls.ts) | 10 s | `product.db` de Battle.net | ❌ Non |
| [riotInstalls.ts](../../src/main/pcGames/riotInstalls.ts) | 10 s | Les fichiers de Riot + le registre | ❌ Non |

### Le pourcentage Steam en direct ([steamDownloadEstimate.ts](../../src/main/steamDownloadEstimate.ts))

**Le problème** : Steam écrit l'avancement dans son fichier `.acf`… mais seulement de temps en temps (au début, en
pause, à la fin). Gamer Room restait bloqué à « 0 % » alors que Steam téléchargeait à pleine vitesse.

**La solution** : Windows compte tout ce que `steam.exe` **écrit sur le disque** (le compteur du Gestionnaire des
tâches). Pendant un téléchargement, c'est presque uniquement le jeu qui arrive. Donc :

> avancement ≈ dernière valeur écrite par Steam + octets écrits par `steam.exe` depuis

Dès que Steam réécrit son fichier, on repart de sa valeur : l'estimation ne dérive jamais longtemps. Si Gamer Room
démarre en plein téléchargement, le point de départ est lu dans le journal de Steam (`logs\content_log.txt`).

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
[registry.ts](../../src/main/pcGames/registry.ts).
:::

- Une **mise à jour** d'un jeu Steam installé est suivie aussi : l'écran de chargement montre son % si on lance le jeu
  pendant ce temps (voir [Quand le lancement attend le joueur](./lancement-bloque.md)).
- Steam ne télécharge **qu'un jeu à la fois** : seul le téléchargement actif profite de l'estimation en direct.

## Pour aller plus loin

- [Détection des jeux du PC](./detection-des-jeux-du-pc.md) : d'où viennent les jeux « non installés ».
- [Panneau des fenêtres](./panneau-des-fenetres.md)
