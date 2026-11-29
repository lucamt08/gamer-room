# 0003. Toutes les transitions hub ↔ jeu passent par un rideau

- **Date :** 28/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Entre le clic sur « Jouer » et l'arrivée du jeu, beaucoup de choses s'affichaient : Steam qui démarre, un launcher,
l'anti-triche, le jeu qui recrée sa fenêtre, le bureau une fraction de seconde… Au retour, Windows remontrait la
**dernière image** du hub (une vieille étagère) avant qu'il se redessine. Ça faisait « bricolé », pas « console ».

## Décision

Une fenêtre à part, le **rideau**, couvre tout l'écran en fondu pendant chaque transition. Derrière lui, il peut se
passer n'importe quoi. Il ne se lève qu'une fois la suite **prête et dessinée** (confirmation « c'est dessiné » de
l'interface, `paintAck.ts`). Pendant la partie, il reste figé juste derrière le jeu.

Le principe vient des écrans de démarrage de LaunchBox Big Box et Playnite.

## Alternatives écartées

- **Cacher / montrer le hub directement** : flashs (vieille image, bureau visible).
- **Garder le hub devant tout pendant le lancement** : le hub ne peut pas être à la fois l'étagère et l'écran de
  chargement sans clignoter quand il se cache ou se réaffiche.

## Conséquences

- ✅ Plus aucun flash : les transitions sont propres, comme sur une console.
- ⚠️ Règle stricte : **toute** transition passe par le rideau, et on ne fait jamais apparaître ou disparaître le hub
  ou le jeu d'un coup.
- ⚠️ Chromium arrêtait de dessiner le hub caché sous le rideau : il a fallu couper `CalculateNativeWinOcclusion`.

## Liens

- Fichiers : `src/main/curtain.ts`, `src/main/paintAck.ts`, `src/renderer/src/components/CurtainApp.tsx`
- Page : [Le rideau des transitions](../fonctionnalites/rideau.md)
