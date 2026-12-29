# Panneau des fenêtres des autres programmes

**Mots-clés :** fenêtre dans Gamer Room, launcherEmbed, panneau, Afficher le launcher, fenêtre d'installation,
CLUF, page des téléchargements Steam, Ouvrir à part, Échap pour fermer, SetParent, Steam ferme Gamer Room,
cadre vide, viser d'abord, A clique tout seul, programme qui lit la manette, Epic Annuler, chargement infini,
fenêtre réduite, masque, coins arrondis, barre de titre cachée, vitrine de verre, photo de la fenêtre,
flash noir, connexion Epic, page de connexion, navigateur, fenêtre appelée, fenêtre empruntée, clignote dans la
barre des tâches, launcher qui redémarre, mise à jour du launcher, clavier virtuel dans une fenêtre, écrire à la manette,
boîte Installer d'Epic, magasin fermé, notification de Steam, plusieurs fenêtres à la suite, code reçu par mail, Mes mails,
Ma boîte mail, messagerie, code de vérification, double authentification,
mise au point, hub flouté, Steam démarre…, Ouverture de Steam…, rien ne s'ouvre, redemander, choisir un dossier, Parcourir,
petite question, se connecter, mot de passe, Battle.net bloqué, launcher figé, ne répond plus, lire une fenêtre, UI Automation,
liste déroulante, menu qui se referme tout seul, langue, résolution, réglages avant de jouer, Attack on Titan

