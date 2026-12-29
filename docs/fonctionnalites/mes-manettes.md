# Mes manettes (la manette dessinée et ses touches)

**Mots-clés :** manette, mes manettes, remappage, remapper, changer les touches, boutons, dessin de la manette,
modèle, DualSense, DualShock 4, PS5, PS4, Xbox, Switch Pro, GameSir, VID, PID, XInput, arbre des appareils,
famille de manette, légendes

**Fichiers :**
[ControllerMenu.tsx](../../src/renderer/src/components/ControllerMenu.tsx) ·
[controllerMenu.css](../../src/renderer/src/components/controllerMenu.css) ·
[ControllerArt.tsx](../../src/renderer/src/controllers/ControllerArt.tsx) ·
[controllerFamily.ts](../../src/renderer/src/controllers/controllerFamily.ts) ·
[identify.ts](../../src/renderer/src/controllers/identify.ts) ·
[padRemap.ts](../../src/renderer/src/input/padRemap.ts) ·
[PadGlyph.tsx](../../src/renderer/src/components/PadGlyph.tsx) ·
[useGamepad.ts](../../src/renderer/src/input/useGamepad.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) (`listGameControllers`) ·
[ipc.ts](../../src/main/ipc.ts)

## En une phrase

La fenêtre **« Mes manettes »** montre un dessin de la manette branchée (le bon modèle : PS5, PS4, Xbox ou
Switch Pro), avec son vrai nom (« GameSir G7 Pro »), allume ses boutons quand on appuie dessus, et permet de
changer ce que fait chaque bouton **dans Gamer Room**.

## Ce que voit le joueur

