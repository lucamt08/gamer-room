# Paramètres

**Mots-clés :** réglages, options, settings, settings.json, clé API SteamGridDB, raccourci de fermeture forcée,
Ctrl+Alt+F4, démarrer en plein écran, son, volume, molette, manette, onglets, apparence, palette, fond animé,
gyroscope, sensibilité du gyroscope, comptes, Spotify, Apple Music, se connecter

**Fichiers :**
[settings.ts](../../src/main/settings.ts) ·
[SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) ·
[AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx) ·
[SettingSlider.tsx](../../src/renderer/src/components/SettingSlider.tsx) ·
[LibrarySettings.tsx](../../src/renderer/src/components/LibrarySettings.tsx) ·
[AccountsSettings.tsx](../../src/renderer/src/components/AccountsSettings.tsx) ·
[FlawlessSettings.tsx](../../src/renderer/src/components/FlawlessSettings.tsx) ·
[shortcuts.ts](../../src/main/shortcuts.ts) ·
[scroll.ts](../../src/shared/scroll.ts) ·
[types.ts](../../src/shared/types.ts)

## En une phrase

Les paramètres sont rangés dans `settings.json`, sur le PC de chacun. L'écran « Paramètres » (touche `P`, ou bouton
Menu ☰ de la manette puis « Paramètres ») les montre en six onglets, avec un seul bouton « Enregistrer ».

## Ce que voit le joueur

| Onglet | Réglages |
| --- | --- |
| **Général** | Clé API SteamGridDB · messagerie du bouton « Mes mails » (code reçu par mail pendant une connexion, voir [Panneau des fenêtres](./panneau-des-fenetres.md)) · raccourci pour forcer la fermeture du jeu · démarrer le hub en plein écran · « clic » du défilement et son volume · sons de l'interface (valider, retour, lancement…) et leur volume, voir [Son](./sortie-du-son.md) · compter le temps de jeu hors de Gamer Room · Flawless Widescreen |
| **Comptes** | Spotify et Apple Music : « Ouvrir Spotify » / « Ouvrir Apple Music » ouvrent leur site dans Gamer Room, où on se connecte une fois ; la carte dit où on en est (« Apple Music est ouvert », « Connecté à Apple Music »). Rien n'est rangé dans `settings.json` : la connexion est gardée par le navigateur à part de Gamer Room (voir [Musique et vocal](./musique-et-vocal.md)) |
| **Apparence** | Style du hub : Gamer Room (original), Nouvelle DA (test), Cinéma (test) ou Pop (test), le hub se recharge en enregistrant (voir [L'accueil](./accueil.md) et [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md)) ; le **fond de la DA** choisie, en cartes avec un aperçu (Nouvelle DA : Dégradé, Sombre ; Cinéma : Affiche, Affiche floue, Salle obscure ; Pop : Sombre, Blanc, Couleur, Dégradé), visible tout de suite, gardé avec « Enregistrer » (réglages `consoleBackground`, `cinemaBackground`, `popBackground`) ; avec la DA d'origine, le **fond animé** : Lampe à lave, Bulles, Ondes, Encre, Aurore, Cosmos, Lucioles (réglage `classicBackground`) ; avec Cinéma, une case « Ambiance sonore » · palette de couleurs (visible tout de suite, gardée avec « Enregistrer ») · ce qui bouge en fond, Animé, Ralenti ou Fixe : « Mouvement du fond » (DA d'origine) ou « Poussières de lumière » (Cinéma), absent des deux autres DA dont le fond ne bouge pas (voir [Apparence](./apparence.md)) · avec la DA d'origine, les **versions au choix** : « Forme des fenêtres » (Volet sur le côté ou Plein écran, `classicWindowForm`) et « Menu en jeu » (Grosses lettres ou Rail d'icônes, `classicOverlayLayout`), visibles tout de suite (voir [Apparence](./apparence.md#la-da-de-la-maquette)) · avec la DA d'origine, une case « Grain » : un grain très léger et des coins assombris par-dessus la lave et les jeux (réglage `filmGrain`, coché au départ, visible tout de suite, voir [L'étagère 3D](./etagere-3d.md)) |
| **Clavier / Souris** | Vitesse et accélération de la molette · glisser à la souris et sa sensibilité |
| **Manette** | Vitesse et accélération quand on maintient une direction · clavier virtuel : viser les touches en bougeant une manette PlayStation (gyroscope, `gyroKeyboard`, coché au départ) et sa sensibilité de 1 à 9 (`gyroSensitivity`, 5 = moyen), voir [Recherche et clavier virtuel](./recherche-et-clavier-virtuel.md) · bouton Xbox / PS · priorité de ce bouton sur la Game Bar et Steam |
| **Bibliothèques** | Les onglets à afficher au-dessus de l'étagère, et leur ordre (voir [Bibliothèques](./bibliotheques.md)) |

## Comment ça marche

- [settings.ts](../../src/main/settings.ts) lit `settings.json` une fois, le garde en mémoire, et le réécrit à
  chaque « Enregistrer ».
- Les **valeurs par défaut** sont dans `DEFAULT_SETTINGS` : un paramètre ajouté dans une nouvelle version prend
  automatiquement sa valeur par défaut chez tout le monde.
- Pour **ajouter un paramètre** : son champ dans le type `Settings` ([types.ts](../../src/shared/types.ts)), sa valeur
  par défaut dans `DEFAULT_SETTINGS`, puis sa case ou son curseur dans [SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx).

### Le raccourci de fermeture forcée ([shortcuts.ts](../../src/main/shortcuts.ts))

`Ctrl+Alt+F4` par défaut. C'est un raccourci **global** : il marche même quand le jeu a la main. Il ferme le jeu en
cours de force (utile quand un jeu est figé). Si Windows refuse le raccourci (déjà pris par une autre appli, format
invalide), l'écran le dit.

## Pièges et choses à savoir

::: danger Ne jamais commiter settings.json
Il contient la **clé API SteamGridDB** personnelle. Il vit dans `%APPDATA%\Gamer Room\`, hors du projet, et le
`.gitignore` l'exclut aussi par sécurité.
:::

- Deux paramètres ne sont **pas** dans cet écran mais dans la fiche d'un jeu : le volume des bandes-annonces
  (`trailerVolume`) et l'interrupteur « Bande-annonce » (`showTrailers`). Ils sont enregistrés tout de suite, sans
  « Enregistrer » (voir [Panneau de détails](./panneau-de-details.md)).
- Les réglages du bouton Xbox / PS changent aussi des réglages **de Windows et de Steam** : voir
  [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- Les réglages du **gyroscope** sont lus à l'**ouverture** du clavier virtuel : après « Enregistrer », ils comptent
  à la prochaine ouverture du clavier (décocher la case coupe aussi l'envoi du gyroscope par le processus principal).

## Pour aller plus loin

- [Navigation](./navigation.md) · [Temps de jeu](./temps-de-jeu.md) · [Flawless Widescreen](./flawless-widescreen.md)
