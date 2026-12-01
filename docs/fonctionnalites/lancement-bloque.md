# Quand le lancement attend le joueur

**Mots-clés :** bloqué sur l'écran de chargement, rien ne se passe, connexion, se connecter, mise à jour avant
de jouer, question, boîte de dialogue, DirectX 11 ou 12, Afficher le launcher, Steam pas connecté, signe de vie,
6 secondes, pourcentage de mise à jour, fenêtre immobile, launcher montré tout seul, annuler avec B, Jouer appuyé
tout seul, fenêtre traduite, OCR

**Fichiers :**
[gameLauncher.ts](../../src/main/gameLauncher.ts) (`watchForBlockers`, `handleWaitingWindow`) ·
[windowReader.ts](../../src/main/windowReader.ts) ·
[hiddenClick.ts](../../src/main/hiddenClick.ts) ·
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
clignotent pas devant. Pour savoir **qu'une** fenêtre attend le joueur, Gamer Room regarde des **signes** (plus bas).
Une fois la fenêtre repérée, il la **lit** (photo + texte, voir
[la décision](../decisions/0012-lire-les-fenetres-et-cliquer-a-la-place-du-joueur.md)) pour savoir quoi en faire.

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
Une fois par lancement, Gamer Room la **lit** sans la montrer (`handleWaitingWindow`), et dans cet ordre :

1. **Un seul bouton « Jouer »** (« Play », « Lancer »…) et rien à taper : Gamer Room **clique dessus tout seul**,
   derrière l'écran de chargement (`tryAutoPlay`). Le joueur ne voit rien. Si le jeu ne démarre toujours pas
   12 s après, on passe à l'étape 2.
2. Sinon : la fenêtre est **traduite** en boutons de Gamer Room sur l'écran de chargement (voir le
   [panneau des fenêtres](./panneau-des-fenetres.md)).
3. Sinon (connexion, rien de lisible…) : la **vraie fenêtre** dans le panneau, comme avant.

Les boîtes de dialogue de la parade 1 passent aussi par la traduction d'abord.

Ça couvre le launcher d'un éditeur où cliquer sur « Jouer » (Larian, CD Projekt…), un installateur que Steam lance au
premier démarrage (.NET, Visual C++), une fenêtre de connexion ou de configuration.

Jamais montrées ainsi : le jeu, un anti-triche (il avance tout seul), un écran d'accueil, les fenêtres des magasins
(Steam, Epic… : ils ont leurs propres règles, plus haut). Et pas pour les jeux lancés par **Epic, Battle.net ou Riot** :
leur launcher est souvent le salon du jeu (League of Legends), où l'on attend une partie.

### 4. Le filet de sécurité : 6 secondes sans signe de vie

[launchActivity.ts](../../src/main/launchActivity.ts) compte les **signes de vie** du lancement : un nouveau
programme, une nouvelle fenêtre, un téléchargement qui avance, le jeu qui charge…

Si **plus rien ne bouge depuis 6 s** alors que le jeu n'est pas là, une fenêtre attend sûrement le joueur :
l'écran de chargement le dit, et met **« Afficher le launcher »** en avant (bouton A).

Une fausse alerte ne coûte presque rien (juste un message, rien ne s'ouvre tout seul) : on peut être rapide.

```mermaid
flowchart TD
    A["Le jeu n'est pas encore là"] --> B{"Boîte de dialogue<br/>qui pose une question ?"}
    B -- oui --> C["Elle passe devant<br/>(dans le panneau)"]
    B -- non --> D{"Steam sans compte ?"}
    D -- oui --> E["Steam affiché"]
    D -- non --> F{"Mise à jour<br/>en cours ?"}
    F -- oui --> G["On attend<br/>(% pour Steam)"]
    F -- non --> W{"Fenêtre du lancement<br/>immobile depuis 2 s ?"}
    W -- oui --> X["Lue : « Jouer » appuyé tout seul,<br/>sinon traduite, sinon montrée"]
    W -- non --> H{"6 s sans<br/>signe de vie ?"}
    H -- oui --> I["« Afficher le launcher »<br/>mis en avant"]
    H -- non --> A
```

## Pièges et choses à savoir

- Un jeu lancé **en administrateur** : Windows refuse de mettre sa boîte de dialogue « toujours au-dessus ».
  Gamer Room retire alors le bouclier pour qu'elle soit visible.
- Une fenêtre **dessinée par le jeu lui-même** (rien de reconnaissable pour Windows) reste derrière : c'est le filet
  de sécurité qui la rattrape.
- Steam qui **vient de démarrer** met un moment à se connecter tout seul : on ne vérifie la connexion qu'après 20 s.
- Le programme d'une fenêtre de launcher repérée n'est **pas** « le jeu qui charge », même rangé dans le dossier du
  jeu : sinon il comptait comme signe de vie et le filet de sécurité ne se déclenchait jamais (launcher Larian).
- **B (ou Échap) annule** le lancement, mais seulement tant qu'un launcher attend le joueur (le jeu n'a pas démarré :
  rien à perdre). Une fois le jeu en train de charger, B ne fait rien (un appui par erreur le fermerait). Annuler
  ferme aussi les fenêtres ouvertes pendant ce lancement (le launcher), jamais Steam, Epic…

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Panneau des fenêtres](./panneau-des-fenetres.md)
