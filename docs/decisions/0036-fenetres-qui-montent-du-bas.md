# 0036. Dans la DA principale, les fenêtres montent du bas (elles ne naissent plus de leur bouton)

- **Date :** 17/12/2026
- **Statut :** Acceptée. Sauf pour les fenêtres des **autres programmes** (Steam, Epic…), qui apparaissent sur place : voir la
  [0063](./0063-mise-au-point-des-fenetres.md). Complétée par [0075](./0075-un-volet-et-des-pages.md) : elles prennent maintenant
  tout l'écran.
- **Qui :** Isaac

## Contexte

Jusqu'ici, une fenêtre (Paramètres, Rechercher, la vitrine d'un launcher…) **naissait du bouton** qu'on venait
d'activer : la « bulle » du bouton grandissait jusqu'à devenir la fenêtre, et s'y rétractait à la fermeture
([morph.ts](../../src/renderer/src/components/morph.ts), voir [Apparence](../fonctionnalites/apparence.md)).

En appliquant la DA choisie dans la maquette (`maquettes/da-originale/`), Isaac a remarqué deux problèmes :

- on peut ouvrir la même fenêtre de **plusieurs endroits** (les Paramètres : le bandeau du haut, le menu ☰, un
  raccourci clavier, un étage du hub…). Selon l'endroit, la fenêtre partait d'un bouton différent, parfois d'un
  bouton caché ou déjà parti : l'animation n'était pas cohérente ;
- l'animation elle-même **n'était pas assez propre** (un rectangle qui grandit depuis une petite pilule déforme
  le verre et le contenu).

## Décision

Dans la **DA principale** (« Gamer Room (original) »), une fenêtre **monte du bas** de l'écran en fondu, et y
redescend à la fermeture. Exception : en forme « Volet sur le côté » (Paramètres → Apparence → Versions au choix),
les fenêtres arrivent par la **droite**, là où le volet est collé.

Les trois autres DA (Nouvelle DA, Cinéma, Pop) gardent les fenêtres qui naissent de leur bouton.

Le détail est dans `morph.ts` (`slideFrom`) : la même fonction `morphIn` / `playClose` sert à toutes les DA ; avec
`html.da-classic`, elle joue un glissement simple au lieu de partir du bouton.

## Alternatives écartées

- **Garder la naissance depuis le bouton et corriger chaque cas** : il faudrait savoir, pour chaque façon d'ouvrir
  chaque fenêtre, quel bouton est « le bon ». Trop de cas, et ça casserait à chaque nouvelle façon d'ouvrir.
- **Faire grandir la fenêtre au centre** (comme pour un raccourci clavier) : plus simple, mais un zoom déforme le
  flou du verre ; Isaac préfère un glissement, comme dans sa maquette.

## Conséquences

- ✅ La même fenêtre s'ouvre toujours pareil, d'où qu'on l'ouvre.
- ✅ Plus simple à lire : un glissement de 0,5 s, une sortie de 0,3 s.
- ⚠️ Il y a maintenant deux façons d'ouvrir une fenêtre selon la DA : tout changement de `morph.ts` se vérifie dans
  la DA principale ET dans une DA de test.

## Liens

- Fichiers concernés : `src/renderer/src/components/morph.ts`, `src/renderer/src/theme/da-classic.css`,
  `src/renderer/src/theme/look.ts`
- Page de la doc : [Apparence](../fonctionnalites/apparence.md)
