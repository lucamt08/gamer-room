# Navigation : clavier, souris, manette

**Mots-clés :** touches, raccourcis clavier, boutons de la manette, Xbox, PlayStation, DualSense, molette,
défilement, scroll, glisser, drag, élan, inertie, vitesse, accélération, flèches, Gamepad API, manette en double,
LB, RB, LT, RT, gâchettes, Tab, stick droit, curseur caché, souris invisible, légende, aide des contrôles,
icônes de boutons, menu sous le hub, étages du hub, volet, touche M, bouton Menu, bouton ☰, Start, Options, F11, plein écran,
mode manette, lisibilité, contraste, manette pas détectée, manette invisible, DualShock 4, Bluetooth, mode complet,
rapport HID, relais des manettes

**Fichiers :**
[actions.ts](../../src/renderer/src/input/actions.ts) ·
[useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts) ·
[useGamepad.ts](../../src/renderer/src/input/useGamepad.ts) ·
[relayedPads.ts](../../src/renderer/src/input/relayedPads.ts) ·
[padRelay.ts](../../src/main/padRelay.ts) ·
[pointerVisibility.ts](../../src/renderer/src/input/pointerVisibility.ts) ·
[inputMode.ts](../../src/renderer/src/input/inputMode.ts) ·
[ControlHints.tsx](../../src/renderer/src/components/ControlHints.tsx) ·
[WordTabs.tsx](../../src/renderer/src/components/wordTabs/WordTabs.tsx) ·
[PadGlyph.tsx](../../src/renderer/src/components/PadGlyph.tsx) ·
[HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) ·
[padMode.ts](../../src/main/padMode.ts) ·
[focusNav.ts](../../src/renderer/src/input/focusNav.ts) ·
[useWheelScroll.ts](../../src/renderer/src/input/useWheelScroll.ts) ·
[useDragScroll.ts](../../src/renderer/src/input/useDragScroll.ts) ·
[useMomentum.ts](../../src/renderer/src/input/useMomentum.ts) ·
[scroll.ts](../../src/shared/scroll.ts) ·
[GameFooter.tsx](../../src/renderer/src/components/GameFooter.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

Le clavier et la manette sont traduits en une même liste d'**actions** (« gauche », « confirmer », « retour »…) :
le reste de l'interface ne réagit qu'à ces actions, sans savoir d'où elles viennent.

## Les commandes

| Action | Clavier | Manette Xbox | Manette PlayStation |
| --- | --- | --- | --- |
| Se déplacer | Flèches | Croix directionnelle / stick gauche | Croix directionnelle / stick gauche |
| Confirmer (Jouer : 1er appui = [avant-lancement](./avant-lancement.md), 2e appui lance) | `Entrée` | A | Croix |
| Retour / fermer | `Échap` | B | Rond |
| Jaquette | `C` | X | Carré |
| [Réglages du jeu](./gerer-la-bibliotheque.md) choisi (dans le menu sous le hub : « Personnaliser ») | `E` | Y | Triangle |
| Détails du jeu | `I` | View | Share |
| Bibliothèque précédente / suivante (dans le menu sous le hub : ligne d'avant / d'après ; dans une [page](./pages-en-plein-ecran.md) : la page d'à côté) | `Maj+Tab` / `Tab` (ou `Page↑` / `Page↓`), ou la molette sur la rangée | LB / RB | L1 / R1 |
| Page de gauche (Carnet) / de droite (Magasin), voir [Les pages du hub](./pages-du-hub.md) | `Ctrl+←` / `Ctrl+→`, ou les onglets en haut | LT / RT | L2 / R2 |
| Mur de jaquettes (dézoomer / rezoomer) | `Z` (ou `Ctrl` + molette) | — (à choisir dans [Mes manettes](./mes-manettes.md)) | — |
| Lettre précédente / suivante (mur) | Taper la lettre | Stick droit haut / bas | Stick droit haut / bas |
| [Ajouter un jeu à la main](./ajouter-un-jeu-a-la-main.md) (choisir son .exe) | `A` | — | — |
| [Le volet](./menu-en-jeu.md), à gauche : ce qui se fait à la volée | `M`, ou le bouton ☰ en haut à gauche | Menu ☰ (Start), ou appui long sur le bouton Xbox | Options, ou appui long sur le bouton PS |
| [Menu sous le hub](./etages-du-hub.md) (au départ : Ce jeu, Musique, Amis) | `↓`, la poignée en bas au milieu (un clic, ou la molette vers le bas dessus), ou un coup de souris vers le haut sur l'étagère ; dedans, la molette change de ligne | Stick / croix vers le bas | Bas |
| Bandeau du haut (Rechercher, Musique, Amis, Son, Paramètres) | `↑` depuis l'étagère, ou un clic sur un mot | Stick / croix vers le haut | Haut |
| Paramètres | `P` | Haut → Paramètres | Haut → Paramètres |
| Rechercher un jeu | `Ctrl+F` | Clic du stick gauche (L3) | L3 |
| Compteur FPS | `F3` | — | — |
| Plein écran du hub | `F11`, ou Paramètres → Appli → « Plein écran » | Le même réglage | Le même réglage |

Les bibliothèques et le mur de jaquettes ont leur page : [Bibliothèques](./bibliotheques.md),
[Mur de jaquettes](./mur-de-jaquettes.md). (Dans le mur, `M` et `A` restent des lettres : elles vont aux jeux qui commencent par
elles.)

## Légende des contrôles, bandeau et menus

- **Une légende à la manette seulement** ([inputMode.ts](../../src/renderer/src/input/inputMode.ts)) : un bouton de
  manette → on est « à la manette » ; la vraie souris ou une vraie touche → « au clavier ». La légende
  ([ControlHints.tsx](../../src/renderer/src/components/ControlHints.tsx)), en bas à droite, ne se montre qu'à la
  manette, avec seulement les boutons utiles à l'écran actuel (étagère, menu sous le hub, bandeau, vue d'ensemble, fiche du jeu,
  mode sélection, partie en cours).
- **À la souris et au clavier, aucune touche n'est écrite** ([décision 0058](../decisions/0058-haut-du-hub-en-quatre-mots.md)) :
  tout se voit et se clique, et les touches du tableau marchent toujours. Quelques-unes restent écrites, là où elles
  évitent de rester bloqué ou là où on vient les apprendre : `Échap` pour fermer la fenêtre d'un launcher, `Entrée` pour
  « Afficher le launcher » pendant un lancement ou pour chercher une radio, et les explications des Paramètres.
- **Pas de lettres pour la manette** : A, B, Croix, Rond… changent selon la marque. [PadGlyph.tsx](../../src/renderer/src/components/PadGlyph.tsx)
  dessine tout un groupe (4 boutons en losange, croix directionnelle, les deux sticks, boutons du dessus, boutons du
  milieu) et **allume** celui à presser. Le même dessin sert partout : hub, menu en jeu, panneau des fenêtres,
  clavier virtuel, Rechercher, lecteur d'articles.
- **La barre du haut** : à gauche, le bouton ☰, qui ouvre [le volet](./menu-en-jeu.md), comme le bouton Menu de la manette et la
  touche `M` ; à droite, le **bandeau** : Rechercher, Musique, Amis, Son, Paramètres. Chaque mot ouvre sa
  [page en plein écran](./pages-en-plein-ecran.md).
- **Le hub est une croix** : gauche / droite choisissent un jeu, **haut** allume le bandeau, **bas** descend dans le menu sous le
  hub (Ce jeu, Musique, Amis, et ce qu'on y a ajouté ; « Ta partie » devant, pendant une partie). Voir
  [Le menu sous le hub et le bandeau](./etages-du-hub.md).
- **À la manette, le hub se simplifie** : le bouton ☰ du haut s'efface, le
  bandeau n'est plus qu'une rangée d'icônes discrètes. Tout passe par les boutons (voir le tableau) et par la croix.
  Dès qu'on reprend la souris, le bouton ☰ et les noms du bandeau réapparaissent.
- **Sous le jeu, un seul bouton : « Jouer »** (ou « Installer », « Reprendre le jeu »), le même à la souris et à la manette,
  puis une ligne d'infos ([décision 0055](../decisions/0055-boutons-sans-boite.md)). Les infos, les réglages du jeu et la jaquette
  ont leur touche et leur bouton de manette (voir le tableau), et sont dans la [fiche du jeu](./panneau-de-details.md).
  Le tout reste loin du bord de l'écran (environ 11 % de sa hauteur).
- **Lisibilité sur la lave** : les mots du haut (bibliothèques, pages) et les petits textes (temps de jeu, nombre de
  jeux) ont une ombre sombre sous les lettres, sans boîte derrière eux ; sur le mur de jaquettes, ils sont plus clairs.

Pourquoi ce choix : [décision 0018](../decisions/0018-menu-rapide-a-la-manette.md) (icônes de boutons, légende),
[décision 0058](../decisions/0058-haut-du-hub-en-quatre-mots.md) (plus de touches écrites) et
[décision 0075](../decisions/0075-un-volet-et-des-pages.md) (le volet pour la volée, une page pour chaque chose).

Le bouton **Xbox / PS** a un rôle à part (ouvrir le hub, menu en jeu) : voir
[Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).

## Comment ça marche

```mermaid
flowchart LR
    K["Clavier<br/>useKeyboard.ts"] --> A["Action<br/>(ex. « left »)"]
    G["Manette<br/>useGamepad.ts"] --> A
    A --> APP["App.tsx<br/>décide quoi faire"]
    APP --> S["Étagère"]
    APP --> M["Fenêtre ouverte<br/>(focusNav.ts)"]
    W["Molette / glisser<br/>useWheelScroll, useDragScroll"] --> MO["Élan<br/>useMomentum.ts"] --> S
```

- **La manette** : Chromium ne prévient pas quand on appuie sur un bouton. [useGamepad.ts](../../src/renderer/src/input/useGamepad.ts)
  interroge donc les manettes environ 60 fois par seconde et repère les changements. Une direction maintenue se
  répète après 350 ms, de plus en plus vite si l'accélération est activée. Les manettes ne sont jamais lues avec
  `navigator.getGamepads()` directement, mais avec `readGamepads()` ([relayedPads.ts](../../src/renderer/src/input/relayedPads.ts)),
  qui ajoute les manettes PlayStation lues par le processus principal (voir juste en dessous).
- **Dans une page ou une fenêtre** (Paramètres, Rechercher, Ajouter un jeu…) :
  [focusNav.ts](../../src/renderer/src/input/focusNav.ts) va à l'élément le plus proche dans la direction poussée
  (navigation spatiale) et « clique » sur celui qui a le focus. Sur un curseur ou une liste déroulante, gauche/droite
  changent sa valeur ; sur un champ de texte, A ouvre le clavier virtuel ; LB / RB changent d'onglet (dans une page : de
  page). On peut donc tout faire à la manette, sans souris : voir
  [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md).
- **La molette** : chaque cran compte, toujours de la même façon. La vitesse (5 niveaux, d'un jeu tous les 3 crans à
  3 jeux par cran) et l'accélération se règlent dans Paramètres → Manette, avec le glisser et la vitesse du stick.
- **La souris disparaît à la manette** ([pointerVisibility.ts](../../src/renderer/src/input/pointerVisibility.ts)) et
  revient dès qu'on bouge la vraie souris. Ce « mode manette » est **partagé** entre toutes les fenêtres de Gamer
  Room ([padMode.ts](../../src/main/padMode.ts)) : le hub, le rideau (écran de chargement, « Retour à Gamer
  Room… »), le menu en jeu. Avant, chaque fenêtre avait le sien : à la manette dans le hub, la souris réapparaissait
  sur le rideau pendant les chargements.
- **Le glisser** : on clique, on maintient et on déplace la souris. Moins de 8 pixels = un simple clic. Vers le
  **haut** (plus que de côté), ce n'est pas un glisser de l'étagère : c'est un coup qui fait venir le
  [menu sous le hub](./etages-du-hub.md).
- **Un clic sur le jeu du centre** fait comme `Entrée` : l'[avant-lancement](./avant-lancement.md) (pas la grande
  fiche, qui est à un clic sur « Infos »). Un clic sur un jeu de côté le met au centre.
