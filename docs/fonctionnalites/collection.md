# Collection : tous les jeux, PC et PlayStation, sur une étagère

**Mots-clés :** collection, PlayStation, PSN, PS4, PS5, trophées, platine, NPSSO, token, compte Sony, boîtier,
boîte PC, étagère à étages, livres, tranche, inspecter, ouvrir la boîte, disque, PEGI, classification d'âge,
changer la jaquette, heures de jeu, sessions, rareté

**Fichiers :**
[CollectionScreen.tsx](../../src/renderer/src/collection/CollectionScreen.tsx) ·
[CollectionScene.ts](../../src/renderer/src/collection/CollectionScene.ts) ·
[buildCollection.ts](../../src/renderer/src/collection/buildCollection.ts) ·
[boxTextures.ts](../../src/renderer/src/collection/boxTextures.ts) ·
[caseStyles.ts](../../src/renderer/src/collection/caseStyles.ts) ·
[consoleLogos.ts](../../src/renderer/src/collection/consoleLogos.ts) ·
[caseModel.ts](../../src/renderer/src/collection/caseModel.ts) ·
[pegiLogos.ts](../../src/renderer/src/collection/pegiLogos.ts) (et les logos d'âge du dossier [pegi/](../../src/renderer/src/collection/pegi/)) ·
[collection.css](../../src/renderer/src/collection/collection.css) ·
[collection.ts](../../src/shared/collection.ts) ·
[psnAuth.ts](../../src/main/psn/psnAuth.ts) ·
[psnGames.ts](../../src/main/psn/psnGames.ts) ·
[psnCovers.ts](../../src/main/psn/psnCovers.ts) ·
[collectionRatings.ts](../../src/main/collectionRatings.ts) ·
[CoverPicker.tsx](../../src/renderer/src/components/CoverPicker.tsx) ·
[PsnSettings.tsx](../../src/renderer/src/components/PsnSettings.tsx) ·
[QuickMenu.tsx](../../src/renderer/src/components/QuickMenu.tsx)

## En une phrase

**Menu → Collection** (DA de test : bouton de la barre d'icônes de Pop, tuile de la section Bibliothèque) ouvre un espace à part (sans lampe à lave) : un meuble à plusieurs étages où sont posés
**tous** les jeux du joueur, ceux de Gamer Room dans des boîtes PC et ceux joués sur PlayStation dans des boîtes
PS4 / PS5. On en sort une pour l'inspecter : heures de jeu, sessions, trophées.

## Ce que voit le joueur

- **À l'arrivée, une étagère de livres** : les boîtes sont rangées **de profil**, serrées, on ne voit que leur tranche.
  Un étage par catégorie, dans l'ordre **PS4, PS5, PC**, avec son nom et son nombre de jeux (« PS4 · 8 jeux ») ; une
  catégorie trop longue continue sur l'étage suivant. La catégorie d'un jeu = le format de sa boîte (sa plateforme la
  plus jouée). Le livre choisi sort à moitié du rang. Cette étagère est vue d'un peu plus loin que la vue de face.
- **Clic (Entrée, A) sur un livre** : sa catégorie s'ouvre, ses boîtes **pivotent de face**, en grille qu'on fait
  défiler (le jeu cliqué reste choisi). Titre « Collection · PS4 » ; les onglets changent de catégorie, « Tout » et le
  bouton « ← Étagère » ramènent aux livres.
- **Les boîtes** ont
  leurs vraies proportions : la **boîte PC** (boîtier DVD) est plus haute que les **boîtes PS4 / PS5** (Blu-ray),
  et la PS5 est plus fine. Elles imitent les **vraies boîtes** : bandeau bleu avec le vrai logo « PS4 », bandeau
  blanc avec le logo « PS5 », bandeau noir « PC » ; la tranche reprend le bandeau et le nom du jeu ; le **dos** a un
  titre, des « captures » et une bande de mentions légales (logos, petites lignes, code-barres). Deux **coques aux
  bords arrondis** et une fine **fente** sur trois côtés montrent qu'elles s'ouvrent ; le plastique est **brillant**
  (reflets qui bougent avec la boîte).
- **Le PEGI** du jeu (lu sur Steam) est imprimé comme sur les boîtes européennes : le logo de l'âge en bas à gauche
  du devant et en bas de la tranche ; au dos, le logo et les pictogrammes des raisons (violence, peur…).
- **Filtres** en haut : Tout, PC, PS4, PS5 (LB / RB à la manette, Tab au clavier, ou clic). Sur l'étagère de livres ils
  filtrent ; sur une catégorie de face, ils en changent.
- **Choisir** une boîte : la souris, les flèches ou la croix (haut / bas : l'étage voisin, la boîte la plus proche).
  De face, elle avance un peu, avec une lueur de la palette, et la souris l'**incline** vers elle (comme le
  carrousel du hub) avec un reflet qui glisse.
- **Inspecter** (clic, Entrée, A) : la boîte **sort** de l'étagère et vient au premier plan, le reste s'assombrit.
  Gauche / droite (ou glisser à la souris) la font tourner : tranche, dos ; la souris l'incline aussi. **Clic sur la
  boîte (Entrée, A) : elle s'OUVRE** (le couvercle tourne sur sa charnière, le **disque** du jeu apparaît), un autre
  clic la ferme. B, Échap ou un clic à côté la range (retour : inspection → catégorie → livres → fermer).
  À droite, sa fiche :
  - le temps de jeu total, puis le détail par plateforme (PC avec son magasin, PS4, PS5) : heures, sessions, durée
    moyenne d'une session, première et dernière partie ;
  - les **trophées** : % obtenu, nombre par type (Platine, Or, Argent, Bronze), la date du platine,
    « Encore N trophées pour le platine », et les **3 trophées les plus rares** obtenus (« 0,3 % des joueurs »).
- **Changer la jaquette** : C / bouton X (carré), ou « Changer la jaquette » en haut. La fenêtre « Jaquette » du hub
  (SteamGridDB) s'ouvre ; c'est la jaquette de l'exemplaire le plus joué qui change (celle que la boîte montre).
  Jeu PC : elle change aussi dans le hub. Jeu PlayStation : elle est écrite dans la copie des jeux PlayStation.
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
  l'[étagère du hub](./etagere-3d.md) (1 unité = 1 pixel sur le plan de l'écran). Les faces des boîtes sont
  dessinées sur des canvas ([boxTextures.ts](../../src/renderer/src/collection/boxTextures.ts))
  **seulement pour les étages proches de l'écran**, et libérées quand ils s'éloignent. L'image n'est redessinée que
  quand quelque chose bouge.
- **Deux vues** (`setItems(items, view)`) : `spines` (livres : chaque boîte tournée d'un quart de tour, tranche vers
  nous, rangs par catégorie) et `face` (grille). Changer de vue anime les boîtes qui restent ; celles des autres
  catégories disparaissent. Les rangs n'ont pas tous la même hauteur : défilement et images préparées se comptent en
  pixels (`rowTop`, `rowH`), haut / bas passe à la boîte la plus proche du rang voisin (`neighbor`).
- **Le défilement** : chaque boîte garde sa place SUR le meuble (`cur.y`), et le défilement s'ajoute seulement à
  l'affichage, comme pour les planches. Seule la boîte inspectée, fixe au premier plan, n'en a pas (elle change de
  repère en sortant et en rentrant, sans sauter).
- **Le boîtier en 3D** ([caseModel.ts](../../src/renderer/src/collection/caseModel.ts)) : deux coques
  `RoundedBoxGeometry` (couvercle et fond) séparées par une fente de 0,7 mm, une tranche d'un seul morceau collée au
  fond (la charnière), et le couvercle accroché à un pivot sur le bord gauche : le tourner ouvre la boîte. Dedans, le
  fond (son rebord, la place du disque) et un petit support rond. Le disque (120 mm, image dessinée par
  `drawDisc`) est UN seul objet pour toute la scène, posé dans la boîte inspectée quand elle s'ouvre. Plastique
  brillant : `MeshPhysicalMaterial` avec vernis (`clearcoat`), qui reflète une pièce virtuelle (`RoomEnvironment`).
- **Le modèle de boîte** (cas général, le même pour tous les jeux) : la jaquette est glissée sous le bandeau de la
  plateforme, rognée plutôt en bas (le titre du jeu est souvent en haut de l'image). La tranche prend les couleurs de
  la jaquette (floutée). Le dos n'a pas encore de vraies images : ses « captures » sont des morceaux agrandis de la
  jaquette, et le code-barres est décoratif (tiré du nom du jeu). Plus tard, une base de données de vraies boîtes
  (avant, dos, tranche) pourra remplacer ce cas général.
- **Les logos** ([consoleLogos.ts](../../src/renderer/src/collection/consoleLogos.ts)) sont de vrais tracés
  vectoriels, repris des fichiers de Wikimedia Commons (lettres « PS4 », « PS5 », symbole PlayStation). Ils ne sont
  permis que sur les boîtes (décision [0035](../decisions/0035-logos-des-boites.md)).
- **Le PEGI** ([collectionRatings.ts](../../src/main/collectionRatings.ts)) : la classification d'âge du pays du joueur,
  lue sur Steam (`IStoreBrowseService/GetItems`, comme la fiche du hub), mais seulement elle, et pour 30 jeux par
  demande. Un jeu qui n'est pas un jeu Steam est cherché sur Steam par son nom exact ; absent de Steam = pas de PEGI.
  Gardée **30 jours** (`collection-ratings-<pays>.json`) : elle ne change presque jamais. L'interface la demande par
  paquets de 20 en arrière-plan ; une boîte dont le PEGI arrive est redessinée. Les logos d'âge sont les vrais
  (Wikimedia Commons) ; les pictogrammes des raisons sont **dessinés** ([pegiLogos.ts](../../src/renderer/src/collection/pegiLogos.ts)) :
  les officiels sont protégés par le droit d'auteur. Les raisons viennent de Steam en anglais, reconnues par mots-clés.
  Seul le PEGI est dessiné (rien dans un pays qui utilise ESRB…).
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
- **Les logos d'âge PEGI** sont lus comme des adresses `data:` (`?raw` de Vite), pas comme des fichiers : une image
  d'un fichier de l'appli installée « salirait » le canvas, et la carte graphique le refuserait.
- Un **livre choisi** qui sort vers nous paraîtrait glisser de côté (perspective) : sa place est recalée en largeur
  seulement (en hauteur, elle suivrait mal le défilement).
- Deux jeux différents au nom proche restent séparés (« The Last of Us Remastered » ≠ « The Last of Us Part I ») ;
  un même jeu au nom très différent d'une plateforme à l'autre n'est pas regroupé.

## Pour aller plus loin

- [Paramètres](./parametres.md) · [L'étagère 3D](./etagere-3d.md) · [Jaquettes](./jaquettes.md) ·
  décisions [0030](../decisions/0030-compte-playstation.md), [0035](../decisions/0035-logos-des-boites.md)
