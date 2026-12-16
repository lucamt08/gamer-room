# 0030. Les manettes PlayStation relayées par le processus principal

- **Date :** 16/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac joue à Zelda (Ocarina of Time, version PC « Longshot ») avec sa **DualSense en Bluetooth**. De retour dans
Gamer Room, la manette ne fait **plus rien** dans le hub. Pourtant, elle marche : un test montre que
`navigator.getGamepads()` (la liste des manettes de Chromium) est **vide** pendant que la manette envoie bien ses
appuis.

Pourquoi : une manette PlayStation envoie en continu des **rapports** (petits paquets de données : boutons, sticks…,
voir le [glossaire](../glossaire.md#rapport-hid-et-mode-complet)). En Bluetooth, elle commence en mode « simple »
(boutons et sticks, sans gyroscope). Dès qu'un programme lui demande ses **données d'étalonnage** (Steam, SDL, un jeu
comme Zelda… et Gamer Room lui-même pour le gyroscope), elle passe en mode « complet » (rapports numéro 0x31 pour la
DualSense, 0x11 pour la DualShock 4), avec le gyroscope, jusqu'à sa déconnexion. Et **Chromium ne comprend pas ces
rapports complets** : pour lui, la manette n'existe plus.

En même temps, Isaac voulait viser les touches du clavier virtuel avec le **gyroscope** : il faut justement le mode
complet.

## Décision

Le **processus principal**, qui lisait déjà les manettes PlayStation en direct (HID, pour le bouton PS :
[windowManager.ts](../../src/main/windowManager.ts) section 10, [gamepads.ts](../../src/main/gamepads.ts)), les
**relaie** à toutes les fenêtres de Gamer Room ([padRelay.ts](../../src/main/padRelay.ts), canal IPC `sonyPads`) :
environ 60 fois par seconde seulement quand quelque chose change, et une fois par seconde quoi qu'il arrive. Il les
envoie dans la disposition « standard » de la Gamepad API (type `RelayedPad`), pour que le reste de l'interface ne
voie pas la différence.

Côté interface, [relayedPads.ts](../../src/renderer/src/input/relayedPads.ts) (`readGamepads()`) mélange les manettes
de Chromium et les manettes relayées. Quand le main en relaie au moins une, il **ignore les manettes Sony de
Chromium** (nom qui contient « Vendor: 054c ») : sinon, en USB (manette comprise des deux côtés), chaque appui
compterait deux fois. Tout le code de l'interface lit les manettes par `readGamepads()`, jamais par
`navigator.getGamepads()` directement.

## Alternatives écartées

- **Ne jamais demander le mode complet** : on n'aurait pas eu de gyroscope. Et surtout, ça ne corrige rien : Steam ou
  un jeu le demandent de toute façon, et la manette reste dans ce mode jusqu'à sa déconnexion. Le bug serait resté.
- **DS4Windows ou ViGEm** (programmes qui transforment la manette PlayStation en manette Xbox virtuelle) : il faut
  installer un programme ou un pilote en plus chez chaque joueur, et la manette apparaît en double (la vraie + la
  virtuelle), dans le hub comme dans les jeux.
- **Lire toutes les manettes par le processus principal** (Xbox comprises) : inutile. Les manettes Xbox passent par
  XInput, que Chromium comprend déjà très bien. Seules les manettes PlayStation posent problème : on ne relaie
  qu'elles.

## Conséquences

- ✅ La DualSense / DualShock 4 marche dans le hub en USB comme en Bluetooth, même après Steam ou un jeu.
- ✅ Le gyroscope est disponible (clavier virtuel : [Recherche et clavier virtuel](../fonctionnalites/recherche-et-clavier-virtuel.md)),
  et l'interface reçoit aussi Create / Share, L3, R3, le pavé tactile et les gâchettes progressives.
- ⚠️ Un nouveau code de l'interface qui lit les manettes doit passer par `readGamepads()`, sinon la DualSense en mode
  complet y redevient invisible.
- ⚠️ Les positions des octets dans les rapports (gyroscope, gâchettes, horloge) sont lues « à la main »
  (`sonyReportFrom`, windowManager.ts) : une autre manette Sony (DualSense Edge…) pourrait demander une vérification.

## Liens

- Fichiers concernés : `src/main/padRelay.ts`, `src/main/gamepads.ts`, `src/main/windowManager.ts` (section 10),
  `src/renderer/src/input/relayedPads.ts`, `src/renderer/src/input/useGamepad.ts`, `src/shared/types.ts` (`RelayedPad`)
- Pages de la doc : [Navigation](../fonctionnalites/navigation.md#les-manettes-playstation-passent-par-le-processus-principal) ·
  [Recherche et clavier virtuel](../fonctionnalites/recherche-et-clavier-virtuel.md) ·
  [Bouton Xbox / PS et menu en jeu](../fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md)
