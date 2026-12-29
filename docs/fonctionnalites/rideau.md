# Le rideau des transitions

**Mots-clés :** curtain, transition, fondu, écran de chargement, Retour à Gamer Room, flash, clignotement,
bureau visible, vieille image, paintAck, c'est dessiné, écran d'accueil, splash, Riot, toujours au-dessus,
animation de lancement, envol de la jaquette, dispersion de la lave, noir, fente, jaquette floutée, téléportation,
Reprendre le jeu, plongée de la jaquette, rideau transparent, refreshCurtain, curtainTools, fond noir, saccade, G-Sync,
FreeSync, 48 images par seconde, shadeGame

**Fichiers :**
[curtain.ts](../../src/main/curtain.ts) ·
[curtainBacking.ts](../../src/main/curtainBacking.ts) ·
[paintAck.ts](../../src/main/paintAck.ts) ·
[usePaintAck.ts](../../src/renderer/src/usePaintAck.ts) ·
[splashGuard.ts](../../src/main/splashGuard.ts) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[index.ts](../../src/main/index.ts) ·
[launchTimeline.ts](../../src/shared/launchTimeline.ts) ·
[LaunchFlyAway.tsx](../../src/renderer/src/components/LaunchFlyAway.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[LaunchBlack.tsx](../../src/renderer/src/components/LaunchBlack.tsx) ·
[LaunchSlit.tsx](../../src/renderer/src/components/LaunchSlit.tsx) ·
[LaunchBackdrop.tsx](../../src/renderer/src/components/LaunchBackdrop.tsx) ·
[blurredCover.ts](../../src/renderer/src/blurredCover.ts) ·
[DaLoadingScreen.tsx](../../src/renderer/src/components/DaLoadingScreen.tsx) ·
[look.ts](../../src/renderer/src/theme/look.ts) ·
[da-curtain.css](../../src/renderer/src/theme/da-curtain.css) ·
[da-transitions.css](../../src/renderer/src/theme/da-transitions.css)

## En une phrase

Le rideau est une fenêtre plein écran, au-dessus de tout, qui **couvre l'écran en fondu** pendant chaque passage
du hub au jeu (et inversement). Derrière lui, il peut se passer n'importe quoi ; il ne se lève qu'une fois la suite
**prête et dessinée**. Comme sur une console : jamais de bureau, jamais de fenêtre qui clignote.

::: tip Une autre animation est choisie ?
Cette page raconte **L'originale**, l'animation du départ. Dans la DA principale, le joueur peut en choisir une autre (Le
trait, Lever de rideau, Le titre) : c'est alors elle qui tient le rideau, et elle a sa page,
[Les animations de lancement](./animations-de-lancement.md). Les règles d'or plus bas valent pour toutes, et L'originale
prend le relais dès qu'une autre ne peut pas se jouer.
:::

## Ce que voit le joueur

- Au lancement, dans le hub : la lave s'embrase aux couleurs du jeu, la jaquette va à gauche, **frémit**, puis
  **s'envole** vers le haut pendant que la lave **se disperse** vers les bords, jusqu'au **noir absolu**.
- Puis, sur ce même noir, une **fente horizontale** s'ouvre au milieu de l'écran et découvre l'écran de chargement
  (la jaquette **floutée** en fond, la jaquette nette, le titre, la barre).
- Le jeu prêt : un fondu au **noir**, et le jeu apparaît sur ce noir.
- « Reprendre le jeu » (hub ouvert pendant la partie) : le **retour des cartes joué à l'envers** (elles repartent en
  vague, la jaquette glisse à sa place de l'écran de chargement), la lave prend la couleur du jeu puis se disperse,
  **noir absolu**, et le jeu revient (~1,45 s).
- À la fin : « Retour à Gamer Room… », puis un fondu vers l'étagère, et les cartes reviennent en vague.
- Jamais : le bureau, une vieille image de l'étagère, un launcher qui apparaît une seconde.
- Dans les DA de test (« Nouvelle DA », « Cinéma », « Pop ») : **pas de lave**. Le fond du rideau est celui de la DA,
  et chaque DA a sa mise en scène (bandes noires et fente pour Cinéma, rond qui se referme puis s'ouvre pour Pop).
  Voir [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md#lancer-un-jeu-le-quitter-revenir).

## Comment ça marche

### Les trois états du rideau

| État | Quand | Ce qu'il fait |
| --- | --- | --- |
| **Caché** | Dans le hub | Rien |
| **Couvre** | Pendant une transition | Au-dessus de tout, opaque : écran de chargement ou « Retour à Gamer Room… » |
| **Fond** | Pendant la partie | Juste **derrière** le jeu, noir et figé. Si le jeu se ferme ou se réduit, c'est lui qu'on voit (le noir s'efface en fondu), jamais le bureau |

Les deux fonctions principales : `coverScreen()` (le rideau tombe, en fondu de 220 ms) et `liftCurtain()` (il se
lève). Les opérations passent **l'une après l'autre** (file d'attente) : un fondu n'en croise jamais un autre.

### La doublure noire, derrière le rideau ([curtainBacking.ts](../../src/main/curtainBacking.ts))

« Quitter le jeu » (ou le bouton Xbox / PS) : le rideau quitte sa place **derrière** le jeu et revient **par-dessus**
lui, en fondu, en partant de transparent. Pendant cette demi-seconde, plus rien ne cachait le bureau. Metro 2033 Redux
(plein écran exclusif) se retire dès qu'il perd la main : on voyait le bureau un dixième de seconde, une fois sur deux.

Une deuxième fenêtre, toute noire et sans page web (elle ne coûte rien), reste donc derrière le jeu avec le rideau. Le
jeu disparaît pendant le fondu ? On voit du noir. Elle est cachée dès que le rideau couvre tout.

### Devant un jeu figé : le cache noir

La même fenêtre noire a un deuxième travail (`shadeGame`). Menu en jeu ouvert, rideau qui s'ouvre ou se referme : le jeu est
**figé**, et c'est sa photo qu'on voit. Le fond noir se glisse alors **entre les deux** : devant le vrai jeu, sous la photo.
On ne le voit jamais.

À quoi sert-il ? Beaucoup d'écrans suivent le rythme du jeu (G-Sync, FreeSync). Windows voyait encore le jeu figé derrière notre
fenêtre transparente : un jeu qui ne dessine plus rien faisait tomber l'écran à **48 images par seconde au lieu de 174**, et nos
animations avec lui. Elles saccadaient juste quand on voyait le jeu, jamais quand le hub le cachait (mesuré avec Baldur's
Gate 3, 26/12/2026). Caché par une fenêtre opaque, le jeu ne compte plus.

Deux règles : il ne passe devant le jeu qu'une fois la photo **à l'écran** (sinon on verrait du noir), et il s'en va
**toujours** avant que le jeu se réveille (`unshadeGame`).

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

### L'animation de lancement : du hub au rideau sur du noir

Le hub et le rideau sont deux fenêtres, chacune avec **sa propre lampe à lave**. Une lave qui bouge ne peut pas
être identique dans les deux au même instant : on voyait la lave « se téléporter » au passage. Le passage se fait
donc sur une image **fixe et identique** des deux côtés, le noir absolu
([décision 0015](../decisions/0015-lancement-qui-passe-par-le-noir.md)).

Le déroulé, compté depuis le clic sur « Jouer » (toutes les durées sont dans
[launchTimeline.ts](../../src/shared/launchTimeline.ts) : pour changer le rythme, c'est là) :

| Moment | Où | Ce qui se passe |
| --- | --- | --- |
| 0 → 1 s | Hub | La lave s'embrase, les autres cartes sortent, la jaquette va à gauche (`ShelfScene.setLaunching`) |
| 1,05 s | Hub | La carte 3D est remplacée par son **image**, posée pile au même endroit, qui **frémit** 0,5 s puis **s'envole** ([LaunchFlyAway.tsx](../../src/renderer/src/components/LaunchFlyAway.tsx)) |
| 1,55 s | Hub | La lave **se disperse** : chaque goutte file vers le bord le plus proche, tout s'éteint (valeur `D` du [shader](../../src/renderer/src/lava/lavaShader.ts)) |
| 2,15 s | Hub | Un voile **noir absolu** finit de tout recouvrir ([LaunchBlack.tsx](../../src/renderer/src/components/LaunchBlack.tsx)) |
| 2,6 s | Rideau | Le rideau apparaît **sur le même noir** (`IGNITION_MS` dans `gameLauncher.ts`) |
| + 0,3 s | Rideau | La **fente** s'ouvre en 1 s ([LaunchSlit.tsx](../../src/renderer/src/components/LaunchSlit.tsx)) |

Pourquoi une **image** de la carte qui s'envole, et pas la carte 3D ? Le dessin de l'étagère (son canvas) ne couvre
pas tout l'écran : la carte serait coupée net en sortant par le haut.

### Reprendre le jeu : aussi sur du noir, en plus court

Même principe que le lancement, déroulé `RESUME_TIMELINE` (même fichier), compté depuis le clic sur « Reprendre » :

| Moment | Où | Ce qui se passe |
| --- | --- | --- |
| 0 → 1,1 s | Hub | Le **retour des cartes joué à l'envers** : elles repartent en vague sur les côtés, la jaquette glisse à sa place de l'écran de chargement (`ShelfScene`, départ « miroir »), l'interface s'efface sans flou (classe `resume-out`). La lave **s'embrase** aux couleurs de la jaquette, comme au lancement |
| 0,85 s | Hub | La lave (qu'on a eu le temps de voir à la couleur du jeu) **se disperse** (0,5 s) |
| 1,15 s | Hub | Le voile **noir absolu** recouvre tout (0,2 s) |
| 1,45 s | Rideau | Le rideau apparaît **sur le même noir** (son mode `'resume'` = noir simple, sans lave ni texte), puis le jeu passe devant |

Avant (jusqu'au 04/12/2026), la reprise copiait la lave du hub vers le rideau (`lavaSync.ts`) puis faisait apparaître
le rideau avec « Reprise de… » : filmé image par image, la lave du rideau avait une **autre forme** que celle du
hub et la jaquette sautait de place d'une image à l'autre (la même « téléportation » qu'au lancement avant la
[décision 0015](../decisions/0015-lancement-qui-passe-par-le-noir.md)). Ensuite (04/12/2026), la jaquette fonçait
vers l'écran jusqu'à le remplir : une jaquette verticale qui remplit un écran horizontal faisait bizarre. Essayés
puis écartés : le hub qui rapetisse en s'effaçant, et la jaquette qui s'agrandit aux dimensions de l'écran
(recadrée). Le retour des cartes à l'envers a été gardé : la reprise et le retour vont ensemble.

### Retour au hub : les cartes reviennent une fois le rideau levé

Le retour au hub (bouton Xbox / PS, fin de partie) passe par le rideau « Retour à Gamer Room… », jaquette petite à
gauche. Dessous, le hub se dessine avec ses cartes encore **parties** et la jaquette **pile à la même place** :
le fondu du rideau ne se voit pas. Le processus principal envoie `covered: true` (« tu es sous le rideau »), puis
`covered: false` une fois le rideau levé (`RunningState.covered`). C'est **seulement** quand ce `false` arrive
que les cartes reviennent, en vague depuis le centre : un seul mouvement par carte, rapide au départ puis
qui ralentit (`RETURN_EASE`, `ShelfScene.ts`). L'interface revient en fondu, **sans flou**. Sous le rideau, la lave
du hub garde celle du rideau (couleurs du jeu) : elle ne se calme qu'une fois le rideau levé, sous nos yeux.

Pourquoi tant de soin (filmé image par image, 04/12/2026) :
- les cartes revenaient dès que le hub avait la main. Mais il l'a parfois **avant** de recevoir « tu es sous le
  rideau » : elles glissaient dessous, et pendant le fondu on voyait **deux jaquettes**, puis un saut ;
- recalculée en plein mouvement, la place de la jaquette était fausse : elle restait grande au centre ;
- la lave du hub se calmait sous le rideau : au fondu, elle passait du vert au bleu d'un coup ;
- deux courbes d'animation empilées : les cartes restaient immobiles puis traversaient l'écran d'un coup ;
- un flou de 14 px sur toute l'interface : « flouté », et très lourd pour la carte graphique ;
- sur un PC très chargé, « caché dessous » et « levé » arrivent **d'un coup** : le hub ne se redessine qu'une fois, ne voyait jamais
  passer le premier, et ses cartes (avec toute l'interface) ne revenaient plus. Chaque « levé » est maintenant compté à son arrivée
  (`lifts`, App.tsx et AppConsole.tsx) ;
- le jeu n'était figé qu'après l'arrivée du hub : il tournait encore à pleine vitesse pendant le retour des cartes.
  Il est maintenant figé dès l'appui sur le bouton
  ([Bouton Xbox / PS](./bouton-xbox-ps-et-menu-en-jeu.md#le-principe-le-jeu-se-fige-sa-photo-prend-sa-place)).

Le fond de l'écran de chargement est la jaquette **floutée** ([blurredCover.ts](../../src/renderer/src/blurredCover.ts)) :
elle est dessinée dans une **petite** image au format de l'écran (320 px de large), floutée, puis étirée. Très
floue, elle n'a plus de détails : agrandie, elle ne paraît pas pixelisée, et la carte graphique n'a presque rien à
faire. Le rideau la prépare dès le clic sur « Jouer » (il reçoit l'état du lancement), pendant l'animation du hub.
Sous elle, la lave du rideau ne se dessine pas.

### Exemple : du chargement au jeu (et retour)

Pendant la partie, le rideau ne devient **jamais** transparent
([décision 0009](../decisions/0009-fondu-au-noir-avant-le-jeu.md)) :

1. le jeu est prêt : l'écran de chargement passe au **noir** en fondu (`dark`, classe `.curtain-dark`) ;
2. le rideau passe **derrière** le jeu, toujours opaque. Le jeu apparaît sur ce noir ;
3. le rideau reste **noir et figé** derrière le jeu pendant toute la partie (il ne dessine rien). Dès que le
   centre de l'écran n'est plus noir, on note que le jeu a dessiné (`watchGameDrawn`) : à partir de là, le rideau
   pourra faire son fondu **par-dessus** le jeu (« Quitter » du menu de Gamer Room, bouton Xbox / PS) ;
4. le jeu se ferme tout seul (croix, Alt+F4, menu du jeu) : sa fenêtre disparaît d'un coup, et on voit le noir du
   rideau. Chaque seconde, `syncBackdrop` regarde si plus rien ne cache le rideau (`wm.isFullyCovered`) : si oui,
   le noir s'efface **en fondu** (classe `.curtain-dark-out`) sur « Retour à Gamer Room… », animé tout de suite.
   C'est un fondu **dans** le rideau : la fenêtre, elle, reste opaque. Elle reste aussi derrière : si le jeu
   rouvre une fenêtre, celle-ci passe devant (et le rideau redevient noir et figé).

**Avant l'étape 1 : la fenêtre du jeu est-elle dessinée ?** Certains jeux ouvrent leur fenêtre bien avant d'y
dessiner quoi que ce soit : celle d'Elden Ring reste **toute blanche** 3 à 4 secondes. On passait donc de l'écran
de chargement à un grand écran blanc, puis au noir du jeu. Maintenant, tant que la fenêtre du jeu est blanche,
l'écran de chargement reste (`gameWindowStillBlank`, [gameLauncher.ts](../../src/main/gameLauncher.ts)) :

- Gamer Room demande à Windows une « photo » de la fenêtre du jeu, même cachée derrière le rideau
  (`wm.isWindowBlankWhite`), et regarde quelques centaines de points : tous blancs = pas encore dessinée ;
- la photo est prise **dans un autre fil** : un jeu occupé à charger la fait attendre (2,6 à 3,1 s mesurées avec
  Elden Ring), et le processus principal ne doit jamais rester bloqué ;
- on attend la **première** réponse jusqu'à 4 s (premier essai avec 0,7 s : la réponse arrivait après, et le blanc
  se voyait encore), puis 8 s au plus au total. Passé ce délai, le jeu est montré quand même : un jeu ne reste
  jamais caché à cause de cette vérification ;
- un jeu qui dessine tout de suite n'attend rien (Divinity 2 : réponse en 0,05 s).

**Pourquoi ne pas attendre la fin de la partie ?** Gamer Room considère la partie finie quand **tous** les
programmes du jeu sont fermés. Un jeu met souvent quelques secondes à se fermer après sa fenêtre (il sauvegarde…).
Avant `syncBackdrop`, le rideau restait figé (animation en pause, pas de texte) pendant ces secondes, puis
l'animation partait d'un coup.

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

Exception : quand le [panneau](./panneau-des-fenetres.md) montre une fenêtre sur l'écran de chargement (un launcher
où cliquer « Jouer »…), le rideau **n'est plus « toujours au-dessus »** et se range juste derrière elle ; il le
redevient à la fermeture du panneau. Voir [la décision](../decisions/0011-rideau-range-sous-la-fenetre-du-panneau.md).
**B** n'y annule le lancement que tant qu'un launcher attend le joueur ([CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx)).

### Les écrans d'accueil des launchers ([splashGuard.ts](../../src/main/splashGuard.ts))

Certains launchers ouvrent d'abord un petit écran « toujours au-dessus », sans barre de titre (ex. le logo du Riot
Client pendant 2-3 s). Plus récent que le rideau, il passait **devant**. Windows prévient Gamer Room dès qu'une
fenêtre apparaît : tant que le rideau couvre l'écran, ces écrans d'accueil sont aussitôt renvoyés derrière.

Les **notifications** des magasins (coin en bas à droite) sont rangées derrière de la même façon : voir
[Le panneau des fenêtres](./panneau-des-fenetres.md#les-notifications-des-magasins).

Pareil pour l'écran d'accueil **du jeu lui-même** (un programme du lancement en cours), mais seulement s'il est
petit (moins de 60 % de l'écran) : la vraie fenêtre d'un jeu en plein écran est souvent, elle aussi, « toujours
au-dessus » et sans bords, et celle-là ne doit surtout pas être rangée derrière.

### Le rideau dans les DA de test

Le rideau est une fenêtre à part, qui ne lit pas les réglages pour son allure. Le hub note donc la DA choisie et son fond dans
`localStorage` ([look.ts](../../src/renderer/src/theme/look.ts)), et le rideau la lit là (il est prévenu tout seul
quand elle change). `CurtainApp.tsx` choisit alors :

- **DA d'origine** : la lampe à lave et [LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ;
- **DA de test** : le fond de la DA (`.curtain-da-background`) et
  [DaLoadingScreen.tsx](../../src/renderer/src/components/DaLoadingScreen.tsx), placé et animé par
  [da-curtain.css](../../src/renderer/src/theme/da-curtain.css). Pour Pop, la fente est remplacée par un rond
  (`LaunchIris`, dans `LaunchSlit.tsx`).

Ce qui ne change PAS : le hub passe la main au rideau sur le noir absolu, aux mêmes heures
(`shared/launchTimeline.ts`), et le rideau reste noir derrière le jeu pendant la partie. Les sorties et retours du
hub propres à chaque DA sont dans [da-transitions.css](../../src/renderer/src/theme/da-transitions.css) : ils se
terminent tous avant l'heure du noir.

### Quand une autre animation tient le rideau

- La fenêtre du rideau est alors **transparente** : on voit le jeu à travers pendant qu'il s'ouvre et se referme. Ça se
  décide à la création d'une fenêtre, jamais après : `refreshCurtain` la **refait**, pendant qu'elle est cachée, quand
  l'animation ou la DA change dans les Paramètres.
- C'est [filmCurtain.ts](../../src/main/film/filmCurtain.ts) qui la conduit, avec les outils `curtainTools` (en bas de
  `curtain.ts`) : mêmes trois états, même file d'attente, une seule opération à la fois.
- Pendant la partie, elle est **noire** derrière le jeu, comme dans L'originale. Elle n'est transparente que le temps de
  s'ouvrir ou de se refermer, et la doublure noire reste alors sous elle : le bureau ne se voit jamais.
- Un jeu **figé** est remplacé par sa **photo**, posée au fond du rideau : il se referme sur elle à l'aller, il s'ouvre dessus au
  retour, et elle s'efface une fois le jeu revenu dessous.

### Quand le jeu veut l'écran pour lui tout seul

Certains jeux [tiennent l'écran à eux tout seuls](./bouton-xbox-ps-et-menu-en-jeu.md#les-jeux-qui-tiennent-l-ecran-a-eux-tout-seuls-gamescreen-ts).
Le rideau s'adapte, au lancement comme au retour :

- le jeu **passe devant le rideau tout seul** en prenant l'écran (`isGameOverCurtain`) : le rideau devient alors son fond noir
  **sans bouger** (`stepAside(over)`). Bouger une fenêtre, même derrière un tel jeu, lui fait rendre l'écran. Le rideau reste donc
  « toujours au-dessus » sur le papier ; il ne redevient une fenêtre normale (`lowerOnceGiven`) qu'une fois l'écran rendu ;
- le jeu est vraiment **exclusif**, ou il se réduit au lieu de passer devant : le rideau, noir, s'écarte **avant** (`stepAside()`).
  Windows ne rend pas l'écran à un jeu exclusif couvert par une autre fenêtre.

## Pièges et choses à savoir

::: danger Les règles d'or des transitions
- **Toute** transition hub ↔ jeu passe par le rideau.
- Ne **jamais** faire apparaître ou disparaître le hub ou le jeu d'un coup à l'écran : Windows remontre la
  **dernière image** d'une fenêtre qui réapparaît (flash de l'étagère ou du bureau).
- Le hub est **caché** pendant la partie.
:::

- **Une fenêtre de jeu toute neuve est souvent vide** (rien de dessiné : Decktamer, jeu Unity, ~2 s) et une fenêtre
  vide laisse voir ce qu'il y a derrière. Le rideau s'effaçait en fondu par-dessus : on voyait le bureau à travers
  le jeu (ticket #37). Et à la sortie, le rideau déjà affiché redevenait transparent pour son fondu (~250 ms de
  bureau). D'où la règle : pendant la partie, le rideau n'est jamais transparent (voir plus haut). Pour vérifier :
  « filmer » l'écran (petites captures toutes les 20 ms) pendant un lancement montre ce que voit le joueur ;
  regarder seulement quelles fenêtres sont au-dessus ne suffit pas (une fenêtre vide « couvre » l'écran).
- **Chromium arrête de dessiner** une fenêtre cachée par une autre (pour économiser). Le hub ne se redessinait donc
  pas sous le rideau. Ce calcul est coupé dans [index.ts](../../src/main/index.ts) (`CalculateNativeWinOcclusion`).
- Pour mettre le rideau « toujours au-dessus », on passe par Windows directement (`wm.setTopmost`), **pas** par
  `setAlwaysOnTop` d'Electron : celui-ci faisait apparaître toutes les fenêtres du PC une seconde.
- Le « Retour à Gamer Room… » du hub (dans `App.tsx`) est **identique** à celui du rideau : le fondu ne se voit pas.
- **« Retour à Gamer Room… » ne doit jamais rester affiché sans fin** : il attend que la partie soit finie, donc que
  Gamer Room ait compris que le jeu est fermé. Le 19/12/2026 il ne le comprenait pas (un autre programme avait repris
  le numéro d'un programme du jeu) : voir [Lancement d'un jeu](./lancement-d-un-jeu.md#fermer-le-jeu).
- **Un flash d'une seule image** au retour d'une partie : dans `CurtainApp.tsx`, le fondu « depuis le noir » était
  décidé dans un `useEffect`, qui passe **après** le dessin. Une image partait donc à l'écran avec « Retour à Gamer
  Room… » en pleine lumière, puis l'écran redevenait noir pour son fondu. `useLayoutEffect` passe **avant** le
  dessin. Invisible à l'œil nu image par image, mais ça se sentait ; c'est l'espion du
  [robot testeur](../robot-testeur.md) qui l'a mesuré (saut de lumière pendant 18 ms).
- **Le rideau ne se lève jamais sur rien** : si le jeu n'a ouvert aucune fenêtre, on reste sur l'écran de
  chargement ou on revient au hub (voir [Lancement d'un jeu](./lancement-d-un-jeu.md#un-jeu-qui-ne-demarre-pas)).
- **Une ligne d'1 pixel en haut de l'écran** pendant le chargement (et 8 pixels de bordure invisible autour) :
  c'était le « cadre épais » qu'Electron garde aux fenêtres sans cadre sous Windows. Le rideau est donc créé avec
  `thickFrame: false`, et Windows 11 ne lui dessine ni coins arrondis ni bordure (`wm.removeWindowDecorations`).
  Essai écarté : « recaler » le rideau en pixels réels. Ces 8 pixels sont des bordures **invisibles** : le rideau
  était déjà bien placé, et le recaler l'a rétréci de 8 pixels (bande à gauche).
- **Rangé derrière un jeu, il devenait « toujours au-dessus »** : juste derrière une fenêtre « toujours au-dessus », Windows met la
  nôtre au même étage. Quand le jeu rendait l'écran, le rideau restait par-dessus lui et tous les programmes : écran noir.
  `tuckBehindGame` lui retire cet étage : il va en haut des fenêtres **normales**.
- **Deux écrans de chargement l'un sur l'autre** (« Lancement du jeu… » et « Retour à Gamer Room… ») : dans
  `CurtainApp.tsx`, l'écran de chargement et la fente avaient la **même clé React** (`key`). Avec deux éléments
  voisins de même clé, React garde l'ancien écran au lieu de le remplacer. Chaque élément a donc sa propre clé
  (`ecran:…`, `fente:…`).

## Pour aller plus loin

- [La décision : pourquoi un rideau](../decisions/0003-rideau-des-transitions.md)
- [Le hub et la barre des tâches](./hub-et-barre-des-taches.md)