- **L'élan** ([useMomentum.ts](../../src/renderer/src/input/useMomentum.ts)) : un glisser rapide puis lâché fait
  continuer l'étagère en ralentissant, puis elle s'arrête **pile sur un jeu**. Un glisser lent et précis ne glisse pas.

Les réglages de défilement (molette, glisser, manette, son) et leurs valeurs par défaut sont dans
[scroll.ts](../../src/shared/scroll.ts).

### Les manettes PlayStation passent par le processus principal

L'interface (Chromium) lit les manettes avec la Gamepad API. Pour une DualSense ou une DualShock 4, ça ne suffit pas
toujours, alors le **processus principal** les lit lui-même et les **relaie** à toutes les fenêtres de Gamer Room :

```mermaid
flowchart LR
    PS["DualSense / DualShock 4"] --> GP["gamepads.ts + windowManager.ts<br/>(lecture HID)"]
    GP --> RL["padRelay.ts<br/>canal IPC « sonyPads »"]
    RL --> RP["relayedPads.ts<br/>readGamepads()"]
    CH["Gamepad API de Chromium<br/>(Xbox, autres manettes)"] --> RP
    RP --> UG["useGamepad.ts, écran de lancement…"]
```

- **Pourquoi ?** Une manette PlayStation envoie en continu des « rapports » (petits paquets de données, voir le
  [glossaire](../glossaire.md#rapport-hid-et-mode-complet)). En Bluetooth, elle commence par des rapports « simples ».
  Dès qu'un programme lui demande ses données d'étalonnage (Steam, un jeu comme Zelda, ou Gamer Room pour le
  [gyroscope du clavier virtuel](./recherche-et-clavier-virtuel.md)), elle passe en rapports « complets »
  (numéro 0x31 pour la DualSense, 0x11 pour la DualShock 4), avec le gyroscope. **Chromium ne les comprend pas** : la
  manette disparaissait complètement du hub. Constaté le 16/12/2026 chez Isaac : après une partie de Zelda,
  `navigator.getGamepads()` était vide alors que la manette envoyait bien ses appuis.
- **Le processus principal**, lui, lisait déjà les manettes PlayStation en direct (pour le
  [bouton PS](./bouton-xbox-ps-et-menu-en-jeu.md)), dans les deux « langues ».
  [padRelay.ts](../../src/main/padRelay.ts) les envoie aux fenêtres environ 60 fois par seconde **seulement quand
  quelque chose change** (sticks arrondis, pour ne pas envoyer chaque tremblement), et renvoie la liste chaque seconde
  pour qu'une fenêtre tout juste ouverte la reçoive aussi.
- Elles arrivent dans la disposition « standard » de la Gamepad API (type `RelayedPad` de
  [types.ts](../../src/shared/types.ts) : 0 = Croix, 1 = Rond… comme une manette Xbox dans Chromium), avec en plus
  Create / Share, L3, R3, le pavé tactile et les gâchettes progressives. Le reste de l'interface ne voit pas la
  différence.
- **Pas de double appui** : en USB, Chromium comprend la manette ET le main la relaie. Dès que le main en relaie au
  moins une, `readGamepads()` ignore donc les manettes Sony de Chromium (celles dont le nom contient
  « Vendor: 054c », le numéro de Sony).

Pourquoi ce choix plutôt qu'un autre : [décision 0030](../decisions/0030-manettes-playstation-relayees-par-le-main.md).

## Pièges et choses à savoir

- **Clavier russe** (ou tout alphabet non latin) : la touche `E` y donne « у », et plus aucun raccourci à lettre ne
  marchait. On lit alors la **place** de la touche (`event.code`, `keyOf` dans
  [useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts)).
- **Une manette qui compte double** : une manette PlayStation peut apparaître deux fois (lue directement + la
  manette Xbox « virtuelle » créée par Steam Input). `useGamepad.ts` n'écoute que les manettes de disposition
  « standard » quand il y en a.
- **Toujours `readGamepads()`, jamais `navigator.getGamepads()`** dans un nouveau code de l'interface : sinon une
  DualSense en Bluetooth passée en mode complet (après Steam ou un jeu) redevient invisible à cet endroit.
- **Sur l'écran de chargement, B n'annule que tant qu'il n'y a rien à perdre** : un launcher attend le joueur, le jeu se met à
  jour (la mise à jour, elle, continue), ou il est trop long à démarrer. Avec une
  [animation au choix](./animations-de-lancement.md), B annule aussi pendant qu'elle joue dans le hub. Une fois le jeu en train
  de charger, B ne fait rien : un appui par erreur le fermerait en plein démarrage. Le bouton « Annuler » reste cliquable à la
  souris. Voir [Quand le lancement attend le joueur](./lancement-bloque.md).
- **Une carte qui se soulève** quand on la choisit (`transform: translateY(-3px)`, cartes des Nouveautés et du
  Magasin) faussait la navigation spatiale : vue d'elle, ses voisines semblaient « plus bas », et bas allait à gauche.
  `nearest` ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)) compare donc les places **au repos**
  (`restingRect` retire le déplacement du `transform`).
