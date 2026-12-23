# 0057. Le Magasin : des lignes à attraper, et « Tout voir » pour les déployer

- **Date :** 23/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac voulait un Magasin « vraiment minimaliste », avec le dessin des nouveaux boutons
([fiche 0055](./0055-boutons-sans-boite.md)), et surtout **pratique** : les jeux étaient en bandes, difficiles à faire
défiler à la souris et au clavier.

Il le trouvait aussi trop petit : 24 jeux par ligne, et la recherche pour tout le reste. « Pourquoi c'est pas comme
Steam, un magasin beaucoup plus grand ? »

Enfin, pendant un chargement, la page affichait un texte, puis les jeux apparaissaient d'un coup.

## Décision

1. **La molette ne fait que défiler** : un cran = la ligne suivante. Une ligne s'attrape à la souris et glisse, avec son
   élan.
2. **Seul un clic voulu transforme la page** : « Tout voir », à côté du nom de la ligne (**Y** à la manette), la déploie
   sur tout l'écran, avec le jeu regardé dans une grande case. « Replier » revient en arrière.
3. **Une ligne déployée se prolonge toute seule** quand on descend, jusqu'à 1 000 jeux. L'accueil garde ses lignes de 24.
4. **Un onglet « Genres »** : 14 lignes, les plus vendus d'abord.
5. **Ce qui charge a déjà sa place dessinée** : une lumière la traverse, et c'est elle qui dévoile le jeu une fois arrivé.

Rien n'est dans une boîte : un seul trait de couleur sous ce qui est choisi. Aucune touche n'est écrite à la souris et au
clavier ; à la manette, une icône à côté de ce qu'elle fait.

## Alternatives écartées

- **La page qui se transforme à la molette** (première maquette) : jolie, mais « pas très naturel » et « pas très
  fluide » pour Isaac. Un geste qui sert à défiler ne doit rien faire d'autre.
- **« Tout voir » au bout de la ligne** : il fallait faire défiler toute la ligne pour le trouver.
- **Tous les jeux de Steam** (environ 199 000) : la plupart sont inconnus, et personne ne descend si loin. La recherche
  les trouve déjà.
- **Prendre la suite dans la recherche du site de Steam**, comme les premières lignes : Steam refuse vite (erreur 429
  après une soixantaine de demandes). Une autre adresse publique de Steam donne 100 jeux par demande.
- **Une roue qui tourne, ou un texte « Recherche… »** : on ne sait pas ce qui va arriver, ni où, et tout saute à
  l'arrivée.
- **Dévoiler chaque carte dès qu'elle est prête** : elles clignoteraient dans le désordre. Une seule lumière passe pour
  toute la page.

## Conséquences

- ✅ Beaucoup plus de jeux sans rien ajouter à l'écran : la suite n'est demandée que si on descend.
- ✅ La page reste fluide avec mille jeux (mesuré : 60 images par seconde).
- ⚠️ Deux lignes n'ont pas de suite : les jeux offerts par Epic et les clés de DLCompare (il n'en publie qu'une vingtaine).
- ⚠️ Dans les autres DA, la fenêtre du Magasin a l'onglet « Genres », mais pas la suite : 24 jeux par ligne.
- ⚠️ Un genre de Steam est un mot-clé mis par les joueurs. Il ne compte que s'il est parmi les 5 premiers du jeu : sinon
  « Path of Exile 2 » se retrouvait dans « Horreur ».
- ⚠️ Toute la page est placée par `shopStage.ts`, image par image : une carte ne se déplace jamais en CSS.

## Liens

- Fichiers concernés : `src/renderer/src/pages/` (`ShopPage.tsx`, `shopStage.ts`, `shopPointer.ts`, `shopLight.ts`…),
  `src/main/shop/shopMore.ts`, `src/main/shop/steamLists.ts`
- Pages de la doc : [Magasin](../fonctionnalites/magasin.md) · [Les pages du hub](../fonctionnalites/pages-du-hub.md)
