# Paramètres

**Mots-clés :** réglages, options, settings, settings.json, clé API SteamGridDB, raccourci de fermeture forcée,
Ctrl+Alt+F4, démarrer en plein écran, son, volume, molette, manette, onglets, apparence, palette, couleurs, fond animé,
gyroscope, sensibilité du gyroscope, comptes, Spotify, Apple Music, se connecter, rubriques, sous-pages, lignes,
enregistrement automatique, sans bouton Enregistrer, carrousel, forme des fenêtres, menu en jeu, Le volet, Un seul trait,
langue, Language, animation de lancement

**Fichiers :**
[settings.ts](../../src/main/settings.ts) ·
[SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) ·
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
[GamerRoomAccount.tsx](../../src/renderer/src/components/GamerRoomAccount.tsx) ·
[FlawlessSettings.tsx](../../src/renderer/src/components/FlawlessSettings.tsx) ·
[shortcuts.ts](../../src/main/shortcuts.ts) ·
[scroll.ts](../../src/shared/scroll.ts) ·
[types.ts](../../src/shared/types.ts) ·
[SavesSettings.tsx](../../src/renderer/src/components/saves/SavesSettings.tsx) (rubrique Sauvegardes) ·
[LanguageSettings.tsx](../../src/renderer/src/components/LanguageSettings.tsx) (rubrique Langue)

## En une phrase

Les paramètres sont rangés dans `settings.json`, sur le PC de chacun. La fenêtre « Paramètres » (touche `P`, ou
« Paramètres » dans le bandeau du hub) est rangée comme les réglages d'une console : huit rubriques à gauche, une ligne
par réglage avec sa valeur, une petite page pour choisir. **Il n'y a pas de bouton « Enregistrer »** : chaque
changement est enregistré tout seul.

## Ce que voit le joueur

### La fenêtre

- **À gauche, les rubriques** : Général, Comptes, Apparence, Clavier / Souris, Manette, Bibliothèques,
  Sauvegardes, et tout en bas **Langue**, avec un globe et le mot « Language ». Celle sur laquelle on est s'affiche tout de suite à droite.
- **À droite, une ligne par réglage**, avec sa valeur actuelle en clair (« Carrousel : En 3D · en bas à gauche »).
  Une ligne avec `›` ouvre sa **page**, où l'on choisit. Un réglage oui / non est un **interrupteur**, directement
  dans la liste. Comptes et Bibliothèques montrent leur contenu tel quel.
- En bas, « ✓ Enregistré » s'affiche après chaque changement (ou ce qui n'a pas pu l'être, en rouge).
- La fenêtre garde **la même taille** quoi qu'on ouvre : son contenu défile. Dans la DA principale, elle a la forme
  choisie dans « Forme des fenêtres » (volet à droite, ou plein écran).

| À la manette | Au clavier | Ce que ça fait |
| --- | --- | --- |
| Haut / bas sur les rubriques | ↑ / ↓ | Change de rubrique (affichée tout de suite) |
| Droite ou A | → ou Entrée | Entre dans la liste (sur la dernière ligne ouverte de la rubrique) |
| A sur une ligne | Entrée | Ouvre sa page, ou bascule l'interrupteur |
| Gauche / droite sur une jauge | ← / → | Règle la jauge |
| B, ou gauche tout au bord | Échap, ou ← au bord | Revient d'un cran : page → liste → rubriques → fenêtre fermée |
| LB / RB | Page↑ / Page↓, Maj+Tab / Tab | Rubrique précédente / suivante |

### Les rubriques

