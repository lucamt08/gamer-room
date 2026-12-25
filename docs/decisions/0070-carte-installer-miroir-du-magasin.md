# 0070. « Installer » : une carte de Gamer Room, miroir de la boîte du magasin

- **Date :** 24/12/2026
- **Statut :** Acceptée (remplace en partie la [0054](./0054-une-seule-fenetre-pour-installer.md))
- **Qui :** Isaac

## Contexte

« Installer » montrait la vraie fenêtre du magasin dans le panneau : une allure différente pour chacun, de petits
boutons prévus pour la souris, et une autre fenêtre de Windows pour choisir un dossier. Après, plus rien : seul Steam avait un
pourcentage.

Une première idée avait été abandonnée ([PR 55](https://github.com/lucamt08/gamer-room/pull/55), jamais fusionnée) :
prendre la fenêtre en photo, lire le texte dans l'image, et la redessiner. C'était lent, et une lettre mal lue suffisait
à tout fausser. Isaac a demandé si Windows ne pouvait pas donner lui-même ce qu'il y a dans ces fenêtres.

Il le peut : c'est ce dont se servent les lecteurs d'écran des personnes aveugles
([UI Automation](../glossaire.md#ui-automation)). Avec sa version récente, les boîtes « Installer » de Steam, d'Epic, de
Riot et de Battle.net donnent leurs textes, leurs cases et leurs boutons.

## Décision

**Gamer Room montre sa propre carte, et la vraie boîte du magasin reste cachée derrière le hub.** La carte est un
**miroir** de cette boîte :

1. **Jamais de valeur inventée.** Tant que la boîte n'est pas lue, la carte dit « Steam prépare l'installation… » et ne
   propose rien à choisir.
2. **Chaque choix est fait tout de suite dans la boîte**, puis relu. Le magasin refuse un disque ? La carte le dit, et
   montre ce qui est vraiment choisi.
3. **« Installer » n'est appuyé qu'après le clic du joueur**, et seulement si la boîte dit la même chose que la carte.
4. **Au moindre doute, la vraie fenêtre** : un bouton inconnu, un contrat, une clé à écrire, un mot de passe.

Autour de la carte :

- les **petites questions** des magasins (« Ta manette n'est pas compatible… OK ») sont posées de la même façon, aussi
  pendant un lancement ;
- **se connecter** : toujours la vraie fenêtre, jamais une copie. Celle de Battle.net n'est même pas lue ;
- le **téléchargement** est suivi pour les quatre magasins, en lisant leurs fichiers et leurs journaux
  ([0008](./0008-lire-les-fichiers-des-launchers.md)), jusqu'à la notification « Installé, prêt à jouer ».

**Une exception à « ne jamais arrêter un launcher »** : Battle.net **figé** (il tourne, rien ne se voit, et il ne répond
plus à Windows) est arrêté puis rouvert. Ses téléchargements sont faits par un autre programme, que Gamer Room ne touche pas.
Steam et Epic téléchargent eux-mêmes : on prévient seulement le joueur.

## Alternatives écartées

- **Lire une photo de la fenêtre** (PR 55) : voir plus haut. Une photo ne sert plus que pour une chose : savoir quel disque
  est choisi dans Steam, qui ne le montre que par une couleur.
- **Tout recopier à la fin**, au clic sur « Installer » : c'était la première version. Isaac cliquait sur C ou D et « il se
  passait rien » : impossible de savoir si le launcher avait compris. D'où le miroir.
- **Montrer des choix habituels en attendant** (les disques du PC, « raccourci sur le bureau ») : ils changeaient sous ses
  yeux quand la vraie boîte arrivait. « Ça ne traduit pas des vraies informations. »
- **Remplir la connexion à la place du joueur** : Gamer Room n'a pas à voir un mot de passe.
- **Demander l'installation par l'intérieur du magasin** (ses adresses secrètes, comme celles du Riot Client) : ça touche
  au compte du joueur, et rien n'est promis d'une version à l'autre.
- **Ne jamais cliquer à la place du joueur** (choix de la fiche 0054) : Isaac a changé d'avis. Il a déjà dit oui, dans la
  carte, et ce que Gamer Room fait dans la boîte est vérifié avant et après.

## Conséquences

- ✅ La même carte pour les quatre magasins, à la manette comme à la souris, avec un vrai choix de dossier.
- ✅ Le pourcentage, le temps qui reste et la fin sont montrés partout, pas seulement pour Steam.
- ⚠️ Si un magasin change sa boîte, Gamer Room ne la comprend plus : la vraie fenêtre revient, et rien n'est perdu. À
  corriger alors dans `src/main/installCard/`.
- ⚠️ **Lire une fenêtre pendant qu'elle se ferme peut figer son programme** : c'est ce qui avait bloqué Battle.net chez
  Isaac. Le lecteur est donc un petit programme à part, qui ne lit jamais une fenêtre qui s'en va.
- ⚠️ Rien de ce qui est lu n'est gardé ni écrit dans le journal, et jamais ce que le joueur tape.
- ⚠️ Un jeu qu'Epic confie au launcher de son éditeur (For Honor et Ubisoft Connect) garde les vraies fenêtres.

## Liens

- Fichiers concernés : `src/main/installCard/`, `src/main/questionCard/`, `src/main/windowReader/`,
  `src/main/downloads/`, `src/main/frozenStore.ts`, `src/renderer/src/components/InstallCard.tsx`
- Pages de la doc : [Installer un jeu et suivre les téléchargements](../fonctionnalites/installations.md),
  [Le panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
- Fiche voisine : [0063, la mise au point](./0063-mise-au-point-des-fenetres.md)
