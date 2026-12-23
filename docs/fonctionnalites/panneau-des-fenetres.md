# Panneau des fenêtres des autres programmes

**Mots-clés :** fenêtre dans Gamer Room, launcherEmbed, panneau, Afficher le launcher, fenêtre d'installation,
CLUF, page des téléchargements Steam, Ouvrir à part, Échap pour fermer, SetParent, Steam ferme Gamer Room,
cadre vide, viser d'abord, A clique tout seul, programme qui lit la manette, Epic Annuler, chargement infini,
fenêtre réduite, masque, coins arrondis, barre de titre cachée, vitrine de verre, photo de la fenêtre,
flash noir, connexion Epic, page de connexion, navigateur, fenêtre appelée, fenêtre empruntée, clignote dans la
barre des tâches, launcher qui redémarre, mise à jour du launcher, clavier virtuel dans une fenêtre, écrire à la manette,
boîte Installer d'Epic, magasin fermé, notification de Steam, plusieurs fenêtres à la suite, code reçu par mail, Mes mails, boîte mail, messagerie, code de vérification, double authentification

**Fichiers :**
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[LauncherPanel.tsx](../../src/renderer/src/components/LauncherPanel.tsx) ·
[panelMask.ts](../../src/main/panelMask.ts) ·
[PanelMask.tsx](../../src/renderer/src/components/PanelMask.tsx) ·
[morph.ts](../../src/renderer/src/components/morph.ts) ·
[launchDialogs.ts](../../src/main/launchDialogs.ts) ·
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
bouger). Dans le hub, la vitrine **monte du bas** comme les Paramètres (dans les DA de test : elle naît du bouton
cliqué, « Installer »…, et s'y rétracte). Un clic à côté de la vitrine = Échap.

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
| « Installer » un jeu | Hub | `openInstallPanel` |
| « Installation… 42 % » (clic) : la page des téléchargements de Steam | Hub | `openStorePagePanel` |
| « Afficher le launcher » pendant un lancement | Écran de chargement | `showWindowOnLoadingScreen` |
| Steam sans compte connecté, question qui bloque le lancement | Écran de chargement | `showWindowOnLoadingScreen` |
| Spotify, Deezer, Apple Music, Discord… (menu [Musique et vocal](./musique-et-vocal.md)) : l'appli reste ouverte quand le panneau se ferme | Hub | `openAppPanel` |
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
   **photographie** : la vitrine naît du bouton avec cette photo dedans, puis la vraie fenêtre passe devant le hub,
   pile sur sa photo, sous le masque. À la fermeture, pareil à l'envers : la photo d'abord, puis la fenêtre s'en va,
   et la vitrine se rétracte avec Steam dedans. Plus de rideau de lave ici (seulement sur l'écran de chargement).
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
- **Epic** dessine sa boîte « Installer » **dans** sa grande fenêtre : on ne montre que la boîte (voir plus bas).
- **Battle.net, Riot** n'ont ni fenêtre ni boîte à part : c'est leur **grande fenêtre** (déjà ouverte ou qui
  s'ouvre) qui va sur la page du jeu. Gamer Room ne voit pas leur téléchargement : le joueur ferme le panneau une fois
  l'installation lancée.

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

### La boîte « Installer » d'Epic, seule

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

::: warning Pas encore vérifié en vrai
Ce qui suit un vrai clic sur « Installer » dans la boîte d'Epic : le robot ne clique jamais dessus (ça lancerait un
téléchargement).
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

### Une fenêtre « appelée » par le launcher (navigateur…)

Epic n'est plus connecté : il ouvre une **page de connexion dans le navigateur**. Avant, le navigateur passait
devant Gamer Room (ou, pendant un lancement, s'ouvrait **derrière** l'écran de chargement : on attendait sans rien
voir). Maintenant le panneau **emprunte** cette fenêtre : il la montre comme celle d'un launcher, puis la remet où
elle était. Ça vaut pour n'importe quel launcher et n'importe quel programme appelé : rien n'est écrit « pour Epic »
ni « pour Chrome ».

Gamer Room ne lit pas le contenu des fenêtres. Il reconnaît une fenêtre appelée à deux **signes**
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

### Lire un code reçu par mail (« Mes mails »)

Pendant une connexion, un launcher envoie parfois un **code par mail**. Sans quitter Gamer Room :

1. sous la fenêtre, la tuile **« Mes mails »** (à la manette : bouton **Menu ☰**) ouvre la boîte mail du joueur dans
   **son navigateur** ; comme toute fenêtre appelée, elle est montrée dans le panneau ;
2. le joueur lit le code ; **B** (ou Échap) le ramène au launcher ;
3. il clique dans la zone du code et le tape avec le clavier virtuel (**Y**).

La première fois, Gamer Room demande **où sont les mails** : les tuiles sous la fenêtre deviennent Gmail, Outlook,
Yahoo Mail, iCloud Mail, Proton Mail (croix + A, ou un clic ; B ou Échap annule la question, le panneau reste
ouvert). Le choix est retenu (réglage `mailUrl`) et se change dans **Paramètres → Général → Messagerie**, où l'on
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
**ignore aussi le clavier** (ni Tab, ni les flèches, ni Échap) et **ne laisse pas lire ses boutons**
(l'accessibilité y est coupée). Seule la souris marche. [panelGamepad.ts](../../src/main/panelGamepad.ts) propose
donc trois façons de faire, en même temps :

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

## Pièges et choses à savoir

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
  juste après « Jouer », y était aspirée et rétrécie.
- **Certains programmes lisent la manette eux-mêmes** (launcher Larian) : Windows la donne à tous en même temps.
  A y agit donc aussi, en plus de Gamer Room (chez Larian : ouvre le site du jeu). Gamer Room ne peut pas l'empêcher.

::: danger Jamais de SetParent
On aurait pu faire de la fenêtre de Steam une « fenêtre enfant » de Gamer Room (`SetParent`). Essayé : Steam ferme
ses petites fenêtres en fermant leur fenêtre racine… qui était devenue Gamer Room. Le hub se fermait.
La fenêtre reste donc une fenêtre normale de l'autre programme : Gamer Room ne fait que la **déplacer**
(voir [la décision](../decisions/0002-jamais-de-setparent.md)).
:::

- **Epic ignore la fermeture** tant que sa boîte « Choisir l'emplacement de l'installation » est ouverte : la croix
  et même Échap ne font rien, seul un clic sur **« Annuler »** la ferme. Et Gamer Room ne peut pas *lire* ce bouton
  (Epic ne montre rien à l'outil d'accessibilité de Windows). Donc, à la fermeture du panneau, Gamer Room
  **photographie** la fenêtre d'Epic et y cherche, par les couleurs, le bouton juste à droite du bouton bleu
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
- **Sécurité** : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…). Il change seulement sa place.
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
- **Les flashs noirs** à l'ouverture et à la fermeture avaient trois causes :
  - le **cadre vide et sombre** de la vitrine, visible un instant avant ou après la fenêtre (d'où la photo) ;
  - la **copie** de la vitrine qui se rétracte rejouait l'animation d'apparition et repartait invisible : le voile
    sombre disparaissait d'un coup (`.morph-ghost { animation: none }`, le voile est sur `::before`) ;
  - le **hub rétréci d'1 pixel** quand Steam prend la main (voir [le hub](./hub-et-barre-des-taches.md)).
- **La lave se figeait** un instant au clic sur « Installer » : Steam prend la main avant que le panneau s'ouvre, et
  la lave s'arrête quand le hub perd la main. Elle continue maintenant 3 s de plus (`lavaGrace`, App.tsx).
- **Cacher le masque d'un coup** : jamais `setOpacity` (sur une fenêtre transparente, Electron ne la remontrait plus :
  le masque disparaissait pour de bon). Il est réduit à 1 pixel, puis caché après le fondu de sa page.

## Pour aller plus loin

- [Installer et suivre les téléchargements](./installations.md) · [Quand le lancement attend le joueur](./lancement-bloque.md)
