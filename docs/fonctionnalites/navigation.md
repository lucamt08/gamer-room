# Navigation : clavier, souris, manette

**Mots-clés :** touches, raccourcis clavier, boutons de la manette, Xbox, PlayStation, DualSense, molette,
défilement, scroll, glisser, drag, élan, inertie, vitesse, accélération, flèches, Gamepad API, manette en double,
LB, RB, LT, RT, gâchettes, Tab, stick droit, curseur caché, souris invisible

**Fichiers :**
[actions.ts](../../src/renderer/src/input/actions.ts) ·
[useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts) ·
[useGamepad.ts](../../src/renderer/src/input/useGamepad.ts) ·
[pointerVisibility.ts](../../src/renderer/src/input/pointerVisibility.ts) ·
[padMode.ts](../../src/main/padMode.ts) ·
[focusNav.ts](../../src/renderer/src/input/focusNav.ts) ·
[useWheelScroll.ts](../../src/renderer/src/input/useWheelScroll.ts) ·
[useDragScroll.ts](../../src/renderer/src/input/useDragScroll.ts) ·
[useMomentum.ts](../../src/renderer/src/input/useMomentum.ts) ·
[scroll.ts](../../src/shared/scroll.ts) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

Le clavier et la manette sont traduits en une même liste d'**actions** (« gauche », « confirmer », « retour »…) :
le reste de l'interface ne réagit qu'à ces actions, sans savoir d'où elles viennent.

## Les commandes

| Action | Clavier | Manette Xbox | Manette PlayStation |
| --- | --- | --- | --- |
| Se déplacer | Flèches | Croix directionnelle / stick gauche | Croix directionnelle / stick gauche |
| Confirmer (Jouer) | `Entrée` | A | Croix |
| Retour / fermer | `Échap` | B | Rond |
| Jaquette | `C` | X | Carré |
| Modifier | `E` | Y | Triangle |
| Détails du jeu | `I` | View | Share |
| Bibliothèque précédente / suivante | `Maj+Tab` / `Tab` (ou `Page↑` / `Page↓`) | LB / RB | L1 / R1 |
| Mur de jaquettes (dézoomer / rezoomer) | `Z` (ou `Ctrl` + molette) | LT / RT | L2 / R2 |
| Lettre précédente / suivante (mur) | Taper la lettre | Stick droit haut / bas | Stick droit haut / bas |
| Ajouter un jeu | `A` | — | — |
| Paramètres | `P` | Start | Options |
| Barre du haut (Rechercher, + Jeux de ce PC…) | `↑` depuis l'étagère | Haut | Haut |
| Rechercher un jeu | `Ctrl+F` | Clic du stick gauche (L3) | L3 |
| Compteur FPS | `F3` | — | — |
| Plein écran du hub | `F11` | — | — |

Les bibliothèques et le mur de jaquettes ont leur page : [Bibliothèques](./bibliotheques.md),
[Mur de jaquettes](./mur-de-jaquettes.md).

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
  répète après 350 ms, de plus en plus vite si l'accélération est activée.
- **Dans une fenêtre** (Modifier, Paramètres…) : [focusNav.ts](../../src/renderer/src/input/focusNav.ts) va à
  l'élément le plus proche dans la direction poussée (navigation spatiale) et « clique » sur celui qui a le focus.
  Sur un curseur ou une liste déroulante, gauche/droite changent sa valeur ; sur un champ de texte, A ouvre le
  clavier virtuel ; LB / RB changent d'onglet. On peut donc tout faire à la manette, sans souris : voir
  [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md).
- **La molette** : chaque cran compte, toujours de la même façon. La vitesse (5 niveaux, de « 1 jeu / 3 crans » à
  « 3 jeux / cran ») et l'accélération se règlent dans les Paramètres.
- **La souris disparaît à la manette** ([pointerVisibility.ts](../../src/renderer/src/input/pointerVisibility.ts)) et
  revient dès qu'on bouge la vraie souris. Ce « mode manette » est **partagé** entre toutes les fenêtres de Gamer
  Room ([padMode.ts](../../src/main/padMode.ts)) : le hub, le rideau (écran de chargement, « Retour à Gamer
  Room… »), le menu en jeu. Avant, chaque fenêtre avait le sien : à la manette dans le hub, la souris réapparaissait
  sur le rideau pendant les chargements.
- **Le glisser** : on clique, on maintient et on déplace la souris. Moins de 8 pixels = un simple clic.
- **L'élan** ([useMomentum.ts](../../src/renderer/src/input/useMomentum.ts)) : un glisser rapide puis lâché fait
  continuer l'étagère en ralentissant, puis elle s'arrête **pile sur un jeu**. Un glisser lent et précis ne glisse pas.

Les réglages de défilement (molette, glisser, manette, son) et leurs valeurs par défaut sont dans
[scroll.ts](../../src/shared/scroll.ts).

## Pièges et choses à savoir

- **Une manette qui compte double** : une manette PlayStation peut apparaître deux fois (lue directement + la
  manette Xbox « virtuelle » créée par Steam Input). `useGamepad.ts` n'écoute que les manettes de disposition
  « standard » quand il y en a.
- **Pas d'« Annuler » à la manette sur l'écran de chargement** : un appui par erreur sur B fermerait le jeu en plein
  démarrage (le bouton reste cliquable à la souris).
- Pendant qu'on écrit dans une zone de texte, les touches du clavier ne déclenchent pas d'action.

## Pour aller plus loin

- [L'étagère 3D](./etagere-3d.md) · [Paramètres](./parametres.md)
