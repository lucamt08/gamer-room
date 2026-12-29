# Le robot testeur

**Mots-clés :** tests automatiques, robot, faux jeu, espion, fond témoin, flash du bureau, annulation, scénario,
rapport, profil de test, prise de test, non-régression, vérifier sans le joueur, vrais jeux, Steam, Epic, Battle.net,
fenêtre « Installer », premier lancement, launcher de l'éditeur, tournée, tournée autonome, magasin fermé, jeu qui
refuse de se fermer, blocage, Gamer Room figé, arrêt d'urgence, carte « Installer », sans rien télécharger, faux
téléchargement, choisir un dossier, animation de lancement, plein écran exclusif, jeu susceptible, réglages avant de jouer,
fluidité, images en retard

**Fichiers :**
[robot.mjs](../scripts/robot/robot.mjs) ·
[scenarios.mjs](../scripts/robot/scenarios.mjs) ·
[vrais-jeux.mjs](../scripts/robot/vrais-jeux.mjs) ·
[installer.mjs](../scripts/robot/installer.mjs) ·
[tournee.mjs](../scripts/robot/tournee.mjs) ·
[autonome.mjs](../scripts/robot/autonome.mjs) ·
[magasins.mjs](../scripts/robot/magasins.mjs) ·
[fermeture.mjs](../scripts/robot/fermeture.mjs) ·
[blocage.mjs](../scripts/robot/blocage.mjs) ·
[droits.mjs](../scripts/robot/droits.mjs) ·
[faux-jeux.mjs](../scripts/robot/faux-jeux.mjs) ·
[analyse.mjs](../scripts/robot/analyse.mjs) ·
[menus.mjs](../scripts/robot/menus.mjs) ·
[cdp.mjs](../scripts/robot/cdp.mjs) ·
[compiler.mjs](../scripts/robot/compiler.mjs) ·
[FauxJeu.cs](../scripts/robot/FauxJeu.cs) ·
[Espion.cs](../scripts/robot/Espion.cs) ·
[Enquete.cs](../scripts/robot/Enquete.cs) ·
[Garde.cs](../scripts/robot/Garde.cs) ·
[lancer-appli.cmd](../scripts/robot/lancer-appli.cmd) ·
[tournee-autonome.cmd](../scripts/robot/tournee-autonome.cmd) ·
[testBridge.ts](../src/main/testBridge.ts) ·
[testSmoothness.ts](../src/main/testSmoothness.ts) ·
[testProfile.ts](../src/main/testProfile.ts)

## En une phrase

Un programme qui joue à la place du joueur : il lance de **faux jeux** au comportement difficile, annule, quitte,
appuie sur le bouton Xbox… pendant qu'un **espion** regarde l'écran image par image, puis il écrit un rapport de tout
ce qui ne s'est pas passé proprement.

## Pourquoi

Les bugs de lancement se corrigeaient un par un, quand un vrai jeu les montrait : il fallait le bon jeu, le bon
moment, et quelqu'un devant l'écran. Or chaque jeu et chaque launcher invente sa propre situation. Le robot remplace
« attendre de tomber dessus » par « provoquer exprès » :

- les situations sont **fabriquées** par de faux jeux (fenêtre qui arrive tard, launcher, question, plantage…),
  donc rejouables à l'identique, autant de fois qu'on veut ;
- ce qu'on **voit** est mesuré par l'espion, pas jugé à l'œil : un flash d'un cinquantième de seconde est noté ;
- les **règles** sont vérifiées après chaque scénario, toujours les mêmes (voir plus bas).

## Les trois pièces

| Pièce | Ce que c'est | Fichier |
| --- | --- | --- |
| **Faux jeu** | Un petit programme Windows dont la fenêtre est **rose vif**. Ses options lui donnent un comportement : `--delai 9000` (fenêtre après 9 s), `--launcher`, `--magasin`, `--question`, `--meurt`, `--ignore-fermeture`… Il note ce qui lui arrive dans un journal. | [FauxJeu.cs](../scripts/robot/FauxJeu.cs) |
| **Fond témoin** | Le même programme avec `--temoin` : une fenêtre **vert vif** qui couvre l'écran, rangée juste derrière Gamer Room. Du vert à l'écran = on voit « derrière » Gamer Room, comme si le bureau apparaissait. | [FauxJeu.cs](../scripts/robot/FauxJeu.cs) |
| **Espion** | Il lit l'écran environ 58 fois par seconde et note la part de vert (bureau), de rose (jeu), de bleu (faux launcher), de cyan (faux écran d'accueil), qui a la main, et l'ordre des fenêtres. Il garde une photo quand du vert apparaît. | [Espion.cs](../scripts/robot/Espion.cs) |

Le robot lui-même ([robot.mjs](../scripts/robot/robot.mjs)) pilote l'appli par deux portes, ouvertes **seulement**
quand l'appli est lancée par [lancer-appli.cmd](../scripts/robot/lancer-appli.cmd) :

- le **port de débogage** de l'interface (celui de l'outil « Inspecter » d'un navigateur) : appeler `window.api`,
  cliquer sur « Annuler », envoyer une touche ([cdp.mjs](../scripts/robot/cdp.mjs)) ;
- la **prise de test** du processus principal ([testBridge.ts](../src/main/testBridge.ts)) : lire l'état des
  fenêtres (hub caché ? rideau levé ?) et « appuyer » sur le bouton Xbox / PS, impossible à imiter sans manette.

Le **profil de test** ([testProfile.ts](../src/main/testProfile.ts)) range les données dans `.robot/profil` : la
bibliothèque ne contient que les faux jeux, celle du joueur n'est jamais touchée. Ses **Documents** sont aussi dans le
profil : les copies de [sauvegarde](./fonctionnalites/sauvegardes.md) faites pendant un test ne vont jamais dans les
vrais Documents du joueur.

