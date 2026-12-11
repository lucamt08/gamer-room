# 0024. Des DA inspirées des menus de consoles, pas copiées

- **Date :** 11/12/2026
- **Statut :** Proposée
- **Qui :** Isaac

## Contexte

Isaac a montré quatre vidéos de menus d'accueil de deux consoles récentes et a demandé deux nouvelles DA « pour
reproduire tout ce qu'on voit » : l'image, les animations et les sons. Gamer Room est publiée sur GitHub, et tout le
monde peut la télécharger.

Les dessins de ces menus (logos, icônes, polices), leurs sons et leurs musiques appartiennent aux fabricants des
consoles. Les recopier tels quels dans une appli publiée, c'est prendre le travail de quelqu'un d'autre : on peut nous
demander de retirer l'appli.

## Décision

On reprend les **idées**, pas les **œuvres** :

- la **disposition** (un bandeau de vignettes et le jeu en plein écran ; une rangée de grandes tuiles et une barre de
  boutons ronds) ;
- le **rythme des animations** (le bandeau d'abord, l'image ensuite, les infos en dernier ; la rangée qui dépasse un
  peu avant de se poser) ;
- le **caractère des sons** (feutrés et aériens pour l'une ; courts et clairs pour l'autre).

Tout le reste est fait pour Gamer Room : les icônes sont celles de `TileIcon.tsx`, les couleurs viennent de la
palette, la police est la nôtre, et les sons sont **calculés par l'appli** (Web Audio, `home/synth.ts`), avec nos
propres notes. Aucun son et aucune image ne viennent des vidéos. Les DA portent des noms à nous : « Cinéma » et
« Pop ».

Côté code : une seule logique (`AppConsole.tsx`) pour les trois DA de test, qui reçoit `variant`.

## Alternatives écartées

- **Copie conforme** (mêmes icônes, mêmes sons enregistrés depuis les vidéos) : ce n'est pas à nous, et l'appli est
  publique.
- **Un fichier `App…tsx` par DA** : trois fois la même navigation et les mêmes fenêtres à tenir à jour.
- **Un thème clair pour « Pop »** : toutes les fenêtres et tous les textes sont prévus pour un fond sombre.
- **Des fichiers audio** (même faits maison) : le reste de l'appli fabrique déjà ses sons à la volée (`sound.ts`),
  sans rien à télécharger ni à ranger.

## Conséquences

- ✅ Deux DA qui ont l'esprit d'un menu de console, et qui suivent la palette choisie par le joueur.
- ✅ Rien à retirer si quelqu'un regarde de près : dessins, sons et noms sont les nôtres.
- ⚠️ Ce n'est volontairement pas identique aux vidéos. Si on veut s'en rapprocher encore, ne changer que des
  mesures (tailles, durées), jamais y mettre un logo, une icône ou un son d'origine.
- ⚠️ Trois DA de test dans le même fichier : tout changement d'`AppConsole.tsx` est à vérifier dans les trois.

## Liens

- Fichiers concernés : `src/renderer/src/cinema/`, `src/renderer/src/pop/`, `src/renderer/src/home/hubSounds.ts`,
  `src/renderer/src/home/synth.ts`, `src/renderer/src/AppConsole.tsx`
- Page de la doc : [Les DA « Cinéma » et « Pop »](../fonctionnalites/da-cinema-et-pop.md)
