# 0018. À la manette : un menu rapide et des icônes de boutons

- **Date :** 04/12/2026
- **Statut :** Remplacée en partie par [0032](./0032-hub-en-etages.md) (le menu rapide ; les icônes de boutons et la légende restent)
- **Qui :** Isaac

## Contexte

Le hub était pensé pour la souris : des boutons éparpillés en haut (Rechercher, + Ajouter, Paramètres…) et en bas
(Infos, Modifier, Jaquette). À la manette, il fallait « monter » dans la barre du haut puis la parcourir bouton par
bouton, ou « descendre » sous le jeu. La légende en bas de l'écran mélangeait tout (« `Entrée`/`A` jouer ·
`Ctrl+F`/`L3` rechercher… ») et parlait en lettres (A, B, Y…) qui ne veulent rien dire sur une manette PlayStation.
Certains textes disparaissaient aussi sur une goutte claire de la lampe à lave.

## Décision

- **Une légende par appareil** : si on joue à la manette, on ne voit QUE les contrôles de la manette ; à la souris
  ou au clavier, que les touches. Elle est dans le coin en bas à droite, sur une petite pilule de verre sombre.
- **Des dessins au lieu des lettres** : on dessine tout un groupe (les 4 boutons en losange, la croix, les deux
  sticks, les boutons du dessus) et on allume celui à presser. Ça marche pareil sur Xbox, PlayStation, Switch…
- **Un menu rapide** sur le bouton Menu ☰ (Start / Options) : il rassemble tout ce qu'il y a dans la barre du haut.
  À la manette, la barre du haut et les boutons sous le jeu s'effacent : chaque action du jeu a son bouton
  (A jouer, ⧉ infos, Y modifier, X jaquette, LT vue d'ensemble, LB / RB bibliothèques).

## Alternatives écartées

- **Des onglets en haut façon console** (Jeux · Nouveautés · Paramètres changés avec LT / RT) : plus gros
  changement (Nouveautés et Paramètres deviennent des pages entières), et LT / RT servent déjà à la vue d'ensemble.
- **Garder la barre du haut, en plus simple** : on aurait toujours dû « aller » jusqu'aux boutons à la manette.
- **Écrire les noms des boutons** (A, Croix, Triangle…) : ils changent selon la marque de la manette.

## Conséquences

- ✅ À la manette, plus besoin de chercher un bouton à l'écran : un appui, et le menu est là.
- ✅ La légende est courte (seulement ce qui sert à l'écran actuel) et toujours lisible.
- ⚠️ Le bouton Start n'ouvre plus directement les Paramètres (ils sont dans le menu rapide ; la touche `P` les
  ouvre toujours).
- ⚠️ Chaque nouvelle légende doit passer par `ControlHints` (avec ses deux versions, manette et clavier), jamais
  des `<kbd>A</kbd>` écrits à la main.

## Liens

- Fichiers concernés : `src/renderer/src/components/ControlHints.tsx`, `PadGlyph.tsx`, `QuickMenu.tsx`,
  `src/renderer/src/input/inputMode.ts`, `App.tsx`
- Page de la doc : [Navigation](../fonctionnalites/navigation.md)
