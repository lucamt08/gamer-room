# Le hub et la barre des tâches

**Mots-clés :** fenêtre principale, plein écran du hub, F11, barre des tâches cachée, touche Windows, menu
Démarrer, 1 pixel en bas, bande, masquage automatique, façon console, une seule instance

**Fichiers :**
[hub.ts](../../src/main/hub.ts) ·
[taskbar.ts](../../src/main/taskbar.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[index.ts](../../src/main/index.ts) ·
[background.ts](../../src/main/background.ts)

## En une phrase

Le hub couvre **tout** l'écran, tout le temps, et la barre des tâches de Windows est cachée pendant qu'on utilise
Gamer Room, comme sur une console. Seule la touche Windows la fait revenir.

## Ce que voit le joueur

- Le hub en plein écran (ou en fenêtre, au choix : `F11`, ou « Plein écran » dans le bandeau du haut).
- Pas de barre des tâches en bas pendant qu'on utilise Gamer Room (hub ou partie en cours).
- **Touche Windows** : la barre des tâches revient (menu Démarrer, recherche, notifications). Elle reste visible
  jusqu'à ce que Gamer Room reprenne la main (clic dessus, bouton de la manette…).
- Gamer Room fermée, ou seulement près de l'horloge : la barre des tâches est normale.

## Comment ça marche

### La fenêtre du hub ([hub.ts](../../src/main/hub.ts))

- Le hub peut être **fermé puis recréé** (mode arrière-plan, voir [Temps de jeu](./temps-de-jeu.md)). Les autres
  fichiers ne gardent donc jamais la fenêtre de côté : ils la demandent à `getHub()` au moment où ils en ont besoin.
- **Une seule instance** : relancer Gamer Room alors qu'elle tourne déjà rouvre simplement le hub existant.
- Il est mis **en plein écran avant d'être affiché**, sinon on voyait une seconde la fenêtre normale avec sa barre en haut.
- Son plein écran est **« fait maison »** (`setHubFullscreen`) : la fenêtre perd ses bords (barre de titre,
  bordure) et prend exactement la taille de son écran. Ce n'est **pas** le plein écran d'Electron (`setFullScreen`) :
  voir le piège plus bas et [la décision](../decisions/0017-plein-ecran-du-hub-fait-maison.md). Gamer Room retient
  ses bords et sa place d'avant pour le remettre en fenêtre (`F11`, « Plein écran » du bandeau).

### La barre des tâches ([taskbar.ts](../../src/main/taskbar.ts))

- Windows prévient Gamer Room quand la fenêtre au premier plan change ; une vérification toutes les 0,5 s sert de
  filet de sécurité.
- La touche Windows est reconnue aux programmes qu'elle ouvre (menu Démarrer, recherche, centre de notifications).
- La barre reste cachée tant que le hub est affiché, qu'une partie est en cours **ou que le rideau est à l'écran**.
  Sans cette dernière condition, elle sortait une fraction de seconde par-dessus « Retour à Gamer Room… » : la
  partie était finie, le hub pas encore réaffiché (vu par le [robot testeur](../robot-testeur.md)).
- Le code qui cache et remontre la barre est dans [windowManager.ts](../../src/main/windowManager.ts) (`setTaskbarVisible`).

## Pièges et choses à savoir

::: warning Si Gamer Room plante
Une barre des tâches cachée **le reste** si Gamer Room plante (c'est Windows qui la garde ainsi). On la remontre donc
au démarrage de l'appli et à sa fermeture, même sur une erreur. En dernier recours : redémarrer le PC.
:::

- **La petite bande d'1 pixel, et le flash noir** : avec une barre des tâches en masquage automatique, Chromium
  raccourcit d'1 pixel une fenêtre en **plein écran d'Electron** dès qu'un autre programme a la main (Steam qui
  ouvre « Installer »…). Avant, `keepHubFullSize` lui redonnait sa taille juste après : deux changements de taille de
  tout l'écran en 4 ms, soit un **petit flash noir** et un à-coup. Le plein écran « fait maison » ne bouge plus du
  tout. `keepHubFullSize` reste comme filet de sécurité (changement de résolution, d'écran).
- **Ne jamais remettre `setFullScreen`** sur le hub (ni `isFullScreen` : il répond toujours « non »). Utiliser
  `setHubFullscreen` / `isHubFullscreen` de [hub.ts](../../src/main/hub.ts).
- **Redonner la main au hub par-dessus un jeu** : Windows refuse si le hub est déjà affiché derrière. Il faut le
  cacher puis le réafficher (`showHubFullscreen`) ; sous le rideau, rien ne se voit.

## Pour aller plus loin

- [Le rideau des transitions](./rideau.md) · [Filets de sécurité](./filets-de-securite.md)