| Rubrique | Réglages |
| --- | --- |
| **Général** | Clé API SteamGridDB · « Mes mails » : la messagerie de ce bouton (code reçu par mail pendant une connexion, voir [Panneau des fenêtres](./panneau-des-fenetres.md)) · raccourci pour forcer la fermeture du jeu · démarrer le hub en plein écran · « clic » du défilement et son volume · sons de l'interface (valider, retour, lancement…) et leur volume, voir [Son](./sortie-du-son.md) · compter le temps de jeu hors de Gamer Room · **Clips des 30 dernières secondes** (éteint au départ : Gamer Room filme la partie, voir [Les clips](./clips.md)) · Flawless Widescreen · « Revoir l'accueil de Gamer Room » (DA principale : rouvre le [premier démarrage](./premier-demarrage.md)) · « Vérifier les mises à jour » |
| **Comptes** | **Compte Gamer Room** (facultatif) : le créer, s'y connecter, mot de passe oublié ; connecté : nouveau mot de passe, nouveau code de secours, se déconnecter, effacer le compte (voir [Le compte Gamer Room](./compte-gamer-room.md)) · Spotify et Apple Music : « Ouvrir Spotify » / « Ouvrir Apple Music » ouvrent leur site dans Gamer Room, où on se connecte une fois ; la carte dit où on en est (« Apple Music est ouvert », « Connecté à Apple Music »). Rien n'est rangé dans `settings.json` : la connexion est gardée par le navigateur à part de Gamer Room (voir [Musique et vocal](./musique-et-vocal.md)) |
| **Apparence** | **Style du hub** : Gamer Room (original), Nouvelle DA (test), Cinéma (test) ou Pop (test) ; le hub change de style quand on **ferme** les Paramètres (il se recharge, voir [L'accueil](./accueil.md) et [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md)) · avec la DA d'origine : **Carrousel** (en 3D ou à plat, et sa place) et **Derrière le carrousel** (image animée, bande-annonce, image du jeu, jaquette floutée ou fond animé), voir [Le carrousel et le fond du hub](./carrousel-et-fond.md) ; **Animation de lancement** (Le trait, Lever de rideau, Le titre ou L'originale, avec un aperçu animé ; `launchAnimation`), voir [Les animations de lancement](./animations-de-lancement.md) ; ses **versions au choix**, une page chacune : « Forme des fenêtres » (Volet sur le côté ou Plein écran, `classicWindowForm`) voir [Apparence](./apparence.md#la-da-de-la-maquette), et « Menu en jeu » (Le volet, ou Un seul trait, plus minimaliste ; `gameMenu`), voir [Le menu en jeu](./menu-en-jeu.md) · le **fond de la DA** choisie, en cartes avec un aperçu (Nouvelle DA : Dégradé, Sombre ; Cinéma : Affiche, Affiche floue, Salle obscure ; Pop : Sombre, Blanc, Couleur, Dégradé ; réglages `consoleBackground`, `cinemaBackground`, `popBackground`) ; avec la DA d'origine, le **fond animé** : Lampe à lave, Bulles, Ondes, Encre, Aurore, Cosmos, Lucioles, Pénombre (`classicBackground`), avec son mouvement : Animé, Ralenti ou Fixe ; avec Cinéma, « Poussières de lumière » (Animé, Ralenti, Fixe) et l'interrupteur « Ambiance sonore » · **Couleurs**, une page à deux lignes : les **boutons** (« Normal », une couleur par sorte de bouton, ou une seule teinte ; `buttonColor`) et, avec la DA d'origine, le **fond animé** (« Couleurs du jeu » ou un fond fixe ; `backgroundColor`), avec une ligne d'exemples dessous, voir [Apparence](./apparence.md#les-couleurs). Tout se voit tout de suite |
| **Clavier / Souris** | « Molette » : sa vitesse et son accélération · « Glisser à la souris » et sa sensibilité |
| **Manette** | « Mes manettes » (ouvre la manette dessinée, voir [Mes manettes](./mes-manettes.md)) · « Défilement » : vitesse et accélération quand on maintient une direction · clavier virtuel : viser les touches en bougeant une manette PlayStation (gyroscope, `gyroKeyboard`, coché au départ) et sa sensibilité de 1 à 9 (`gyroSensitivity`, 5 = moyen), voir [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md) · bouton Xbox / PS · priorité de ce bouton sur la Game Bar et Steam |
| **Bibliothèques** | Les onglets à afficher au-dessus de l'étagère, et leur ordre (voir [Bibliothèques](./bibliotheques.md)) |
| **Sauvegardes** | Copie automatique à la fin d'une partie (`savesAuto`) · copies gardées par jeu : 5, 10, 20 ou 50 (`savesKept`) · « Copier tous les jeux maintenant » · où sont rangées les copies (et la liste des jeux copiés) · la liste de Ludusavi · « Comment ça marche ? » (voir [Sauvegardes](./sauvegardes.md)) |
| **Langue** | « Automatique » (la langue de Windows) ou une des 12 langues, chacune écrite dans sa langue (`language`). Après un changement, un bouton ramène à la langue d'avant (voir [Les langues](./langues.md)) |

## Comment ça marche

- [settings.ts](../../src/main/settings.ts) lit `settings.json` une fois, le garde en mémoire, et le réécrit à
  chaque changement.
- Les **valeurs par défaut** sont dans `DEFAULT_SETTINGS` : un paramètre ajouté dans une nouvelle version prend
  automatiquement sa valeur par défaut chez tout le monde.
- Pour **ajouter un paramètre** : son champ dans le type `Settings` ([types.ts](../../src/shared/types.ts)), sa valeur
  par défaut dans `DEFAULT_SETTINGS`, puis **sa ligne** dans la rubrique qui lui va : `generalItems`
  ([GeneralSettings.tsx](../../src/renderer/src/components/GeneralSettings.tsx)), `appearanceItems`
  ([AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx)), `mouseItems` ou
  `gamepadItems` ([InputSettings.tsx](../../src/renderer/src/components/InputSettings.tsx)). Une ligne est un
  `SettingsItem` ([settingsItems.tsx](../../src/renderer/src/components/settingsItems.tsx)) : une `page` (avec sa
  valeur en clair et ce qu'elle affiche), un `switch` (oui / non), une `action` (un bouton) ou un titre.

### Enregistré tout seul

Une rubrique change un réglage par `update(morceau)` ([SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx)) :

1. le réglage change tout de suite dans la fenêtre, et le hub l'applique (couleurs, carrousel, fond…) ;
2. 250 ms plus tard (plusieurs crans de jauge d'affilée = un seul envoi), **seulement ce qui a changé** part au
   processus principal (`saveSettings(morceau)`), qui l'écrit dans `settings.json` ;
3. « ✓ Enregistré » s'affiche, ou l'erreur (raccourci invalide, adresse de mail qui ne commence pas par `https://`).

Un **champ de texte** (clé SteamGridDB, raccourci, adresse de mail) n'est envoyé que quand on arrête d'écrire
(0,9 s), et une adresse de mail pas encore complète n'est pas envoyée du tout. En fermant la fenêtre, ce qui attend
encore est envoyé tout de suite. Le **style du hub** est enregistré aussi tout de suite, mais le hub ne change de
style qu'à la fermeture : il doit se recharger.

Pourquoi seulement le morceau qui a changé : certains réglages déclenchent quelque chose dans le processus principal
quand ils sont enregistrés (priorité du bouton Xbox / PS sur la Game Bar et Steam, suivi du temps de jeu hors de
l'appli, jaquettes manquantes à chercher après une nouvelle clé). Renvoyer tout l'objet à chaque cran de jauge les
relancerait pour rien. Le choix : [fiche 0038](../decisions/0038-parametres-sans-bouton-enregistrer.md).

### La manette dans la fenêtre

Les boutons passent d'abord par la fenêtre (`actionRef`, branché dans [App.tsx](../../src/renderer/src/App.tsx) et
[AppConsole.tsx](../../src/renderer/src/AppConsole.tsx)) : c'est elle qui sait si on est sur les rubriques, dans la
liste ou dans une page. Dans la liste, on se déplace à la flèche vers l'élément le plus proche
([focusNav.ts](../../src/renderer/src/input/focusNav.ts), `moveFocus` **sans** repli sur l'élément suivant : sinon,
gauche au bord d'une ligne sautait à la ligne d'avant au lieu de revenir aux rubriques).

### Le raccourci de fermeture forcée ([shortcuts.ts](../../src/main/shortcuts.ts))

`Ctrl+Alt+F4` par défaut. C'est un raccourci **global** : il marche même quand le jeu a la main. Il ferme le jeu en
cours de force (utile quand un jeu est figé). Si Windows refuse le raccourci (déjà pris par une autre appli, format
invalide), l'écran le dit.

## Pièges et choses à savoir

- **La clé SteamGridDB est facultative** : sans elle, les images viennent du
  [serveur des jaquettes](./serveur-des-jaquettes.md) (la ligne affiche « Facultative » au lieu de « À ajouter »).

::: danger Ne jamais commiter settings.json
Il contient la **clé API SteamGridDB** personnelle. Il vit dans `%APPDATA%\Gamer Room\`, hors du projet, et le
`.gitignore` l'exclut aussi par sécurité.
:::

- Deux paramètres ne sont **pas** dans cet écran mais dans la fiche d'un jeu : le volume des bandes-annonces
  (`trailerVolume`) et l'interrupteur « Bande-annonce » (`showTrailers`). Ils sont aussi enregistrés tout de suite
  (voir [Panneau de détails](./panneau-de-details.md)).
- **Ce qu'on met dans le menu en jeu** (`gameMenuLayout`) ne se règle pas ici mais dans le menu lui-même
  (« Personnaliser ») : on voit le résultat à côté. L'ancien réglage de ce menu (`classicOverlayLayout`) est oublié à la
  lecture du fichier.
- Les réglages du bouton Xbox / PS changent aussi des réglages **de Windows et de Steam** : voir
  [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- Les réglages du **gyroscope** sont lus à l'**ouverture** du clavier virtuel : un changement compte à la prochaine
  ouverture du clavier (décocher la case coupe aussi l'envoi du gyroscope par le processus principal).

- **L'ancien réglage `palette`** (une seule palette pour les boutons et le fond) n'est plus utilisé, mais il reste dans le
  fichier. À la première ouverture après la mise à jour, `settings.ts` en tire la couleur des boutons
  (`colorsFromOldPalette` ; une palette inconnue donne Orange). Une couleur inconnue redevient celle du départ.
- **Plus d'aperçu annulé à la fermeture** : avant, les couleurs ou le fond changés sans « Enregistrer » revenaient
  en arrière en fermant. Maintenant, ce qu'on voit est ce qui est gardé.
- Une **jauge** n'est pas un champ de texte : ses flèches passent par la navigation des fenêtres, comme à la manette
  ([useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts)). Sinon Page↑ / Page↓ faisaient sauter la jauge au
  lieu de changer de rubrique.
- La fenêtre de base ([Modal.tsx](../../src/renderer/src/components/Modal.tsx)) ne met pas le focus sur son premier
  bouton si le contenu l'a déjà posé dedans : en développement, React lance cet effet deux fois, et la rubrique
  choisie perdait la main.

## Pour aller plus loin

- [Le carrousel et le fond du hub](./carrousel-et-fond.md) · [Navigation](./navigation.md) · [Temps de jeu](./temps-de-jeu.md) · [Flawless Widescreen](./flawless-widescreen.md)
