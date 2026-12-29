# Paramètres

**Mots-clés :** réglages, options, settings, settings.json, rubriques, Allure, Menus, Son, Manette, Jeux, Compte, Appli,
chercher un réglage, Voir mon hub, Pour les curieux, réglages rapides, à la volée, enregistrement automatique, sans bouton
Enregistrer, apparence, couleurs, palette, fond animé, carrousel, animation de lancement, petits films, menu en jeu, Le volet,
Un seul trait, langue, Language, Revenir au français, clé API SteamGridDB, raccourci de fermeture forcée, Ctrl+Alt+F4,
démarrer en plein écran, volume, petits bruits, molette, manette, gyroscope, clips, sauvegardes, comptes, boîte mail, Spotify,
Apple Music, ajouter un réglage, `groups.tsx`, `settingsStore`, `settings:changed`, `SettingsPanel`

**Fichiers :**
[settings.ts](../../src/main/settings.ts) (lire et écrire `settings.json`) ·
[types.ts](../../src/shared/types.ts) (le type `Settings` : tous les réglages) ·
[shortcuts.ts](../../src/main/shortcuts.ts) · [scroll.ts](../../src/shared/scroll.ts) ·
**la DA principale** (la page, et le volet) : [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (ce qu'il y a, et
dans quel ordre) · [OneSetting.tsx](../../src/renderer/src/panels/settings/OneSetting.tsx) (dessiner un réglage) ·
[SettingsPage.tsx](../../src/renderer/src/fullpage/SettingsPage.tsx) (en plein écran) ·
[Peek.tsx](../../src/renderer/src/fullpage/Peek.tsx) (« Voir mon hub ») ·
[Settings.tsx](../../src/renderer/src/panels/settings/Settings.tsx) (dans le volet) ·
[inside.tsx](../../src/renderer/src/panels/settings/inside.tsx) (les réglages qui ont besoin d'une page) ·
[live.tsx](../../src/renderer/src/panels/settings/live.tsx) (les lignes qui savent où en est quelque chose) ·
[settingsStore.ts](../../src/renderer/src/settingsStore.ts) (changer, enregistrer, prévenir) ·
[languageBefore.ts](../../src/renderer/src/i18n/languageBefore.ts) (« Revenir au français ») ·
**la fenêtre des trois DA de test** : [SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) ·
[settingsItems.tsx](../../src/renderer/src/components/settingsItems.tsx) ·
[settingsPanel.css](../../src/renderer/src/components/settingsPanel.css) ·
[GeneralSettings.tsx](../../src/renderer/src/components/GeneralSettings.tsx) ·
[AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx) ·
[CarouselSettings.tsx](../../src/renderer/src/components/CarouselSettings.tsx) ·
[ColorChoice.tsx](../../src/renderer/src/components/ColorChoice.tsx) ·
[InputSettings.tsx](../../src/renderer/src/components/InputSettings.tsx) ·
[SettingSlider.tsx](../../src/renderer/src/components/SettingSlider.tsx) ·
[LibrarySettings.tsx](../../src/renderer/src/components/LibrarySettings.tsx) ·
[AccountsSettings.tsx](../../src/renderer/src/components/AccountsSettings.tsx) ·
[FlawlessSettings.tsx](../../src/renderer/src/components/FlawlessSettings.tsx) ·
[SavesSettings.tsx](../../src/renderer/src/components/saves/SavesSettings.tsx) (rubrique Sauvegardes) ·
[LanguageSettings.tsx](../../src/renderer/src/components/LanguageSettings.tsx) (rubrique Langue) ·
**dans les deux** : [GamerRoomAccount.tsx](../../src/renderer/src/components/GamerRoomAccount.tsx) (le compte)

## En une phrase

Les paramètres sont rangés dans `settings.json`, sur le PC de chacun. Dans la DA principale, « Paramètres » est une
[page en plein écran](./pages-en-plein-ecran.md) (touche `P`, ou le mot « Paramètres » en haut du hub) : sept rubriques à gauche,
leurs réglages à droite, et un champ pour en **chercher** un. **Il n'y a pas de bouton « Enregistrer »** : chaque changement se
voit tout de suite, et s'enregistre tout seul.

## Ce que voit le joueur

### La page

- **À gauche**, le champ « Chercher un réglage », puis les rubriques en grand. À la manette et au clavier, il suffit de **passer**
  sur une rubrique pour la voir.
- **À droite**, ses réglages, rangés sous de petits titres (« Les couleurs », « Le stick »…). Tout est déjà déplié : on change un
  réglage **sur sa ligne**, sans ouvrir de fenêtre.
- Une ligne qui finit par `›` mène plus loin : une page de plus (la langue, la boîte mail…), une autre page (« Volume, casque,
  enceintes ») ou une fenêtre du hub (« Voir et changer les touches »). « Retour » ramène **sur cette ligne**.
- En bas, **« Pour les curieux »** : les réglages dont presque personne n'a besoin.

| Pour… | Manette | Clavier | Souris |
| --- | --- | --- | --- |
| Changer de rubrique | haut / bas, à gauche | ↑ / ↓ | un clic |
| Entrer dans ses réglages | droite, ou A | →, ou Entrée | |
| Changer un oui / non, choisir une couleur, une image | A | Entrée | un clic |
| Régler une jauge, ou une valeur qui tourne (« Il bouge ») | gauche / droite | ← / → | la tirer ; ses deux flèches |
| Revenir | B : les réglages, puis les rubriques, puis la page se ferme | Échap, pareil | la flèche `‹`, ou Échap (la page se ferme) |
| Passer à la page d'à côté (Musique, Amis, Son) | LB / RB | `Tab`, Maj+Tab | un clic sur son mot, en haut |

### Les sept rubriques

(Entre parenthèses : le nom du réglage dans `settings.json`.)

| Rubrique | Ce qu'on y règle |
| --- | --- |
| **Allure** | « Couleur des boutons » (`buttonColor`) et « Couleur du fond » (`backgroundColor`), voir [Apparence](./apparence.md#les-couleurs) · « Fond animé » (`classicBackground`), et « Il bouge » : normalement, lentement ou pas du tout (`backgroundMotion`), voir [les fonds animés](./apparence.md#plusieurs-fonds-animes) · la place des jaquettes à l'écran (`carouselPlace`), ce qu'il y a derrière les jeux (`hubBackdrop`), en relief ou à plat (`carouselStyle`), voir [Le carrousel et le fond du hub](./carrousel-et-fond.md) · « Quand un jeu se lance » (`launchAnimation`), voir [Les animations de lancement](./animations-de-lancement.md) · « Les trois autres styles » (`homeStyle`) : un hub entièrement différent, voir [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md) |
| **Menus** | « Le menu pendant une partie » : Le volet, ou Un seul trait (`gameMenu`), voir [Le menu en jeu](./menu-en-jeu.md) · « Le menu sous le hub » : montre ce menu, avec de quoi choisir ses lignes (`hubMenu`), voir [Le menu sous le hub et le bandeau](./etages-du-hub.md) · « Les bibliothèques en haut du hub » (`libraries`) : lesquelles se montrent, au moins une ; et, pour les curieux, leur ordre, voir [Bibliothèques](./bibliotheques.md) |
| **Son** | « Volume, casque, enceintes » : la page [Son](./sortie-du-son.md) · « Ma musique » : le service choisi · le volume des bandes-annonces (`trailerVolume`) · les petits bruits de Gamer Room, chacun avec son volume : « Quand je me déplace dans les menus » (`uiSound`, `uiSoundVolume`) et « Quand les jeux défilent » (`scrollSound`, `scrollSoundVolume`) |
| **Manette** | « Voir et changer les touches » : [Mes manettes](./mes-manettes.md) · « Le bouton Xbox ou PS ouvre le menu » (`guideButton`) et « Seulement Gamer Room » (`guideButtonPriority`), voir [Bouton Xbox / PS](./bouton-xbox-ps-et-menu-en-jeu.md) · la vitesse au stick (`gamepadSpeed`), « De plus en plus vite » (`gamepadAcceleration`) · « Écrire en inclinant la manette » (`gyroKeyboard`) et sa sensibilité (`gyroSensitivity`), voir [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md) · la souris : la molette (`wheelLevel`, `wheelAcceleration`), « Faire glisser les jeux à la souris » (`dragScroll`, `dragSensitivity`), voir [Navigation](./navigation.md) |
| **Jeux** | « Ajouter un jeu » ([ceux de ce PC](./detection-des-jeux-du-pc.md)), [« à la main »](./ajouter-un-jeu-a-la-main.md) (son .exe), « Retirer des jeux » · « Compter aussi sans Gamer Room » (`trackOutsideApp`), voir [Temps de jeu](./temps-de-jeu.md) · « Garder mes meilleurs moments » (`clips`, éteint au départ), voir [Les clips](./clips.md) · « Copier mes sauvegardes » (`savesAuto`), « Copies gardées par jeu » (`savesKept` : 5, 10, 20 ou 50), « Tout copier maintenant » ; pour les curieux, où elles sont, la liste de Ludusavi, « comment ça marche ? », voir [Sauvegardes](./sauvegardes.md) |
| **Compte** | « Compte Gamer Room », facultatif, voir [Le compte Gamer Room](./compte-gamer-room.md) · « Mon nom et mes amis » : la page [Amis](./amis-et-partie-vocale.md) · « Ma musique », la même que dans Son · « Ma boîte mail » (`mailUrl`) : celle qu'ouvre « Mes mails » quand un magasin envoie un code, voir [Panneau des fenêtres](./panneau-des-fenetres.md#lire-un-code-recu-par-mail) |
| **Appli** | « Langue » (`language`), voir [Les langues](./langues.md) · « Commencer en plein écran » (`startFullscreen`) et « Plein écran » (la touche F11 aussi), voir [Le hub et la barre des tâches](./hub-et-barre-des-taches.md) · « Mises à jour » : la version, et de quoi installer la suivante, voir [Mises à jour](./mises-a-jour-et-publication.md) · « Revoir l'accueil » : le [premier démarrage](./premier-demarrage.md), depuis le début · pour les curieux : « Touches pour forcer un jeu à fermer » (`killShortcut`), « Ma clé SteamGridDB » (`steamGridDbApiKey`), voir [Jaquettes](./jaquettes.md), et [Flawless Widescreen](./flawless-widescreen.md) |

Un réglage qui n'a de sens qu'avec un autre ne se montre que si cet autre est allumé (« Copies gardées par jeu », la sensibilité du
gyroscope…).

### Chercher un réglage

On tape un ou plusieurs mots : la liste change à chaque lettre, avec au-dessus de chaque réglage le nom de sa rubrique. On le règle
**là**, sans y aller. Accents et majuscules ne comptent pas, et beaucoup de réglages ont d'**autres mots** que leur nom : « lampe à
lave » trouve « Fond animé », « spotify » trouve « Ma musique », « language » trouve « Langue », même quand Gamer Room est dans une
langue qu'on ne lit pas.

### Voir ce qu'on change

- Les couleurs et le fond changent **pendant** qu'on choisit : le fond animé reste visible derrière la page.
- **« Voir mon hub »** (rubrique Allure) : la page s'efface, le hub revient sur les jeux, avec ce qu'on vient de changer. N'importe
  quelle touche, ou un clic, ramène aux réglages.
- Les **animations de lancement** sont de petits films, joués avec les images du jeu choisi dans le carrousel : celui qu'on a choisi
  et celui qu'on vise tournent en boucle.

### À la volée, dans le volet

« Paramètres », dans le [volet](./menu-en-jeu.md) (☰, `M`, ou un appui long sur Xbox / PS), commence par ce qu'on change
**sans rien quitter** :

| Par-dessus le hub | Pendant une partie |
| --- | --- |
| Couleur des boutons, couleur du fond, fond animé, plein écran, « Garder mes meilleurs moments » | « Réglages de ce jeu », « Garder mes meilleurs moments », « Copier mes sauvegardes », couleur des boutons |

Puis **« Tous les paramètres »** : les mêmes rubriques, sans quitter le volet. La place y est comptée : les images d'un réglage sont
repliées (une seule rangée dépliée à la fois), et « Pour les curieux » aussi. Pendant une partie, ce qui ne change que le hub
(les autres styles, l'accueil, Flawless Widescreen) n'y est pas.

### Dans les trois DA de test

Elles gardent leur fenêtre, rangée comme les réglages d'une console : une ligne par réglage, avec sa valeur en clair et une petite
page pour choisir ; « ✓ Enregistré » s'affiche en bas après chaque changement (ou, en rouge, ce qui n'a pas pu l'être). LB / RB y
changent de **rubrique**. Ce sont presque les mêmes réglages, rangés en huit rubriques :

| Rubrique | Ce qu'on y trouve |
| --- | --- |
| **Général** | la clé SteamGridDB, « Mes mails », le raccourci de fermeture forcée, le plein écran au démarrage, les sons, le temps de jeu, les clips, Flawless Widescreen, les mises à jour |
| **Comptes** | le compte Gamer Room ; « Ouvrir Spotify » et « Ouvrir Apple Music » (voir [Musique et vocal](./musique-et-vocal.md)) |
| **Apparence** | **« Style du hub »** : c'est là qu'on revient à « Gamer Room (original) » · le fond de la DA choisie, propre à chacune (`consoleBackground`, `cinemaBackground`, `popBackground`) · avec Cinéma, « Poussières de lumière » et « Ambiance sonore » · « Couleurs ». Voir [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md) |
| **Clavier / Souris**, **Manette** | ce que la page range dans Manette, en deux rubriques |
| **Bibliothèques**, **Sauvegardes** | une rubrique chacune |
| **Langue** | tout en bas, avec un globe et le mot « Language » |

## Comment ça marche

- [settings.ts](../../src/main/settings.ts) lit `settings.json` une fois, le garde en mémoire, et le réécrit à
  chaque changement.
- Les **valeurs par défaut** sont dans `DEFAULT_SETTINGS` : un réglage ajouté dans une nouvelle version prend
  automatiquement sa valeur par défaut chez tout le monde.
- **Dans la DA principale, un réglage n'est écrit qu'une fois** : `settingGroups()`
  ([groups.tsx](../../src/renderer/src/panels/settings/groups.tsx)) dit ce qu'il y a dans chaque rubrique ;
  [OneSetting.tsx](../../src/renderer/src/panels/settings/OneSetting.tsx) le dessine, large ou étroit. La page, le volet, la
  recherche et la page « Son » (les petits bruits) lisent tous cette liste.
- **« Chercher un réglage »** (`searchSettings`) : tous les mots tapés doivent se trouver quelque part dans le nom du réglage, sa
  phrase, ses autres mots (`words`) ou le nom de sa rubrique.

### Enregistré tout seul

Une ligne change un réglage par `changeSettings(morceau)`
([settingsStore.ts](../../src/renderer/src/settingsStore.ts)) :

1. le réglage change **tout de suite** dans cette fenêtre, et le hub l'applique (couleurs, carrousel, fond…) ;
2. 250 ms plus tard (plusieurs crans de jauge d'affilée = un seul envoi), **seulement ce qui a changé** part au processus
   principal (`saveSettings(morceau)`), qui l'écrit dans `settings.json` ;
3. le processus principal envoie les nouveaux réglages aux **autres fenêtres** (`settings:changed`). Le hub et le volet en sont
   deux : une couleur choisie dans le volet change aussi le hub, juste à côté.

Un **champ de texte** (la clé, le raccourci, une adresse) s'enregistre quand on a fini : Entrée, ou en quittant le champ. Une
adresse de boîte mail qui ne commence pas par `https://` n'est pas envoyée, et la page dit pourquoi. La langue part sans attendre.

Pourquoi seulement le morceau qui a changé : certains réglages déclenchent quelque chose dans le processus principal
quand ils sont enregistrés (priorité du bouton Xbox / PS sur la Game Bar et Steam, suivi du temps de jeu hors de
l'appli, jaquettes manquantes à chercher après une nouvelle clé). Renvoyer tout l'objet à chaque cran de jauge les
relancerait pour rien. Le choix : [fiche 0038](../decisions/0038-parametres-sans-bouton-enregistrer.md).

La fenêtre des DA de test fait pareil avec son `update(morceau)`
([SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx)) ; un champ de texte y est enregistré quand on arrête
d'écrire (0,9 s).

### Changer de style recharge le hub

Les quatre styles ne sont pas la même interface : le hub doit se **recharger** pour en changer. Dans la page, c'est tout de suite
(`App.tsx` le voit dans les nouveaux réglages, enregistre ce qui attendait, puis recharge). Dans la fenêtre des DA de test, c'est
en la **fermant**.

### « Revenir au français »

Après un changement de langue, la langue d'avant reste proposée en haut de la liste, écrite dans **cette** langue
([languageBefore.ts](../../src/renderer/src/i18n/languageBefore.ts)). Elle est retenue même si l'on ferme la page, et quand on
essaie plusieurs langues de suite (moins de dix minutes entre deux), on garde la **première** : celle que le joueur comprend. La
page, la fenêtre des DA de test et le premier démarrage s'en servent.

### Ajouter un réglage

1. Son champ dans le type `Settings` ([types.ts](../../src/shared/types.ts)), et sa valeur de départ dans `DEFAULT_SETTINGS`
   ([settings.ts](../../src/main/settings.ts)).
2. **Un morceau de plus dans sa rubrique**, dans [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) : il est alors
   dans le volet, et dans la recherche.
3. **Son nom (`id`) dans `parts`**, en haut de [SettingsPage.tsx](../../src/renderer/src/fullpage/SettingsPage.tsx) : c'est là
   que la page range les réglages sous leurs petits titres. Oublié là, il se voit quand même, tout en bas de sa rubrique.
4. S'il compte aussi pour les DA de test : sa ligne (`SettingsItem`,
   [settingsItems.tsx](../../src/renderer/src/components/settingsItems.tsx)) dans leur fenêtre, dans `generalItems`,
   `appearanceItems`, `mouseItems`, `gamepadItems` ou `savesItems`.

Un morceau a une **sorte** (`kind`), qui dit comment il se règle :

| Sorte | Ce que c'est | Exemple |
| --- | --- | --- |
| `switch` | oui / non : toute la ligne est l'interrupteur | « Copier mes sauvegardes » |
| `turn` | une valeur qui tourne, avec gauche et droite | « Il bouge » |
| `slider` | une jauge | « Vitesse au stick » |
| `swatches` | des pastilles de couleur | « Couleur du fond » |
| `pictures` | des images à choisir (`films: true` : de petits films) | « Derrière les jeux » |
| `libraries`, `libraryOrder` | les bibliothèques, et leur ordre | |
| `field` | un texte à écrire (`secret: true` : caché, comme un mot de passe) | « Ma clé SteamGridDB » |
| `go` | mène à une autre page, ou à une fenêtre du hub | « Voir et changer les touches » |
| `inside` | une page de plus, ici même ([inside.tsx](../../src/renderer/src/panels/settings/inside.tsx)) | « Langue » |
| `live` | une ligne qui sait où en est quelque chose ([live.tsx](../../src/renderer/src/panels/settings/live.tsx)) | « Mises à jour » |

Il peut aussi avoir : `about` (une phrase dessous), `words` (d'autres mots pour le trouver), `when` (montré seulement dans ce cas),
`more: true` (« Pour les curieux »).

### La manette dans la fenêtre des DA de test

Les boutons passent d'abord par la fenêtre (`actionRef`, branché dans [AppConsole.tsx](../../src/renderer/src/AppConsole.tsx)) :
c'est elle qui sait si on est sur les rubriques, dans la liste ou dans une page. Dans la liste, on se déplace à la flèche vers
l'élément le plus proche ([focusNav.ts](../../src/renderer/src/input/focusNav.ts), `moveFocus` **sans** repli sur l'élément
suivant : sinon, gauche au bord d'une ligne sautait à la ligne d'avant au lieu de revenir aux rubriques).

### Le raccourci de fermeture forcée ([shortcuts.ts](../../src/main/shortcuts.ts))

`Ctrl+Alt+F4` par défaut. C'est un raccourci **global** : il marche même quand le jeu a la main. Il ferme le jeu en
cours de force (utile quand un jeu est figé). Si Windows refuse le raccourci (déjà pris par une autre appli, format
invalide), il n'est pas enregistré et l'ancien continue de marcher. Dans la page, l'ancien revient alors à l'écran, et la ligne
dit pourquoi (`useRefusal`, [settingsStore.ts](../../src/renderer/src/settingsStore.ts)).

## Pièges et choses à savoir

- **La clé SteamGridDB est facultative** : sans elle, les images viennent du
  [serveur des jaquettes](./serveur-des-jaquettes.md).

::: danger Ne jamais commiter settings.json
Il contient la **clé API SteamGridDB** personnelle. Il vit dans `%APPDATA%\Gamer Room\`, hors du projet, et le
`.gitignore` l'exclut aussi par sécurité.
:::

- **Deux fenêtres montrent les mêmes réglages** (le hub et le volet) : un réglage changé par le processus principal lui-même doit
  aussi partir par `settings:changed`, sinon la page montre l'ancienne valeur.
- L'interrupteur « Bande-annonce » (`showTrailers`) n'est **pas** dans les Paramètres mais dans la fiche d'un jeu ; leur volume
  est aux deux endroits (voir [Panneau de détails](./panneau-de-details.md)).
- **Ce qu'on met dans un menu** se choisit dans le menu lui-même (« Personnaliser »), où l'on voit le résultat à côté :
  `gameMenuLayout` pour le [menu en jeu](./menu-en-jeu.md), `hubMenu` pour [celui du hub](./etages-du-hub.md).
- Les réglages du bouton Xbox / PS changent aussi des réglages **de Windows et de Steam** : voir
  [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- Les réglages du **gyroscope** sont lus à l'**ouverture** du clavier virtuel : un changement compte à la prochaine
  ouverture du clavier (l'éteindre coupe aussi l'envoi du gyroscope par le processus principal).
- **Des réglages d'avant sont encore dans certains fichiers.** L'ancien `palette` (une seule palette pour les boutons et le fond)
  donne sa couleur aux boutons à la première ouverture (`colorsFromOldPalette` ; une palette inconnue donne Orange) ; la forme des
  fenêtres (`classicWindowForm`) et l'ancien menu en jeu (`classicOverlayLayout`) sont oubliés à la lecture. Une valeur inconnue
  redevient celle du départ.
- Une **jauge** n'est pas un champ de texte : ses flèches passent par la navigation, comme à la manette
  ([useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts)). Sinon Page↑ / Page↓ la faisaient sauter, au lieu de changer
  de page.
- La fenêtre de base ([Modal.tsx](../../src/renderer/src/components/Modal.tsx)) ne met pas le focus sur son premier
  bouton si le contenu l'a déjà posé dedans : en développement, React lance cet effet deux fois, et la rubrique
  choisie perdait la main.

## Pour aller plus loin

- Pourquoi une page, et des réglages rapides dans le volet : [décision 0075](../decisions/0075-un-volet-et-des-pages.md) ; pourquoi
  sans « Enregistrer » : [décision 0038](../decisions/0038-parametres-sans-bouton-enregistrer.md).
- [Les pages en plein écran](./pages-en-plein-ecran.md) · [Le carrousel et le fond du hub](./carrousel-et-fond.md) ·
  [Navigation](./navigation.md) · [Temps de jeu](./temps-de-jeu.md) · [Flawless Widescreen](./flawless-widescreen.md)
