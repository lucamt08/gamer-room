# 0038. Les Paramètres s'enregistrent tout seuls, rangés comme une console

- **Date :** 17/12/2026
- **Statut :** Acceptée · complétée par [0075](./0075-un-volet-et-des-pages.md) (une page en plein écran, d'autres rubriques ; toujours
  sans « Enregistrer »)
- **Qui :** Isaac

## Contexte

La fenêtre Paramètres était une longue page par onglet, avec les onglets en haut et le bouton « Enregistrer » tout en
bas. À la manette, Isaac devait descendre jusqu'au bout de la page (par exemple dans Apparence, après toutes les
cartes des fonds et des palettes) pour atteindre un réglage ou « Enregistrer ». Et un changement oublié sans
« Enregistrer » était perdu : la palette ou le fond choisis revenaient en arrière à la fermeture.

Il a demandé : des réglages bien rangés en sous-parties, faciles à la manette, et que « cliquer sur un truc, puis
rond pour quitter » suffise à enregistrer.

## Décision

La fenêtre est rangée comme les réglages d'une console : les rubriques à gauche, une **ligne** par réglage avec sa
valeur, et une petite **page** par réglage qui a plusieurs choix. B recule d'un cran (page → liste → rubriques →
fermer). **Chaque changement est enregistré tout seul**, sans bouton : seulement le morceau qui a changé
(`saveSettings(morceau)`), 250 ms après le dernier cran (0,9 s après la dernière lettre pour un champ de texte). Le
style du hub est enregistré lui aussi tout de suite, mais le hub ne change de style qu'à la fermeture (il se
recharge).

## Alternatives écartées

- **Garder « Enregistrer », mais en haut de la fenêtre** : toujours un geste en trop, et toujours le risque de perdre
  un changement en fermant.
- **Enregistrer tout l'objet des réglages à chaque changement** : le processus principal relance alors à chaque fois
  ce qui suit certains réglages (priorité du bouton Xbox / PS sur la Game Bar et Steam, suivi du temps de jeu hors de
  l'appli, recherche des jaquettes manquantes). Un cran de jauge ne doit rien relancer de tout ça.
- **Enregistrer en fermant la fenêtre seulement** : si l'appli est fermée ou plante, le changement est perdu ; et le
  hub ne montrerait pas tout de suite ce qu'on choisit.
- **Changer de style du hub tout de suite** : le hub doit se recharger (main.tsx choisit l'accueil au démarrage), ce
  qui fermerait la fenêtre sous les doigts du joueur.

## Conséquences

- ✅ À la manette : haut / bas pour la rubrique, droite pour entrer, A pour ouvrir, B pour revenir. Plus de long
  défilement.
- ✅ Ce qu'on voit est ce qui est gardé : plus d'« aperçu » qui revient en arrière à la fermeture.
- ⚠️ Un nouveau réglage s'ajoute comme une **ligne** (`SettingsItem`, `settingsItems.tsx`) dans la rubrique qui lui va,
  pas comme une case au milieu d'une page.
- ⚠️ Une valeur refusée par le processus principal (raccourci invalide, adresse de mail sans `https://`) s'affiche en
  rouge en bas de la fenêtre ; une adresse de mail encore incomplète n'est pas envoyée.

## Liens

- Fichiers concernés : `src/renderer/src/components/SettingsPanel.tsx`, `settingsItems.tsx`, `GeneralSettings.tsx`,
  `AppearanceSettings.tsx`, `InputSettings.tsx`, `src/main/ipc.ts` (`saveSettings`)
- Page de la doc : [Paramètres](../fonctionnalites/parametres.md)
