# Panneau des fenêtres des autres programmes

**Mots-clés :** fenêtre dans Gamer Room, launcherEmbed, panneau, Afficher le launcher, fenêtre d'installation,
CLUF, page des téléchargements Steam, Ouvrir à part, Échap pour fermer, SetParent, Steam ferme Gamer Room

**Fichiers :**
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx)

## En une phrase

Quand Gamer Room doit montrer la fenêtre d'un **autre programme** (Steam, Epic, une question pendant un lancement…),
il la pose au milieu d'un **panneau** de Gamer Room, au lieu de la laisser s'ouvrir n'importe où par-dessus.

::: warning Règle du projet
**Toute** fenêtre d'un autre programme que Gamer Room montre (ou qui demande quelque chose au joueur) passe par ce
panneau. Jamais une fenêtre ouverte « à l'ancienne » par-dessus Gamer Room.
:::

## Ce que voit le joueur

Le même panneau partout : un titre, la vraie fenêtre du programme au milieu, des boutons en bas. Il sert dans
plusieurs cas :

| Cas | Où | Fonction |
| --- | --- | --- |
| « Installer » un jeu | Hub | `openInstallPanel` |
| « Installation… 42 % » (clic) : la page des téléchargements de Steam | Hub | `openStorePagePanel` |
| « Afficher le launcher » pendant un lancement | Écran de chargement | `showWindowOnLoadingScreen` |
| Steam sans compte connecté, question qui bloque le lancement | Écran de chargement | `showWindowOnLoadingScreen` |

**Échap / B** ferme le panneau (sauf une question à laquelle il faut répondre).

## Comment ça marche

1. Le panneau est **dessiné par l'interface** ([LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx)),
   dans le hub ou dans le rideau. Elle envoie au processus principal la position et la taille du cadre vide au milieu.
2. **Toutes les 300 ms**, [launcherEmbed.ts](../../src/main/launcherEmbed.ts) choisit la fenêtre à montrer et la
   **pose** au milieu de ce cadre, juste au-dessus de l'interface. Une fenêtre trop grande (ou agrandie) est rétrécie
   pour tenir.
3. Si le programme ouvre une **nouvelle** fenêtre (ex. le contrat d'utilisation après « Installer »), c'est elle
   qui est montrée.
4. Dans le hub, le **rideau** couvre l'écran pendant que le programme se met en place, et ne se lève qu'une fois la
   fenêtre posée et **immobile depuis 0,8 s** : on ne voit rien bouger (15 s maximum).
5. La fenêtre se ferme : on attend un peu une suivante, sinon le panneau se ferme.

```mermaid
flowchart LR
    UI["Interface<br/>(LauncherPanel.tsx)<br/>dessine le cadre"] -- "position du cadre" --> M["launcherEmbed.ts"]
    M -- "toutes les 300 ms :<br/>déplace la fenêtre" --> W["Fenêtre de Steam,<br/>Epic, question…"]
    W -. "posée au-dessus<br/>du cadre" .-> UI
```

### Installer : chaque magasin est différent

- **Steam** ouvre une **petite fenêtre à part** « Installer » : on ne montre que les nouvelles fenêtres, la plus
  petite d'abord. Le panneau se ferme tout seul quand le téléchargement démarre.
- **Epic, Battle.net, Riot** n'ont pas de fenêtre à part : c'est leur **grande fenêtre** (déjà ouverte ou qui
  s'ouvre) qui va sur la page du jeu. Gamer Room ne voit pas leur téléchargement : le joueur ferme le panneau une fois
  l'installation lancée.

### Fermer le panneau = fermer ses fenêtres

Les fenêtres ouvertes pendant le panneau sont fermées avec lui (comme un clic sur leur croix). Le launcher se range
près de l'horloge **sans se quitter** : un téléchargement continue. Sinon, chaque « Installer » laissait des fenêtres
en arrière-plan qui s'accumulaient.

## Pièges et choses à savoir

::: danger Jamais de SetParent
On aurait pu faire de la fenêtre de Steam une « fenêtre enfant » de Gamer Room (`SetParent`). Essayé : Steam ferme
ses petites fenêtres en fermant leur fenêtre racine… qui était devenue Gamer Room. Le hub se fermait.
La fenêtre reste donc une fenêtre normale de l'autre programme : Gamer Room ne fait que la **déplacer**
(voir [la décision](../decisions/0002-jamais-de-setparent.md)).
:::

- **Epic ignore la fermeture** tant que sa boîte « Installer » est ouverte (même Échap) : la fenêtre est réduite
  après 1,5 s.
- Les **écrans d'accueil** des launchers (« toujours au-dessus », sans barre de titre) ne sont jamais montrés
  dans le panneau.
- **Sécurité** : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…). Il change seulement sa place.

## Pour aller plus loin

- [Installer et suivre les téléchargements](./installations.md) · [Quand le lancement attend le joueur](./lancement-bloque.md)
