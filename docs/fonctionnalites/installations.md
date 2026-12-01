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
- Quand c'est fini : le jeu devient jouable tout seul, avec sa taille exacte.
- Un jeu désinstallé dans son launcher repasse en « Non installé », **ses heures de jeu restent affichées**.

## Comment ça marche

### Le bouton « Installer »

| Magasin | Ce qu'ouvre Gamer Room |
| --- | --- |
| Steam | Le lien `steam://install/<numéro>` : Steam ouvre sa petite fenêtre « Installer » (choix du disque…) |
| Epic Games | Le lien court `com.epicgames.launcher://apps/<AppName>?action=install` : Epic ouvre sa boîte « Choisir l'emplacement de l'installation ». ⚠️ Le lien long (avec les trois numéros) ouvre seulement la page du jeu dans la boutique |
| Battle.net | `Battle.net.exe --exec="launch <code>"` : Battle.net s'ouvre sur la page du jeu |
| Riot Games | Le Riot Client s'ouvre sur la page du jeu |

La fenêtre d'installation est ensuite **traduite** en boutons de Gamer Room si possible (voir le
[panneau des fenêtres](./panneau-des-fenetres.md)). Si la fenêtre d'Epic, Battle.net ou Riot avait été **réduite**
à la fermeture d'un panneau précédent, elle est d'abord rouverte sous le rideau : sinon Gamer Room ne la voyait pas
(une fenêtre réduite n'a pas de taille) et attendait sans fin.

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
