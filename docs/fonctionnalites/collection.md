# Collection : tous les jeux, PC et PlayStation, sur une étagère

**Mots-clés :** collection, PlayStation, PSN, PS4, PS5, trophées, platine, NPSSO, token, compte Sony, boîtier,
boîte PC, étagère à étages, inspecter, heures de jeu, sessions, rareté

**Fichiers :**
[CollectionScreen.tsx](../../src/renderer/src/collection/CollectionScreen.tsx) ·
[CollectionScene.ts](../../src/renderer/src/collection/CollectionScene.ts) ·
[buildCollection.ts](../../src/renderer/src/collection/buildCollection.ts) ·
[boxTextures.ts](../../src/renderer/src/collection/boxTextures.ts) ·
[caseStyles.ts](../../src/renderer/src/collection/caseStyles.ts) ·
[collection.css](../../src/renderer/src/collection/collection.css) ·
[collection.ts](../../src/shared/collection.ts) ·
[psnAuth.ts](../../src/main/psn/psnAuth.ts) ·
[psnGames.ts](../../src/main/psn/psnGames.ts) ·
[psnCovers.ts](../../src/main/psn/psnCovers.ts) ·
[PsnSettings.tsx](../../src/renderer/src/components/PsnSettings.tsx) ·
[QuickMenu.tsx](../../src/renderer/src/components/QuickMenu.tsx)

## En une phrase

**Menu → Collection** (DA de test : bouton de la barre d'icônes de Pop, tuile de la section Bibliothèque) ouvre un espace à part (sans lampe à lave) : un meuble à plusieurs étages où sont posés
**tous** les jeux du joueur, ceux de Gamer Room dans des boîtes PC et ceux joués sur PlayStation dans des boîtes
PS4 / PS5. On en sort une pour l'inspecter : heures de jeu, sessions, trophées.

## Ce que voit le joueur

- **Un meuble à étages**, avec les boîtes posées de face (on voit les jaquettes), triées par nom. Les boîtes ont
  leurs vraies proportions : la **boîte PC** (boîtier DVD) est plus haute que les **boîtes PS4 / PS5** (Blu-ray),
  et la PS5 est plus fine. Un bandeau en haut dit « PC », « PS4 » ou « PS5 » (sans aucun logo).
- **Filtres** en haut : Tout, PC, PS4, PS5 (LB / RB à la manette, Tab au clavier, ou clic).
- **Choisir** une boîte : la souris, les flèches ou la croix. Elle avance un peu, avec une lueur de la palette.
- **Inspecter** (clic, Entrée, A) : la boîte **sort** de l'étagère et vient au premier plan, le reste s'assombrit.
  Gauche / droite (ou glisser à la souris) la font tourner : tranche, dos. B, Échap ou un clic à côté la range.
  À droite, sa fiche :
  - le temps de jeu total, puis le détail par plateforme (PC avec son magasin, PS4, PS5) : heures, sessions, durée
    moyenne d'une session, première et dernière partie ;
  - les **trophées** : % obtenu, nombre par type (Platine, Or, Argent, Bronze), la date du platine,
    « Encore N trophées pour le platine », et les **3 trophées les plus rares** obtenus (« 0,3 % des joueurs »).
- Sans compte PlayStation relié, un bandeau propose d'ouvrir les Paramètres.

**Relier son compte PlayStation** : Paramètres → Général → « Compte PlayStation ». Le joueur se connecte sur
playstation.com, ouvre la page de Sony indiquée sous le champ, copie le code « npsso », le colle, puis
« Enregistrer ». Dessous : l'état de la connexion, « Actualiser », et « Déconnecter et tout effacer ».

## Comment ça marche

- **Pas d'API officielle** : Sony n'en propose pas. On utilise celle de l'appli PlayStation pour téléphone, comme
  les outils de la communauté (décision [0030](../decisions/0030-compte-playstation.md)).
- **Trois clés** ([psnAuth.ts](../../src/main/psn/psnAuth.ts)) :
  - le **NPSSO**, cookie de connexion du compte Sony (~60 jours). Il ouvre **tout** le compte : Gamer Room s'en sert
    une seule fois, à l'enregistrement, puis l'**oublie** (jamais écrit, jamais dans le journal) ;
  - le **token de rafraîchissement** (10 jours, droits de l'appli mobile) : c'est lui qui est gardé, **chiffré par
    Windows** (`safeStorage`) dans `psn-auth.json` ;
  - le **token d'accès** (1 heure), seulement en mémoire, envoyé avec chaque demande.
  Mesuré en décembre 2026 : rafraîchir ne redonne **pas** 10 jours. Après 10 jours, il faut coller un nouveau code.
- **L'instantané** ([psnGames.ts](../../src/main/psn/psnGames.ts)) : une copie des jeux PS4 / PS5 (heures, sessions,
  dates, résumé des trophées) est gardée dans `psn-games.json`. La Collection affiche **toujours** cette copie, même
  quand la connexion a expiré. Elle est mise à jour 15 s après le démarrage de Gamer Room (si la connexion est
  valable) et avec « Actualiser ». Le détail des trophées d'un jeu, lui, est lu à l'inspection (il faut donc une
  connexion valable).
- **PS4 ou PS5 ?** Le numéro du jeu chez Sony : `CUSA…` = jeu PS4, `PPSA…` = jeu PS5 (très fiable). Sinon la
  catégorie de Sony (souvent « unknown »), sinon la plateforme de ses trophées, sinon PS4. C'est la **version** du
  jeu, pas la console : un jeu PS4 joué sur une PS5 reste un jeu PS4. Les jeux PS3 et Vita ne sont pas lus (Sony ne
  donne pas leurs heures).
- **Les trophées d'un jeu** sont reliés à lui par son numéro (Sony sait faire ce lien, 5 jeux par demande), sinon par
  son nom.
- **Un même jeu = une seule boîte** ([buildCollection.ts](../../src/renderer/src/collection/buildCollection.ts)) :
  les noms sont comparés après avoir retiré les mots ajoutés par Sony (« PS4™ & PS5™ », « Trophies »,
  « Digital Deluxe Edition », [collection.ts](../../src/shared/collection.ts)). La boîte prend le format de la
  plateforme **la plus jouée**, et les heures s'additionnent. Les doublons du PC (Steam + Epic) ne comptent qu'une fois.
- **Jaquettes** ([psnCovers.ts](../../src/main/psn/psnCovers.ts)) : SteamGridDB si la clé est mise, sinon l'icône
  **carrée** du jeu chez Sony, posée au milieu d'un fond fait de la même image floutée. Elles arrivent en
  arrière-plan, une par une.
- **L'étagère en 3D** ([CollectionScene.ts](../../src/renderer/src/collection/CollectionScene.ts)) : three.js, comme
  l'[étagère du hub](./etagere-3d.md) (1 unité = 1 pixel sur le plan de l'écran). Les faces des boîtes (bandeau +
  jaquette, tranche avec le nom, dos) sont dessinées sur des canvas ([boxTextures.ts](../../src/renderer/src/collection/boxTextures.ts))
  **seulement pour les étages proches de l'écran**, et libérées quand ils s'éloignent. L'image n'est redessinée que
  quand quelque chose bouge.
