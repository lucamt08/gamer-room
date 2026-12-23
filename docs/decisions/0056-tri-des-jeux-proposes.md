# 0056. Les jeux sexuels, trolls ou politiques ne sont pas proposés

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Le Magasin proposait « Love Love Netanyahu », un jeu de drague troll sur un vrai homme politique : il était 5e dans
« À venir ». Isaac ne veut voir ni jeux sexuels, ni jeux trolls, ni jeux politiques gênants, ni jeux bizarres.

Il y avait déjà un filtre : l'étiquette « pour adultes » de Steam. Mais c'est le **créateur du jeu** qui la coche, et
celui-là n'avait rien coché. Côté GOG, il n'y avait aucun filtre : « Subverse », un jeu pornographique, était dans les
promos.

## Décision

On regarde trois choses : l'étiquette du créateur, les **mots-clés** du jeu (« Hentai », « Sexual Content »,
« Memes »…) et son **nom**. Deux niveaux :

| Niveau | Quels jeux | Effet |
| --- | --- | --- |
| **Interdit** | Étiquette « pour adultes », mot-clé « Hentai » bien placé, `nsfw` sur GOG, mot cru ou vraie personne dans le nom (politique, faits divers), nom ajouté à la main | Jamais montré, même dans la recherche |
| **Douteux** | Jeu **peu connu** (moins de 5 000 avis) très axé sur la nudité, la drague, la blague ou la satire politique | Jamais proposé dans une liste, mais trouvable en tapant son nom |

Toutes les règles sont dans un seul fichier, `gameFilter.ts`, pour le Magasin **et** les Nouveautés.

## Alternatives écartées

- **Seulement l'étiquette « pour adultes »** : c'était le cas avant, et ça ne suffit pas (voir plus haut).
- **Cacher tout jeu qui a « Nudity » ou « Sexual Content »** : Cyberpunk 2077, The Witcher 3, GTA V et Baldur's Gate 3
  les ont aussi. D'où le nombre d'avis, et la **place** du mot-clé dans la liste.
- **Seulement une liste de noms à la main** : de nouveaux jeux de ce genre sortent sans arrêt.
- **Un seul niveau, tout interdire** : une règle peut se tromper. Dans une liste, un jeu de moins ne se voit pas ; dans
  la recherche, un vrai jeu introuvable serait un bug.
- **Cacher tous les jeux de politique** : Civilization ou un jeu de gestion économique n'ont rien de gênant.

## Conséquences

- ✅ Essayé sur 1 271 jeux de la vitrine de Steam : 18 écartés, et les grands jeux restent. Sur 58 jeux gênants
  cherchés exprès, aucun ne passe.
- ⚠️ Un jeu connu peut disparaître : « PUKEY GODDESS SHOT TRICK » (54 000 avis), à cause de « Hentai ». Accepté.
- ⚠️ Instant Gaming ne donne ni étiquette ni mot-clé : seul le nom y sert. Un jeu gênant peut encore y passer : ajouter
  son nom dans `HIDDEN_NAMES`.
- ⚠️ Le mot-clé « LGBTQ+ » n'est pas un critère, et ne doit pas le devenir : ce n'est pas un contenu sexuel.

## Liens

- Fichiers concernés : `src/main/shop/gameFilter.ts`, `src/main/news/steamNews.ts` (`toNewsGame`, `toListedGame`)
- Pages de la doc : [Magasin](../fonctionnalites/magasin.md) · [Nouveautés](../fonctionnalites/nouveautes.md)
