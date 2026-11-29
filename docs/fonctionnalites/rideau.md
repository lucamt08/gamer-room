# Le rideau des transitions

**Mots-clés :** curtain, transition, fondu, écran de chargement, Retour à Gamer Room, flash, clignotement,
bureau visible, vieille image, paintAck, c'est dessiné, écran d'accueil, splash, Riot, toujours au-dessus

**Fichiers :**
[curtain.ts](../../src/main/curtain.ts) ·
[paintAck.ts](../../src/main/paintAck.ts) ·
[usePaintAck.ts](../../src/renderer/src/usePaintAck.ts) ·
[splashGuard.ts](../../src/main/splashGuard.ts) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[SplashScreen.tsx](../../src/renderer/src/components/SplashScreen.tsx) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

Le rideau est une fenêtre plein écran, au-dessus de tout, qui **couvre l'écran en fondu** pendant chaque passage
du hub au jeu (et inversement). Derrière lui, il peut se passer n'importe quoi ; il ne se lève qu'une fois la suite
**prête et dessinée**. Comme sur une console : jamais de bureau, jamais de fenêtre qui clignote.

## Ce que voit le joueur

- Au lancement : un fondu vers l'écran de chargement (jaquette du jeu en fond), puis un fondu vers le jeu.
- À la fin : « Retour à Gamer Room… », puis un fondu vers l'étagère.
- Jamais : le bureau, une vieille image de l'étagère, un launcher qui apparaît une seconde.

## Comment ça marche

### Les trois états du rideau

| État | Quand | Ce qu'il fait |
| --- | --- | --- |
| **Caché** | Dans le hub | Rien |
| **Couvre** | Pendant une transition | Au-dessus de tout, opaque : écran de chargement ou « Retour à Gamer Room… » |
| **Fond** | Pendant la partie | Juste **derrière** le jeu, figé. Si le jeu se ferme ou se réduit, c'est lui qu'on voit, jamais le bureau |

Les deux fonctions principales : `coverScreen()` (le rideau tombe, en fondu de 220 ms) et `liftCurtain()` (il se
lève). Les opérations passent **l'une après l'autre** (file d'attente) : un fondu n'en croise jamais un autre.

### Exemple : le retour au hub

```mermaid
sequenceDiagram
    participant J as Jeu
    participant R as Rideau
    participant H as Hub
    Note over J: Le jeu se ferme
    R->>R: couvre l'écran (fondu)<br/>« Retour à Gamer Room… »
    H->>H: réapparaît DERRIÈRE le rideau
    H->>H: se redessine
    H-->>R: « c'est dessiné » (paintAck)
    R->>R: se lève (fondu)
    Note over H: Le joueur voit l'étagère
```

### « C'est dessiné » ([paintAck.ts](../../src/main/paintAck.ts))

Une fenêtre qui reçoit un nouvel état met quelques images à se redessiner. Si on lève le rideau trop tôt, on voit
l'ancienne image une fraction de seconde. Donc :

1. le processus principal envoie un **numéro** avec le nouvel état ;
2. l'interface le renvoie **deux images plus tard** ([usePaintAck.ts](../../src/renderer/src/usePaintAck.ts)) ;
3. on attend ce retour avant de lever le rideau (au plus 1 s, si l'interface est lente).

### Le bouclier du lancement

Pendant un lancement, le rideau est en plus **« toujours au-dessus »** et empêche les autres programmes de prendre
la main : les launchers s'ouvrent **derrière** l'écran de chargement. Voir
[Lancement d'un jeu](./lancement-d-un-jeu.md) et [Quand le lancement attend le joueur](./lancement-bloque.md).

### Les écrans d'accueil des launchers ([splashGuard.ts](../../src/main/splashGuard.ts))

Certains launchers ouvrent d'abord un petit écran « toujours au-dessus », sans barre de titre (ex. le logo du Riot
Client pendant 2-3 s). Plus récent que le rideau, il passait **devant**. Windows prévient Gamer Room dès qu'une
fenêtre apparaît : tant que le rideau couvre l'écran, ces écrans d'accueil sont aussitôt renvoyés derrière.

## Pièges et choses à savoir

::: danger Les règles d'or des transitions
- **Toute** transition hub ↔ jeu passe par le rideau.
- Ne **jamais** faire apparaître ou disparaître le hub ou le jeu d'un coup à l'écran : Windows remontre la
  **dernière image** d'une fenêtre qui réapparaît (flash de l'étagère ou du bureau).
- Le hub est **caché** pendant la partie.
:::

- **Chromium arrête de dessiner** une fenêtre cachée par une autre (pour économiser). Le hub ne se redessinait donc
  pas sous le rideau. Ce calcul est coupé dans [index.ts](../../src/main/index.ts) (`CalculateNativeWinOcclusion`).
- Pour mettre le rideau « toujours au-dessus », on passe par Windows directement (`wm.setTopmost`), **pas** par
  `setAlwaysOnTop` d'Electron : celui-ci faisait apparaître toutes les fenêtres du PC une seconde.
- Le « Retour à Gamer Room… » du hub (dans `App.tsx`) est **identique** à celui du rideau : le fondu ne se voit pas.

## Pour aller plus loin

- [La décision : pourquoi un rideau](../decisions/0003-rideau-des-transitions.md)
- [Le hub et la barre des tâches](./hub-et-barre-des-taches.md)
