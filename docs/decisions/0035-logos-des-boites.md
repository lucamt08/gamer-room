# 0035. Les vrais logos (PS4, PS5, PEGI) sur les boîtes de la Collection

- **Date :** 17/12/2026
- **Statut :** Acceptée
- **Qui :** Luca

## Contexte

Dans la [Collection](../fonctionnalites/collection.md), les jeux sont rangés dans des boîtes en 3D à leurs vraies
proportions (PC, PS4, PS5). Jusqu'ici, leur bandeau disait seulement « PS4 » ou « PS5 » écrit avec la police de
Gamer Room, **sans aucun logo**, comme le demande la règle des DA de test (fiche [0024](./0024-da-inspirees-des-consoles.md) :
s'inspirer des consoles, ne rien copier).

Résultat : les boîtes ne ressemblaient pas à de vraies boîtes. Or le but de la Collection, c'est justement d'avoir
l'impression de regarder sa vraie étagère de jeux.

## Décision

Les boîtes de la Collection imitent les vraies, **vrais logos compris** : bandeau bleu avec le logo « PS4 »,
bandeau blanc avec le logo « PS5 », symbole PlayStation au dos. Les boîtes PC gardent un bandeau noir « PC »
(il n'y a pas de logo de marque sur les boîtes PC).

- Les logos sont des **tracés vectoriels** (`consoleLogos.ts`), repris des fichiers de Wikimedia Commons
  « PlayStation 4 logo and wordmark.svg » et « PlayStation 5 logo and wordmark.svg » (domaine public
  « PD-textlogo », mais marques déposées de Sony). Le symbole PlayStation est le même que sur les dessins des manettes.
- **Seulement sur les boîtes.** Partout ailleurs (DA de test, menus, sons), la règle de la fiche 0024 ne change pas.
- Pour l'instant c'est un **cas général** : le même modèle pour tous les jeux. Le dos a un titre, des « captures »
  (des morceaux de la jaquette), des mentions légales et un code-barres décoratif.
- **PEGI** (ajouté le 17/12/2026) : les vrais **logos d'âge** (3, 7, 12, 16, 18), fichiers de Wikimedia Commons
  « PEGI_3.svg »… (domaine public « PD-textlogo », marques de PEGI), sur le devant, la tranche et le dos. Les
  **pictogrammes des raisons** (violence, peur…) officiels sont, eux, protégés par le droit d'auteur (Wikimedia Commons
  les refuse) : ils sont **dessinés** par Gamer Room dans le même esprit, sans copier les originaux (`pegiLogos.ts`).

## Alternatives écartées

- **Garder « PS4 » écrit avec notre police** : pas assez fidèle, la boîte ne fait pas « vraie boîte ».
- **Redessiner les logos à la main** : jamais exactement pareils, alors que des tracés fidèles existent déjà.
- **Prendre les pictogrammes PEGI officiels sur le site de PEGI** : protégés par le droit d'auteur, et l'appli est
  publiée sur GitHub.
- **Prendre tout de suite des scans de vraies boîtes** (bases comme LaunchBox ou TheGamesDB) : prévu pour plus tard.
  Il faut d'abord voir quelles bases ont nos jeux, et beaucoup de jeux PC n'ont jamais eu de boîte (le cas général
  reste nécessaire).

## Conséquences

- ✅ Les boîtes PS4 / PS5 se reconnaissent du premier coup d'œil, comme sur une vraie étagère.
- ⚠️ Ce sont des marques de Sony et de PEGI : ça va pour une appli personnelle, mais il faudra y repenser si Gamer Room est un
  jour distribué largement.
- ⚠️ Le dos est « fabriqué » : il ne faut pas le faire passer pour un vrai (la dernière ligne des mentions légales dit
  « boîte reconstituée par Gamer Room »).

## Liens

- Fichiers concernés : `src/renderer/src/collection/consoleLogos.ts`, `pegiLogos.ts`, `pegi/`, `caseStyles.ts`, `boxTextures.ts`
- Page de la doc : [La Collection](../fonctionnalites/collection.md)
