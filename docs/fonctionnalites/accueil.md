# L'accueil (nouvelle DA) : rangée de jeux, sections et fiche en carte

**Mots-clés :** accueil, écran d'accueil, home, jeux récents, rangée, jaquettes plates, image de fond, hero, logo du
jeu, sections, onglets, LB, RB, tuiles, Nouveautés, Bibliothèque, Musique, Paramètres, tous les jeux, grille, tri,
filtre, recherche, installés en premier, pastille, heure, flèche, molette, une seule page, plus de menu, nouvelle DA,
style du hub, fiche du jeu, carte, options de lancement, fond dégradé

**Fichiers :**
[Home.tsx](../../src/renderer/src/home/Home.tsx) ·
[HomeBackdrop.tsx](../../src/renderer/src/home/HomeBackdrop.tsx) ·
[useShowcase.ts](../../src/renderer/src/home/useShowcase.ts) ·
[CoverRow.tsx](../../src/renderer/src/home/CoverRow.tsx) ·
[CoverCard.tsx](../../src/renderer/src/home/CoverCard.tsx) ·
[TabStrip.tsx](../../src/renderer/src/home/TabStrip.tsx) ·
[TileRow.tsx](../../src/renderer/src/home/TileRow.tsx) ·
[TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) ·
[sections.ts](../../src/renderer/src/home/sections.ts) ·
[StatusPill.tsx](../../src/renderer/src/home/StatusPill.tsx) ·
[LibraryPage.tsx](../../src/renderer/src/home/LibraryPage.tsx) ·
[libraryView.ts](../../src/renderer/src/home/libraryView.ts) ·
[home.css](../../src/renderer/src/home/home.css) ·
[gameArt.ts](../../src/main/gameArt.ts) ·
[GameCard.tsx](../../src/renderer/src/home/GameCard.tsx) ·
[ConsoleBackground.tsx](../../src/renderer/src/home/ConsoleBackground.tsx) ·
[homeProps.ts](../../src/renderer/src/home/homeProps.ts) ·
[AppConsole.tsx](../../src/renderer/src/AppConsole.tsx) ·
[main.tsx](../../src/renderer/src/main.tsx)

## En une phrase

Tout Gamer Room tient sur **un seul écran** qu'on parcourt à la manette : les jeux récents en haut, et dessous des
**sections** (Nouveautés, Magasin, Carnet, Bibliothèque, Musique, Paramètres) qu'on change avec LB / RB, sans ouvrir de menu.

## Ce que voit le joueur

Cet accueil est la **nouvelle DA, en test** : on l'allume dans **Paramètres → Allure → « Les trois autres styles » →
« Nouvelle DA (test) »**, et le hub se recharge tout de suite. « Gamer Room (original) » (le réglage de départ) garde l'étagère
3D et la lampe à lave.

**Pour revenir** : ses Paramètres à elle sont encore l'ancienne fenêtre (Général, Apparence, Bibliothèques…). C'est
**Paramètres → Apparence → « Style du hub »** ; le hub change quand on ferme la fenêtre.

1. **En haut, le jeu choisi** : son logo (ou son nom), une ligne « 61 h de jeu · RPG · 2015 · Steam », et sa grande
   image en fond d'écran. L'image change en fondu quand on passe à un autre jeu.
2. **« Jeux récents »** : une rangée de jaquettes plates (les derniers jeux lancés, puis les derniers ajoutés). La
   jaquette choisie grossit un peu, avec un cadre aux couleurs de la palette. La rangée glisse quand on avance.
3. **Une petite flèche ⌄ en bas** : il y a une suite. « Bas » (ou la molette, ou un clic sur la flèche) fait monter
   tout l'écran : le logo s'efface, la rangée monte, et les **sections** apparaissent.
