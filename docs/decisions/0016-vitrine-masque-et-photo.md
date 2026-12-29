# 0016. La vitrine du panneau : un masque par-dessus la fenêtre, et sa photo pendant les animations

- **Date :** 04/12/2026
- **Statut :** Acceptée. Le masque et la photo restent ; l'animation (« naît du bouton », « s'y rétracte ») est remplacée par
  la mise au point de la [0063](./0063-mise-au-point-des-fenetres.md).
- **Qui :** Isaac

## Contexte

Le [panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md) montrait la vraie fenêtre de Steam (ou d'Epic…)
telle quelle : coins carrés, barre de titre de Windows avec ses boutons réduire / agrandir / croix. Ça ne
ressemblait pas au reste de Gamer Room. On voulait une **vitrine de verre** : coins arrondis, une bande à nous à la
place de la barre de titre, et qu'elle naisse du bouton « Installer » comme les Paramètres.

Deux soucis en plus :
- dans le hub, un **rideau de lave** couvrait tout l'écran pendant que Steam se préparait : ça coupait la fluidité ;
- au moment où la fenêtre apparaissait ou partait, on voyait un instant le **cadre vide** de la vitrine (sombre) :
  un petit flash noir.

## Décision

1. **Un masque** : une fenêtre de Gamer Room transparente, posée JUSTE au-dessus de la fenêtre de l'autre programme
   (`panelMask.ts`). Sa bande cache la barre de titre, son cadre cache les coins. Elle n'existe que sur ses bords
   (`setShape`) : les clics du milieu vont à la vraie fenêtre.
2. **Plus de rideau dans le hub** : la fenêtre se prépare cachée derrière le hub (« toujours au-dessus »), puis la
   vitrine naît du bouton.
3. **Une photo de la fenêtre** (`wm.captureWindow`, qui marche même cachée) est affichée dans la vitrine pendant
   qu'elle naît du bouton et quand elle s'y rétracte. La vraie fenêtre se pose pile sur sa photo : le passage ne se
   voit pas.

## Alternatives écartées

- **Découper la fenêtre de Steam** (`SetWindowRgn`) : essayé. Windows 11 enregistre la découpe, mais continue
  d'afficher la barre de titre et peint en noir la partie coupée. Seul le programme lui-même peut découper sa
  fenêtre à l'écran.
- **`SetParent`** (la fenêtre de Steam dans celle de Gamer Room) : interdit, Steam fermait Gamer Room
  (voir [0002](./0002-jamais-de-setparent.md)).
- **Garder le rideau de lave** : sûr, mais pas fluide (toute la lave passe devant puis repart).
- **Faire apparaître la fenêtre en fondu sans photo** (masque plein qui s'efface) : le cadre vide et sombre se voyait
  quand même au début et à la fin.

## Conséquences

- ✅ La fenêtre de Steam a l'air de faire partie de Gamer Room, et elle s'ouvre comme les autres fenêtres du hub.
- ✅ Le masque est exclu des photos (`setContentProtection`) : la croix de la manette et le bouton « Annuler » d'Epic
  voient toujours la vraie fenêtre.
- ⚠️ Le masque doit suivre la fenêtre dans la pile des fenêtres (`wm.placeJustAbove`), sinon il passerait sous elle
  ou par-dessus un autre programme.
- ⚠️ Ne jamais cacher le masque avec `setOpacity` : sur une fenêtre transparente, Electron ne la remontrait plus.
- ⚠️ Une fenêtre qui ne sait pas se dessiner dans une photo (toute noire) : pas de photo, la vitrine montre son cadre.

## Liens

- Fichiers concernés : `src/main/panelMask.ts`, `src/renderer/src/components/PanelMask.tsx`,
  `src/main/launcherEmbed.ts` (`revealWindow`, `snapshotOf`, `closeLauncherPanel`),
  `src/renderer/src/components/LauncherPanel.tsx`
- Page de la doc : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
