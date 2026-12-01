# Panneau des fenêtres des autres programmes

**Mots-clés :** fenêtre dans Gamer Room, launcherEmbed, panneau, Afficher le launcher, fenêtre d'installation,
CLUF, page des téléchargements Steam, Ouvrir à part, Échap pour fermer, SetParent, Steam ferme Gamer Room,
cadre vide, viser d'abord, A clique tout seul, programme qui lit la manette, fenêtre traduite, OCR, lire le texte,
Afficher la fenêtre, clic caché, Jouer tout seul

**Fichiers :**
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[windowReader.ts](../../src/main/windowReader.ts) ·
[windowOcr.ts](../../src/main/windowOcr.ts) ·
[hiddenClick.ts](../../src/main/hiddenClick.ts) ·
[LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx) ·
[panelGamepad.ts](../../src/main/panelGamepad.ts) ·
[padCursor.ts](../../src/main/padCursor.ts) ·
[highlight.ts](../../src/main/highlight.ts) ·
[snapTargets.ts](../../src/main/snapTargets.ts) ·
[windowButtons.ts](../../src/main/windowButtons.ts) ·
[cursorMover.ts](../../src/main/cursorMover.ts)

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

### D'abord : la fenêtre « traduite » en boutons de Gamer Room

Pour l'installation, une question pendant un lancement, ou un launcher qui attend le joueur, Gamer Room essaie
d'abord de **lire** la fenêtre au lieu de la montrer ([la décision](../decisions/0012-lire-les-fenetres-et-cliquer-a-la-place-du-joueur.md)) :

1. La fenêtre reste **cachée** derrière Gamer Room. Gamer Room la **photographie** (`wm.captureWindow`, même cachée)
   et **lit ce qui y est écrit** avec l'OCR de Windows ([windowOcr.ts](../../src/main/windowOcr.ts)).
2. [windowReader.ts](../../src/main/windowReader.ts) y trouve, dans l'ordre de la fenêtre :
   - les **actions** (« Installer », « Annuler », « Parcourir »… : un rectangle de couleur avec un mot d'action, ou ce
     mot écrit tout seul). Celle en couleur est mise en avant et choisie d'office ;
   - les **choix** (les autres rectangles avec un texte court, ex. les disques de Steam ; celui en couleur = le choix actuel) ;
   - les **cases à cocher** (un petit carré juste à gauche d'une ligne ; cochée = une marque à l'intérieur) ;
   - les **textes**, regroupés en phrases (la question, la taille du téléchargement…).
3. Le panneau affiche une carte dans le style de Gamer Room. La croix choisit, A valide : Gamer Room fait un **vrai
   clic** dans la fenêtre cachée, à travers lui ([hiddenClick.ts](../../src/main/hiddenClick.ts)), puis la relit.
   Pendant ce temps, l'élément appuyé clignote.

Les cas particuliers, réglés par des règles générales (rien de propre à un launcher) :

| Ce que montre la fenêtre | Ce que fait Gamer Room |
| --- | --- |
| Une **boîte posée par-dessus** une page assombrie (Epic) | Seulement le contenu de la boîte (`focusedBox`) |
| Une **page entière** : pas de boîte, pas d'« Annuler », beaucoup de choses écrites (Battle.net, Riot) | Seulement le bouton principal (en couleur, ou « Jouer » / « Installer ») : jamais les menus ni les pseudos des amis |
| Un bouton d'**achat** (« Acheter », « Buy », « Obtenir »…) | Jamais proposé |
| La fenêtre de **fichiers** de Windows (« Parcourir ») | Montrée telle quelle (`wm.isFileDialog`) ; à sa fermeture, la boîte d'avant est de nouveau traduite |
| « **Annuler** » pendant une installation | Le panneau et ses fenêtres se ferment (comme Échap) |
| « **Installer** » chez Epic, Battle.net, Riot | Le panneau se ferme 1,5 s après (Gamer Room ne voit pas leur téléchargement) |

La vraie fenêtre est montrée à la place, comme avant, si : elle demande de **se connecter** (Gamer Room ne lit ni ne
tape jamais un mot de passe), rien n'est lisible, il y a plus de 10 boutons, le clic est impossible, ou le joueur
choisit **« Afficher la fenêtre »** (plus de traduction dans ce panneau ensuite). Pas de traduction non plus pour
« Afficher le launcher » (le joueur veut le voir), Steam sans compte connecté, ni la page des téléchargements.

::: tip Mode test pour comprendre une lecture ratée
Lancer l'appli avec la variable d'environnement `GAMER_ROOM_DEBUG_OCR` = un dossier : chaque lecture y est
enregistrée (la photo en `.bmp`, le texte lu et le résultat en `.json`). C'est comme ça qu'on a compris les cases de
Steam presque invisibles et la photo pas encore à jour. Jamais dans l'appli installée.
:::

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

### La manette dans le panneau