- **Stick droit dans une fenêtre** : il envoie `prevLetter` / `nextLetter` (lettre d'avant / d'après dans le mur de
  jaquettes). Une fenêtre peut s'en servir pour faire défiler (le Magasin, voir [Magasin](./magasin.md)).
- Pendant qu'on écrit dans une zone de texte, les touches du clavier ne déclenchent pas d'action.
- **Une nouvelle légende** passe toujours par `ControlHints`, avec son bouton de manette (`pad`) ; `keys` note la touche
  du clavier qui fait la même chose, sans jamais l'afficher. Jamais de `<kbd>` écrit à la main. `ControlKey` (la touche
  ou l'icône DANS un bouton) est réservé aux endroits où le joueur pourrait rester bloqué.
- Le passage « au clavier » ignore les touches tapées par le clavier virtuel (`isTrusted`) : sinon la légende
  disparaîtrait à chaque lettre tapée à la manette.
- ⚠️ **Donner le focus : toujours `focusOptions()`** (`focusNav.ts`), jamais `el.focus()` tout seul. À la manette,
  il demande à Chromium de dessiner le cadre de sélection (`focusVisible: true`). Sans lui, après un clic de souris,
  Chromium ne dessine plus le cadre (`:focus-visible`) jusqu'à la prochaine touche du clavier : la manette déplaçait
  une sélection **invisible**, et Isaac croyait que « la manette ne répond plus » (après les Paramètres ouverts
  depuis le bandeau, 17/12/2026). Le mode actuel hors de React : `getInputMode()` (`inputMode.ts`).

## Pour aller plus loin

- [Les pages en plein écran](./pages-en-plein-ecran.md) (s'y déplacer, « Retour ») ·
  [Le menu en jeu, et le volet du hub](./menu-en-jeu.md)
- [L'étagère 3D](./etagere-3d.md) · [Paramètres](./parametres.md) ·
  [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md) (gyroscope) ·
  [Décision 0030 : manettes PlayStation relayées par le main](../decisions/0030-manettes-playstation-relayees-par-le-main.md)
