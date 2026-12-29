# 0006. Un seul panneau pour toutes les fenêtres des autres programmes

- **Date :** 29/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Gamer Room doit parfois montrer la fenêtre d'un autre programme : la fenêtre « Installer » de Steam, la page d'un jeu
dans Epic, une question qui bloque un lancement, le launcher où il faut cliquer sur « Jouer »… Chaque cas s'ouvrait
à sa façon, par-dessus Gamer Room : la barre des tâches revenait, les fenêtres apparaissaient n'importe où, et on
sortait de l'ambiance console.

## Décision

**Toutes** ces fenêtres passent par le même panneau (`launcherEmbed.ts`) : un cadre au milieu du hub ou de l'écran de
chargement, le rideau pendant la mise en place, la barre des tâches cachée, Échap pour fermer. Même rendu partout.

## Alternatives écartées

- **Ouvrir chaque fenêtre « à l'ancienne »** : voir le contexte.
- **Intégrer la fenêtre avec `SetParent`** : voir la [décision 0002](./0002-jamais-de-setparent.md).

## Conséquences

- ✅ Une seule façon de faire, un seul rendu, à un seul endroit du code.
- ⚠️ Chaque magasin se comporte différemment (Steam ouvre une petite fenêtre à part ; Epic, Battle.net, Riot montrent
  leur grande fenêtre ; Epic ignore la fermeture tant que sa boîte « Installer » est ouverte) : le panneau doit
  connaître ces différences.
- ⚠️ Règle pour la suite : une nouvelle fenêtre d'un autre programme à montrer = passer par ce panneau.
- Depuis la [0070](./0070-carte-installer-miroir-du-magasin.md), c'est souvent une **carte de Gamer Room** qui s'y montre
  (installer un jeu, choisir un dossier, répondre à une petite question), et la vraie fenêtre attend derrière.

## Liens

- Fichiers : `src/main/launcherEmbed.ts`, `src/renderer/src/components/LauncherPanel.tsx`
- Page : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
