# 0019. Un seul bouton « Menu » en haut, même à la souris

- **Date :** 05/12/2026
- **Statut :** Remplacée par [0032](./0032-hub-en-etages.md) (le bouton « ☰ Menu » reste, il mène aux étages)
- **Qui :** Isaac

## Contexte

Après le menu rapide de la manette ([0018](./0018-menu-rapide-a-la-manette.md)), la barre du haut gardait dix boutons
pour la souris (Rechercher, Nouveautés, Musique, + Ajouter, + Jeux de ce PC, Vue d'ensemble, Gérer, Son, Paramètres,
plein écran). Avec les nouveaux boutons (Musique…), la barre devenait chargée, et il y avait deux façons de faire la
même chose selon l'appareil. Les boutons sous le jeu (Jouer, Infos…) étaient aussi trop près du bord de l'écran.

## Décision

- La barre du haut n'a plus que le logo, le nombre de jeux et **un bouton « ☰ Menu »** tout à gauche (le menu s'ouvre aussi à gauche ; le plein écran ⛶ reste seul en haut à droite). Il ouvre le **même
  menu rapide** que le bouton Menu de la manette (`QuickMenu.tsx`). Ouvert à la souris, aucune ligne n'est allumée
  (`menuFocus = -1`) ; les anciennes infobulles des boutons sont gardées sur les lignes du menu.
- Au clavier, `↑` depuis l'étagère monte sur ce bouton, `Entrée` ouvre le menu.
- Les boutons sous le jeu sont remontés (marge du bas `clamp(64px, 11vh, 124px)` au lieu de `clamp(36px, 6vh, 72px)`).

## Alternatives écartées

- **Un menu qui se déroule sous le bouton** (liste déroulante classique) : un deuxième menu à entretenir à côté de celui
  de la manette. Réutiliser le menu rapide donne un seul endroit pour ajouter une action.
- **Garder « Rechercher » à part dans la barre** : on voulait que TOUS les boutons soient dans le menu ; la recherche
  reste à `Ctrl+F` et dans le menu.

## Conséquences

- ✅ Barre du haut propre ; une nouvelle action = une ligne dans `QuickMenu.tsx`, pour tous les appareils.
- ⚠️ Un clic de plus qu'avant pour atteindre une action à la souris.

## Liens

- Fichiers concernés : `src/renderer/src/components/TopBar.tsx`, `QuickMenu.tsx`, `App.tsx`, `styles.css`
- Page de la doc : [Navigation](../fonctionnalites/navigation.md)

## Piège : le fondu du menu et le flou du verre

Premier essai : tout le menu (sa couche `.quick-menu-layer`) apparaissait en fondu (`opacity`). Résultat : le flou du
verre ne montrait pas la lave pendant le fondu, puis « s'actualisait » d'un coup à la fin. Chromium prend en effet un
parent en fondu comme « racine » du flou de ses enfants : le verre ne voit plus que l'intérieur de ce parent.
**Règle : aucune opacité (animation ou transition) sur un parent d'un `.glass`** ; le fondu se met sur le fond
(`::before`) et sur le menu lui-même.
