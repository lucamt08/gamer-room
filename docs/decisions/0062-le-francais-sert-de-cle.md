# 0062. Douze langues, et le français du code sert de clé

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Gamer Room n'existait qu'en français. Isaac voulait toute l'appli traduite (« il faut que vraiment tout soit traduit,
ne pas louper une seule chose »), la langue au choix dans les Paramètres, et que même dans une langue inconnue ce soit
« facile de se retrouver » pour en changer.

Il y a environ 1700 textes, dans l'interface **et** dans le processus principal, et le code change tous les jours.

## Décision

- **12 langues** : français, anglais, espagnol, allemand, italien, portugais (Brésil), néerlandais, polonais, turc,
  russe, japonais, chinois simplifié. Au départ, celle de Windows.
- **Le texte français reste écrit dans le code et sert de clé** : `t('Retour')`. Les autres langues sont des fichiers
  « texte français : texte traduit ».
- **Un script vérifie tout** (`npm run langues`) : aucun texte oublié dans le code, aucun trou dans une langue.
- **« Language » et un globe** partout où l'on peut changer de langue, jamais traduits.
- Le changement est **immédiat**, sans redémarrer.

## Alternatives écartées

- **Des noms de clés** (`settings.back.label`), comme beaucoup d'applis : le code devient illisible pour un débutant,
  et il faut ouvrir un deuxième fichier pour savoir ce qui est écrit à l'écran.
- **Une bibliothèque toute faite** (i18next…) : nos besoins tiennent dans un petit fichier, et Chromium sait déjà faire
  les pluriels, les dates et les nombres de chaque langue (`Intl`).
- **Traduire à la volée par Internet** : textes différents d'un jour à l'autre, rien sans connexion, et ce que le
  joueur a à l'écran partirait chez quelqu'un d'autre.
- **Redémarrer après un changement** : plus simple à coder, mais un joueur perdu dans une langue inconnue aurait dû
  attendre un redémarrage à chaque essai.
- **Une centaine de langues** : personne pour les relire. Isaac a choisi une liste « assez conséquente, mais pas trop
  grande ».

## Conséquences

- ✅ Le code se lit toujours en français, et un texte pas encore traduit s'affiche quand même.
- ✅ Un oubli se voit avec une commande, pas en cherchant à l'œil.
- ⚠️ Changer un texte français, même d'une virgule, change sa clé : il faut la changer dans les 11 fichiers.
- ⚠️ Chaque nouveau texte demande 11 traductions. Une branche commencée avant celle-ci apporte des textes non traduits :
  lancer `npm run langues` après la fusion.
- ⚠️ Les titres en polonais, en turc et en russe n'ont pas la police Unbounded.

## Liens

- Fichiers concernés : `src/shared/i18n/`, `src/main/appLanguage.ts`, `src/renderer/src/i18n/`, `scripts/langues/`
- Page de la doc : [Les langues de Gamer Room](../fonctionnalites/langues.md)
