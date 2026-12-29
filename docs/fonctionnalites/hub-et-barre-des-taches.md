# Le hub et la barre des tâches

**Mots-clés :** fenêtre principale, plein écran du hub, F11, Commencer en plein écran, barre des tâches cachée, touche
Windows, menu Démarrer, 1 pixel en bas, bande, masquage automatique, façon console, une seule instance, passer en plein
écran, mettre en fenêtre, voile, transition, lag, saccade

**Fichiers :**
[hub.ts](../../src/main/hub.ts) ·
[hubZoom.ts](../../src/main/hubZoom.ts) ·
[shared/hubZoom.ts](../../src/shared/hubZoom.ts) ·
[zoom.html](../../src/renderer/zoom.html) ·
[zoom.ts](../../src/renderer/src/hubZoom/zoom.ts) ·
[zoomShader.ts](../../src/renderer/src/hubZoom/zoomShader.ts) ·
[marks.ts](../../src/renderer/src/hubZoom/marks.ts) ·
[hubResized.ts](../../src/renderer/src/hubZoom/hubResized.ts) ·
[taskbar.ts](../../src/main/taskbar.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[index.ts](../../src/main/index.ts) ·
[background.ts](../../src/main/background.ts)

## En une phrase

Le hub couvre **tout** l'écran, tout le temps, et la barre des tâches de Windows est cachée pendant qu'on utilise
Gamer Room, comme sur une console. Seule la touche Windows la fait revenir.

## Ce que voit le joueur

- Le hub en plein écran (ou en fenêtre, au choix : `F11`, ou « Plein écran » dans [Paramètres](./parametres.md) → Appli et
  dans les [réglages à la volée](./menu-en-jeu.md#les-reglages-a-la-volee) du menu sur le côté). « Commencer en plein écran »,
  dans Appli aussi, choisit comment il s'ouvre.
  Le passage de l'un à l'autre est un mouvement : la fenêtre grandit jusqu'aux bords de l'écran, ou y rétrécit.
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
  ses bords et sa place d'avant pour le remettre en fenêtre.

### Le passage en plein écran, et retour ([hubZoom.ts](../../src/main/hubZoom.ts))

Une fenêtre qui change de taille d'un coup montre son **ancienne** image dans un coin, et du noir autour, le temps que
l'interface se redessine. Ce moment-là existe toujours, mais on ne le voit plus : un **voile** transparent, posé sur
tout l'écran, montre un hub qui grandit pendant que le vrai change de taille **dessous**.

```mermaid
flowchart TD
    A["F11"] --> B["Photo de l'écran, posée sur le voile<br/>(l'œil ne voit rien changer)"]
    B --> C["Le voile fait grandir la photo"]
    B --> D["Dessous, le hub change de taille<br/>d'un coup et se redessine"]
    D --> E["« C'est dessiné » : photo du hub en grand"]
    C --> F["En plein mouvement, l'ancienne photo<br/>fond dans la nouvelle"]
    E --> F
    F --> G["Le voile s'efface sur le vrai hub"]
```

- **Le chef d'orchestre** est dans le main (`hubZoom.ts`). Le dessin est une petite page à part (`zoom.html`,
  `zoom.ts`), calculée par la carte graphique (`zoomShader.ts`). Le mouvement dure 0,6 s.
- **Une seule carte à l'écran, jamais deux.** En fenêtre et en plein écran, la carte et les infos du jeu ne sont pas
  exactement à la même place. Le hub donne donc leur place aux deux tailles (les « repères », `hubResized.ts`), et le
  voile les fait glisser de l'une à l'autre (`marks.ts`), où que soit le carrousel.
- **La barre du haut passe par un flou** : ses textes gardent leur taille en pixels, ils ne peuvent pas se superposer.
- **Le voile** laisse passer la souris, ne prend jamais la main, et n'existe que quand le hub est à l'écran.
- **Pas de mouvement** (changement d'un coup, comme avant) si une partie est en cours, si le panneau d'un autre
  programme est ouvert, ou si le rideau est là.
- `F11` appuyé pendant le mouvement : le dernier choix est appliqué juste après.
- Attendre que le hub soit **redessiné** après avoir changé de taille (`redrawn`) sert aussi ailleurs : quand il revient en
  plein écran par-dessus un jeu alors qu'il était dans une fenêtre ([Les animations de lancement](./animations-de-lancement.md)).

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
- **Le vrai coupable du lag : les jaquettes.** À chaque changement de taille, l'étagère redessinait toutes ses cartes
  d'un coup (240 chez Isaac). Le hub restait bloqué plusieurs secondes (3,7 s sur sa vidéo). Voir
  [L'étagère 3D](./etagere-3d.md) : c'est réglé là-bas, le voile n'aurait pas suffi.
- **Ne jamais photographier le hub trop tôt.** « Il a la bonne taille » ne veut pas dire « il est dessiné » : les
  premières photos n'avaient pas les cartes. `hubResized.ts` attend que la carte graphique ait fini (`isDrawn`).
- **Mesurer** : en développement, chaque passage écrit deux lignes « [plein écran] » dans le Terminal (durée de chaque
  étape, plus long trou entre deux images). Chez Isaac (écran 3440 × 1440, 174 Hz) : hub redessiné en 0,3 à 0,6 s,
  plus long trou de 12 à 74 ms.
- **Redonner la main au hub par-dessus un jeu** : Windows refuse si le hub est déjà affiché derrière. Il faut le
  cacher puis le réafficher (`showHubFullscreen`) ; sous le rideau, rien ne se voit.

## Pour aller plus loin

- [Décision 0061 : un voile pour le plein écran](../decisions/0061-voile-du-plein-ecran.md)
- [Le rideau des transitions](./rideau.md) · [Filets de sécurité](./filets-de-securite.md)