**Fichiers :**
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx) ·
[useLauncherPanel.ts](../../src/renderer/src/components/useLauncherPanel.ts) ·
[PanelWaiting.tsx](../../src/renderer/src/components/PanelWaiting.tsx) ·
[PanelHead.tsx](../../src/renderer/src/components/PanelHead.tsx) ·
[PanelPhoto.tsx](../../src/renderer/src/components/PanelPhoto.tsx) ·
[panelMask.ts](../../src/main/panelMask.ts) ·
[PanelMask.tsx](../../src/renderer/src/components/PanelMask.tsx) ·
[morph.ts](../../src/renderer/src/components/morph.ts) ·
[storeStart.ts](../../src/main/storeStart.ts) ·
[frozenStore.ts](../../src/main/frozenStore.ts) ·
[passingWindows.ts](../../src/main/passingWindows.ts) ·
[loginWindow.ts](../../src/main/loginWindow.ts) ·
[loginTitles.ts](../../src/main/loginTitles.ts) ·
[clickedButton.ts](../../src/main/clickedButton.ts) ·
[folderWindow.ts](../../src/main/folderWindow.ts) ·
[FolderCard.tsx](../../src/renderer/src/components/FolderCard.tsx) ·
[question.ts](../../src/shared/question.ts) ·
[readQuestion.ts](../../src/main/questionCard/readQuestion.ts) ·
[questionAsk.ts](../../src/main/questionCard/questionAsk.ts) ·
[QuestionCard.tsx](../../src/renderer/src/components/QuestionCard.tsx) ·
[windowReader/index.ts](../../src/main/windowReader/index.ts) ·
[readerProcess.ts](../../src/main/windowReader/readerProcess.ts) ·
[uia.ts](../../src/main/windowReader/uia.ts) ·
[windowNodes.ts](../../src/main/windowReader/windowNodes.ts) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
[panelPopups.ts](../../src/main/panelPopups.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[CurtainApp.tsx](../../src/renderer/src/components/CurtainApp.tsx) ·
[panelGamepad.ts](../../src/main/panelGamepad.ts) ·
[padCursor.ts](../../src/main/padCursor.ts) ·
[highlight.ts](../../src/main/highlight.ts) ·
[snapTargets.ts](../../src/main/snapTargets.ts) ·
[epicCancelButton.ts](../../src/main/epicCancelButton.ts) ·
[epicInstallBox.ts](../../src/main/epicInstallBox.ts) ·
[windowButtons.ts](../../src/main/windowButtons.ts) ·
[cursorMover.ts](../../src/main/cursorMover.ts) ·
[summonedWindows.ts](../../src/main/summonedWindows.ts) ·
[panelKeyboard.ts](../../src/main/panelKeyboard.ts) ·
[PanelKeyboard.tsx](../../src/renderer/src/components/PanelKeyboard.tsx) ·
[keyboardLayout.ts](../../src/shared/keyboardLayout.ts) ·
[panelMail.ts](../../src/main/panelMail.ts) ·
[mailProviders.ts](../../src/shared/mailProviders.ts)

## En une phrase

Quand Gamer Room doit montrer la fenêtre d'un **autre programme** (Steam, Epic, une question pendant un lancement…),
il la pose au milieu d'un **panneau** de Gamer Room, au lieu de la laisser s'ouvrir n'importe où par-dessus.

::: warning Règle du projet
**Toute** fenêtre d'un autre programme que Gamer Room montre (ou qui demande quelque chose au joueur) passe par ce
panneau. Jamais une fenêtre ouverte « à l'ancienne » par-dessus Gamer Room.
:::

## Ce que voit le joueur

Le même panneau partout, une **« vitrine de verre »** : la vraie fenêtre du programme au milieu, dans un cadre aux
coins arrondis, avec une bande en haut (icône du programme, titre, « Fermer ») à la place de sa barre de titre, et
ses boutons recopiés en **grosses tuiles** dessous. Derrière, le hub flouté et assombri (la lave continue de
bouger). Un clic à côté de la vitrine = Échap.

Elle arrive comme une **mise au point** d'appareil photo : en une demi-seconde, le hub devient flou pendant que la
fenêtre devient nette, sur place. En partant, l'inverse, un peu plus vite. C'est réservé à ce qui vient d'un **autre
programme** : [les fenêtres du hub](./pages-en-plein-ecran.md#les-fenetres-du-hub) (Rechercher, Mes manettes…) arrivent comme
une page, sans flou ([décision 0063](../decisions/0063-mise-au-point-des-fenetres.md)).

La fenêtre met du temps à venir ? Le hub se floute quand même et un message le dit : « Steam démarre… » (il était fermé)
ou « Ouverture de Steam… », avec « Annuler ».

Souvent, la vraie fenêtre ne se voit même plus : Gamer Room montre **sa carte** à la place, pour
[installer un jeu](./installations.md), [choisir un dossier](#choisir-un-dossier) ou répondre à
[une petite question](#les-petites-questions-des-magasins). La vraie attend derrière, et un bouton permet de la voir.

Dans la **DA principale** (choix de la maquette) : pas de plaque de verre autour, seulement la fenêtre dans un fin
cadre sombre, avec une grande ombre et une lueur de la palette ; le titre plus grand sans l'icône, « Fermer » en
pilule. Dessous, à la manette, **seulement la légende** des boutons : les tuiles des boutons de la fenêtre et « Mes mails »
disparaissent (la croix choisit le bouton dans la fenêtre elle-même, avec le cadre lumineux de `highlight.ts`, et
Menu ☰ ouvre les mails). Elles reviennent pour une question de Gamer Room (« Où sont tes mails ? » : les tuiles sont
ses réponses), « Ouvrir à part » devient un simple lien. La rangée garde sa place **sous** la légende : la fenêtre
ne bouge pas quand une question arrive. Le fin cadre doit rester : Windows dessine la fenêtre carrée, avec sa barre
de titre, et il faut bien les cacher. Il sert dans plusieurs cas :

| Cas | Où | Fonction |
| --- | --- | --- |
| « Installer » un jeu : la carte de Gamer Room, et la vraie fenêtre s'il le faut | Hub | `openInstallPanel` |
| « Installation 42 % » (clic) : les téléchargements de Steam, ou le launcher du jeu | Hub | `openStoreDownloads` |
| Une page que Gamer Room ouvre dans le navigateur du joueur (Magasin, Spotify…) : empruntée, jamais fermée | Hub | `openBrowserPagePanel` |
| « Afficher le launcher » pendant un lancement | Écran de chargement | `showWindowOnLoadingScreen` |
| Magasin sans compte connecté, question qui bloque le lancement | Écran de chargement | `showWindowOnLoadingScreen` |
| Spotify, Deezer, Apple Music… (page [Musique](./musique-et-vocal.md)), Discord (page [Amis](./amis-et-partie-vocale.md)) : l'appli reste ouverte quand le panneau se ferme | Hub | `openAppPanel` |
| Le launcher ouvre la fenêtre d'un **autre** programme (page de connexion dans le navigateur…) | Les deux | `watchSummons`, `showSummonedOnLoadingScreen` |

**Échap / B** ferme le panneau (sauf une question à laquelle il faut répondre).

## Comment ça marche

1. Le panneau est **dessiné par l'interface** ([LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx)),
   dans le hub ou dans le rideau. Elle envoie au processus principal la position et la taille du cadre vide au milieu.
2. **Toutes les 300 ms**, [launcherEmbed.ts](../../src/main/launcherEmbed.ts) choisit la fenêtre à montrer et la
   **pose** au milieu de ce cadre, juste au-dessus de l'interface. Une fenêtre trop grande (ou agrandie) est rétrécie
   pour tenir.
3. Si le programme ouvre une **nouvelle** fenêtre (ex. le contrat d'utilisation après « Installer »), c'est elle
   qui est montrée.
4. Dans le hub, la fenêtre se prépare **cachée derrière le hub** (qui est « toujours au-dessus »), pendant que le
   bouton cliqué « respire ». Une fois la fenêtre posée et **immobile depuis 0,8 s** (15 s maximum), Gamer Room la
   **photographie**. La vitrine apparaît avec cette photo dedans ; quand elle est nette, la vraie fenêtre passe devant le
   hub, pile sur sa photo, sous le masque. À la fermeture, l'inverse : la photo reprend sa place, la fenêtre passe
   derrière, puis tout s'efface. Elle n'est fermée qu'**après**, cachée. Pas de rideau de lave ici (seulement sur
   l'écran de chargement).
5. **Un cadre ne change jamais de fenêtre** : une autre arrive ? Le cadre s'efface, et un autre apparaît, à sa taille.
6. La fenêtre se ferme : on attend un peu une suivante, sinon le panneau se ferme.

```mermaid
flowchart LR
    UI["Interface<br/>(LauncherPanel.tsx)<br/>dessine le cadre"] -- "position du cadre" --> M["launcherEmbed.ts"]
    M -- "toutes les 300 ms :<br/>déplace la fenêtre" --> W["Fenêtre de Steam,<br/>Epic, question…"]
    W -. "posée au-dessus<br/>du cadre" .-> UI
```

### Installer : d'abord la carte, la vraie fenêtre s'il le faut

Le joueur voit la **carte** de Gamer Room ([Installer un jeu](./installations.md)). La vraie fenêtre ne sert que si la carte
ne suffit pas (un contrat, se connecter, une boîte pas comprise), ou s'il la demande. Chaque magasin a la sienne :

- **Steam** ouvre une **petite fenêtre à part** « Installer » : on ne montre que les nouvelles fenêtres, la plus
  petite d'abord.
- **Epic** dessine sa boîte « Installer » **dans** sa grande fenêtre : on ne montre que la boîte (voir plus bas).
- **Battle.net, Riot** : c'est leur **grande fenêtre** (déjà ouverte ou qui s'ouvre) qui va sur la page du jeu.

Le panneau se ferme tout seul quand le magasin a tout ce qu'il lui faut, ou quand le téléchargement commence. Un contrat
arrive juste après ? Il se rouvre dessus.

### Le magasin était fermé : une seule fenêtre, la bonne

Un magasin qui démarre ouvre en chemin des **fenêtres de passage** : sa mise à jour, « Connexion… », un écran
d'accueil, sa grande fenêtre. Le joueur voyait défiler plusieurs fenêtres de tailles différentes. Au clic, Gamer Room
regarde donc si un programme du magasin tourne déjà (`storeStarting`). Sinon, il se demande devant chaque fenêtre :
est-ce **celle qu'on attend** (`isAwaited`) ?

| Magasin | La fenêtre attendue | De passage |
| --- | --- | --- |
| Steam | Une petite fenêtre dont le titre ne contient pas « Steam » (« Installer ») | Ses autres fenêtres : toutes s'appellent « Steam » ou « Se connecter à Steam », dans toutes les langues |
| Epic | Sa grande fenêtre, avec sa boîte « Installer » repérée | Sa grande fenêtre sans la boîte |
| Battle.net, Riot | Une grande fenêtre avec un cadre | Les petites (« Identifiant Battle.net ») et celles sans cadre (écran d'accueil de Riot) |

- La fenêtre attendue est montrée presque tout de suite (0,8 à 1,2 s sans bouger). Une fenêtre de passage n'est
  montrée que si elle **reste** (4 à 9 s) : le magasin demande alors vraiment quelque chose au joueur (se connecter…).
- Une fois la petite fenêtre de Steam prise, sa grande fenêtre ne la remplace plus jamais, même arrivée après.
- La taille se lit **à l'arrivée** de la fenêtre (`firstRects`) : le panneau la rétrécit ensuite pour qu'elle tienne.

Première version : attendre 4 s de calme dans tous les cas. Ça marchait, mais « Installer » de Steam, prêt au bout de
3 s, n'était montré qu'au bout de 7 : trop long pour Isaac. Mesures avant / après, magasin fermé : Steam 6,5 à 7,2 s
→ 3,6 à 4,4 s ; Battle.net 9,6 s → 6,8 à 7,4 s ; Riot 11,1 à 11,4 s → 7,7 à 8,3 s.

**Riot reste lent** (7,7 à 11,8 s, même la deuxième fois) : fermer son panneau ferme sa fenêtre, et il redémarre à
chaque « Installer ». Le garder réduit irait plus vite, mais il resterait dans la barre des tâches : Isaac a préféré
laisser comme ça (22/12/2026).

#### Rien ne vient ? Gamer Room redemande

Steam fermé, sa fenêtre « Installer » ne venait parfois **jamais**, et il fallait recliquer
([storeStart.ts](../../src/main/storeStart.ts)). La raison est dans Steam : il
ouvre sa grande fenêtre en démarrant, et n'ouvre « Installer » dans une petite fenêtre **à part** que si cette grande
fenêtre **ne se voit pas**. Cachée derrière le hub, elle ne se voit pas… sauf à l'instant où elle s'ouvre. S'il lit la
demande pile à ce moment, la boîte s'ouvre **dedans**, et le joueur ne la voit pas. Attendre plus longtemps ne sert à rien.

Donc : rien 2,5 s après sa dernière fenêtre, Gamer Room ferme la grande fenêtre que Steam a ouverte **pour nous** (jamais
celle du joueur) et redemande, 3 fois au plus (`askStoreAgain`). Il ne redemande pas pour rien : d'habitude,
« Installer » arrive moins d'une seconde après la grande fenêtre (vérifié sur 19 démarrages).

Même raison, autre règle : les fenêtres cachées derrière le hub **dorment** (voir les pièges de la mise au point), sauf le
temps de préparer la bonne (`wakeHidden`). Éveillée, la grande fenêtre de Steam se croit visible.

### Un magasin qui ne répond plus

Battle.net s'est bloqué pour de bon en se fermant (24/12/2026). Il tournait, sans rien à l'écran, et n'entendait plus rien :
Gamer Room attendait sa fenêtre pour rien, et il fallait l'arrêter dans le Gestionnaire des tâches.

Maintenant, Gamer Room l'**arrête et le rouvre** ([frozenStore.ts](../../src/main/frozenStore.ts)), et le dit :
« Battle.net était bloqué : Gamer Room le redémarre… ». Seulement si **tout** est vrai : Windows dit qu'aucune de ses
fenêtres ne répond, aucune n'est à l'écran, et il tourne depuis au moins 20 s. Et seulement **Battle.net** : ses
téléchargements sont faits par un autre programme (`Agent.exe`), jamais touché. Steam et Epic téléchargent eux-mêmes :
Gamer Room prévient seulement le joueur. C'est la **seule** exception à « ne jamais arrêter un launcher », et elle n'a été
essayée que sur un faux Battle.net figé.

Un magasin que le joueur venait de quitter, donc fermé **pile** au moment du clic : la demande est refaite une fois.

### La boîte « Installer » d'Epic, seule

*(Quand la carte de Gamer Room s'est retirée, et qu'il faut montrer la vraie.)*

Epic n'ouvre pas de petite fenêtre : sa boîte (dossier, « Annuler », « Installer ») est dessinée par-dessus sa
bibliothèque assombrie. Gamer Room la cherche sur une **photo** de la fenêtre
([epicInstallBox.ts](../../src/main/epicInstallBox.ts)), par les couleurs, donc dans toutes les langues : le bouton
bleu, le fond de la boîte à côté, puis ses quatre bords. Ensuite :

1. la grande fenêtre est **rétrécie** autour de la boîte pendant qu'elle est encore cachée (`shrinkAroundBox`) ; Epic
   garde sa boîte au milieu. Sa taille lui est rendue à la fermeture (`giveSizeBack`) ;
2. le **masque** ne laisse voir que la boîte (son « trou » est la boîte, pas toute la fenêtre), et la manette ne vise
   que là (`seenPartOf`) ;
3. la boîte disparaît (`watchEpicBox`) : après « Annuler » ou sa croix, le panneau se ferme. Sinon le joueur a cliqué
   « Installer » : si une autre boîte arrive, c'est elle qu'on montre ; si la page d'Epic est libre, le panneau se ferme.

La boîte n'est pas reconnue (Epic change son dessin, demande de se connecter…) ? La fenêtre est montrée **en entier**,
comme avant. Voir [la décision](../decisions/0054-une-seule-fenetre-pour-installer.md).

### Les petites questions des magasins

« Ta manette n'est pas compatible avec ce jeu… OK » : toute une fenêtre de Steam pour un seul bouton. Gamer Room la lit et
la pose lui-même ([QuestionCard.tsx](../../src/renderer/src/components/QuestionCard.tsx)), avec les mots du magasin et
l'allure de ses cartes. La réponse est donnée dans la vraie fenêtre : les cases, puis le bouton
([questionAsk.ts](../../src/main/questionCard/questionAsk.ts)).

[readQuestion.ts](../../src/main/questionCard/readQuestion.ts) décide si c'en est une :

| Dans la fenêtre | Ce que fait Gamer Room |
| --- | --- |
| Un titre, quelques phrases, un choix ou des cases, 1 à 4 boutons | Il pose la question |
| Un mot de passe, quelque chose à écrire, une forme inconnue | La vraie fenêtre |
| Un long texte (un contrat) | La vraie fenêtre |
| Un rond qui tourne, ou rien à répondre | Rien : il attend |

« Annuler » n'est jamais proposé en premier. Le magasin n'a pas obéi au bout de 3 s ? La vraie fenêtre. Pendant un
lancement, c'est pareil : voir [Quand le lancement attend le joueur](./lancement-bloque.md).

### Se connecter à un magasin

**Toujours la vraie fenêtre, jamais une copie** : Gamer Room n'a pas à voir un mot de passe. La carte « Installer » se met
de côté, la fenêtre du magasin apparaît, et la carte revient une fois le joueur connecté
([loginWindow.ts](../../src/main/loginWindow.ts)).

- **Battle.net** : sa fenêtre est reconnue à son **titre**, dans toutes ses langues
  ([loginTitles.ts](../../src/main/loginTitles.ts)). Elle n'est **jamais lue**.
- **Les autres** : Windows dit seulement « il y a une zone de mot de passe ici ».
- On attend un peu avant de la montrer (1 à 4,5 s) : un magasin qui démarre la fait souvent défiler, puis se connecte
  tout seul.

### Choisir un dossier

Dans un launcher, « Parcourir » ouvre la fenêtre « Choisir un dossier » de Windows : petite, et impossible à la manette. Dans
le hub, le joueur choisit donc dans Gamer Room ([FolderCard.tsx](../../src/renderer/src/components/FolderCard.tsx) : les
disques, puis les dossiers), et son choix est écrit dans la vraie, qui reste **invisible**
([folderWindow.ts](../../src/main/folderWindow.ts)). « Voir la fenêtre de Windows » la montre quand même.

- Elle est toujours refermée avec le panneau : tant qu'elle est ouverte, le launcher est bloqué.
- Windows la prépare en cachette pendant une demi-seconde. Lui répondre à ce moment-là ne fait rien : on attend qu'il la
  montre.
- Les vieilles petites listes de dossiers, et le choix d'un **fichier** : la vraie fenêtre.

### Lire une petite fenêtre

Windows sait dire ce qu'il y a dans une fenêtre : ses textes, ses cases, ses boutons. C'est fait pour les lecteurs d'écran
des personnes aveugles, et ça s'appelle [UI Automation](../glossaire.md#ui-automation). Gamer Room s'en sert
([windowReader/](../../src/main/windowReader/index.ts)) pour la boîte « Installer » et les petites questions, et pour
appuyer sur leurs boutons sans la souris.

- **Seulement ça** : les boîtes de dialogue d'un magasin, ou UN bouton précis de sa page. Jamais sa liste d'amis, jamais une
  fenêtre empruntée.
- **Rien n'est gardé**, ni écrit dans le journal. Une zone de texte n'est lue que si elle est « en lecture seule » (le
  dossier d'installation) : jamais ce que le joueur tape.
- **Par un petit programme à part** ([readerProcess.ts](../../src/main/windowReader/readerProcess.ts)) : une fenêtre qui
  ne répond plus ne bloque pas Gamer Room. Il s'arrête après 20 s sans rien à lire.
- Il faut la version **récente** de l'outil (`CUIAutomation8`). Avec l'ancienne, celle de PowerShell
  ([windowButtons.ts](../../src/main/windowButtons.ts)), la fenêtre de Steam paraît vide.

::: danger Jamais lire une fenêtre qui se ferme
Lire une fenêtre pendant que son programme la ferme (ou arrêter le lecteur à cet instant) peut le figer pour de bon : chacun
attend l'autre. C'est ce qui a bloqué Battle.net chez Isaac. Donc :
- Gamer Room ne ferme une fenêtre que quand le lecteur se repose (`whenReaderRests`) ;
- il ne lit rien juste après un clic du joueur, ni une fenêtre arrivée depuis moins de 2,5 s chez Battle.net
  ([passingWindows.ts](../../src/main/passingWindows.ts)) ;
- le lecteur n'est jamais arrêté tant que des fenêtres du magasin sont montrées (`keepReader`).
:::

### Les notifications des magasins

Steam qu'on vient de démarrer affiche une notification (« Votre rétrospective est prête ! ») en bas à droite, par-dessus
Gamer Room. Pendant un lancement ou tant que le panneau est ouvert dans le hub,
[splashGuard.ts](../../src/main/splashGuard.ts) la range derrière : petite fenêtre d'un launcher, « toujours
au-dessus », dans le coin, et pas posée sur la fenêtre du panneau (là, c'est un de ses menus : le choix du disque…).

### Le masque : coins arrondis et barre de titre cachée

La fenêtre est celle d'un autre programme : Gamer Room ne peut pas la redessiner. Il pose donc **par-dessus** une
fenêtre à lui, transparente : le **masque** ([panelMask.ts](../../src/main/panelMask.ts),
[PanelMask.tsx](../../src/renderer/src/components/PanelMask.tsx)).

- Sa **bande du haut** cache la barre de titre de la fenêtre (mesurée en demandant à Windows « qu'y a-t-il à ce
  point ? », `WM_NCHITTEST`) et arrête les clics : on ne peut plus attraper la barre ni sa croix sans les voir.
- Son **cadre** cache les coins carrés : on voit des coins arrondis.
- Il peut ne laisser voir qu'une **partie** de la fenêtre (`area`) : la boîte « Installer » d'Epic.
- Il n'existe **que sur ses bords** (`setShape`) : au milieu, les clics vont à la vraie fenêtre. Il ne prend jamais
  la main, et il est **exclu des photos** (`setContentProtection`) : la croix de la manette et le bouton « Annuler »
  d'Epic regardent la vraie fenêtre.
- Il suit la fenêtre dans la pile des fenêtres (`wm.placeJustAbove`) : jamais par-dessus un autre programme.

Pourquoi pas découper la fenêtre elle-même (`SetWindowRgn`) ? Essayé : Windows 11 garde sa barre de titre et peint
en noir la partie coupée. Voir [la décision](../decisions/0016-vitrine-masque-et-photo.md).

### Fermer le panneau = fermer ses fenêtres

Les fenêtres ouvertes pendant le panneau sont fermées avec lui (comme un clic sur leur croix). Le launcher se range
près de l'horloge **sans se quitter** : un téléchargement continue. Sinon, chaque « Installer » laissait des fenêtres
en arrière-plan qui s'accumulaient.

**Annulé veut dire annulé**, même tout de suite après le clic. Les fenêtres du magasin qui arrivent encore (Steam en
train de démarrer…) sont fermées une par une, cachées derrière le hub (`closeLateWindows`), et le magasin finit de
démarrer près de l'horloge. Le joueur va dans un autre programme ? Gamer Room s'arrête là.

### Une fenêtre « appelée » par le launcher (navigateur…)

Epic n'est plus connecté : il ouvre une **page de connexion dans le navigateur**. Avant, le navigateur passait
devant Gamer Room (ou, pendant un lancement, s'ouvrait **derrière** l'écran de chargement : on attendait sans rien
voir). Maintenant le panneau **emprunte** cette fenêtre : il la montre comme celle d'un launcher, puis la remet où
elle était. Ça vaut pour n'importe quel launcher et n'importe quel programme appelé : rien n'est écrit « pour Epic »
ni « pour Chrome ».

Gamer Room ne lit **jamais** une fenêtre appelée. Il la reconnaît à deux **signes**
([summonedWindows.ts](../../src/main/summonedWindows.ts)) :

| Signe | Quand | Pourquoi c'est sûr |
| --- | --- | --- |
| Un autre programme **prend la main** sans que le joueur ait rien fait pour changer de programme (ni Alt+Tab, ni touche Windows, ni clic sur un autre écran) | Panneau ouvert | Windows ne laisse un programme prendre la main que si celui qui l'avait l'y autorise : c'est donc le launcher montré qui l'a appelé |
| Sa fenêtre **clignote dans la barre des tâches** (Windows lui a refusé la main) | Pendant un lancement (Gamer Room verrouille la main), ou panneau ouvert | Seulement le navigateur par défaut, ou un programme démarré depuis le début : une messagerie qui clignote pour un message n'a rien à voir |

Ensuite :

- **Retour au launcher** tout seul quand il reprend la main ou ouvre une nouvelle fenêtre (connexion réussie), ou
  avec **B / Échap** (« Revenir à Epic Games »). Un deuxième B ferme le panneau.
- La fenêtre empruntée est **rendue** : remise à sa place et à sa taille d'avant, derrière Gamer Room. Elle n'est
  **jamais fermée** (c'est le navigateur du joueur, avec ses onglets).
- Une fenêtre qui était **agrandie** est rendue **réduite** dans la barre des tâches, « à rouvrir agrandie » :
  Windows ne sait pas agrandir une fenêtre sans lui donner la main, elle passerait devant Gamer Room.
- Son titre n'est jamais écrit dans le journal (ce peut être le nom d'une page privée) : seulement le nom de son programme.

Le pourquoi et les options écartées : [décision 0029](../decisions/0029-emprunter-les-fenetres-appelees.md).

::: warning Ce que Windows interdit
Deux cas demandent encore la souris ou le clavier, Gamer Room n'y peut rien :
- la question **« Voulez-vous autoriser cette application à apporter des modifications ? »** : Windows l'affiche sur
  un écran à part où aucune appli n'a le droit d'aller ;
- la fenêtre d'un programme lancé **en administrateur** : Windows refuse qu'on la déplace et qu'on y clique à sa
  place. Gamer Room la laisse passer devant, comme avant.
:::

#### Le troisième signe : une page arrive dans un navigateur déjà ouvert

Un navigateur **déjà ouvert** ajoute un onglet sans passer devant, et souvent sans clignoter : les deux signes
ci-dessus n'arrivent pas. C'est arrivé à Isaac avec un jeu Epic qui demandait « autoriser l'accès à ton compte » :
la page s'est ouverte dans Edge, derrière l'écran de chargement, et le lancement n'avançait plus.

Troisième signe, donc : une fenêtre d'un **navigateur du PC** qui **apparaît** ou **change de titre** (le titre est
celui du nouvel onglet). Gamer Room note les titres au début, et compare. Seulement dans deux cas, où le joueur
n'est pas en train de se servir de son navigateur :

- **pendant un lancement** sans panneau (il ne voit que l'écran de chargement) ;
- quand Gamer Room vient d'ouvrir **lui-même** une page (« Mes mails »).

« Un navigateur du PC » = **tous** ceux que Windows connaît (sa liste des navigateurs installés, plus les
programmes choisis pour les liens), pas seulement « le navigateur par défaut » : sur le même PC, un lien ouvert
par Gamer Room allait dans Chrome et la page du jeu dans Edge.

Limite connue : un onglet resté au premier plan dans le navigateur et qui change de titre tout seul pendant un
lancement (une vidéo qui passe à la suivante, un compteur de mails) est montré à tort ; B ramène au chargement.

Exception : le panneau de **Spotify et Apple Music sur le web** (`noSummons`, [Musique et
vocal](./musique-et-vocal.md)) n'emprunte JAMAIS de fenêtre appelée : il sait déjà laquelle il attend (celle du
navigateur à part que Gamer Room vient de démarrer). Le jour où on l'a essayé avec le navigateur du joueur, le
panneau a pris la fenêtre de Claude, qui avait la main à ce moment-là.

### Un launcher qui se ferme pour se mettre à jour

Un launcher qui se met à jour **ferme sa fenêtre, s'arrête et redémarre**. Avant, le panneau voyait « plus de
fenêtre » et se fermait au bout de 2 secondes. Maintenant (`storeIsRestarting`) : si la fenêtre s'est fermée toute
seule, que son programme s'est arrêté et que le **même programme redémarre**, le panneau reste ouvert, affiche
« … redémarre (une mise à jour, sûrement)… » et montre la nouvelle fenêtre dès qu'elle arrive (5 minutes au plus).
Une grande fenêtre de launcher qui se ferme toute seule laisse aussi 6 secondes au lieu de 2 à la suivante.

### Une fenêtre qui en remplace une autre (Steam ouvert près de l'horloge)

Le Magasin ouvre la page d'un jeu dans Steam (`steam://store/…`). Si Steam n'était que près de l'horloge, il montre
d'abord une fenêtre, puis la **remplace** par celle de sa page du magasin. Le panneau voyait « la fenêtre montrée a
disparu » et se fermait. Maintenant, si une fenêtre **toute neuve** (vue depuis moins de 5 secondes, `HANDOFF_MS`) du
même programme est là, le panneau la suit au lieu de se fermer. Un clic sur la croix ferme toujours le panneau.

### Écrire dans la fenêtre à la manette (clavier virtuel)

Le [clavier virtuel du hub](./recherche-et-clavier-virtuel.md) écrit dans les champs de Gamer Room. Ici la zone de
texte est dans la fenêtre d'un autre programme : [panelKeyboard.ts](../../src/main/panelKeyboard.ts) fait donc comme
si le joueur tapait sur un vrai clavier (Windows envoie les lettres à la fenêtre qui a la main).

1. Le joueur vise la zone de texte au stick et **clique** (A) : c'est là que les lettres iront.
2. **Y** ouvre le clavier. Mêmes boutons que celui du hub : A tape, B ferme, X efface, Y = espace, RT = majuscule,
   LT = symboles et accents, LB / RB déplacent le curseur de texte, Menu = Entrée. La touche **Tab** passe à la zone
   suivante (identifiant → mot de passe).
3. Tant qu'il est ouvert, la manette ne pilote que lui ; B le ferme et on vise à nouveau.

Le clavier est une **petite fenêtre à part**, posée par-dessus tout, en bas de l'écran (en haut si la zone visée est
en bas : il ne se pose pas dessus). Elle ne prend **jamais la main** (`focusable: false`) : sinon les lettres iraient
à elle, pas au programme.

::: warning Ce qui est tapé n'est jamais gardé
Ce peut être un mot de passe. Chaque lettre part tout de suite vers Windows : Gamer Room ne la garde pas, ne
l'affiche pas (d'où l'absence de la ligne « ce que tu écris » du clavier du hub) et ne l'écrit **jamais** dans le
journal. Les lettres sont envoyées telles quelles (« Unicode ») : pas besoin de connaître la disposition du clavier
du joueur, et les accents marchent.
:::

### Lire un code reçu par mail

Pendant une connexion, un launcher envoie parfois un **code par mail**. Sans quitter Gamer Room :

1. sous la fenêtre, la tuile **« Mes mails »** (à la manette : bouton **Menu ☰**) ouvre la boîte mail du joueur dans
   **son navigateur** ; comme toute fenêtre appelée, elle est montrée dans le panneau ;
2. le joueur lit le code ; **B** (ou Échap) le ramène au launcher ;
3. il clique dans la zone du code et le tape avec le clavier virtuel (**Y**).

La première fois, Gamer Room demande **où sont les mails** : les tuiles sous la fenêtre deviennent Gmail, Outlook,
Yahoo Mail, iCloud Mail, Proton Mail (croix + A, ou un clic ; B ou Échap annule la question, le panneau reste
ouvert). Le choix est retenu (réglage `mailUrl`) et se change dans **Paramètres → Compte → « Ma boîte mail »**, où l'on
peut aussi donner une autre adresse (la liste est dans [mailProviders.ts](../../src/shared/mailProviders.ts)).

[panelMail.ts](../../src/main/panelMail.ts) ne fait qu'**ouvrir une page** (`shell.openExternal`), puis prévient
[summonedWindows.ts](../../src/main/summonedWindows.ts) qu'une fenêtre est attendue (`expectSummon`) : pendant 20 s,
une fenêtre qui clignote est prise quel que soit son programme, et une fenêtre du **navigateur par défaut** qui
apparaît ou **change de titre** aussi.

::: tip Pourquoi ce troisième signe
Au premier essai d'Isaac, rien ne s'affichait : sa boîte s'ouvrait bien, mais dans un Chrome déjà ouvert, resté
dans la barre des tâches. À la manette, c'est la fenêtre du launcher qui a la main, pas Gamer Room : Windows ne
laisse donc pas le navigateur la prendre, et un navigateur déjà ouvert ajoute son onglet **sans clignoter**. Aucun
des deux signes habituels n'arrivait. Le seul signe sûr : le titre de sa fenêtre change (c'est celui du nouvel
onglet). Gamer Room note donc les titres juste avant d'ouvrir la page, et compare.

Au passage : Windows 11 récent note le navigateur par défaut dans `UserChoiceLatest` et laisse l'ancien
`UserChoice` périmé (il disait Edge, les liens s'ouvraient dans Chrome). Le plus récent est lu d'abord.
:::

::: warning Gamer Room ne lit jamais les mails
L'idée de lire la boîte du joueur pour recopier le code tout seul a été écartée : il faudrait son mot de passe ou
une autorisation sur son compte, bien trop risqué pour ce que ça apporte. Gamer Room ouvre la page, c'est tout ;
le navigateur du joueur est en général déjà connecté à sa boîte. Seule une adresse de site en `https://` est
acceptée comme messagerie (jamais un programme ni un fichier), et une adresse personnelle n'est pas écrite dans le
journal.
:::

### La manette dans le panneau

Les fenêtres des autres programmes ne savent pas lire une manette. Pire : la fenêtre « Installer » de Steam
**ignore aussi le clavier** (ni Tab, ni les flèches, ni Échap) et **ne montre pas ses boutons** à l'ancien outil de
lecture, celui qui sert ici ([windowButtons.ts](../../src/main/windowButtons.ts)). Seule la souris marche.
[panelGamepad.ts](../../src/main/panelGamepad.ts) propose donc trois façons de faire, en même temps :

| Façon | Comment |
| --- | --- |
| **Souris** | Stick gauche = curseur (déplacé ≈ 250 fois/s par un fil à part, `cursorWorker.ts`), A = clic **après avoir visé**, X = clic droit, stick droit = molette |
| **Gros boutons** | Les boîtes de Windows et les fenêtres « lisibles » (UI Automation) : leurs boutons sont lus ([windowButtons.ts](../../src/main/windowButtons.ts)) et recopiés en gros sous la fenêtre. La croix choisit, A appuie |
| **Croix qui s'accroche** | Fenêtre illisible (Steam) : Gamer Room prend une **photo** de la fenêtre et y repère ce qui ressemble à un bouton ([snapTargets.ts](../../src/main/snapTargets.ts)). La croix saute d'un élément à l'autre |

Pendant ce temps, le curseur de Windows est **invisible** ([padCursor.ts](../../src/main/padCursor.ts)) : un cadre
entoure l'élément visé ([highlight.ts](../../src/main/highlight.ts)). Ce cadre, comme la vitrine et son masque, prend
la couleur de la palette et l'allure de la DA choisie (voir [Les DA Cinéma et Pop](./da-cinema-et-pop.md#les-fenetres)).

::: warning A ne clique que si le joueur a visé
Quand une fenêtre arrive dans le panneau, il n'y a **pas** de visée : le curseur n'est plus mis tout seul au milieu.
Il apparaît au premier mouvement du stick gauche ; A clique alors là où l'on vise. Sans visée, A ne clique rien
(l'aide affiche « Viser d'abord »). Avant, A cliquait au milieu de la fenêtre, sur ce qui s'y trouvait (un lien…).
Et un bouton **déjà enfoncé** quand la fenêtre arrive (le A qui a ouvert « Afficher le launcher ») ne compte pas.
Chaque clic de la manette est noté dans le journal (`[manette-panneau] A : clic à (x, y)`).
:::

Dans une **fenêtre classique** de Windows (les réglages d'un jeu, un installateur), chaque bouton, case ou liste est une
petite fenêtre dans la grande : Windows dit exactement où ils sont (`listNativeControls`). La croix y va directement ; la
photo ne sert plus qu'à ce que le programme dessine lui-même. Rien dans l'axe ? Elle va à l'élément suivant dans cette
direction, même complètement de côté (`pickBeyond`) : « OK » est souvent dans un coin.

### Une liste s'ouvre dans la fenêtre ([panelPopups.ts](../../src/main/panelPopups.ts))

La démo d'Attack on Titan 2 demande la langue et la résolution **avant** de démarrer. La liste « Langue ▾ » s'ouvrait… et
disparaissait aussitôt, à la souris comme à la manette. Impossible de changer quoi que ce soit.

**Pourquoi** : pour Windows, une liste ouverte est une petite **fenêtre à part**, sans bords, « toujours au-dessus ». C'est
exactement l'allure d'un écran d'accueil, et `splashGuard.ts` les range derrière dès qu'ils apparaissent.

**La règle** : une petite fenêtre est un **morceau** de celle du panneau seulement si tout est vrai à la fois
(`wm.isPopupOf`) :

- elle vient du même programme, et la fenêtre du panneau est à l'écran ;
- elle a le style d'un menu, et elle est posée contre la fenêtre ;
- elle ne prend pas la main (un écran d'accueil ou un launcher, eux, la prennent).

Sinon, rien ne change : écrans d'accueil et launchers restent cachés, pour tous les jeux. Et cette règle ne **montre** jamais
une fenêtre de plus : elle laisse seulement vivre les listes de celle que le joueur a déjà sous les yeux.

| Manette, liste ouverte | Effet |
| --- | --- |
| Croix | Monte et descend dans la liste (elle défile si elle est longue) |
| A | Valide |
| B | Referme la **liste** d'abord, la fenêtre ensuite |

L'aide sous la fenêtre change en même temps (`PanelPadState.list`). Les menus que les magasins dessinent eux-mêmes (Steam
ignore le clavier) se choisissent comme le reste : au stick, ou avec la croix qui s'accroche.

## Pièges et choses à savoir

### Les pièges de la mise au point

- **Le hub doit être déjà flou quand la fenêtre commence à se voir**, sinon son dessin net se voit à travers elle. En
  partant, la fenêtre s'en va d'abord.
- **Le flou augmente** (de 0 à 18 px), il n'arrive jamais en fondu : on verrait le hub net et le hub flou l'un sur l'autre. Et
  la fenêtre finit sans filtre du tout (`filter: none`, jamais `blur(0px)`).
- **Chromium fait « grandir » toute fenêtre sans bords qui s'affiche** (de 95 à 100 %) : le titre du masque se voyait en
  double, et bougeait. Le masque est donc affiché d'avance, vide, dès l'ouverture du panneau.
- **L'ombre de Windows arrive en une seule image** : le cadre dessine la même tant que la vraie fenêtre n'est pas devant
  (`.launcher-shadow`).
- **Une fenêtre de Chromium (Steam, Epic) entièrement cachée s'endort** : sa photo est vide. `keepAwakeBehind` donne au hub
  une forme « compliquée », où rien ne se voit, et Chromium ne le compte plus comme une fenêtre pleine. Seulement le temps
  qu'il faut : éveillée, la fenêtre de Steam se croit visible (voir plus haut).
- **Un temps d'attente fixe ne suffit pas** quand un magasin démarre : il occupe tout le PC. On attend que l'autre fenêtre
  dise « c'est dessiné » ([paintAck.ts](../../src/main/paintAck.ts)).
- **« Pas de réponse » ne veut pas dire « pas de barre de titre »** : la barre d'un programme occupé restait visible pour de
  bon. `getTitleBarHeight` répond alors `null`, et on redemande.
- **Un message en retard rouvrait un panneau fantôme**, impossible à fermer : tout ce qui vient d'un panneau déjà fermé est
  ignoré (`closedId`).
- **« Au-dessus des autres » ne met pas la fenêtre d'un autre programme devant celui qui a la main** : on la place juste
  derrière le hub (`moveWindowBehind`).
- **Ranger le hub derrière un autre programme** : `stepBehind`. Derrière une fenêtre « toujours au-dessus » (l'écran
  d'Alt + Tab, le menu Démarrer), il le devenait aussi, et cachait ensuite le programme choisi.
- **Un bouton coloré ou gris ?** Regarder sa couleur **moyenne** : les lettres de Windows ont des bords rouges et bleus
  (ClearType). Et du noir pur n'est pas un bouton gris, c'est une fenêtre pas encore dessinée
  ([clickedButton.ts](../../src/main/clickedButton.ts)).
- **`@starting-style` s'écrit après les règles qu'il complète**, sinon il ne sert à rien.
- **Sur une capture d'écran, la bande du haut disparaît** quand la vraie fenêtre arrive : le masque est caché aux captures.
  Ce n'est pas un bug.

### Les autres

- **Boîtes de dialogue de la fenêtre montrée** (fenêtres qu'elle « possède », ex. « Connectez-vous à votre compte
  Apple » d'Apple Music) : avant, le panneau les prenait pour la fenêtre suivante, rétrécissait à leur taille, et
  la grande fenêtre restait à moitié visible à côté. Maintenant elles restent par-dessus la fenêtre montrée, posées
  en son milieu (`keepDialogsOnCurrent`, `isOwnedBy` dans `windowManager.ts`).
- **Hub « toujours au-dessus » pendant que la fenêtre se prépare** : en ouvrant une appli du menu Démarrer, Windows
  donne d'abord la main à `explorer.exe`, puis à la nouvelle fenêtre. Le hub se rangeait derrière ce « programme
  étranger », et on voyait Apple Music toute nue AVANT le cadre. Tant que la première fenêtre se prépare, et
  quand la fenêtre au premier plan est une de celles attendues, le hub garde le dessus (`keepHubAboveProgram`).

- **Une page quittée revenait toute seule** (trouvé par le [robot testeur](../robot-testeur.md)) : tant qu'une
  fenêtre « clignote » dans la barre des tâches, Windows re-prévient chaque fois qu'elle se redessine. Juste après
  Échap, la page était donc ré-empruntée. Gamer Room **arrête le clignotement** dès qu'il emprunte une fenêtre
  (`stopFlashing`) et ignore ses clignotements pendant 2,5 s après l'avoir rendue : un clignotement plus tard veut
  dire un **nouvel** appel.
- **Alt qui n'est pas le joueur** : pour donner la main à une fenêtre, Gamer Room imite lui-même un appui sur Alt
  (`bringToFront`). Il ne faut pas le prendre pour un Alt+Tab du joueur (`noteSyntheticAlt`), sinon plus aucune
  fenêtre appelée n'était reconnue juste après.
- **Une fenêtre empruntée n'a pas de gros boutons** : un navigateur a des dizaines de boutons, d'onglets, de menus.
  On n'y lit rien, le joueur vise au stick.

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
  juste après « Jouer », y était aspirée et rétrécie. La règle est la même partout : ni proposée (`launcherTarget`), ni prise
  en route (`isGame`), et rendue tout de suite au jeu si on découvre après coup que c'est la sienne (`leaveToGame`).
- **Certains programmes lisent la manette eux-mêmes** (launcher Larian) : Windows la donne à tous en même temps.
  A y agit donc aussi, en plus de Gamer Room (chez Larian : ouvre le site du jeu). Gamer Room ne peut pas l'empêcher.

::: danger Jamais de SetParent
On aurait pu faire de la fenêtre de Steam une « fenêtre enfant » de Gamer Room (`SetParent`). Essayé : Steam ferme
ses petites fenêtres en fermant leur fenêtre racine… qui était devenue Gamer Room. Le hub se fermait.
La fenêtre reste donc une fenêtre normale de l'autre programme : Gamer Room ne fait que la **déplacer**
(voir [la décision](../decisions/0002-jamais-de-setparent.md)).
:::

- **Epic ignore la fermeture** tant que sa boîte « Choisir l'emplacement de l'installation » est ouverte : la croix
  et même Échap ne font rien, seul un clic sur **« Annuler »** la ferme. Depuis la carte « Installer », Gamer Room appuie
  dessus sans souris. Ce qui suit sert quand c'est la **vraie** fenêtre de l'**ancien** launcher d'Epic qui est montrée : il ne
  montrait rien à l'outil de lecture de Windows. À la fermeture du panneau, Gamer Room
  **photographie** donc sa fenêtre et y cherche, par les couleurs, le bouton juste à droite du bouton bleu
  « Installer », sur le fond blanc de la boîte ([epicCancelButton.ts](../../src/main/epicCancelButton.ts)). Puis
  il clique dessus comme une vraie main : la souris arrive sur le bouton, puis clic (un clic « téléporté » était
  ignoré). Pourquoi pas la couleur d'« Annuler » ? Il est gris, mais bleu foncé quand Epic le surligne.
  Epic **empile** ses boîtes : chaque « Installer » laissé sans réponse en ajoutait une. Gamer Room annule donc
  jusqu'à 10 boîtes, une par une, puis ferme la fenêtre. Si ça rate quand même, la fenêtre est réduite après
  1,5 s.
  - **Quand « Annuler » n'obéit pas du tout.** Vu chez Isaac, Epic en attente de sa propre mise à jour (« Un
    nouveau lanceur Epic Games est prêt ») : la boîte restait là après 30 clics normaux à la souris, panneau ouvert.
    Gamer Room, lui, cliquait ses 10 fois en cachette : **8 secondes** pendant lesquelles le clavier était à la
    fenêtre invisible d'Epic (une touche appuyée dans le hub n'arrivait nulle part). Maintenant il compare l'image
    de la boîte avant chaque clic : après **2 clics qui n'ont rien changé**, il n'insiste pas et réduit la
    fenêtre (1,7 s en tout). Des boîtes empilées *différentes* (un autre jeu, donc un autre dossier affiché) ne
    sont pas concernées : l'image change à chaque clic.
  - Tout ça se fait **en cachette** : la fenêtre d'Epic devient invisible, et la souris aussi, mais **seulement
    le temps de chaque clic**. Entre deux clics, la souris revient où le joueur l'avait, et ses clics passent
    *à travers* la fenêtre invisible d'Epic. Avant, la souris restait invisible du début à la fin (plusieurs
    secondes avec des boîtes empilées) et la fenêtre invisible attrapait les clics : Gamer Room semblait bloqué.
  - Recliquer sur « Installer » pendant ce rangement : le nouveau panneau **attend qu'il soit fini**, sous le
    rideau. Avant, le rangement continuait en même temps : il cliquait sur « Annuler » de la NOUVELLE boîte (page
    d'Epic sans l'installation), puis rangeait et fermait la fenêtre que le nouveau panneau montrait
    (chargement infini).
- **Fenêtre réduite = introuvable.** Une fenêtre réduite ne compte plus dans la liste des fenêtres, et le lien
  d'installation d'Epic ne la rouvre pas toujours : le panneau l'attendait sans fin (chargement infini au 2e
  « Installer »). Maintenant, « Installer » rouvre les fenêtres réduites du launcher, et une fenêtre n'est jamais
  réduite pendant qu'un panneau s'ouvre. Elles sont rouvertes **après** l'ouverture du panneau, une fois le hub
  « toujours au-dessus » : rouverte juste avant, la fenêtre d'Epic se voyait un dixième de seconde par-dessus le
  hub (trouvé par le [robot testeur](../robot-testeur.md)). Pour la même raison, le hub passe au-dessus même à
  l'instant où « personne n'a la main » (c'est justement l'instant où le magasin la prend).
- Les **écrans d'accueil** des launchers (« toujours au-dessus », sans barre de titre) ne sont jamais montrés
  dans le panneau.
- **Sécurité** : Gamer Room ne lit jamais ce qui est tapé (mot de passe…), ni la fenêtre de connexion de Battle.net, ni une
  fenêtre empruntée. Il ne lit que les petites boîtes décrites [plus haut](#lire-une-petite-fenetre).
- **Steam ouvre « Installer » puis sa grande fenêtre**, parfois à la vérification suivante. La grande, « plus
  récente », était montrée à la place. Deux fenêtres apparues à moins de **1,5 s** d'écart comptent maintenant comme
  arrivées en même temps : pour une installation, la plus petite gagne (`pickWindow`).
- **Epic demande de se connecter** (ou affiche une erreur) au lieu de sa boîte « Installer » : sa fenêtre restait
  cachée derrière le hub jusqu'au filet de sécurité (15 s). Maintenant, une fenêtre d'Epic **immobile depuis 4 s** (9 s s'il vient de démarrer),
  sans boîte « Installer » ni autre programme qui prend le relais (launcher d'éditeur), attend le joueur : elle est
  montrée (`isWorthShowing`).
- **La photo d'Epic se prend dans un autre fil** (`captureWindowInBackground`) : un magasin qui démarre peut la faire
  attendre plusieurs secondes, et le hub ne répondrait plus. Une boîte qui « disparaît » est vérifiée sur une deuxième
  photo avant d'y croire (la première tombait parfois pendant qu'Epic se redessinait).
- **Les flashs noirs** à l'ouverture et à la fermeture avaient deux causes :
  - le **cadre vide et sombre** de la vitrine, visible un instant avant ou après la fenêtre (d'où la photo) ;
  - le **hub rétréci d'1 pixel** quand Steam prend la main (voir [le hub](./hub-et-barre-des-taches.md)).
- **La lave se figeait** un instant au clic sur « Installer » : Steam prend la main avant que le panneau s'ouvre, et
  la lave s'arrête quand le hub perd la main. Elle continue maintenant 3 s de plus (`lavaGrace`, App.tsx).
- **Cacher le masque d'un coup** : jamais `setOpacity` (sur une fenêtre transparente, Electron ne la remontrait plus :
  le masque disparaissait pour de bon). Il est réduit à **deux** points transparents, et caché pour de bon seulement
  quand le panneau est fermé. (Un seul point : Chromium le prenait pour une fenêtre pleine, et celle de Steam dessous
  s'endormait.)

## Pour aller plus loin

- [Installer et suivre les téléchargements](./installations.md) · [Quand le lancement attend le joueur](./lancement-bloque.md)
- Les décisions : [0063 · La mise au point](../decisions/0063-mise-au-point-des-fenetres.md) ·
  [0070 · La carte, miroir du magasin](../decisions/0070-carte-installer-miroir-du-magasin.md) ·
  [0016 · La vitrine et son masque](../decisions/0016-vitrine-masque-et-photo.md) ·
  [0006 · Un seul panneau](../decisions/0006-panneau-pour-les-fenetres-des-autres-programmes.md)
