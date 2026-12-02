# 0014. La nouvelle direction artistique devient celle de `main` (l'ancienne est gardée)

- **Date :** 02/12/2026
- **Statut :** Acceptée
- **Qui :** Luca, Isaac

## Contexte

Luca a refait tout le design de l'appli (verre, lampe à lave en 3D, thèmes de couleurs, animation de
lancement : PR #57). Après test, on préfère cette version. Mais on voulait pouvoir retrouver un jour à quoi
ressemblait l'ancienne.

## Décision

La nouvelle direction artistique est fusionnée dans `main` : c'est la base pour la suite. L'ancienne est
gardée dans l'**étiquette Git `ancienne-da`**, posée sur la dernière version de `main` avant la fusion
(ancienne DA + correctif d'installation Epic de la PR #56, donc utilisable).

Pour la revoir :

```
git fetch --tags
git checkout ancienne-da
npm install
npm run dev
```

Pour revenir ensuite à la version actuelle : `git checkout main`.

## Alternatives écartées

- **Une branche `ancienne-da`** : une branche bouge dès qu'on y commite, ou qu'on la supprime en nettoyant.
  Une étiquette est figée : elle pointe toujours exactement la même version.
- **Garder les deux designs dans le code (un réglage pour choisir)** : double le travail à chaque
  changement d'interface, pour un design qu'on n'utilisera plus.

## Conséquences

- ✅ `main` n'a qu'un seul design à maintenir.
- ✅ L'ancien reste consultable, à l'identique.
- ⚠️ Les corrections faites après la fusion ne sont PAS dans `ancienne-da` (c'est voulu : elle est figée).

## Liens

- Page de la doc : [Apparence](../fonctionnalites/apparence.md)