4. **Les sections**, chacune avec sa rangée de tuiles :
   - **Nouveautés** : les vraies cartes (jeux gratuits Epic, actus, promos Steam). A ouvre directement la carte
     (page Steam, ou l'article dans le lecteur), puis « Toutes les nouveautés » ouvre la fenêtre complète ;
   - **Magasin** : les meilleurs prix du moment et des clés en promo, puis « Tout le magasin »
     (voir [Magasin](./magasin.md)) ;
   - **Carnet** : Mon carnet, Fil des amis, Journal, À jouer (voir [Carnet de jeux](./carnet.md)) ;
   - **Bibliothèque** : une tuile par bibliothèque (« Tous les jeux », Steam, Installés…), puis « Rechercher un jeu »,
     « Ajouter un jeu » (ceux de ce PC), « Ajouter un jeu (.exe) » et « Retirer des jeux » ;
   - **Musique** : les applis (Spotify, Discord…), les radios, YouTube Music, la partie vocale, le « Lecteur audio », la sortie
     du son ;
   - **Paramètres** : une tuile par rubrique, les manettes, la sortie du son, le plein écran, la langue ;
   - pendant une partie (hub ouvert avec le bouton Xbox / PS), **Jeu en cours** arrive en premier : Reprendre,
     Forcer la fermeture.
5. **La page « Tous les jeux »** (une tuile de Bibliothèque, ou LT) : toute la bibliothèque en grille, avec les
   bibliothèques en onglets en haut (LB / RB), une recherche, et trois boutons : « Installés en premier », le tri
   (A – Z, joués récemment, les plus joués, ajoutés récemment) et le filtre (installés, pas installés, jamais lancés).
   Chaque appui sur un bouton passe au choix suivant : pas de liste déroulante à ouvrir à la manette.
6. **En haut à droite**, une pastille de verre : rechercher, son, plein écran, et l'heure. À la manette, « haut »
   depuis la rangée de jeux y monte (un anneau clair entoure le bouton choisi).
7. **Le fond** : un dégradé sombre éclairé dans les coins par la couleur des boutons (du bleu avec « Normal »), ou un fond presque
   noir (« Sombre »), au choix dans Paramètres → Apparence. Pas de lampe à lave dans cette DA : rien ne bouge autour
   de la grande image du jeu, ni sur l'écran de chargement (voir
   [Lancer un jeu, le quitter, revenir](./da-cinema-et-pop.md#lancer-un-jeu-le-quitter-revenir)).
8. **La fiche du jeu** (A sur un jeu) : une grande carte au milieu de l'écran, par-dessus la rangée. En fond, la
   grande image du jeu ; en haut son logo, le magasin et la croix ✕ ; en bas à gauche les genres, les joueurs en ce
   moment (Steam), la description, la date de sortie, le développeur et l'éditeur. Tout en bas, une barre : **Jouer**
   (et ⌄ = options de lancement : modifier le jeu, changer la jaquette, fiche complète), le temps de jeu, les
   succès, la dernière partie, la taille, les avis Steam (ou la note Metacritic), et trois petits boutons
   (Modifier, Jaquette, Fiche complète). La **fiche complète** est l'ancien panneau de détails (succès en détail,
   bande-annonce, actualités) ; B y revient à la carte.

## Les commandes

| Où | Manette | Clavier | Effet |
| --- | --- | --- | --- |
| Rangée | ← → | ← → | Choisir un jeu |
| Rangée | A | Entrée | Ouvrir la fiche du jeu (Jouer est dedans) |
| Fiche | ← → / ↑ | ← → / ↑ | Parcourir la barre du bas / monter sur la croix |
| Fiche | X | C | Options de lancement |
| Fiche | B | Échap | Fermer (depuis la fiche complète : revenir à la carte) |
| Rangée, grille | Menu ☰ | – | Jouer directement |
| Rangée | ↓, LB, RB | ↓, Tab | Descendre aux sections |
| Rangée | ↑ | ↑ | Monter sur la pastille du haut (rechercher, son, plein écran) |
| Pastille du haut | ← → puis A | ← → puis Entrée | Choisir un bouton et l'utiliser (↓ ou B : redescendre) |
| Sections | LB / RB (icônes montrées à la manette seulement) | Maj+Tab / Tab | Section précédente / suivante |
| Sections | ← → puis A | ← → puis Entrée | Choisir et ouvrir une tuile |
| Sections | ↑ ou B | ↑ ou Échap | Remonter à la rangée |
| Partout | L3 | Ctrl+F | Rechercher un jeu |
| Accueil | LT | Z | Page « Tous les jeux » |
| Page Tous les jeux | ↑ depuis la 1re rangée | ↑ | Monter sur la recherche et les boutons de tri |
| Page Tous les jeux | B | Échap | Revenir à l'accueil |

## Comment ça marche

- **Deux fichiers pour le hub** : `main.tsx` lit le réglage `homeStyle` avant d'afficher le hub, puis montre
  `App.tsx` (la DA principale) ou `AppConsole.tsx` (cette DA). Changer le réglage recharge le hub (`App.tsx` d'un côté,
  `SettingsPanel.tsx` de l'autre) : passer de l'une à l'autre sans recharger demanderait de tout remettre à zéro à la main.
- `AppConsole.tsx` sert aussi aux DA **« Cinéma » et « Pop »** (il reçoit `variant`) : même navigation, mêmes
  fenêtres, un autre accueil. Voir [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md). Ce que reçoit un accueil
  est décrit une seule fois, dans `homeProps.ts`.
- **Les images du jeu** viennent de `gameArt.ts` (processus principal). D'abord les images de la bibliothèque Steam du
  jeu (`library_hero.jpg` et `logo.png`), même pour un jeu Epic ou GOG qui existe sur Steam sous le même nom ; puis
  SteamGridDB (« heroes », « logos »), avec la clé du joueur ou par le
  [serveur des jaquettes](./serveur-des-jaquettes.md). On vérifie qu'une image existe avant de la donner
  (certains jeux n'en ont pas). Le résultat est gardé dans `art-cache.json` (userData) ; un jeu sans image est
  redemandé au bout de 7 jours.
- **Le genre et l'année** viennent de la fiche du jeu (la même que le [panneau de détails](./panneau-de-details.md)).
- `useShowcase.ts` attend un court instant (180 ms) avant de demander : en faisant défiler vite, on ne télécharge pas
  les images de chaque jeu traversé.
- **Les Nouveautés** ne sont demandées qu'à la première descente dans les sections, pas au démarrage de l'appli.
- **La navigation** est dans `AppConsole.tsx` (`onHomeAction`, `onLibraryAction`) : les composants de `home/` ne font
  qu'afficher. Les tuiles appellent les fonctions d'AppConsole.tsx par une référence toujours à jour (`sectionActions`).
- Les fenêtres existantes (Nouveautés, Musique, Paramètres) savent maintenant s'ouvrir directement au bon endroit
  (`openFirst`, `initialView`, `initialTab`).

## Pourquoi c'est comme ça

- Avant, il fallait passer par le menu rapide (bouton Menu ☰) pour tout ce qui n'était pas un jeu : Nouveautés,
  Musique, Paramètres… chaque fois une fenêtre de plus. Avec les sections, tout est à un geste de la rangée de jeux,
  comme sur une console. Voir la décision [0020](../decisions/0020-accueil-en-sections.md).
- Les jaquettes sont **plates** (et plus des boîtes en 3D) : c'est ce qui rend la rangée lisible à côté de la grande
  image du jeu. L'étagère 3D (`shelf3d/`) n'est plus affichée sur cette version, mais son code est toujours là.
- Les boutons de tri **changent de choix à chaque appui** : une liste déroulante est pénible à la manette.

## Pièges et limites

- **Rien ne recule quand une fenêtre s'ouvre** : la grande
  image du jeu rétrécie laissait voir le fond tout autour (une bordure de lave). La fiche du jeu n'utilise pas
  `morphIn` : elle a sa propre petite animation d'apparition.
- La fiche ne montre pas les durées « Histoire principale / complétion » de la vidéo d'exemple : Gamer Room n'a
  pas cette donnée (elle viendrait d'un site tiers sans interface officielle). À la place : dernière partie,
  taille, avis.
- Les icônes des tuiles sont dessinées pour Gamer Room : jamais de logos de marques (Steam, Spotify…).
- Lancer un jeu efface l'interface en fondu (comme avant), mais il n'y a plus l'envol de la boîte 3D vers l'écran de
  chargement.
- Si la nouvelle DA est gardée pour de bon : supprimer `App.tsx` et ce qu'il est seul à utiliser (`floors/`, `pages/`,
  `fullpage/`, `TopBar.tsx`, `Shelf.tsx`, `GridLetters.tsx`, `shelf3d/`…). Tant qu'elle est en test, les deux restent.