- **Où la trouver** : [Paramètres](./parametres.md) → Manette → « Voir et changer les touches ». Aussi : le nombre de manettes, sur
  la ligne « Ce PC » du [menu sous le hub](./etages-du-hub.md) (si on l'a ajoutée). Dans les
  [trois DA de test](./da-cinema-et-pop.md) : une tuile de l'accueil, et le bouton en haut de Paramètres → Manette.
- **Le dessin** : celui de la famille de la manette. Une manette d'une autre marque qui a les boutons d'une
  manette Xbox (ex. GameSir G7 Pro) est dessinée façon Xbox, avec son vrai nom écrit dessous et son type de
  connexion (USB ou Bluetooth).
- **En direct** : chaque bouton enfoncé s'allume sur le dessin, les gâchettes se remplissent, les sticks bougent,
  et la ligne du bouton s'allume dans la liste.
- **Plusieurs manettes** : un onglet par manette (LB / RB pour passer de l'une à l'autre).
- **Changer une touche** : dans la liste, chaque bouton a une liste déroulante (gauche / droite à la manette) :
  Valider, Retour / fermer, Le menu à gauche de l'écran (le [volet](./menu-en-jeu.md)), Rechercher un jeu, Fiche du jeu, Page de
  gauche (Carnet), Page de droite (Magasin), Vue d'ensemble (le mur de jaquettes, qui n'a plus de bouton d'origine)… ou Rien. Le
  bouton choisi est mis en avant sur le dessin.
  Un petit point devant son nom = il ne fait plus son rôle d'origine. « Remettre les touches d'origine » annule tout.
- **Les légendes suivent** : si « Valider » est passé sur un autre bouton, les légendes en bas de l'écran
  dessinent CE bouton.

## Comment ça marche

```mermaid
flowchart LR
  W["Windows : arbre des appareils<br/>(windowManager.listGameControllers)"] -->|vrai nom, VID / PID| M["ControllerMenu.tsx"]
  G["readGamepads()<br/>(Chromium + manettes PS relayées)"] -->|boutons, sticks| M
  M -->|identify.ts| F["famille + modèle"]
  F --> A["ControllerArt.tsx<br/>(le dessin)"]
  M -->|choix du joueur| S["réglages : padRemap"]
  S -->|diffusé à toutes les fenêtres| R["padRemap.ts"]
  R --> U["useGamepad.ts : action de chaque bouton"]
  R --> P["PadGlyph.tsx : icônes des légendes"]
```

1. **Le vrai modèle** : Windows range les appareils en arbre. Une GameSir G7 Pro, c'est l'appareil USB
   `USB\VID_3537&PID_105E` ; en dessous, son pilote crée une manette « Xbox » (pour XInput) puis un
   périphérique HID. `listGameControllers` part de chaque manette XInput et de chaque manette Sony (054C) ou
   Nintendo (057E), remonte jusqu'à l'appareil lui-même et lit le nom qu'il donne de lui-même (« GameSir-G7 Pro »).
   En Bluetooth, le « service » de la manette n'est pas sous l'appareil mais à côté : on le retrouve par son
   adresse Bluetooth (fin de l'identifiant). Les noms donnés par défaut (« Périphérique Bluetooth »…) sont ignorés.
2. **La famille** (`identify.ts`) : manette PlayStation relayée par le main (nom « DualSense (…) » ou « DualShock 4
   (…) ») ; sinon les numéros « Vendor / Product » que Chromium écrit dans le nom ; sinon (XInput) : Xbox.
3. **Le lien entre les deux** : par numéros de marque et de modèle quand Chromium les donne, sinon par famille,
   dans l'ordre.
4. **Le remappage** : `padRemap` dans `settings.json`, par famille (« dualsense », « xbox »…), seulement les
   boutons changés. `useGamepad.ts` demande à `actionFor(famille, bouton)` ce que fait chaque bouton. Le main
   diffuse les changements à toutes les fenêtres (`padRemapChanged`) : le menu en jeu et le rideau les prennent
   tout de suite.

## Pièges et choses à savoir

- **Seulement dans Gamer Room.** Dans les jeux, la manette garde ses boutons normaux. Remapper dans les jeux
  demanderait une fausse manette (ViGEm) ET de cacher la vraie au jeu (un 2e pilote, HidHide), sinon le jeu voit
  deux manettes : écarté pour l'instant (choix d'Isaac, 16/12/2026).
- **Ce que le remappage ne change pas** : le bouton central (Xbox / PS / Home), lu par le processus principal
  (`guideButton.ts`) ; la manette dans le panneau des fenêtres des autres programmes (`panelGamepad.ts`, lue par le
  main elle aussi).
- **« Valider » et « Retour » doivent rester sur au moins un bouton** : sinon plus moyen de se servir de la
  manette. Le menu refuse le changement et le dit.
- **Plusieurs manettes XInput** : XInput ne dit pas quel appareil est derrière chaque emplacement. Avec une seule
  manette façon Xbox, le nom est forcément le bon ; avec plusieurs, l'ordre des noms peut être faux.
- **Les logos** : les boutons centraux portent les vrais logos (Xbox, PS, la maison du Home de Nintendo), avec leurs
  tracés exacts (repris des fichiers vectoriels de Wikimedia Commons ; la maison est dessinée à la main). C'est la SEULE
  exception à la règle « pas de logo » des DA ([fiche 0024](../decisions/0024-da-inspirees-des-consoles.md)) : ils servent à
  reconnaître la manette, pas à décorer l'appli.

## Les dessins

Une première version, dessinée « à l'œil », donnait des manettes en forme de patate (remarque d'Isaac). Les
dessins actuels sont **relevés sur de vraies photos** de face (Wikimedia Commons, le nom de chaque photo est en haut
de son fichier dans `controllers/art/`) :

1. Le navigateur sépare la manette du fond de la photo, pixel par pixel (la couleur du fond, ou « tout ce qui
   n'est pas bleu » pour une photo sur un tissu bleu), et suit son bord.
2. Une photo est souvent prise un peu de biais : on fait la moyenne des côtés gauche et droit (une manette est
   symétrique), ou on ne garde que le côté complet si la photo en coupe un.
3. On garde une trentaine de points de la moitié GAUCHE ; `smoothSymmetricPath` (`artParts.tsx`) calcule la
   moitié droite en miroir et fait passer une courbe douce par tous les points.
4. La place de chaque bouton est lue sur une grille posée sur la photo.

Le style « illustration » (contour épais à l'encre autour de la manette et de chaque pièce, couleurs franches)
vient d'une image montrée par Isaac ; l'encre est `--ca-ink` (`controllerArt.css`). Derrière la manette, immobile (choix
d'Isaac), une lumière douce (`.cm-spot` ; dans les DA de test, tout un cadre éclairé, `.cm-stage`) : sur un fond sombre, son
contour noir ne se verrait pas. Contour volontairement fin : trop épais, il déformait les manettes.

## Pour aller plus loin

- [Navigation : clavier, souris, manette](./navigation.md) : comment les boutons deviennent des actions.
- [Fiche 0030](../decisions/0030-manettes-playstation-relayees-par-le-main.md) : pourquoi les manettes PlayStation
  passent par le processus principal.
