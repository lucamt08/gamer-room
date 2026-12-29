# 0053. La souris dans le hub : se poser, tirer, cliquer comme Entrée

- **Date :** 22/12/2026
- **Statut :** Acceptée · remplacée en partie par [0075](./0075-un-volet-et-des-pages.md) (les tiroirs du bandeau n'existent plus)
- **Qui :** Isaac

## Contexte

Le hub en croix ([0032](./0032-hub-en-etages.md), [0035](./0035-hub-en-croix.md)) a été pensé pour
la manette d'abord. À la souris, Isaac a filmé trois problèmes (vidéo du 21/12/2026) :

- en passant vite la souris sur le bandeau (Rechercher, Amis, Son, Paramètres), chaque case survolée déroulait son
  tiroir, puis un **trait clair restait un moment sous le bandeau** ;
- on ne pouvait pas **descendre dans un tiroir** pour cliquer : entre la case et son tiroir il y a un petit espace,
  la souris y « sortait » du bandeau et le tiroir se refermait sous elle ;
- **cliquer sur un jeu ouvrait la grande fiche « Infos »**, alors qu'`Entrée` et A ouvrent l'avant-lancement ; et
  rien ne menait clairement aux **étages** sous le carrousel (seulement « ☰ Menu », en haut à gauche).

Il voulait « un truc clair et minimaliste ».

## Décision

- **Bandeau** : un tiroir s'ouvre quand la souris **se pose** sur sa case (elle a presque cessé de bouger), pas
  quand elle passe ; il attend **320 ms** avant de se replier quand elle sort (le temps de traverser l'espace, même en
  biais) ; une case voisine traversée en descendant vers le tiroir ouvert ne le remplace pas. Un clic sur la case
  l'ouvre tout de suite. Le tiroir se replie en accélérant et disparaît à l'instant où il est plié (plus de trait).
- **Étages** : une petite **poignée « MENU »** avec une flèche, tout en bas au milieu (clic, ou molette vers le bas
  dessus), et un **coup de souris vers le haut** sur le carrousel (on tire les étages). Dans les étages, la molette
  change d'étage partout sur l'écran ; vers le haut, elle ramène aux jeux.
- **Clic sur le jeu du centre = `Entrée`** : l'avant-lancement. La fiche reste à un clic sur « Infos ».

## Alternatives écartées

- **Tiroirs qui s'ouvrent seulement au clic** (comme la barre de menus de Windows) : plus de tiroir qui s'ouvre par
  erreur, mais Isaac s'attend à ce qu'ils s'ouvrent au survol ; et un clic juste après l'ouverture au survol les
  refermerait.
- **Garder le survol immédiat et seulement corriger le trait** : les tiroirs continuaient de clignoter sous la souris
  qui ne fait que passer.
- **La molette sur le carrousel pour descendre** : elle fait déjà défiler les jeux, on ne peut pas lui donner deux
  rôles.
- **Seulement le bouton « ☰ Menu » en haut à gauche** : un bouton en haut de l'écran qui mène en bas, Isaac ne l'a pas
  vu comme le chemin vers les étages.
- **Clic sur le jeu = lancer tout de suite** : des jeux lancés par erreur, c'est pour ça que l'avant-lancement
  existe ([0033](./0033-confirmer-avant-de-lancer.md)).

## Conséquences

- ✅ Au clavier, à la manette et à la souris, on arrive aux mêmes endroits (clic = `Entrée`).
- ✅ Les tiroirs ne s'ouvrent plus pour rien ; on peut descendre dedans et cliquer.
- ⚠️ Le tiroir s'ouvre un tout petit peu plus tard qu'avant (dès que la souris se pose, ~80 ms).
- ⚠️ Un double-clic sur un jeu ouvre l'avant-lancement et son 2e clic est ignoré (450 ms, comme le 2e A) : il ne
  lance pas le jeu.
- ⚠️ Un glisser vers le haut sur le carrousel ne fait plus défiler les jeux : il fait venir les étages.

## Liens

- Fichiers concernés : `src/renderer/src/floors/HubBand.tsx`, `src/renderer/src/floors/band.css`,
  `src/renderer/src/floors/HubFloors.tsx`, `src/renderer/src/floors/floors.css`,
  `src/renderer/src/input/useDragScroll.ts`, `src/renderer/src/components/Shelf.tsx`, `src/renderer/src/App.tsx`
- Pages de la doc : [Les étages et le bandeau du hub](../fonctionnalites/etages-du-hub.md),
  [L'avant-lancement](../fonctionnalites/avant-lancement.md), [Navigation](../fonctionnalites/navigation.md)