Les fenêtres des autres programmes ne savent pas lire une manette. Pire : la fenêtre « Installer » de Steam
**ignore aussi le clavier** (ni Tab, ni les flèches, ni Échap) et **ne laisse pas lire ses boutons**
(l'accessibilité y est coupée). Seule la souris marche. [panelGamepad.ts](../../src/main/panelGamepad.ts) propose
donc trois façons de faire, en même temps :

| Façon | Comment |
| --- | --- |
| **Souris** | Stick gauche = curseur (déplacé ≈ 250 fois/s par un fil à part, `cursorWorker.ts`), A = clic **après avoir visé**, X = clic droit, stick droit = molette |
| **Gros boutons** | Les boîtes de Windows et les fenêtres « lisibles » (UI Automation) : leurs boutons sont lus ([windowButtons.ts](../../src/main/windowButtons.ts)) et recopiés en gros sous la fenêtre. La croix choisit, A appuie |
| **Croix qui s'accroche** | Fenêtre illisible (Steam) : Gamer Room prend une **photo** de la fenêtre et y repère ce qui ressemble à un bouton ([snapTargets.ts](../../src/main/snapTargets.ts)). La croix saute d'un élément à l'autre |

Pendant ce temps, le curseur de Windows est **invisible** ([padCursor.ts](../../src/main/padCursor.ts)) : un cadre
lumineux entoure l'élément visé ([highlight.ts](../../src/main/highlight.ts)).

::: warning A ne clique que si le joueur a visé
Quand une fenêtre arrive dans le panneau, il n'y a **pas** de visée : le curseur n'est plus mis tout seul au milieu.
Il apparaît au premier mouvement du stick gauche ; A clique alors là où l'on vise. Sans visée, A ne clique rien
(l'aide affiche « Viser d'abord »). Avant, A cliquait au milieu de la fenêtre, sur ce qui s'y trouvait (un lien…).
Et un bouton **déjà enfoncé** quand la fenêtre arrive (le A qui a ouvert « Afficher le launcher ») ne compte pas.
Chaque clic de la manette est noté dans le journal (`[manette-panneau] A : clic à (x, y)`).
:::

## Pièges et choses à savoir

- **Le curseur de Windows est remplacé pour TOUT le PC** (`SetSystemCursor`), pas seulement dans Gamer Room. Il faut
  toujours le remettre (`restoreSystemCursors`) : à la vraie souris, à la fermeture du panneau, de l'appli, et au
  démarrage (au cas où l'appli aurait planté avec le curseur invisible).
- **Un curseur tout transparent doit avoir un masque à 1** : sinon Windows dessine un carré noir à la place.
- **Le cadre lumineux est exclu des photos** (`setContentProtection`) : sinon `snapTargets.ts` le prenait pour un
  bouton de la fenêtre.
- **Pendant le panneau, le hub est lui aussi « toujours au-dessus »** (juste sous la fenêtre montrée). Avant, fermer
  la petite fenêtre de Steam par **sa propre croix** donnait la main à la grande fenêtre de Steam, qui passait devant
  Gamer Room une fraction de seconde. Un clic sur la croix (coin en haut à droite) est traité comme Échap.
- **Sur l'écran de chargement, c'est le rideau qui se range sous la fenêtre** (`keepCurrentAboveCurtain`), au lieu
  de mettre la fenêtre « toujours au-dessus » par-dessus lui : certains programmes se retirent eux-mêmes ce réglage
  pendant leur chargement (launcher Larian : cadre vide). Voir [la décision](../decisions/0011-rideau-range-sous-la-fenetre-du-panneau.md).
- **Les fenêtres du jeu** ne sont jamais prises dans le panneau d'un lancement : la première fenêtre du jeu, apparue
  juste après « Jouer », y était aspirée et rétrécie.
- **Certains programmes lisent la manette eux-mêmes** (launcher Larian) : Windows la donne à tous en même temps.
  A y agit donc aussi, en plus de Gamer Room (chez Larian : ouvre le site du jeu). Gamer Room ne peut pas l'empêcher.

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
- **Sécurité** : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…). Il change sa place, et
  lit seulement le texte affiché d'une fenêtre à traduire (jamais une fenêtre de connexion).
- **Clic caché : on vérifie avant de cliquer.** Juste avant le clic, Gamer Room demande à Windows quelle fenêtre le
  recevrait (`wm.windowAtPoint`). Si ce n'est pas la bonne, pas de clic : la vraie fenêtre est montrée. Jamais de clic
  à l'aveugle.
- **Fenêtre traduite = jamais devant Gamer Room** (`keepTranslatedHidden`) : si elle prend la main, Gamer Room la
  reprend, sinon la manette irait dans une fenêtre invisible.
- **Steam, Epic (faits avec Chrome) ne se redessinent pas quand leur fenêtre est complètement cachée** : la photo
  montrait encore la case cochée après le clic. Après un clic, Gamer Room laisse passer la souris 0,45 s de plus (la
  fenêtre compte alors comme visible) ; et si la photo est identique à celle d'avant, il réessaie pendant 2,5 s.
- **Une fenêtre qui vient d'apparaître peut être vide** (Steam met 1 à 2 s à la dessiner, Epic charge sa page) :
  Gamer Room la relit pendant 8 s avant d'abandonner.
- **Le texte est lu sur la photo agrandie** (jusqu'à ×3 : le lecteur de Windows accepte 10 000 pixels) : sinon
  « Installer » en blanc sur bleu était lu « staller », ou pas du tout.
- **Les cases à cocher décochées de Steam sont presque invisibles** (≈ 12 de différence de couleur avec le fond) et
  plus de 2 fois plus hautes que les lettres : la recherche tient compte des deux. Après un clic, Steam laisse un
  petit point dans la case : il ne compte pas comme une coche (au moins 15 % du milieu marqué).
- **Une fenêtre qui refuse d'être rétrécie** (connexion de Battle.net) n'est essayée que 3 fois : avant, on
  recommençait sans fin, la fenêtre « bougeait » toujours et n'était jamais lue.

## Pour aller plus loin

- [Installer et suivre les téléchargements](./installations.md) · [Quand le lancement attend le joueur](./lancement-bloque.md)
