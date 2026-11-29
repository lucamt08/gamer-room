# 0004. Des fichiers JSON, pas de base de données

- **Date :** 26/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Gamer Room doit garder une liste de jeux (quelques centaines au plus) et quelques paramètres, sur le PC de chaque
joueur. Il faut que ce soit simple à comprendre pour des débutants, et facile à ouvrir pour voir ce qu'il y a dedans.

## Décision

Les données sont de simples **fichiers JSON** dans le dossier de l'appli (`%APPDATA%\Gamer Room\`) :
`library.json`, `settings.json`, `controller-priority.json`, et les dossiers `covers/` et `game-info/`.
Ils sont lus une fois, gardés en mémoire, et réécrits à chaque changement, de façon **atomique** (fichier temporaire
puis renommage).

## Alternatives écartées

- **SQLite** (une vraie base de données dans un fichier) : plus robuste pour de grosses quantités de données, mais
  un module natif à compiler, des requêtes SQL à apprendre, et un fichier qu'on ne peut pas ouvrir dans un éditeur.
  Inutile pour quelques centaines de jeux.
- **Une base de données en ligne** : Gamer Room doit marcher hors ligne, et sans compte.

## Conséquences

- ✅ Simple : on peut ouvrir `library.json` dans un éditeur de texte pour comprendre ou corriger.
- ✅ Rien à installer, rien en ligne.
- ⚠️ Tout le fichier est réécrit à chaque changement : très bien pour quelques centaines de jeux, à revoir s'il y en
  avait des dizaines de milliers.
- ⚠️ `settings.json` contient la clé SteamGridDB : il ne doit **jamais** se retrouver dans Git.

## Liens

- Fichiers : `src/main/jsonStore.ts`, `src/main/library.ts`, `src/main/settings.ts`
- Page : [Gérer la bibliothèque](../fonctionnalites/gerer-la-bibliotheque.md)
