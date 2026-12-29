# Les pages en plein écran : Musique, Amis, Son, Paramètres

**Mots-clés :** page, plein écran, Musique, Amis, Son, Paramètres, Téléchargements, réglages d'un jeu, Ajouter un ami, choisir son
service de musique, Spotify, Apple Music, chercher un réglage, Voir mon hub, fenêtre, Rechercher, Retour, Échap, bandeau, touche M,
volet, à la volée, `panels`, `fullpage`, `openPage`, `HubOrder`

**Fichiers :**
[pages.ts](../../src/shared/pages.ts) (le nom de chaque page, et ce que le menu sur le côté peut demander au hub) ·
**ce qui les montre en grand** : [FullPage.tsx](../../src/renderer/src/fullpage/FullPage.tsx) (la page ouverte, ses touches) ·
[pageState.ts](../../src/renderer/src/fullpage/pageState.ts) (laquelle, et comment elle arrive) ·
[parts.tsx](../../src/renderer/src/fullpage/parts.tsx) (le grand titre, les deux colonnes) ·
[fullPage.css](../../src/renderer/src/fullpage/fullPage.css) · [windows.css](../../src/renderer/src/fullpage/windows.css) (les fenêtres du hub, au même format) ·
**chacune** : [FriendsPage.tsx](../../src/renderer/src/fullpage/FriendsPage.tsx) · [SoundPage.tsx](../../src/renderer/src/fullpage/SoundPage.tsx) ·
[SettingsPage.tsx](../../src/renderer/src/fullpage/SettingsPage.tsx) · [Peek.tsx](../../src/renderer/src/fullpage/Peek.tsx) (« Voir mon hub ») ·
[ServicePage.tsx](../../src/renderer/src/fullpage/ServicePage.tsx) (choisir sa musique) · [GamePage.tsx](../../src/renderer/src/fullpage/GamePage.tsx) (les réglages d'un jeu) ·
[DownloadsPage.tsx](../../src/renderer/src/fullpage/DownloadsPage.tsx) ·
**ce qu'il y a dedans, commun avec le volet** (`panels/`) : [openPage.ts](../../src/renderer/src/panels/openPage.ts) (ouvrir une page par son nom, et « Retour ») ·
[frame.ts](../../src/renderer/src/panels/frame.ts) (la place qu'a une page, et ses touches) · [PanelPage.tsx](../../src/renderer/src/panels/PanelPage.tsx) (la même, dans le volet) ·
[bricks.tsx](../../src/renderer/src/panels/bricks.tsx) (les briques : une ligne, un oui / non, une jauge…) · [pageNav.ts](../../src/renderer/src/panels/pageNav.ts) ·
[names.ts](../../src/renderer/src/panels/names.ts) · [panels.css](../../src/renderer/src/panels/panels.css) ·
[Service.tsx](../../src/renderer/src/panels/Service.tsx) · [openApp.ts](../../src/renderer/src/panels/openApp.ts) (ouvrir Deezer, Discord…) · [Sound.tsx](../../src/renderer/src/panels/Sound.tsx) · [Noises.tsx](../../src/renderer/src/panels/Noises.tsx) ·
[GameSettings.tsx](../../src/renderer/src/panels/GameSettings.tsx) ·
**autour** : [settingsStore.ts](../../src/renderer/src/settingsStore.ts) (les réglages, dits à toutes les fenêtres) ·
[hubSeen.ts](../../src/renderer/src/hubSeen.ts) (le hub se voit-il ?) · [App.tsx](../../src/renderer/src/App.tsx) (`runOrder`, `setModal`)

(Les pages Amis et Paramètres ont aussi leur propre page de doc : [Amis et partie vocale](./amis-et-partie-vocale.md),
[Paramètres](./parametres.md).)

## En une phrase

Dans le hub, chaque mot en haut de l'écran ouvre **sa** page, sur tout l'écran ; le [volet](./menu-en-jeu.md), à gauche, garde
les mêmes choses en plus petit, pour les faire **à la volée**. (Dans la DA principale. Les trois DA de test gardent leurs fenêtres.)

## Ce que voit le joueur

### Où trouver quoi

| Je veux… | Dans le hub | À la volée (volet : ☰, `M`, ou appui long sur Xbox / PS) |
| --- | --- | --- |
| Mettre en pause, changer de playlist | **Musique** : ce qui joue en haut à gauche, ses playlists et leurs morceaux dessous | **Musique** : le petit lecteur |
| Me connecter à Spotify, Apple Music… | **Musique**, tant que rien n'est choisi ; ensuite « Service », en haut à droite | « Choisir mon service », même en pleine partie |
| Ajouter un ami, parler | **Amis** : la liste à gauche, la partie vocale ou l'ami choisi à droite | **Amis** : la même liste, plus étroite |
| Changer le volume, passer au casque | **Son** : une grande ligne à tirer, puis la sortie, la musique, les petits bruits | **Son** |
| Changer un réglage | **Paramètres** : les rubriques à gauche, leurs réglages à droite, et une recherche | **Paramètres** : les réglages rapides, puis « Tous les paramètres » |
| Voir où en est une installation | **le pourcentage**, en haut, tant qu'il y en a une | **Téléchargements** |
| Régler un jeu (plein écran, launcher, jaquette…) | « Réglages » dans la ligne du jeu, ou `Y` sur le carrousel | |

### Se déplacer

| Pour… | Manette | Clavier / souris |
| --- | --- | --- |
| Passer à la page d'à côté | LB / RB, ou monter jusqu'aux mots du haut | `Tab`, ou un clic sur un autre mot |
| Revenir | B | `Échap`, la flèche `‹`, ou un clic sur le mot qui l'a ouverte |
| Aller au Carnet, au Magasin | LT / RT | un clic sur leur nom |
| Ouvrir le volet | ☰ | `M`, ou le bouton ☰ |
| Couper le son (page Son), son micro (page Amis) | X | `C` |

**« Retour » ramène toujours d'où l'on vient**, et sur la ligne d'où l'on était parti : Paramètres → « Ma musique » → `Échap` ramène
aux Paramètres, sur « Ma musique ». De même pour une fenêtre ouverte depuis une page (« Voir et changer les touches ») ou
depuis le volet : en la fermant, on y revient.

### Choisir sa musique

Tant qu'aucun service n'est choisi, « Musique » propose **trois portes** : **Ma musique** (Spotify, Apple Music, Deezer, TIDAL,
Amazon Music : avec son compte), **La radio** (sans compte, tout de suite) et **Un titre précis** (YouTube Music, sans compte). Ce
que chacun permet vraiment est écrit dessous. Depuis une partie, le choix ramène d'abord au hub (le jeu attend en pause) : la fenêtre
où l'on se connecte s'ouvre [dans Gamer Room](./panneau-des-fenetres.md), par-dessus lui.

### Voir ce qu'on change

- Tout se règle **sur place**, et se voit tout de suite : les couleurs, le fond, la vitesse du stick…
- Les **animations de lancement** sont de petits films, joués avec les images du jeu choisi dans le carrousel.
- **« Voir mon hub »** : la page s'efface un instant ; n'importe quelle touche la ramène.

### Les fenêtres du hub

Rechercher, Ajouter un jeu, Retirer des jeux, Mes manettes, la jaquette, Nouveautés : ce sont encore des **fenêtres**
(`components/Modal.tsx`), mais elles prennent le même format que les pages, sous la barre du haut, avec le même grand titre et la même
flèche. (Il y avait un réglage « volet ou plein écran » : il a disparu, avec le volet de droite.)

## Comment ça marche

```mermaid
flowchart TB
  B["Un mot du bandeau, une ligne<br/>du menu sous le hub…"] --> O["openPage('friends')<br/>panels/openPage.ts"]
  O -->|"l'hôte du hub"| F["fullpage/FullPage.tsx<br/>en grand"]
  O -->|"l'hôte du volet"| V["gamemenu/<br/>dans le menu sur le côté"]
  F --> P["panels/<br/>les mêmes pages"]
  V --> P
  V -->|"ce que seul le hub sait faire :<br/>askHub (HubOrder)"| M["main/gameOverlay.ts<br/>le menu se ferme (et le hub revient, en jeu)"]
  M --> R["App.tsx, runOrder"]
```

1. **Une page est un nom** (`PageId`, [pages.ts](../../src/shared/pages.ts)) et, si besoin, un détail : cet ami, ce jeu, cette rubrique.
   N'importe quel bouton dit `openPage('volume')`, sans savoir où il est.
2. **Chaque fenêtre a son « hôte »** ([openPage.ts](../../src/renderer/src/panels/openPage.ts)) : dans le hub, `App.tsx` l'ouvre en plein
   écran ; dans le menu sur le côté, `GameMenu.tsx` la pose dans le volet. Dans une DA de test, il n'y a pas d'hôte : c'est
   le menu sur le côté qui s'ouvre.
3. **`openPage` retient d'où l'on vient** (la page, et sa ligne) : « Retour » remonte ce chemin, puis quitte les pages.
4. **La page ne sait pas où elle est** : elle le demande à son cadre (`useFrameOf`, [frame.ts](../../src/renderer/src/panels/frame.ts)).
   `large` : elle a de la place (tout est déplié) ; `inGame` : un jeu tourne juste derrière.
5. **Les touches** vont d'abord au niveau le plus profond (« Ajouter un ami », dans « Amis »), puis à celui du dessous, puis à la
   navigation de toutes les fenêtres ([Navigation](./navigation.md)).
6. **Ce que le volet ne sait pas faire** (ouvrir une fenêtre du hub, montrer un carnet, se connecter à Apple Music), il le demande au
   hub : `askHub`. Il se ferme d'abord ; en pleine partie, le hub revient avant, et le jeu attend en pause. Le main n'accepte
   que des demandes qu'il connaît (`cleanHubOrder`).
7. **Les réglages** passent par [settingsStore.ts](../../src/renderer/src/settingsStore.ts) : le changement se voit tout de suite, part un
   quart de seconde plus tard (seulement le morceau changé), et le main le dit aux autres fenêtres. Un réglage changé par le main
   lui-même (les clips allumés dans le menu en jeu, la langue près de l'horloge) est dit à toutes (`saveAndTell`,
   [toWindows.ts](../../src/main/toWindows.ts)).

### Comment une page arrive

Le hub s'efface **d'abord**, vite, puis la page arrive sur une place libre ; en partant, l'inverse. Jamais deux choses l'une sur
l'autre. Tout tient dans des classes sur `<html>` ([pageState.ts](../../src/renderer/src/fullpage/pageState.ts)) :

| Classe | Quand |
| --- | --- |
| `fp-open` | une page est ouverte (le hub s'efface) |
| `fp-window` | une fenêtre du hub est ouverte (même effet) |
| `fp-kept` | entre une page et une fenêtre : le hub reste caché, sinon il clignoterait |
| `fp-next` | la deuxième arrive sans attendre : la place est déjà libre |
| `fp-back` | tout se ferme : le hub ne revient qu'une fois la place libre |
| `fp-peek` | « Voir mon hub » |
| `fp-full` | le lecteur de musique prend vraiment tout l'écran, bandeau compris |

Comme le Carnet et le Magasin, une page est posée sur le fond animé, **net** : pas de voile, pas de grande surface sombre
([décision 0046](../decisions/0046-pages-sur-le-fond-anime-sans-voile.md)).

### Ajouter un réglage

Un morceau de plus dans sa rubrique, dans [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) : il apparaît dans le volet, en
plein écran, et dans « Chercher un réglage ». Détails : [Paramètres](./parametres.md). S'il compte aussi pour les DA de test, il
faut l'ajouter à leur fenêtre (`components/SettingsPanel.tsx`).

### Ajouter une page

1. Son nom dans `PageId` et `PAGE_IDS` ([pages.ts](../../src/shared/pages.ts)).
2. Son contenu dans `panels/`, fait avec les briques de [bricks.tsx](../../src/renderer/src/panels/bricks.tsx).
3. Sa version en grand dans `fullpage/`, et sa ligne dans `Content` (`FullPage.tsx`) ; sa version étroite dans `PanelPage.tsx`.
4. La vérifier **aux deux endroits**, à la souris et à la manette.

## Pièges et choses à savoir

- **Le hub et le volet sont deux fenêtres différentes** : ce que l'une change doit être envoyé à l'autre (`sendToHubAndMenu`,
  `settings:changed`). Sinon, on change la couleur dans le volet et le hub garde l'ancienne.
- **Une page ouverte d'un clic n'allume rien d'avance** ; ouverte à la manette ou au clavier, son premier choix est pris. C'est `byMouse`
  qui le dit. Une souris **immobile** ne compte pas : une page qui arrive sous elle ne doit pas lui donner le choix (`movementX`).
- **Un clic sur un mot déjà ouvert ferme la page.** C'est voulu : le mot garde son trait tant qu'elle est là.
- **La première ouverture** met un instant à se construire : le hub commence à s'effacer sans l'attendre, sinon le clic semblait ne
  pas répondre.
- **Ce qui est choisi peut disparaître** (un ami retiré, un formulaire envoyé, une question refermée) : on reste dans la
  même colonne (`useColumns`, [parts.tsx](../../src/renderer/src/fullpage/parts.tsx)). Sinon, la touche d'après
  tombait sur la flèche « retour », et « A » quittait la page.
- **Une colonne qui change ne fait pas remonter l'autre** : la fiche d'un ami arrive sans toucher à la longue liste d'à côté
  (`arrive`, son `still`). La fiche, elle, reste à l'écran.
- **Retirer quelque chose demande d'abord** : la brique `Sure` ([bricks.tsx](../../src/renderer/src/panels/bricks.tsx)), où la question
  prend la place de la ligne, « Non, on garde » choisi d'avance.
- **Un champ refuse ce qui ne va pas** (un nom vide, un temps de jeu négatif) : `onDone` répond faux, et l'ancien texte revient.
- **Un ancien bouton réutilisé dans une page** (`.btn` : les radios, le compte) : la DA principale a sa propre règle « sous la
  souris », plus forte que la nôtre (`html.da-classic .btn:not(…):hover`). Seule la moitié de notre allure s'appliquait : mots noirs sur
  fond presque noir. Nos règles s'écrivent avec `.gm` deux fois ([panels.css](../../src/renderer/src/panels/panels.css)), et se
  vérifient **à la souris ET à la manette** : ce ne sont pas les mêmes.
- **Une page peut s'ouvrir par-dessus une partie en pause** (le volet la demande en plein jeu). Dessous, « Reprendre le jeu » attend,
  effacé. Il faisait deux dégâts : sa grande zone invisible prenait **tous les clics** (la page ne répondait plus à la souris), et il
  effaçait aussi la barre du haut. Rien de ce qui est caché sous une page ne prend plus la souris (la règle en `*` de
  [fullPage.css](../../src/renderer/src/fullpage/fullPage.css)), et la barre reste entière, même tenue par une animation de lancement
  ([windows.css](../../src/renderer/src/fullpage/windows.css)). À vérifier avec les **quatre** animations (Paramètres › Allure).
- **Rien ne grossit dans une page** : une ligne s'allume sur place ([Apparence](./apparence.md)).
- **Une même chose, un même mot** : « Service » dans le lecteur, « Choisir mon service » avant d'en avoir un. Les phrases communes (combien
  d'amis en ligne, ce qui joue) sont dans [names.ts](../../src/renderer/src/panels/names.ts), pour ne jamais se contredire.
- **Les Paramètres des DA de test sont un autre fichier** (`SettingsPanel.tsx`). Y changer le style du hub ne le recharge qu'en fermant la
  fenêtre ; dans la page, tout de suite.

## Pour aller plus loin

- Pourquoi un volet **et** des pages : [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
- Le volet, et le menu en jeu : [Le menu en jeu](./menu-en-jeu.md).
- Les mots du haut et le menu sous le hub : [Le menu sous le hub et le bandeau](./etages-du-hub.md).
- La page Musique : [Le lecteur de musique](./lecteur-en-jeu.md).
- Le Carnet et le Magasin, des pages côte à côte : [Les pages du hub](./pages-du-hub.md).
- Idées : choisir son micro dans la page Son ; une page pour l'historique des téléchargements.
