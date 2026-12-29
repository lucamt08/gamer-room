# Les décisions du projet

**Mots-clés :** ADR, Architecture Decision Record, pourquoi, choix, historique, alternatives, journal des décisions

Le code dit **comment** l'appli marche. Ces fiches disent **pourquoi** elle marche comme ça : le problème de départ,
ce qui a été choisi, ce qui a été écarté, et ce que ça implique. Dans le métier, on les appelle des **ADR**
(*Architecture Decision Records*).

Avant de changer quelque chose d'important, lis la fiche concernée : elle t'évitera peut-être de refaire une erreur
déjà faite.

## Les décisions

| N° | Décision | Date |
| --- | --- | --- |
| [0001](./0001-etagere-en-webgl.md) | L'étagère est dessinée en WebGL, pas en 3D CSS | 27/11/2026 |
| [0002](./0002-jamais-de-setparent.md) | Jamais de `SetParent` sur la fenêtre d'un autre programme | 29/11/2026 |
| [0003](./0003-rideau-des-transitions.md) | Toutes les transitions hub ↔ jeu passent par un rideau | 28/11/2026 |
| [0004](./0004-fichiers-json-pas-de-base-de-donnees.md) | Des fichiers JSON, pas de base de données | 26/11/2026 |
| [0005](./0005-riot-par-le-lockfile.md) | Lancer les jeux Riot par l'interface locale du Riot Client | 27/11/2026 |
| [0006](./0006-panneau-pour-les-fenetres-des-autres-programmes.md) | Un seul panneau pour toutes les fenêtres des autres programmes | 29/11/2026 |
| [0007](./0007-plein-ecran-dans-un-autre-fil.md) | Le plein écran forcé se fait dans un autre fil | 28/11/2026 |
| [0008](./0008-lire-les-fichiers-des-launchers.md) | Lire les fichiers des launchers sur le PC plutôt que leurs services en ligne | 26/11/2026 |
| [0009](./0009-fondu-au-noir-avant-le-jeu.md) | Fondu au noir avant le jeu : le rideau ne devient jamais transparent pendant la partie | 29/11/2026 |
| [0010](./0010-apprendre-le-vrai-jeu-plutot-que-deviner.md) | Apprendre le vrai jeu plutôt que le deviner (ou cliquer « Jouer » à la place du joueur) | 29/11/2026 |
| [0011](./0011-rideau-range-sous-la-fenetre-du-panneau.md) | Sur l'écran de chargement, le rideau se range sous la fenêtre montrée | 29/11/2026 |
| [0013](./0013-lave-en-vraie-3d.md) | La lampe à lave en vraie 3D (raymarching), pas en taches floues | 01/12/2026 |
| [0014](./0014-nouvelle-direction-artistique-par-defaut.md) | La nouvelle direction artistique devient celle de `main` | 02/12/2026 |
| [0015](./0015-lancement-qui-passe-par-le-noir.md) | Le lancement passe du hub au rideau sur du noir, pas en synchronisant deux laves | 03/12/2026 |
| [0016](./0016-vitrine-masque-et-photo.md) | La vitrine du panneau : un masque par-dessus la fenêtre, et sa photo pendant les animations | 04/12/2026 |
| [0017](./0017-plein-ecran-du-hub-fait-maison.md) | Le plein écran du hub est « fait maison », pas celui d'Electron | 04/12/2026 |
| [0018](./0018-menu-rapide-a-la-manette.md) | À la manette : un menu rapide (bouton Menu ☰) et des icônes de boutons, au lieu de la barre du haut | 04/12/2026 |
| [0019](./0019-menu-unique-a-la-souris.md) | Un seul bouton « Menu » en haut, même à la souris (le menu rapide pour tous) | 05/12/2026 |
| [0020](./0020-accueil-en-sections.md) | Un accueil en sections (LB / RB) plutôt qu'un menu et des fenêtres | 05/12/2026 |
| [0022](./0022-code-d-invitation-a-6-chiffres.md) | S'ajouter en amis avec un code à 6 chiffres (rendez-vous sur Nostr, sans serveur) | 11/12/2026 |
| [0023](./0023-parties-vocales-en-maillage.md) | Parties vocales à plusieurs : chacun relié à chacun, dans le menu du bouton Xbox / PS | 11/12/2026 |
| [0024](./0024-da-inspirees-des-consoles.md) | Des DA inspirées des menus de consoles (« Cinéma », « Pop »), pas copiées | 11/12/2026 |
| [0025](./0025-rideau-et-fond-par-da.md) | Chaque DA de test a son rideau, ses transitions et ses fonds (sans thème clair complet) | 11/12/2026 |
| [0026](./0026-etagere-et-lave-liees.md) | L'étagère et la lave liées par une petite photo de la lave (lumière, lueur, brume, rythme) : remplacée en partie par 0059 | 11/12/2026 |
| [0027](./0027-amis-sans-serveur-par-nostr.md) | Amis et partie vocale sans serveur à nous : Nostr pour les messages, WebRTC pour la voix | 06/12/2026 |
| [0028](./0028-robot-testeur-avec-de-faux-jeux.md) | Tester les lancements avec un robot, de faux jeux et un espion d'écran, plutôt qu'au cas par cas | 13/12/2026 |
| [0029](./0029-emprunter-les-fenetres-appelees.md) | Emprunter la fenêtre qu'un launcher appelle (navigateur…) et la rendre, plutôt que la laisser passer devant | 13/12/2026 |
| [0030](./0030-manettes-playstation-relayees-par-le-main.md) | Les manettes PlayStation lues par le processus principal et relayées à l'interface (Chromium ne comprend pas leur mode complet) | 16/12/2026 |
| [0031](./0031-fonds-animes-interchangeables.md) | DA principale : plusieurs fonds animés au choix, un seul moteur, plutôt que remplacer la lampe à lave | 16/12/2026 |
| [0032](./0032-hub-en-etages.md) | Des étages sous le carrousel (Raccourcis, Nouveautés…) au lieu du menu rapide en liste | 16/12/2026 |
| [0033](./0033-confirmer-avant-de-lancer.md) | Un avant-lancement : A ouvre, un 2e A lance (plus de jeu lancé par erreur) | 16/12/2026 |
| [0034](./0034-la-boite-devient-la-jaquette.md) | La boîte de l'étagère devient la jaquette de la fiche (une seule jaquette à l'écran) | 16/12/2026 |
| [0035](./0035-hub-en-croix.md) | Le hub en croix : un bandeau en haut, des étages en bas, des tiroirs pour regrouper (bas ne s'arrête jamais dans un tiroir) | 17/12/2026 |
| [0036](./0036-fenetres-qui-montent-du-bas.md) | Dans la DA principale, les fenêtres montent du bas (elles ne naissent plus de leur bouton) | 17/12/2026 |
| [0037](./0037-musique-sur-le-web-dans-un-navigateur-a-part.md) | Spotify et Apple Music sur leur site, dans un navigateur à part piloté par Gamer Room (l'API Spotify mise de côté) | 17/12/2026 |
| [0038](./0038-parametres-sans-bouton-enregistrer.md) | Les Paramètres s'enregistrent tout seuls, rangés comme une console | 17/12/2026 |
| [0039](./0039-fond-du-hub-en-retrait.md) | Le fond derrière le carrousel se met en retrait pendant le défilement | 17/12/2026 |
| [0040](./0040-apple-music-en-arriere-plan-et-recherche.md) | Apple Music tourne en arrière-plan, et la recherche passe par MusicKit | 18/12/2026 |
| [0041](./0041-carnet-partage-par-les-amis.md) | Le carnet de jeux se partage entre amis, par copies entières envoyées en morceaux | 18/12/2026 |
| [0042](./0042-magasin-prix-par-des-comparateurs.md) | Les prix du Magasin viennent de comparateurs (DLCompare, CheapShark), et on n'achète jamais dans Gamer Room | 18/12/2026 |
| [0043](./0043-magasin-et-carnet-en-pages.md) | Le Magasin et le Carnet deviennent des pages en plein écran, aux gâchettes | 19/12/2026 |
| [0044](./0044-clips-des-30-dernieres-secondes.md) | Les clips : une fenêtre cachée filme le jeu, et seule l'image part chez les amis | 19/12/2026 |
| [0045](./0045-avant-lancement-pendant-la-partie.md) | Pendant une partie, le hub revient toujours sur l'avant-lancement du jeu (« Reprendre le jeu ») | 20/12/2026 |
| [0046](./0046-pages-sur-le-fond-anime-sans-voile.md) | Le Carnet et le Magasin sont posés sur le fond animé, net, sans voile (les bords s'effacent par des masques) | 20/12/2026 |
| [0047](./0047-carnet-public-sur-nostr.md) | Le carnet peut devenir public : des messages durables sur les relais Nostr, au choix du joueur | 20/12/2026 |
| [0048](./0048-sauvegardes-facon-ludusavi.md) | Les sauvegardes façon Ludusavi, et chaque joueur ses parties échangées au lancement | 20/12/2026 |
| [0049](./0049-serveur-des-jaquettes.md) | Un petit serveur (Cloudflare) garde la clé SteamGridDB pour les joueurs qui n'en ont pas | 20/12/2026 |
| [0050](./0050-compte-gamer-room.md) | Un compte Gamer Room facultatif (e-mail + mot de passe) sur un serveur à nous, qui ne voit jamais la clé des amis | 21/12/2026 |
| [0051](./0051-premier-demarrage.md) | Le premier démarrage : dans le hub, dans la DA principale, et pas pour ceux qui ont déjà Gamer Room | 21/12/2026 |
| [0052](./0052-sauvegardes-copies-seulement.md) | Les sauvegardes : seulement des copies, Gamer Room n'écrit plus jamais dans un jeu | 21/12/2026 |
| [0053](./0053-la-souris-dans-le-hub.md) | La souris dans le hub : un tiroir s'ouvre quand elle se pose, une poignée et un coup vers le haut pour les étages, clic sur le jeu = Entrée | 22/12/2026 |
| [0054](./0054-une-seule-fenetre-pour-installer.md) | « Installer » : le joueur ne voit qu'une seule fenêtre, la bonne (magasin fermé, boîte d'Epic) : remplacée en partie par 0070 | 22/12/2026 |
| [0055](./0055-boutons-sans-boite.md) | Des boutons sans boîte, et « Jouer » tout seul sous le jeu | 22/12/2026 |
| [0056](./0056-tri-des-jeux-proposes.md) | Les jeux sexuels, trolls ou politiques ne sont pas proposés (Magasin et Nouveautés) : deux niveaux, interdit et douteux | 22/12/2026 |
| [0057](./0057-magasin-lignes-et-tout-voir.md) | Le Magasin : des lignes à attraper, « Tout voir » pour les déployer presque sans fin, les genres, et la lumière du chargement | 23/12/2026 |
| [0058](./0058-haut-du-hub-en-quatre-mots.md) | Le haut du hub en quatre mots, et plus de touches écrites à la souris | 22/12/2026 |
| [0059](./0059-lueur-de-la-jaquette-choisie.md) | Une lueur courte autour de la jaquette choisie, et d'elle seule | 22/12/2026 |
| [0060](./0060-couleur-des-boutons-et-du-fond.md) | La couleur des boutons et celle du fond réglées à part, et « Normal » : une couleur par rôle | 22/12/2026 |
| [0061](./0061-voile-du-plein-ecran.md) | Un voile pour passer le hub en plein écran en douceur (F11) | 22/12/2026 |
| [0062](./0062-le-francais-sert-de-cle.md) | Douze langues, et le français du code sert de clé | 22/12/2026 |
| [0063](./0063-mise-au-point-des-fenetres.md) | La fenêtre d'un autre programme apparaît comme une mise au point, sur place (jamais les fenêtres de Gamer Room) | 23/12/2026 |
| [0064](./0064-fond-nuit-derriere-les-pages.md) | Derrière le Carnet et le Magasin, le fond animé prend les couleurs de « Nuit » | 23/12/2026 |
| [0065](./0065-animations-de-lancement-au-choix.md) | Des animations de lancement au choix : un seul film, deux projecteurs | 24/12/2026 |
| [0067](./0067-deux-menus-en-jeu-au-choix.md) | Deux menus en jeu au choix : « Le volet » et « Un seul trait », rangés par le joueur | 24/12/2026 |
| [0068](./0068-menu-sous-le-carrousel-en-lignes.md) | Le menu sous le carrousel : des lignes toutes différentes, sur un tambour | 24/12/2026 |
| [0069](./0069-lecteur-en-jeu-petit-d-abord.md) | Le lecteur de musique en jeu : petit d'abord (plein écran en option), le même dans les deux menus | 24/12/2026 |
| [0070](./0070-carte-installer-miroir-du-magasin.md) | « Installer » : une carte de Gamer Room, miroir de la boîte du magasin cachée derrière | 24/12/2026 |
| [0071](./0071-mise-a-jour-proposee-avant-de-jouer.md) | Une mise à jour est proposée avant de jouer, jamais imposée ; Gamer Room appuie sur le bouton de Steam | 25/12/2026 |
| [0072](./0072-vrai-jeu-deja-vu-par-windows.md) | Le vrai jeu dès la première fois, si Windows l'a déjà vu tourner sur ce PC | 25/12/2026 |
| [0073](./0073-jeu-fige-des-l-appui.md) | Le jeu est figé dès l'appui et sa photo prend sa place ; s'il tient l'écran, il le rend d'abord | 27/12/2026 |
| [0074](./0074-places-du-carrousel.md) | Aux cinq places du carrousel, la boîte et les infos ne se croisent jamais : celui qui a la voie libre part le premier ; et une taille de jaquettes par place | 28/12/2026 |
| [0075](./0075-un-volet-et-des-pages.md) | Un volet pour ce qui se fait à la volée (le même en jeu et dans le hub), une page en plein écran pour chaque chose | 28/12/2026 |

*Les fiches 0001 à 0008 ont été reconstituées le 29/11/2026 à partir du code, de ses commentaires et de l'historique
Git. Les « alternatives écartées » sont celles qu'on peut déduire du code : relisez-les et corrigez-les si vous vous
souvenez d'autres raisons.*

## Écrire une nouvelle fiche

1. Copie le [modèle](./modele.md) dans un nouveau fichier `NNNN-titre-court.md` (numéro suivant).
2. Remplis-le : court, simple, avec le **pourquoi**.
3. Ajoute la ligne dans le tableau ci-dessus et dans le menu du site (`docs/.vitepress/config.mts`).
4. Une décision n'est jamais effacée : si on change d'avis, on écrit une **nouvelle** fiche, et l'ancienne passe en
   « Remplacée par NNNN ».