Les faux jeux n'ont **jamais de jaquette** : `lancer-appli.cmd` demande à l'appli de n'en chercher aucune
(`GAMER_ROOM_NO_ART`, lu par [testProfile.ts](../src/main/testProfile.ts)), donc de ne pas les renommer non plus. Avec
`vrais`, c'est la bibliothèque du joueur : rien ne change, ses jaquettes sont cherchées comme d'habitude.

## S'en servir

```
node scripts/robot/robot.mjs preparer        (une fois : compile les outils, crée les faux jeux)
scripts\robot\lancer-appli.cmd               (dans l'onglet Terminal : l'appli en mode test)
node scripts/robot/robot.mjs tester          (tous les scénarios, ~15 minutes)
node scripts/robot/robot.mjs tester annuler  (seulement ceux dont le nom contient « annuler »)
node scripts/robot/robot.mjs liste           (la liste des scénarios)
node scripts/robot/robot.mjs menus           (pages et fenêtres du hub : ouverture, taille, fermeture ; ~1 minute)
```

**L'accord d'abord.** Le robot prend tout l'écran et peut durer longtemps : Claude doit **demander l'accord du joueur
dans le chat** avant de le lancer (ce qu'il teste, combien de temps, ne pas toucher au PC). Les commandes qui touchent
à l'écran (`tester`, `menus`, `vrais`, `installer`, `tournee`) refusent de démarrer sans l'option **`--accord`**, que Claude
ajoute une fois le oui obtenu : `node scripts/robot/robot.mjs tester annuler --accord`. `preparer` et `liste` n'en ont
pas besoin. Pour que ce soit court, ne lancer que les scénarios liés à la modification (`tester <filtre>`).

Pendant `tester`, le robot prend **tout l'écran** : on ne peut pas utiliser le PC. Le rapport est écrit dans
`.robot/rapports/<date>/rapport.md` (dossier ignoré par Git), avec pour chaque scénario la liste des problèmes et
le déroulé à la milliseconde : étapes du robot, état de l'appli, journal du faux jeu, ce que l'espion a vu.

Deux options de `tester`, pour les [animations de lancement](./fonctionnalites/animations-de-lancement.md) :

| Option | Ce qu'elle fait |
| --- | --- |
| `--animation=line` | Toute la série avec cette animation (`line` = Le trait, `drape` = Lever de rideau, `title` = Le titre, `classic` = L'originale), puis celle d'avant est remise |
| `--avant-lancement` | Chaque jeu est lancé **comme par un joueur** : `Entrée` sur le carrousel, puis `Entrée` sur « Jouer ». Sans elle, le robot appelle directement le lancement : une animation choisie passerait toujours par le noir |

Rien à installer : ses petits programmes sont compilés avec le compilateur C# livré avec Windows.

## Avec de vrais jeux

Les faux jeux imitent le **principe** d'un magasin. Les vrais ont leurs manies : Steam qui démarre et ouvre sa
grande fenêtre, un anti-triche, le launcher de l'éditeur, une fenêtre toute blanche… Le robot sait donc aussi
piloter les jeux de la **vraie bibliothèque** :

```
scripts\robot\lancer-appli.cmd vrais                       (l'appli avec la VRAIE bibliothèque + les portes du robot)
node scripts/robot/robot.mjs vrais "elden ring"            (les 5 scénarios, ~8 minutes)
node scripts/robot/robot.mjs vrais "divinity" annuler      (seulement ceux dont le nom contient « annuler »)
node scripts/robot/robot.mjs vrais "divinity" --oublier --magasin-ferme --jouer=0.36,0.84
node scripts/robot/robot.mjs installer "brawlhalla" --fois=3
```

Les cinq scénarios de `vrais` ([vrais-jeux.mjs](../scripts/robot/vrais-jeux.mjs)) : annuler tout de suite, annuler
après 8 s, annuler juste après le démarrage du premier programme du jeu, lancer puis quitter par le menu en jeu,
et « hub, Reprendre, fermeture forcée ». Après chaque annulation, le robot regarde l'écran **75 secondes** : le jeu
ne revient pas, aucune fenêtre d'un autre programme ne passe au-dessus du hub, le hub garde la main.

Trois autres, **à la demande** (il faut les nommer) :

- `vrais "hearthstone" afficher`, pour un jeu qui ne démarre pas (magasin déconnecté, erreur…). Il clique « Afficher le
  launcher », note quelle fenêtre le panneau montre, la photographie, Échap, recommence, puis annule ;
- `vrais "baldur" vrai-menu-et-hub`, pour un jeu qui tient l'écran à lui tout seul : le menu, le hub, et le retour au jeu à chaque
  fois. Le jeu doit se retrouver **devant**, pas réduit derrière du noir ;
- `vrais "attack on titan" vrai-reglages`, pour un jeu qui demande ses réglages avant de démarrer : une liste ouverte doit rester
  ouverte, Échap la referme, un deuxième Échap renonce au jeu. Le robot n'y choisit et n'y valide **rien**.

| Option | Ce qu'elle fait |
| --- | --- |
| `--oublier` | Avant chaque scénario, Gamer Room **oublie** le vrai `.exe` du jeu et « launcher sauté » : comme un premier lancement (le launcher de l'éditeur s'ouvre). |
| `--magasin-ferme` | Ferme Steam avant chaque scénario (`steam.exe -shutdown`) : le cas où le magasin doit d'abord démarrer. |
| `--jouer=x,y` | Où cliquer dans la fenêtre montrée dans le panneau, en part de sa largeur et de sa hauteur (le bouton « Jouer » d'un launcher). Sans elle, le robot prend une photo du launcher et s'arrête. |
| `--fois=3` | Pour `installer` : nombre d'ouvertures / fermetures à la suite. |

`installer` ([installer.mjs](../scripts/robot/installer.mjs)) appuie sur le bouton « Installer » du **hub**, pour un jeu
**non installé**, attend la [carte « Installer »](./fonctionnalites/installations.md) ou la vraie fenêtre du magasin, et la
referme avec Échap. Il recommence plusieurs fois, en la malmenant : Échap avant qu'elle arrive, Échap à son arrivée, rouvrir
aussitôt, deux appuis sur « Installer ». Il vérifie :

- avec la **carte** : qu'**aucune** fenêtre du magasin ne se voit ;
- avec la vraie fenêtre : qu'il n'y en a qu'**une** à la fois, et qu'aucune ne se voit avant celle du panneau ;
- qu'il n'en reste aucune après, et que les durées se ressemblent d'un essai à l'autre (est-ce régulier ?) ;
- que le **clavier** revient au hub après la fermeture (un magasin qui le garde plus de 2,5 s = les touches du joueur ne
  vont nulle part).

**Le robot ne valide jamais l'installation** : il ne clique ni sur le « Installer » de la carte, ni dans la fenêtre du
magasin. Rien n'est téléchargé. Seule exception, à la demande et pour enquêter : `installer "…" a-la-main
--annuler=x,y --clics=30` fait des clics normaux sur le bouton **« Annuler »** du magasin (jamais un autre), tant
que sa boîte est à l'écran, pour savoir s'il obéit encore.

Pour ça, la prise de test a des portes de plus : `/programmes/<id>` (les programmes du jeu qui tournent),
`/oublier/<id>`, `panneau` dans `/etat` (quelle fenêtre le panneau montre, où, et si une liste y est ouverte), et `/elements` (où
cliquer dans cette fenêtre : des places seulement, jamais ce qui y est écrit). L'espion note aussi la **pile** des fenêtres : c'est
elle qui dit si une fenêtre étrangère est passée au-dessus du hub, même une image.

::: warning À savoir avant de lancer `vrais`
- De **vrais** jeux démarrent : ils se connectent, comptent du temps de jeu, et sont fermés brutalement.
- `--oublier` efface ce que Gamer Room avait appris du jeu ; il le réapprend au lancement réussi suivant.
- Fermer l'onglet Terminal de l'appli ferme aussi Steam, s'il a été démarré par elle.
:::

### La tournée : plusieurs jeux de chaque magasin

`tournee` ([tournee.mjs](../scripts/robot/tournee.mjs)) choisit elle-même des jeux dans la vraie bibliothèque, pour
**chaque** magasin (Steam, Epic, Battle.net, Riot, GOG, jeux du PC), et ferme **complètement** le magasin avant chaque
essai ([magasins.mjs](../scripts/robot/magasins.mjs)) : c'est le cas le plus difficile. Jamais s'il est en train de
télécharger.

```
node scripts/robot/robot.mjs tournee liste              (les jeux choisis et la durée prévue ; ne touche à rien)
node scripts/robot/robot.mjs tournee steam epic --accord     (seulement ces magasins)
node scripts/robot/robot.mjs tournee --seulement=installer --accord
```

- **Jeu installé** : annuler tout de suite, annuler pendant que le magasin démarre, aller jusqu'au jeu puis quitter.
- **Jeu pas installé** : « Installer », et on regarde ce que **voit le joueur**. La règle : **une seule** fenêtre, la
  petite pour Steam et Epic. Puis Échap, une deuxième fois magasin ouvert, et pour Epic une troisième fermée par
  « Annuler ». C'est le seul bouton d'un magasin que le robot touche : jamais « Installer ».

Les autres options (`--par-magasin`, `--jeux`, `--sauf`, `--hasard`, `--reprendre`…) sont en haut de
[tournee.mjs](../scripts/robot/tournee.mjs).

::: warning La tournée ne connaît pas encore la carte « Installer »
Depuis le 24/12/2026, Gamer Room montre sa carte à la place de la fenêtre du magasin. Pour un jeu **pas installé**, la
tournée attend toujours la vraie fenêtre : elle dira « pas de fenêtre calme dans le panneau » alors que tout va bien.
En attendant de la mettre à jour, essayer ces jeux avec `installer "nom du jeu"`.
:::

### La tournée autonome : personne devant l'écran

```
.\scripts\robot\tournee-autonome.cmd --par-magasin=3 --heures=3 --accord      (dans l'onglet Terminal)
```

Pour tester pendant des heures quand le joueur est sorti ([autonome.mjs](../scripts/robot/autonome.mjs)). Personne
n'est là pour réparer, donc :

| Ce qui peut arriver | Ce que fait le robot |
| --- | --- |
| Gamer Room se fige | Il note **pourquoi** pendant que c'est bloqué : quel programme il attend ([Enquete.cs](../scripts/robot/Enquete.cs)). S'il se réveille, la série continue ; après 45 s, tout est fermé, Gamer Room relancé, et la tournée reprend à l'essai suivant ([blocage.mjs](../scripts/robot/blocage.mjs)) |
| Un jeu refuse de se fermer | Demande polie, puis fermeture forcée, puis tout ce qui a démarré dans son dossier. Toujours là : sa fenêtre est rangée derrière, et le jeu est laissé de côté ([fermeture.mjs](../scripts/robot/fermeture.mjs)) |
| Un jeu demande les droits administrateur | Repéré **avant**, sans le lancer, et laissé de côté : seul le joueur peut répondre à Windows ([droits.mjs](../scripts/robot/droits.mjs)) |
| Le même jeu arrête la tournée 2 fois | Il est laissé de côté |
| Le robot lui-même se bloque | Il est arrêté et relancé |
| Rien n'avance 3 fois de suite, session verrouillée, temps écoulé | Tout s'arrête, le PC est rendu |

Il joue une **copie figée** de Gamer Room (`.robot/appli`) : modifier le code pendant ce temps ne la redémarre pas.
Le PC ne se met pas en veille ([Garde.cs](../scripts/robot/Garde.cs)). **Arrêt d'urgence : Ctrl + Alt + S, tenu une
seconde.**

### Pourquoi il est plus rapide qu'avant

- Les attentes « le jeu aurait dû ouvrir sa fenêtre » se comptent **depuis le lancement** (`sleepSinceLaunch`) et non
  depuis le retour du hub : le temps déjà passé à annuler n'est plus attendu une deuxième fois (4 à 5 s gagnées sur
  chacun des 4 scénarios d'annulation d'un faux jeu lent).
- Les faux programmes se ferment d'une seule commande `taskkill` (au lieu d'une par programme).
- Les vrais jeux sont surveillés toutes les 0,3 s (au lieu de 1 s) quand on attend leur fermeture.

## Les règles vérifiées après chaque scénario

1. **Jamais le bureau** : pas de vert à l'écran, même sur une seule image, même sur une ligne d'1 pixel au bord.
2. **Jamais la barre des tâches**.
3. **Le hub revient** : visible, avec la main (sinon la manette ne répond plus), rideau levé, menu fermé.
4. **Plus aucun programme du jeu** ne tourne à la fin.
5. **Aucune erreur** dans les pages de l'appli.

Chaque scénario ajoute ce qui lui est propre : « après Annuler, le jeu n'apparaît jamais », « le launcher ne se voit
jamais », « le jeu n'est jamais vu dans une petite fenêtre », « le hub revient en moins de 12 s »…

### Les fenêtres appelées, le launcher qui redémarre, le clavier

Sept scénarios vérifient [la règle des fenêtres appelées](./fonctionnalites/panneau-des-fenetres.md) :

- une fausse **page** (jaune, `FauxJeu.exe --page`, programme `RobotPage.exe`) joue le navigateur : le faux launcher
  l'ouvre après quelques secondes. Le robot vérifie qu'elle est montrée dans le panneau, qu'Échap ramène au
  launcher, qu'elle n'est **jamais fermée** et qu'elle retrouve **sa place** (elle note chaque déplacement dans son
  journal : `page-place gauche,haut,largeur,hauteur,état`) ;
- un faux launcher qui **redémarre** (`--redemarre`) : le panneau ne doit jamais se fermer en attendant sa nouvelle
  fenêtre ;
- le **clavier virtuel** : le robot n'a pas de manette, la prise de test « appuie » sur les touches (`POST /clavier`),
  et la page note ce qu'elle reçoit (`page-texte …`). Le texte tapé est un texte d'essai, jamais un vrai mot de passe.

Le panneau du **hub** s'ouvre sur un faux launcher par `POST /panneau` (comme la page « Musique » ouvre une appli). Avec
`"seul": true`, il n'emprunte jamais la fenêtre d'un autre programme : le vrai navigateur du joueur reste tranquille.

Le **gyroscope** du clavier virtuel du hub (manette PlayStation) se teste sans manette : `POST /gyro` avec
`{ "droite": 5, "haut": 0 }` fait comme si la manette avait tourné de 5° vers la droite (seulement quand le clavier
virtuel est ouvert ; la réponse dit à combien de fenêtres le mouvement est parti).

Deux scénarios vérifient **« Mes mails »** (`hub-panneau-mes-mails`, `mes-mails-pendant-un-lancement`) : la question
« Où sont tes mails ? » la première fois (et Échap qui l'annule sans fermer le panneau), le choix retenu, la boîte
montrée dans le panneau puis rendue. Le robot n'ouvre **jamais la vraie boîte mail** : `POST /mails` fait ouvrir la
fausse page à la place du navigateur.

`mes-mails-navigateur-reel` (seulement s'il est demandé) refait « Mes mails » **comme à la manette** avec le vrai
navigateur, sur `https://example.com` (jamais une boîte mail) : c'est le cas du navigateur déjà ouvert qui ne
prend pas la main et ne clignote pas.

`magasin-ouvre-navigateur-reel` (à la demande aussi) : un faux magasin ouvre `https://example.com` **pendant un
lancement**, comme un jeu qui demande une permission dans le navigateur (`FauxJeu.exe --ouvre <lien>`).

::: warning Ne jamais demander `tester mes-mails` tout seul
Un scénario est joué si son nom **contient** le filtre : `mes-mails` attrape aussi `mes-mails-navigateur-reel`, qui
ouvre le vrai navigateur du joueur. Pour les deux scénarios aux fausses pages : `tester hub-panneau-mes-mails
mes-mails-pendant` (on peut donner plusieurs filtres à la suite).
:::

Un autre scénario, `navigateur-reel`, fait la même chose avec le **vrai navigateur** du joueur (une page d'essai
rangée dans `.robot/`). Il n'est joué que si on le demande (`tester navigateur-reel`) : il laisse un onglet ouvert
dans le navigateur (le robot ne ferme que ses faux programmes), et une fenêtre qui était agrandie se retrouve
réduite dans la barre des tâches.

### Le bouton Xbox / PS pendant la partie, et la fin de partie

- `bouton-court-puis-reprendre` et `bouton-court-apres-avant-lancement` : l'appui court ramène le hub sur
  l'[avant-lancement](./fonctionnalites/avant-lancement.md#pendant-une-partie) du jeu en cours, avec « Reprendre le
  jeu », et il **répond** aux flèches. Le second rejoue le parcours d'Isaac du 20/12/2026 : avant-lancement refermé,
  jeu repris depuis le carrousel, nouvel appui… il doit revenir **à chaque fois** (trois appuis, une photo à chacun
  pour comparer la place de la boîte).
- `quitter-programme-qui-reste` et `programme-qui-reste-jeu-ferme-seul` (faux jeux `reste` et `reste-seul`, option
  `--reste-apres` de `FauxJeu.exe`) : la fenêtre du jeu se ferme, mais son programme reste ouvert 40 s sans rien
  montrer. Le hub doit revenir en moins de 12 s après « Quitter le jeu », et en moins de 21 s quand le jeu ferme sa
  fenêtre tout seul (voir [Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md#fermer-le-jeu)).

### Les jeux qui prennent l'écran pour eux

[Ces jeux-là](./fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md#les-jeux-qui-tiennent-l-ecran-a-eux-tout-seuls-gamescreen-ts)
réagissent chacun à leur façon quand on leur prend la main. Chaque façon a son faux jeu, et chacun passe par le menu **et** par le
hub (`menu-en-jeu-jeu-<nom>`, `bouton-court-jeu-<nom>`) :

| Faux jeu | Ce qu'il imite |
| --- | --- |
| `exclusif`, `exclusif-tetu` | « Toujours au-dessus » tant qu'il a la main ; le têtu ne rend jamais l'écran (Divinity 2) |
| `dessus-reduit`, `exclusif-reduit`, `exclusif-lent` | Il se réduit tout seul en perdant la main : tout de suite, ou bien plus tard, alors qu'on le croit rangé |
| `susceptible` et ses variantes (`-repond`, `-refuse`, `-renonce`, `-charge`) | Baldur's Gate 3 : il s'en va dès qu'une fenêtre bouge, et rouvre d'abord une fenêtre à bordures |
| `direct3d`, `direct3d-seul` | Ceux-là prennent **vraiment** l'écran, avec Direct3D 11 (`plein-ecran-direct3d`) |

`jeu-susceptible-hub-et-menu` enchaîne plusieurs allers-retours, et `jeu-qui-tient-l-ecran` vérifie que Gamer Room s'en sort même
s'il ne le rend pas.

**Est-ce fluide ?** En essai, Gamer Room compte lui-même les images de ses animations
([testSmoothness.ts](../src/main/testSmoothness.ts)). Son journal dit combien sont arrivées en retard : une seule, et l'œil voit
un à-coup.

### Un jeu qui demande ses réglages d'abord

Le faux jeu `reglages` ouvre une petite fenêtre avec deux listes (langue, résolution), comme la démo d'Attack on Titan 2.
`reglages-avant-le-jeu` : elle est proposée toute seule, une liste ouverte reste ouverte, on choisit, le jeu démarre.
`reglages-puis-renoncer` : Échap referme la liste, un deuxième Échap annule le lancement, et le jeu n'apparaît jamais.

Les **clips** s'essaient sans vrai jeu par `POST /clips` : `{ "filmer": true }` filme l'écran principal,
`{ "geler": true }` fait comme l'ouverture du menu en jeu, `{ "reprendre": true }` comme sa fermeture, et
`{ "enregistrer": "Nom du jeu" }` range un clip (la réponse dit où en est l'enregistrement, et le clip rangé). Il
n'y a pas encore de scénario qui les rejoue tout seul.

### Installer et télécharger, sans rien télécharger

- **« Installer » devient « Annuler ».** Lancée par `lancer-appli.cmd`, l'appli reçoit `GAMER_ROOM_SANS_INSTALLER=1` : la
  carte se comporte comme d'habitude, mais au dernier moment elle appuie sur « Annuler » dans la boîte du magasin.
  ⚠️ Seulement avec le profil de test. Avec `lancer-appli.cmd vrais`, un clic sur « Installer » installe vraiment.
- **De faux téléchargements** : `POST /telechargements` avec `{ "liste": [ … ] }` imite ce que dirait un magasin (le
  pourcentage, en pause, en attente…), pour regarder les couleurs qui montent, le bandeau et les textes. `{ "fini": "<id>" }`
  dit que ce jeu vient de s'installer, et la notification arrive. Toujours finir par `{ "liste": null }` : sans ça, les
  vrais téléchargements ne sont plus suivis.
- **Choisir un dossier** : `hub-panneau-dossier` ouvre un faux launcher qui demande un dossier avec la vraie fenêtre de
  Windows (`FauxJeu.exe --dossier 3000`). Cette fenêtre ne doit **jamais se voir** : le dossier se choisit dans Gamer Room,
  et le faux launcher doit recevoir exactement celui-là.

## La campagne « menus »

`menus` ([menus.mjs](../scripts/robot/menus.mjs)) ouvre tour à tour, dans la DA principale, les
[pages en plein écran](./fonctionnalites/pages-en-plein-ecran.md) (Musique, Amis, Son, Paramètres) et des fenêtres du hub :
Rechercher, puis, en passant par les Paramètres, Ajouter un jeu, Retirer des jeux et Mes manettes. Il vérifie que chacune
s'ouvre, se ferme avec Échap jusqu'au hub, et surtout **ne change pas de taille après son ouverture**. Une fenêtre qui s'ouvre
petite puis grandit d'un coup quand son contenu arrive (la liste des radios mettait une demi-seconde à venir d'Internet) fait
« pas fini » : la place doit être réservée dès le début. La taille est lue dans la page à chaque image, pendant 4 secondes.

Il ne regarde pas ce qu'il y a **dedans**. `menus son` n'ouvre que celles dont le nom contient « son ».

## Ce qu'il a trouvé à sa première utilisation

| Défaut | Correction |
| --- | --- |
| Lancement annulé, mais le jeu démarre quand même (annulation pendant l'animation, à l'instant du `.exe`, ou jeu démarré plus tard par un magasin / un launcher) | `cancelled` relu après chaque attente + garde d'après annulation ([cancelGuard.ts](../src/main/cancelGuard.ts)) |
| Jeu qui plante au démarrage : 30 s d'écran de chargement figé, puis le **bureau** pendant 1,2 s | Retour au hub après 10 s avec un message ; le rideau ne se lève plus jamais sur rien |
| Fermeture forcée en pleine partie : le bureau pendant un quart de seconde | Le rideau couvre l'écran **avant** que le jeu soit fermé |
| L'écran d'accueil d'un jeu (« toujours au-dessus ») visible 3 s devant l'écran de chargement | [splashGuard.ts](../src/main/splashGuard.ts) le range aussi derrière le rideau |
| « Voulez-vous vraiment quitter ? » : la question du jeu n'avait pas la main (ni clavier ni manette) | `bringToFront` donne la main à la boîte de dialogue |
| La barre des tâches sortait un instant au retour au hub | Cachée aussi tant que le rideau est à l'écran |
| Une image de « Retour à Gamer Room… » en pleine lumière avant son fondu | `useLayoutEffect` dans `CurtainApp.tsx` |
| Fenêtres Radios, Ajouter un jeu, Paramètres : petites, puis plus grandes | Place réservée dès l'ouverture |

Le détail de chacun est dans [Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md),
[Le rideau](./fonctionnalites/rideau.md) et [Apparence](./fonctionnalites/apparence.md).

### Et avec de vrais jeux

| Défaut | Vu avec | Correction |
| --- | --- | --- |
| Lancement annulé : la fenêtre de l'anti-triche reste une demi-seconde devant le hub, puis plus personne n'a la main | Elden Ring | Fenêtres cachées puis programme fermé directement par Windows ; le hub reprend la main |
| Steam était fermé, lancement annulé : Steam ouvre sa grande fenêtre par-dessus le hub, qui ne revient jamais | Divinity 2 | Hub « toujours au-dessus » pendant la garde, sauf si le joueur change lui-même de programme |
| Premier lancement : le panneau montre la grande fenêtre de Steam, le launcher de l'éditeur posé dessus | Divinity 2 | La fenêtre demandée passe avant « la plus grande » (`pickWindow`) |
| Écran tout blanc 3 s entre l'écran de chargement et le jeu | Elden Ring | L'écran de chargement reste tant que la fenêtre du jeu est blanche |
| « Quitter le jeu » : fenêtre figée remise devant, écran noir, puis « Retour à Gamer Room… » une deuxième fois | Elden Ring (20 s pour se fermer) | Un jeu dont la fenêtre ne répond plus est attendu, pas remis devant |
| « Afficher le launcher » montre la grande fenêtre du magasin au lieu de son message d'erreur | Hearthstone (Battle.net déconnecté) | La petite boîte de message du même programme passe avant sa grande fenêtre |
| « Installer » : la fenêtre du magasin, rouverte, se voit 0,1 s par-dessus le hub avant d'être dans le panneau | A Short Hike (Epic) | Hub « toujours au-dessus » **avant** de rouvrir la fenêtre réduite |
| « Installer » fermé : le clavier reste 8 s à la fenêtre invisible d'Epic (10 clics sur un « Annuler » qui n'obéit pas) | A Short Hike (Epic en attente de sa mise à jour) | Arrêt après 2 clics sans effet (1,7 s) |
| Appui court en jeu : la dernière image du jeu reste sur tout l'écran, le hub est derrière, plus rien d'accessible (PC redémarré) | Divinity 2 (plein écran exclusif) | Un jeu qui tient l'écran le rend avant d'être figé pour de bon ([décision 0073](./decisions/0073-jeu-fige-des-l-appui.md)) ; garde-fou qui relance un jeu figé resté devant |
| « Quitter le jeu » : le jeu est fermé, mais « Retour à Gamer Room… » reste affiché sans fin | Zelda (un Chrome du PC avait repris le numéro d'un programme du jeu) | Un numéro de programme repris est oublié ; un programme du jeu resté sans fenêtre n'est attendu que quelques secondes |
| Appui court en jeu : le hub revient sur l'avant-lancement, qui ne répond à rien | Zelda (lancé par l'avant-lancement) | L'avant-lancement répond pendant la partie, avec « Reprendre le jeu », et revient à chaque appui |

Trouvés le 22/12/2026, avec les premières tournées (magasin fermé avant chaque essai) :

| Défaut | Vu avec | Correction |
| --- | --- | --- |
| « Annuler » : Gamer Room se fige pour de bon, et le jeu démarre quand même, en double | Inazuma Eleven (son anti-triche ne répondait plus) | Gamer Room n'attend plus jamais la fenêtre d'un autre programme (`isSlowToAnswer`) |
| « Installer », magasin fermé : plusieurs fenêtres de tailles différentes à la suite | Steam, Riot | Seule la fenêtre attendue est montrée |
| « Installer » : toute la bibliothèque d'Epic derrière la petite boîte | Tous les jeux Epic | Seule la boîte est montrée ([epicInstallBox.ts](../src/main/epicInstallBox.ts)) |
| La notification de Steam par-dessus Gamer Room pendant 3,5 s | Steam qui vient de démarrer | Rangée derrière ([splashGuard.ts](../src/main/splashGuard.ts)) |
| Annuler pendant que Battle.net s'ouvre : il se pose sur le hub et garde la main | Hearthstone | Garde d'après annulation dès la préparation |
| « Quitter le jeu » : le bureau pendant 0,12 s | Metro 2033 Redux | Doublure noire derrière le rideau ([curtainBacking.ts](../src/main/curtainBacking.ts)) |

La longue tournée de ce jour-là : 54 essais, 25 jeux, 13 avec un défaut. Tous corrigés, puis rejoués sans défaut.

Les deux d'Elden Ring, celui de Battle.net et celui de Divinity 2 ont maintenant leur faux jeu (`blanc`,
`ferme-lentement`, `magasin-erreur`, `exclusif` et `exclusif-tetu`) : ils sont rejoués par `tester`. Pour Zelda : le
programme qui reste a ses faux jeux (`reste`, `reste-seul`) ; le **numéro repris par un autre programme**, lui, ne se
commande pas : cette correction-là n'a été vérifiée qu'en relisant le code.

Le blocage de Divinity 2 est **passé sous le nez du robot** la première fois (5 passages « sans problème ») : il
vérifiait que le hub était « affiché et avec la main », ce qui était vrai… sous la fenêtre figée du jeu. Isaac l'a
trouvé en jouant. Depuis, le scénario regarde aussi **l'ordre des fenêtres** : rien d'un autre programme par-dessus
le hub ouvert pendant la partie. La leçon : une règle doit regarder ce que le joueur **voit**, pas ce que l'appli
croit.

Régularité des fenêtres « Installer » (3 ouvertures à la suite, le 13 décembre 2026, chez Isaac) : Steam 1,9 à
2,9 s (540 × 480), Epic 3,0 à 3,4 s (1301 × 581), Battle.net 3,4 à 3,5 s (1301 × 640) ; fermeture en 0,1 à 0,7 s ;
même taille à chaque fois, une seule fenêtre à la fois.

## Ajouter un cas

1. Un faux jeu avec le bon comportement : une ligne dans `FAKE_GAMES` de
   [faux-jeux.mjs](../scripts/robot/faux-jeux.mjs) (et une option de plus dans `FauxJeu.cs` s'il n'existe pas encore).
2. Un scénario dans [scenarios.mjs](../scripts/robot/scenarios.mjs) : ce que fait le joueur, puis ce qu'on attend.
3. `node scripts/robot/robot.mjs preparer`, relancer l'appli, `tester <nom>`.

Un bug trouvé avec un vrai jeu ? D'abord le **reproduire avec un faux jeu** (quel comportement du vrai jeu le
provoque ?), puis corriger : le scénario reste, et le bug ne reviendra pas sans qu'on le voie.

## Ce que le robot ne sait pas faire

- Provoquer les situations des **vrais** magasins : une mise à jour, un compte déconnecté ne se commandent pas. Avec
  `vrais`, il joue ce qui se présente ce jour-là ; les faux jeux imitent le reste.
- **Cliquer** dans un launcher sans qu'on lui dise où (`--jouer=x,y`), ni lire ce qu'une fenêtre affiche.
- Tester une **installation** jusqu'au bout : il ouvre et ferme la fenêtre, il ne télécharge jamais rien.
- La **vraie manette** : le bouton Xbox / PS passe par la prise de test, les autres boutons par le clavier.
- Les anti-triche. Et l'espion ne peut pas lire un écran **vraiment** pris par un jeu (`direct3d-seul`) : le robot regarde alors
  l'ordre des fenêtres, pas l'image. Les faux jeux `exclusif` en imitent le principe : une fenêtre « toujours au-dessus » tant que
  le jeu a la main.
- Juger si c'est **beau** : il mesure des couleurs et des fenêtres, pas le goût.
- Réparer un magasin : un jeu qui n'ouvre jamais de fenêtre même lancé sans Gamer Room (Metro 2033 Redux chez
  Isaac), un compte déconnecté, un lanceur qui réclame sa mise à jour. Il le constate, c'est tout.

## Pièges connus

- **De vraies jaquettes sur de faux jeux** (22/12/2026) : fausse alerte « Bureau visible » pendant `jeu-qui-plante`.
  Depuis le [serveur des jaquettes](./fonctionnalites/serveur-des-jaquettes.md), l'appli en cherche même sans clé, donc
  aussi dans le profil du robot. Avec le nom du dossier (« Plante »), elle avait trouvé « Plantera », un vrai jeu à la
  jaquette **verte** : l'écran de chargement devenait vert, et l'espion croyait voir le fond témoin. Depuis, elle n'en
  cherche plus pour les faux jeux. `preparer` remet leurs noms et efface les images déjà trouvées (appli fermée, voir
  plus bas). Une alerte verte avec `v` à 0 et seulement `vv` dans ce que l'espion a noté = regarder la photo avant de
  chercher un bug : quelque chose de vert est peut-être affiché **par Gamer Room**.
- **« Bureau visible » pendant une seule image, pile quand le rapport écrit `temoin-replace`** : sûrement une fausse alerte,
  le fond témoin qui se range au moment où l'écran de chargement s'en va. Rejouer le scénario pour en être sûr (vu une fois
  sur trois avec `question-avant-le-jeu`, le 23/12/2026).
- **Le voile du plein écran est une page de plus** (`zoom.html`, [hubZoom.ts](../src/main/hubZoom.ts)) : le robot le prenait
  parfois pour le hub, et ses touches se perdaient. `cdp.mjs` l'écarte.
- **Le masque du panneau est exclu des photos de l'écran** : les photos du robot montraient la bibliothèque d'Epic, que
  le joueur ne voit pas. `POST /masque/photo` le fait apparaître le temps d'une photo (`/masque/fini` ensuite).
- **Un programme « administrateur » devant le hub** (Flawless Widescreen, ouvert avec Persona 5 et laissé ouvert exprès)
  fausse tous les essais suivants : Windows refuse de lui passer devant, et Electron répond quand même « le hub a la
  main ». `aLaMain` compare donc avec la vraie fenêtre au premier plan, et le robot referme Flawless après l'essai.
- **Ne pas modifier `scripts/robot/` pendant une tournée** : seule l'appli est une copie figée, pas le robot.
- L'espion lit l'écran par une lecture « à l'ancienne » de Windows : **une** lecture coûte environ une image d'écran
  (17 ms) quelle que soit sa taille. Il fait donc une seule lecture par image et pioche dedans ; plusieurs petites
  lectures le rendaient deux fois plus lent, et il ratait des flashs.
- Le fond témoin ne prend jamais la main (`WS_EX_NOACTIVATE`) : sinon c'est lui que Windows activerait quand le hub
  se cache, et les tests ne ressembleraient plus à la vraie vie.
- Le fond témoin doit rester **juste derrière Gamer Room**. Une autre fenêtre du PC (celle de Claude, d'un
  navigateur) passée entre les deux cache le vert : le robot ne voit plus les flashs et dit « rien à signaler » à
  tort. Le témoin se replace donc tout seul, 30 fois par seconde, au-dessus de toute fenêtre étrangère.
- Le fond témoin ne doit **jamais devenir « toujours au-dessus »**. Se ranger sous une fenêtre qui l'est (le
  rideau, à l'instant où il le devient) rend le témoin pareil : il passait devant le jeu, et le robot annonçait
  « bureau visible 0,35 s, 100 % de l'écran » alors que rien de tel n'arrivait. Il vérifie donc avant et après s'être
  rangé, et redescend tout en bas si ça lui arrive (ligne `temoin-plus-au-dessus` dans le rapport).
- Le faux écran d'accueil est **cyan** et la fausse page **jaune**, pas orange : la lave du hub contient un peu d'orange, que l'espion prenait
  pour lui.
- Les faux launchers ont `skipLauncher: false` : sinon Gamer Room retient le vrai jeu au premier lancement et le
  lance directement ensuite. Le même scénario ne faisait plus la même chose la deuxième fois.
- **Annuler quand le panneau montre un launcher** : le bouton « Annuler » de l'écran de chargement est sous le
  panneau. Le robot ferme d'abord le panneau avec Échap, comme le joueur ; au début il cliquait « à travers » et
  croyait avoir annulé.
- Un faux launcher qui démarre le jeu tout seul le fait en **1,5 s** : au-delà de 2 s d'immobilité, Gamer Room pense
  (à raison) qu'il attend le joueur et le montre dans le panneau (`launcher-lent` sert à tester ce cas).
- Une fenêtre rendue **invisible** par Gamer Room (transparence 1 sur 255, voir Epic dans
  [Le panneau des fenêtres](./fonctionnalites/panneau-des-fenetres.md)) est « au-dessus du hub » pour Windows, mais
  personne ne la voit : la règle « fenêtre étrangère au-dessus du hub » l'ignore, sinon fausses alertes en série.
- L'**écran d'accueil** d'un jeu peut se voir une ou deux images (0,04 s, une fois sur cinq) : Gamer Room ne peut
  que réagir à son ouverture. Le robot le note en remarque, et ne compte un défaut qu'au-delà de 0,1 s.
- « Quitter » par le menu en jeu : à l'instant du choix le jeu est encore à l'écran, sous le menu, le temps du
  fondu. Une règle « jamais le jeu après Quitter » commence donc 1,5 s après.
- Choisir dans le menu en jeu : la fenêtre du menu existe (invisible) avant d'être dessinée, 1 s et plus à sa
  première ouverture, et un choix fait dans ses premiers instants est ignoré exprès. Le robot attend donc `menuPret`
  (menu dessiné et prêt) avant chaque choix, pas seulement `menuEnJeu`. Sinon son « Quitter » se perdait.
- « Le jeu reprend la main » après le menu en jeu se vérifie sur ce que voit l'**espion** (fenêtre au premier plan),
  pas dans le journal du faux jeu : figé dès l'appui long, avant que le menu lui prenne la main, le faux jeu ne la
  perd jamais de son point de vue (c'est voulu), donc il n'écrit pas « a la main » en la retrouvant.
- Dans un faux jeu, ne pas utiliser la propriété `TopMost` de Windows Forms pour « toujours au-dessus » : elle
  **active** la fenêtre au passage, et le faux jeu notait « a la main » à tort. `SetWindowPos` avec « sans activer ».
- **Préparer avec l'appli fermée** : en se fermant, l'appli réécrit sa bibliothèque. Un `preparer` lancé pendant
  qu'elle tourne est donc effacé à sa fermeture, et le robot dit « Jeu introuvable » pour les nouveaux faux jeux.
- **Ne pas toucher au PC pendant `tester`** : une vidéo ouverte à côté suffit à prendre la main au hub, et tous les
  scénarios suivants échouent sur « Retour au hub : toujours pas ».
- Les noms des faux programmes commencent tous par « Robot » : le robot ferme ce qui traîne avec ce seul critère,
  sans risquer de fermer autre chose.

## Voir aussi

- [Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md) · [Le rideau des transitions](./fonctionnalites/rideau.md)
- [Décision 0028 : pourquoi un robot et de faux jeux](./decisions/0028-robot-testeur-avec-de-faux-jeux.md)
- [Filets de sécurité](./fonctionnalites/filets-de-securite.md)