- **Un espace à part** : l'écran est opaque, et la lampe à lave est **coupée** tant qu'il est ouvert (`active` de
  `LavaBackground`, App.tsx). Les couleurs du meuble viennent de la palette ; celles des boîtiers
  ([caseStyles.ts](../../src/renderer/src/collection/caseStyles.ts)) sont celles des objets, comme une jaquette.

## Pièges et choses à savoir

- **Le NPSSO ne doit jamais être gardé** ni écrit dans le journal, et les tokens ne partent que chez Sony. Le code
  passe de l'interface au main à l'enregistrement, puis disparaît (le champ est vidé).
- **Le collage dans le chat de Claude** : un code NPSSO collé dans une conversation doit être considéré comme grillé
  (se déconnecter de playstation.com pour l'invalider).
- **L'API de l'appli mobile n'est pas officielle** : Sony peut la changer. Chaque partie lue à part (profil, trophées)
  peut échouer sans empêcher le reste.
- Une **erreur 4xx** de Sony au rafraîchissement (mot de passe changé, déconnexion de tous les appareils) efface la
  connexion gardée ; une coupure d'Internet, non.
- Les applis (Netflix, YouTube…) peuvent apparaître parmi les jeux PS4 : Sony les range parfois avec eux.
- Deux jeux différents au nom proche restent séparés (« The Last of Us Remastered » ≠ « The Last of Us Part I ») ;
  un même jeu au nom très différent d'une plateforme à l'autre n'est pas regroupé.

## Pour aller plus loin

- [Paramètres](./parametres.md) · [L'étagère 3D](./etagere-3d.md) · [Jaquettes](./jaquettes.md) ·
  décision [0030](../decisions/0030-compte-playstation.md)
